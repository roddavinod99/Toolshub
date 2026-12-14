/* ==========================================================================
   DevstackIO Tools — gen-sitemap.js
   Validates that every URL in sitemap.xml points at a file that exists on
   disk. sitemap.xml is authored by hand; this script is the build-time check
   that it does not drift from the site.
   ========================================================================== */

"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const ORIGIN = "https://www.devstackio.com";

let failures = 0;
function fail(msg) {
  failures++;
  console.error("FAIL: " + msg);
}

const xml = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);

for (const loc of locs) {
  const p = loc.replace(ORIGIN, "");
  const file = p === "/" || p === "" || p.endsWith("/") ? path.join(p, "index.html") : p;
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) {
    fail("sitemap URL has no file: " + loc + " → " + file);
  }
}

if (failures > 0) {
  console.error("\n" + failures + " sitemap check(s) failed.");
  process.exit(1);
}
console.log("Sitemap check OK: " + locs.length + " URLs all resolve to existing files.");
