/* ==========================================================================
   DevstackIO Tools — E2E: Image to PDF
   Uploads real images in the browser, downloads the generated PDF and
   opens it with the vendored PDF.js engine. Regression: the writer used to
   emit missing dictionaries, wrong references and TextDecoder-mangled JPEG
   streams, so every download was unopenable.
   ========================================================================== */

"use strict";

const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const sharp = require("sharp");

const ROOT = path.resolve(__dirname, "..", "..", "..");

let pdfjsPromise = null;
function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import(pathToFileURL(path.join(ROOT, "assets", "js", "vendor", "pdfjs", "pdf.mjs")).href);
  }
  return pdfjsPromise;
}

test("uploaded images produce a PDF that opens with every page and image", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));

  const png = await sharp({ create: { width: 64, height: 48, channels: 3, background: "blue" } }).png().toBuffer();
  const jpg = await sharp({ create: { width: 80, height: 40, channels: 3, background: "red" } }).jpeg().toBuffer();

  await page.goto("/tools/image/image-pdf.html");
  const root = page.locator("#tool-root");
  await root.locator("#imgpdf-file").setInputFiles([
    { name: "first.png", mimeType: "image/png", buffer: png },
    { name: "second.jpg", mimeType: "image/jpeg", buffer: jpg }
  ]);

  await expect(root.locator("#imgpdf-count")).toHaveText("2 images");
  await expect(root.locator("#imgpdf-stat")).toContainText("2 pages");
  const firstThumb = root.locator("#imgpdf-list img").first();
  await expect.poll(() => firstThumb.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);

  /* Use auto page size + landscape so the generated MediaBox is checked too. */
  await root.locator('[data-size="auto"]').click();
  await root.locator('[data-orient="landscape"]').click();

  /* Force the regular download path instead of the native file picker. */
  await page.evaluate(() => { window.TK.chromium.fileSystem = false; });
  const pending = page.waitForEvent("download");
  await root.locator("#imgpdf-download").click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("images.pdf");

  const bytes = new Uint8Array(fs.readFileSync(await download.path()));
  const text = Buffer.from(bytes).toString("latin1");
  expect(text.startsWith("%PDF-1.4\n")).toBe(true);
  expect(text.endsWith("%%EOF\n")).toBe(true);
  expect(text).not.toContain("endobj\nendobj");

  const pdfjs = await loadPdfjs();
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  expect(doc.numPages).toBe(2);

  const first = await doc.getPage(1);
  expect(first.view).toEqual([0, 0, 64, 48]);
  const firstOps = await first.getOperatorList();
  expect(firstOps.fnArray.filter((fn) => fn === pdfjs.OPS.paintImageXObject).length).toBe(1);

  const second = await doc.getPage(2);
  expect(second.view).toEqual([0, 0, 80, 40]);
  const secondOps = await second.getOperatorList();
  expect(secondOps.fnArray.filter((fn) => fn === pdfjs.OPS.paintImageXObject).length).toBe(1);

  expect(errors).toEqual([]);
});

test("a file that fails to decode does not block the rest of the batch", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));

  const good = await sharp({ create: { width: 24, height: 16, channels: 3, background: "green" } }).png().toBuffer();
  await page.goto("/tools/image/image-pdf.html");
  const root = page.locator("#tool-root");
  await root.locator("#imgpdf-file").setInputFiles([
    { name: "broken.png", mimeType: "image/png", buffer: Buffer.from("not an image") },
    { name: "good.png", mimeType: "image/png", buffer: good }
  ]);

  await expect(root.locator("#imgpdf-count")).toHaveText("1 image");
  await expect(root.locator("#imgpdf-stat")).toContainText("1 page");

  await page.evaluate(() => { window.TK.chromium.fileSystem = false; });
  const pending = page.waitForEvent("download");
  await root.locator("#imgpdf-download").click();
  const download = await pending;
  const bytes = new Uint8Array(fs.readFileSync(await download.path()));

  const pdfjs = await loadPdfjs();
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  expect(doc.numPages).toBe(1);
  const pageOne = await doc.getPage(1);
  expect(pageOne.view).toEqual([0, 0, 595.28, 841.89]);
  const ops = await pageOne.getOperatorList();
  expect(ops.fnArray.filter((fn) => fn === pdfjs.OPS.paintImageXObject).length).toBe(1);
  expect(errors).toEqual([]);
});
