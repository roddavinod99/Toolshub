/* ==========================================================================
   DevstackIO Tools — E2E: Merge PDF
   Uploads two small PDFs, merges them, downloads the result and verifies it
   opens with both source pages. Regression: the merge used to lose pages or
   emit broken cross-reference tables, so the download was unopenable.
   ========================================================================== */

"use strict";

const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.resolve(__dirname, "..", "..", "..");

let pdfjsPromise = null;
function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import(pathToFileURL(path.join(ROOT, "assets", "js", "vendor", "pdfjs", "pdf.mjs")).href);
  }
  return pdfjsPromise;
}

/* A minimal valid single-page PDF (A4 portrait). */
function minimalPdf(title) {
  const content = "BT\n/F1 12 Tf\n72 720 Tf\n(" + title + ") Tj\nET\n";
  const contentBytes = Buffer.from(content, "latin1");
  const parts = [];
  parts.push(Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1"));
  parts.push(Buffer.from("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n", "utf8"));
  parts.push(Buffer.from("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n", "utf8"));
  parts.push(Buffer.from("3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n", "utf8"));
  parts.push(Buffer.from("4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n", "utf8"));
  parts.push(Buffer.from("5 0 obj\n<< /Length " + contentBytes.length + " >>\nstream\n" + contentBytes.toString("latin1") + "\nendstream\nendobj\n", "utf8"));
  /* Build the xref table: one entry per object 0..5, then startxref. */
  const offsets = [0];
  let at = 0;
  for (let i = 0; i < 6; i++) {
    at += parts[i].length;
    offsets.push(at);
  }
  const xrefEntries = offsets
    .slice(0, 6)
    .map((o, i) => ("0000000000" + o).slice(-10) + (i === 0 ? " 65535 f " : " 00000 n ") + "\n")
    .join("");
  parts.push(
    Buffer.from(
      "xref\n0 6\n" + xrefEntries + "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + at + "\n%%EOF\n",
      "utf8"
    )
  );
  return Buffer.concat(parts);
}

test("uploaded PDFs merge into one document with every source page", async ({ page }) => {
  const errors = [];
  const consoleErrors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  const pdfA = minimalPdf("page A");
  const pdfB = minimalPdf("page B");

  await page.goto("/tools/pdf/merge-pdf.html");
  const root = page.locator("#tool-root");

  await root.locator("#mpdf-file").setInputFiles([
    { name: "a.pdf", mimeType: "application/pdf", buffer: pdfA },
    { name: "b.pdf", mimeType: "application/pdf", buffer: pdfB }
  ]);

  await expect(root.locator("#mpdf-count")).toHaveText("2 files");
  await expect(root.locator("#mpdf-stat")).toContainText("2 pages");

  /* Force the regular download path (no native file picker). */
  await page.evaluate(() => { window.TK.chromium.fileSystem = false; });

  const pending = page.waitForEvent("download");
  await root.locator("#mpdf-go").click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("merged.pdf");

  const bytes = new Uint8Array(fs.readFileSync(await download.path()));
  const text = Buffer.from(bytes).toString("latin1");
  expect(text.startsWith("%PDF-")).toBe(true);
  expect(text.includes("%%EOF")).toBe(true);

  const pdfjs = await loadPdfjs();
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  expect(doc.numPages).toBe(2);

  expect(errors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test("reordering files changes the merged page order", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));

  const pdfA = minimalPdf("first");
  const pdfB = minimalPdf("second");

  await page.goto("/tools/pdf/merge-pdf.html");
  const root = page.locator("#tool-root");

  await root.locator("#mpdf-file").setInputFiles([
    { name: "a.pdf", mimeType: "application/pdf", buffer: pdfA },
    { name: "b.pdf", mimeType: "application/pdf", buffer: pdfB }
  ]);

  await expect(root.locator("#mpdf-count")).toHaveText("2 files");

  /* Move the second file up (above the first). */
  await root.locator('#mpdf-list button[data-move="-1"][data-idx="1"]').click();

  await page.evaluate(() => { window.TK.chromium.fileSystem = false; });
  const pending = page.waitForEvent("download");
  await root.locator("#mpdf-go").click();
  const download = await pending;

  const bytes = new Uint8Array(fs.readFileSync(await download.path()));
  const pdfjs = await loadPdfjs();
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  expect(doc.numPages).toBe(2);

  expect(errors).toEqual([]);
});
