/* ==========================================================================
   DevstackIO Tools — the tools must work under the PRODUCTION CSP
   The dev/test server sends no Content-Security-Policy; only Caddy does, so a
   directive that blocks a feature the tools use is invisible to every other
   test. These tests re-serve each document with the header from the Caddyfile
   and drive the real page, so a policy change that breaks the tools fails CI
   instead of the reader ("That file is not an image this browser can decode.").
   ========================================================================== */

"use strict";

const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..", "..");
const CSP = /Content-Security-Policy\s+"([^"]+)"/.exec(
  fs.readFileSync(path.join(ROOT, "deploy", "Caddyfile"), "utf8")
)[1];

/* 16×16 PNG, generated once so the upload is a real image, not a fake mime. */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAKklEQVR42mNkYPhfz0AEYBxVSF+FjIOkMYUrRKmQhhpTBUljClegMQUAg7gP/Tt1SxsAAAAASUVORK5CYII=",
  "base64"
);

/* One minimal, valid PDF: one page, Helvetica, the words "Hello CSP". */
function makePdf(text) {
  const objs = [];
  objs[1] = "<</Type/Catalog/Pages 2 0 R>>";
  objs[2] = "<</Type/Pages/Kids[3 0 R]/Count 1>>";
  objs[3] = "<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>";
  const stream = "BT /F1 18 Tf 20 100 Td (" + text + ") Tj ET";
  objs[4] = "<</Length " + stream.length + ">>stream\n" + stream + "\nendstream";
  objs[5] = "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>";
  let out = "%PDF-1.4\n";
  const offsets = [];
  for (let i = 1; i < objs.length; i++) {
    offsets[i] = out.length;
    out += i + " 0 obj\n" + objs[i] + "\nendobj\n";
  }
  const xref = out.length;
  out += "xref\n0 " + objs.length + "\n0000000000 65535 f \n";
  for (let i = 1; i < objs.length; i++) {
    out += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  }
  out += "trailer\n<</Size " + objs.length + "/Root 1 0 R>>\nstartxref\n" + xref + "\n%%EOF\n";
  return Buffer.from(out, "latin1");
}

/* Every page that decodes the reader's own file through a blob: URL. */
const IMAGE_TOOLS = [
  "/tools/image/resize.html",
  "/tools/image/compress.html",
  "/tools/image/favicon.html",
  "/tools/image/png-ico.html",
  "/tools/image/picker.html",
  "/tools/image/palette.html",
  "/tools/image/svg-png.html",
  "/tools/image/image-pdf.html",
  "/tools/image/pdf-images.html",
  "/tools/converters/image-base64.html",
  "/tools/productivity/invoice.html",
  "/tools/gov/aadhaar-masking.html",
  "/tools/gov/passport-photo.html",
  "/tools/gov/pan-photo-resizer.html",
  "/tools/gov/ssc-photo-resizer.html",
  "/tools/gov/rrb-photo-resizer.html",
  "/tools/gov/neet-photo-resizer.html",
  "/tools/gov/jee-photo-resizer.html",
  "/tools/gov/exam-photo-checker.html"
];

/* Serve the document with the production header and record any violation. */
async function withProductionCsp(page) {
  const violations = [];
  page.on("console", (msg) => {
    if (/violates the following Content Security Policy|Refused to/i.test(msg.text())) {
      violations.push(msg.text().slice(0, 200));
    }
  });
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() !== "document") return route.continue();
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: { ...response.headers(), "content-security-policy": CSP },
      body: await response.body()
    });
  });
  return violations;
}

test("the public shell installs under production CSP and loads offline", async ({ page, context }) => {
  const violations = await withProductionCsp(page);
  const response = await page.goto("/");
  expect(response.headers()["cache-control"]).toContain("no-transform");
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active, null, { timeout: 10000 });
  await page.evaluate(async () => navigator.serviceWorker.ready.then(() => true));
  await page.unrouteAll();
  await context.setOffline(true);
  const offline = await page.reload();
  expect(offline.fromServiceWorker()).toBe(true);
  await expect(page.locator("h1").first()).toBeVisible();
  expect(await page.evaluate(() => typeof window.TB_esc)).toBe("function");
  expect(violations).toEqual([]);
});

test("image tools decode an upload under the production CSP", async ({ page }) => {
  test.setTimeout(120_000);
  const violations = await withProductionCsp(page);
  const failed = [];

  for (const url of IMAGE_TOOLS) {
    await page.goto(url);
    const input = page.locator('#tool-root input[type="file"]').first();
    if ((await input.count()) === 0) {
      failed.push(url + ": no file input");
      continue;
    }
    await input.setInputFiles({ name: "sample.png", mimeType: "image/png", buffer: PNG });
    await page.waitForTimeout(700);
    const body = (await page.locator("#tool-root").innerText()).replace(/\s+/g, " ");
    if (/not an image this browser can decode/i.test(body)) {
      failed.push(url + ": policy blocked the blob: image");
    }
  }

  expect(violations).toEqual([]);
  expect(failed).toEqual([]);
});

test("a resized image really reaches a populated state", async ({ page }) => {
  await withProductionCsp(page);
  await page.goto("/tools/image/resize.html");
  await page.setInputFiles("#resize-file", { name: "sample.png", mimeType: "image/png", buffer: PNG });
  await expect(page.locator("#resize-src")).toContainText("16×16");
});

test("pdf-text extracts text with the vendored engine and no third-party host", async ({ page }) => {
  test.setTimeout(60_000);
  const violations = await withProductionCsp(page);
  const base = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";
  const remote = [];
  page.on("request", (req) => {
    if (!req.url().startsWith(base)) remote.push(req.url());
  });

  await page.goto("/tools/converters/pdf-text.html");
  await page.setInputFiles("#pdftext-file", {
    name: "sample.pdf",
    mimeType: "application/pdf",
    buffer: makePdf("Hello CSP")
  });

  await expect(page.locator("#pdftext-out")).toContainText("Hello CSP", { timeout: 30_000 });
  await expect(page.locator("#pdftext-stat")).toContainText("1 page");
  expect(violations).toEqual([]);
  expect(remote).toEqual([]);
});
