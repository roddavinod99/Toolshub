/* ==========================================================================
   Devstackio Tools — Unit tests: the theme-color meta on every page

   The codemod adds one theme-color meta to each of the 213 hand-authored
   pages, right after the color-scheme meta. The E2E file samples three
   pages; this file holds the whole set, so a partial codemod cannot pass
   unnoticed.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");
const { pages, themeColor } = require(path.join(ROOT, "tests", "build", "codemod-pages.js"));

const LIST = pages();

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

test("every page has exactly one theme-color meta", () => {
  const wrong = [];
  for (const rel of LIST) {
    const n = (read(rel).match(/<meta\b[^>]*\bname="theme-color"/g) || []).length;
    if (n !== 1) wrong.push(`${rel}: ${n}`);
  }
  assert.deepStrictEqual(wrong, [], "pages with the wrong number of theme-color metas");
});

test("the theme-color meta sits right after the color-scheme meta", () => {
  const wrong = [];
  for (const rel of LIST) {
    const html = read(rel);
    const scheme = html.match(/<meta\b[^>]*\bname="color-scheme"[^>]*>\s*/);
    if (!scheme) {
      wrong.push(`${rel}: no color-scheme meta`);
      continue;
    }
    const after = html.slice(scheme.index + scheme[0].length);
    if (!/^<meta\b[^>]*\bname="theme-color"/.test(after)) wrong.push(`${rel}: theme-color is not next`);
  }
  assert.deepStrictEqual(wrong, [], "pages whose theme-color meta is out of place");
});

test("the meta starts on the dark canvas", () => {
  const wrong = [];
  for (const rel of LIST) {
    if (!/<meta\b[^>]*\bname="theme-color"[^>]*\bcontent="#111111"/.test(read(rel))) {
      wrong.push(rel);
    }
  }
  assert.deepStrictEqual(wrong, [], "pages whose theme-color meta does not start dark");
});

test("the codemod is a no-op on the pages now", () => {
  const wrong = [];
  for (const rel of LIST) {
    const html = read(rel);
    if (themeColor(html) !== html) wrong.push(rel);
  }
  assert.deepStrictEqual(wrong, [], "pages the theme-color codemod would still change");
});
