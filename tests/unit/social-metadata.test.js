/* ==========================================================================
   DevstackIO Tools — Unit tests: social share card metadata

   Every page needs one share image so links posted to social platforms and
   chat apps show a branded card instead of a bare text snippet. The same
   1200x630 card is shared by every page; X uses the large-image card and
   falls back to the OG title/description rather than inventing handles.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pages } = require("../build/codemod-pages.js");
const { socialImage } = require("../build/codemod-pages.js");

const ROOT = path.resolve(__dirname, "..", "..");
const IMAGE_URL = "https://www.devstackio.com/assets/img/og-card.png";

function meta(html, attr, name) {
  const re = new RegExp(
    `<meta\\b[^>]*\\b${attr}="${name}"[^>]*\\bcontent="([^"]*)"[^>]*>`,
    "gi"
  );
  return Array.from(html.matchAll(re), (m) => m[1]);
}

test("every page carries one complete Open Graph and X image card", () => {
  const wrong = [];
  for (const rel of pages()) {
    const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const checks = [
      ["og:image", meta(html, "property", "og:image"), [IMAGE_URL], 1],
      ["og:image:width", meta(html, "property", "og:image:width"), ["1200"], 1],
      ["og:image:height", meta(html, "property", "og:image:height"), ["630"], 1],
      ["og:image:alt", meta(html, "property", "og:image:alt"), null, 1],
      ["twitter:card", meta(html, "name", "twitter:card"), ["summary_large_image"], 1],
      ["twitter:image", meta(html, "name", "twitter:image"), [IMAGE_URL], 1],
      ["twitter:image:alt", meta(html, "name", "twitter:image:alt"), null, 1],
    ];
    for (const [label, values, expected, count] of checks) {
      if (values.length !== count) {
        wrong.push(`${rel}: ${label} count ${values.length}`);
        continue;
      }
      if (expected && values[0] !== expected[0]) wrong.push(`${rel}: ${label} = ${values[0]}`);
      if (values[0].trim() === "") wrong.push(`${rel}: ${label} is empty`);
    }
  }
  assert.deepEqual(wrong, [], "pages with incomplete social metadata");
});

test("the social image exists, is a 1200x630 PNG and is under 5 MB", () => {
  const file = path.join(ROOT, "assets", "img", "og-card.png");
  assert.ok(fs.existsSync(file), "assets/img/og-card.png is missing");
  const buf = fs.readFileSync(file);
  assert.ok(buf.length > 0 && buf.length < 5 * 1024 * 1024, `image size ${buf.length}`);
  assert.deepEqual(
    Array.from(buf.subarray(0, 8)),
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    "not a PNG"
  );
  assert.equal(buf.readUInt32BE(16), 1200, "width");
  assert.equal(buf.readUInt32BE(20), 630, "height");
});

test("the social-image codemod is a no-op on every page now", () => {
  const drifted = [];
  for (const rel of pages()) {
    const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
    if (socialImage(html) !== html) drifted.push(rel);
  }
  assert.deepEqual(drifted, [], "pages the social-image codemod would still change");
});
