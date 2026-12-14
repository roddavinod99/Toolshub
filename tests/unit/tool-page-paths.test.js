/* ==========================================================================
   DevstackIO Tools — Unit tests: tool page paths
   Tool pages live at tools/<category>/<id>.html and every link and canonical
   URL must say so. The 2026 restructure moved the files but four link
   builders kept emitting tools/<id>.html, which made every tool card on every
   category page a 404. These assertions fail on that regression without
   needing a browser.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..", "..");

function loadRegistry() {
  const src = fs.readFileSync(path.join(ROOT, "assets", "js", "registry.js"), "utf8");
  const window = {};
  vm.runInContext(src, vm.createContext({ window }));
  return window.TB;
}

const TB = loadRegistry();
const pageFile = (tool) => path.join(ROOT, "tools", tool.cat, tool.id + ".html");

test("every live tool's page exists at tools/<category>/<id>.html", (t) => {
  const missing = [];
  for (const tool of TB.tools) {
    if (tool.status !== "live") continue;
    if (!fs.existsSync(pageFile(tool))) missing.push(`tools/${tool.cat}/${tool.id}.html`);
  }
  assert.deepStrictEqual(missing, [], `live tool pages missing: ${missing.join(", ")}`);
});

test("no live tool page remains at the old flat tools/<id>.html path", (t) => {
  const flat = [];
  for (const tool of TB.tools) {
    if (tool.status !== "live") continue;
    if (fs.existsSync(path.join(ROOT, "tools", tool.id + ".html"))) flat.push(tool.id);
  }
  assert.deepStrictEqual(flat, [], `duplicate flat tool pages: ${flat.join(", ")}`);
});

test("every category page exists at tools/<category>.html", (t) => {
  const missing = Array.from(TB.categories, (cat) => cat.id).filter(
    (id) => !fs.existsSync(path.join(ROOT, "tools", id + ".html"))
  );
  assert.deepStrictEqual(missing, [], `category pages missing: ${missing.join(", ")}`);
});

test("live tool pages point their canonical URL at the nested path", (t) => {
  const wrong = [];
  for (const tool of TB.tools) {
    if (tool.status !== "live") continue;
    const file = pageFile(tool);
    const html = fs.readFileSync(file, "utf8");
    const canonical = /<link\s+rel="canonical"\s+href="([^"]+)"/i.exec(html);
    if (!canonical) {
      wrong.push(`${tool.id}: no canonical link`);
      continue;
    }
    const expected = `https://www.devstackio.com/tools/${tool.cat}/${tool.id}.html`;
    if (canonical[1] !== expected) {
      wrong.push(`${tool.id}: ${canonical[1]} (expected ${expected})`);
    }
    const ogUrl = /<meta\s+property="og:url"\s+content="([^"]+)"/i.exec(html);
    if (ogUrl && ogUrl[1] !== expected) {
      wrong.push(`${tool.id}: og:url ${ogUrl[1]} (expected ${expected})`);
    }
  }
  assert.deepStrictEqual(wrong, [], `wrong canonical/og:url:\n${wrong.join("\n")}`);
});

/* Sibling chips on a tool page are same-directory links, so they are fine as
   `<id>.html`. The cross-directory builder is covered behaviourally by
   tests/e2e/pages/navigation.test.js, which follows every emitted href. */
