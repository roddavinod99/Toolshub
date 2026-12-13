"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pages } = require("../build/codemod-pages.js");

const ROOT = path.resolve(__dirname, "../..");

test("every authored page has canonical, social, and parseable structured metadata", () => {
  const wrong = [];
  for (const rel of pages()) {
    const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const expected = `https://www.devstackio.com/${rel === "index.html" ? "" : rel}`;
    const canonicals = [...html.matchAll(/<link\b[^>]*\brel="canonical"[^>]*\bhref="([^"]+)"/gi)];
    if (canonicals.length !== 1 || canonicals[0][1] !== expected) wrong.push(`${rel}: canonical`);
    if (/<meta\b[^>]*\bname="keywords"/i.test(html)) wrong.push(`${rel}: meta keywords`);
    const siteNames = [...html.matchAll(/<meta\b[^>]*\bproperty="og:site_name"[^>]*\bcontent="([^"]+)"/gi)];
    if (siteNames.length !== 1 || siteNames[0][1] !== "Devstackio Tools") wrong.push(`${rel}: og:site_name`);
    const jsonLd = [...html.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
    if (!jsonLd.length) wrong.push(`${rel}: JSON-LD missing`);
    for (const block of jsonLd) {
      try { JSON.parse(block[1]); } catch { wrong.push(`${rel}: invalid JSON-LD`); }
    }
    for (const image of html.match(/<img\b[^>]*>/gi) || []) {
      if (!/\balt=/.test(image)) wrong.push(`${rel}: image without alt`);
    }
  }
  assert.deepEqual(wrong, []);
});

test("every authored non-category page has one h1", () => {
  const wrong = [];
  for (const rel of pages().filter((p) => !/^tools\/[^/]+\.html$/.test(p))) {
    const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const count = [...html.matchAll(/<h1\b/gi)].length;
    if (count !== 1) wrong.push(`${rel}: ${count} h1`);
  }
  assert.deepEqual(wrong, []);
});
