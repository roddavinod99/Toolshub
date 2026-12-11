/* ==========================================================================
   DevstackIO Tools — Unit tests: sitemap
   sitemap.xml is authored by hand, so it drifts whenever a tool is added.
   These assertions hold it to the registry and to the files on disk.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..", "..");
const ORIGIN = "https://www.devstackio.com";

function loadRegistry() {
  const src = fs.readFileSync(path.join(ROOT, "assets", "js", "registry.js"), "utf8");
  const window = {};
  vm.runInContext(src, vm.createContext({ window }));
  return window.TB;
}

const TB = loadRegistry();
const xml = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);
const paths = locs.map((loc) => loc.replace(ORIGIN, ""));

test("every live tool page is in the sitemap", () => {
  const listed = new Set(paths);
  const missing = Array.from(TB.tools)
    .filter((tool) => tool.status === "live")
    .map((tool) => `/tools/${tool.cat}/${tool.id}.html`)
    .filter((url) => !listed.has(url));
  assert.deepStrictEqual(missing, [], `live tools missing from sitemap.xml: ${missing.join(", ")}`);
});

test("the sitemap lists no old flat tool URLs", () => {
  const flat = paths.filter((p) => /^\/tools\/[a-z0-9-]+\.html$/.test(p) && !TB.catMap[p.slice(7, -5)]);
  assert.deepStrictEqual(flat, [], `stale flat tool URLs in sitemap.xml: ${flat.join(", ")}`);
});

test("every sitemap URL points at a file that exists", () => {
  const missing = paths.filter((p) => {
    const file = p === "/" || p === "" || p.endsWith("/") ? path.join(p, "index.html") : p;
    return !fs.existsSync(path.join(ROOT, file));
  });
  assert.deepStrictEqual(missing, [], `sitemap URLs with no file: ${missing.join(", ")}`);
});
