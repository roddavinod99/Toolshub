/* ==========================================================================
   DevstackIO Tools — Unit tests: crawlable static tool indexes

   The homepage, category pages and all-tools page used to contain only an
   empty container that JavaScript filled after load. A crawler that does
   not render JavaScript saw no category links, no tool links, no category
   h1 and no all-tools h2. The generator writes the registry into the HTML
   itself; these tests hold every page to the registry and hold the
   generator to the committed pages.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pages } = require("../build/codemod-pages.js");
const gen = require("../build/gen-indexes.js");

const ROOT = path.resolve(__dirname, "..", "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("every live tool is linked statically from its category page", () => {
  const data = gen.loadSiteData(ROOT);
  const offenders = [];
  for (const cat of data.TB.categories) {
    const rel = `tools/${cat.id}.html`;
    const html = read(rel);
    if (!/<h1\b[^>]*>/.test(html)) offenders.push(`${rel}: missing static h1`);
    for (const tool of data.TB.byCat[cat.id] || []) {
      if (tool.status !== "live") continue;
      const href = `href="${cat.id}/${tool.id}.html"`;
      if (!html.includes(href)) offenders.push(`${rel}: missing link to ${tool.id}`);
      if (!html.includes(`data-tool-id="${tool.id}"`)) offenders.push(`${rel}: missing row for ${tool.id}`);
    }
  }
  assert.deepEqual(offenders, [], "category pages missing static tools");
});

test("every category is linked statically from the homepage", () => {
  const data = gen.loadSiteData(ROOT);
  const html = read("index.html");
  const missing = data.TB.categories
    .filter((cat) => !html.includes(`href="tools/${cat.id}.html"`))
    .map((cat) => cat.id);
  assert.deepEqual(missing, [], "categories with no static homepage link");
  assert.ok(html.includes('class="cat-row"'), "homepage has no static category row");
});

test("all-tools page lists every live tool and a category h2 in static HTML", () => {
  const data = gen.loadSiteData(ROOT);
  const html = read("all-tools.html");
  const missing = [];
  for (const cat of data.TB.categories) {
    if (!new RegExp(`<h2\\b[^>]*class="tool-group-name"[^>]*>[\\s\\S]*?${cat.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(html)) {
      missing.push(`category heading ${cat.id}`);
    }
    for (const tool of data.TB.byCat[cat.id] || []) {
      if (tool.status !== "live") continue;
      const href = `href="tools/${cat.id}/${tool.id}.html"`;
      if (!html.includes(href)) missing.push(`${cat.id}/${tool.id}`);
    }
  }
  assert.deepEqual(missing, [], "all-tools static catalogue is incomplete");
});

test("the committed index markup is exactly what the generator writes", () => {
  const data = gen.loadSiteData(ROOT);
  const drifted = [];
  for (const rel of pages()) {
    const html = read(rel);
    const next = gen.buildPage(rel, html, data);
    if (next !== html) drifted.push(rel);
  }
  assert.deepEqual(drifted, [], "pages whose static index differs from the registry");
});

test("the index generator is idempotent", () => {
  const data = gen.loadSiteData(ROOT);
  for (const rel of ["index.html", "all-tools.html", "tools/calculators.html"]) {
    const once = gen.buildPage(rel, read(rel), data);
    assert.equal(gen.buildPage(rel, once, data), once, rel);
  }
});
