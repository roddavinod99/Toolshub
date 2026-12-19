/* ==========================================================================
   DevstackIO Tools — E2E: QR bulk ZIP export
   The bulk export stores PNG files in a minimal ZIP. Regression: the ZIP
   writer decoded binary bytes through TextDecoder("latin1") (Windows-1252),
   which corrupts 0x80-0x9F bytes such as the PNG signature and signature
   CRC data, leaving every unzipped image unreadable.
   ========================================================================== */

"use strict";

const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const zlib = require("node:zlib");

function readStoredZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries = [];
  let at = 0;
  while (at + 30 <= bytes.length && view.getUint32(at, true) === 0x04034b50) {
    const method = view.getUint16(at + 8, true);
    const crc = view.getUint32(at + 14, true);
    const size = view.getUint32(at + 18, true);
    const nameLen = view.getUint16(at + 26, true);
    const extraLen = view.getUint16(at + 28, true);
    const name = Buffer.from(bytes.slice(at + 30, at + 30 + nameLen)).toString("utf8");
    const start = at + 30 + nameLen + extraLen;
    const data = bytes.slice(start, start + size);
    entries.push({ name, method, crc, data });
    at = start + size;
  }
  return entries;
}

test("bulk QR ZIP contains valid, uncorrupted PNG files", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("/tools/developer/qr.html");

  await page.locator("#qr-bulk").fill("https://example.com/one\nhttps://example.com/two");
  const pending = page.waitForEvent("download");
  await page.locator("#qr-bulk-zip").click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("qrcodes.zip");

  const bytes = new Uint8Array(fs.readFileSync(await download.path()));
  const entries = readStoredZip(bytes);
  expect(entries.map((e) => e.name)).toEqual(["qr-1.png", "qr-2.png"]);

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = bytes.length - 22;
  expect(view.getUint32(eocd, true)).toBe(0x06054b50);
  expect(view.getUint16(eocd + 10, true)).toBe(2);
  const cdSize = view.getUint32(eocd + 12, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  expect(cdOffset + cdSize).toBe(eocd);
  let at = cdOffset;
  for (const expectedName of ["qr-1.png", "qr-2.png"]) {
    expect(view.getUint32(at, true)).toBe(0x02014b50);
    const nameLen = view.getUint16(at + 28, true);
    const extraLen = view.getUint16(at + 30, true);
    const commentLen = view.getUint16(at + 32, true);
    expect(Buffer.from(bytes.slice(at + 46, at + 46 + nameLen)).toString("utf8")).toBe(expectedName);
    const localOffset = view.getUint32(at + 42, true);
    expect(view.getUint32(localOffset, true)).toBe(0x04034b50);
    at += 46 + nameLen + extraLen + commentLen;
  }
  expect(at).toBe(eocd);

  for (const entry of entries) {
    expect(entry.method).toBe(0);
    expect(zlib.crc32(entry.data) >>> 0).toBe(entry.crc);
    expect(Array.from(entry.data.slice(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(Buffer.from(entry.data.slice(12, 16)).toString("latin1")).toBe("IHDR");
    expect(Buffer.from(entry.data.slice(-8, -4)).toString("latin1")).toBe("IEND");
  }

  expect(errors).toEqual([]);
});
