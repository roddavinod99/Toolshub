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

/* A page that is not marked noindex is a page Google may index, so it has to
   be discoverable from the sitemap even when it is not a registry tool (the
   formula pages are the case that exposed this). */
test("every indexable HTML page is in the sitemap", () => {
  const listed = new Set(paths);

  function walk(dir) {
    const found = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (
        entry.isDirectory() &&
        ![
          "node_modules",
          "dist",
          "tests",
          ".git",
          ".agents",
          ".codegraph",
          ".superpowers",
          ".playwright-mcp",
          "docs",
          "research",
          "test-results",
          "playwright-report",
          "lighthouse-reports",
        ].includes(entry.name)
      ) {
        found.push(...walk(path.join(dir, entry.name)));
      } else if (entry.name.endsWith(".html")) {
        found.push(path.join(dir, entry.name));
      }
    }
    return found;
  }

  const missing = [];
  for (const file of walk(ROOT)) {
    const src = fs.readFileSync(file, "utf8");
    const robots = (src.match(/<meta[^>]+name=["']robots["'][^>]*content=["']([^"']+)["']/i) || [])[1] || "";
    if (/noindex/i.test(robots)) continue;
    const rel = path.relative(ROOT, file).split(path.sep).join("/");
    const url = rel === "index.html" ? "/" : `/${rel}`;
    if (!listed.has(url)) missing.push(url);
  }

  assert.deepStrictEqual(missing, [], `indexable pages missing from sitemap.xml: ${missing.join(", ")}`);
});
