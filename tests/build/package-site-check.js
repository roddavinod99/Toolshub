/* ==========================================================================
   DevstackIO Tools — package-site-check.js
   Verifies the packaged dist/ artifact is complete: every category page must
   exist in dist/tools/, every live tool page in dist/tools/<category>/, and
   every live tool script in dist/assets/js/tools/. Exits non-zero on any
   mismatch so CI fails fast.
   ========================================================================== */

"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { shipsFromRoot, neverShip } = require("./package-site");

const ROOT = path.resolve(__dirname, "..", "..");
const DIST = path.join(ROOT, "dist");

let failures = 0;

function fail(msg) {
  failures++;
  console.error("FAIL: " + msg);
}

/* dist/ must exist. */
if (!fs.existsSync(DIST)) {
  fail("dist/ does not exist — run `npm run package` first.");
  process.exit(1);
}

/* The registry is the source of truth for which tool pages must ship. */
const registrySrc = fs.readFileSync(
  path.join(ROOT, "assets", "js", "registry.js"),
  "utf8"
);
const window = {};
vm.runInContext(registrySrc, vm.createContext({ window }));
const { tools } = window.TB;

/* 1. Every category page must exist in dist/tools/. */
const sourceCategories = fs
  .readdirSync(path.join(ROOT, "tools"))
  .filter((f) => f.endsWith(".html"));
let missingCategories = 0;
for (const file of sourceCategories) {
  if (!fs.existsSync(path.join(DIST, "tools", file))) {
    missingCategories++;
    fail("missing category page in dist/: " + file);
  }
}
if (missingCategories === 0) {
  console.log("OK: all " + sourceCategories.length + " category pages packaged.");
}

/* 2. Every live tool page must exist at dist/tools/<category>/<id>.html.
   A flat dist/tools/<id>.html is not enough: the site links the nested path. */
let missingPages = 0;
for (const tool of tools) {
  if (tool.status !== "live") continue;
  const rel = path.join("tools", tool.cat, tool.id + ".html");
  if (!fs.existsSync(path.join(DIST, rel))) {
    missingPages++;
    fail("missing tool page in dist/: " + rel);
  }
}
if (missingPages === 0) {
  const livePages = tools.filter((t) => t.status === "live").length;
  console.log("OK: all " + livePages + " live tool pages packaged under tools/<category>/.");
}

/* 3. Every live tool script must exist in dist/assets/js/tools/. */
let missingScripts = 0;
for (const tool of tools) {
  if (tool.status !== "live") continue;
  const script = path.join(DIST, "assets", "js", "tools", tool.id + ".js");
  if (!fs.existsSync(script)) {
    missingScripts++;
    fail("missing live tool script in dist/: " + tool.id);
  }
}
if (missingScripts === 0) {
  console.log("OK: all live tool scripts packaged.");
}

/* 4. The release holds the site and nothing else. Caddy serves the
   release directory as the site root, so anything in here is public:
   the agent ledgers, the CodeGraph index, the Playwright artefacts and
   the internal notes must all stay out. */
const expectedRoot = [
  "LICENSE",
  "ads.txt",
  "assets",
  "llms.txt",
  "manifest.json",
  "sw.js",
  "robots.txt",
  "sitemap.xml",
  "tools"
];
const shippedRoot = fs.readdirSync(DIST, { withFileTypes: true })
  .map((e) => e.name)
  .filter((name) => !/\.html$/.test(name))
  .sort();
const expected = expectedRoot.slice().sort();
if (JSON.stringify(shippedRoot) !== JSON.stringify(expected)) {
  fail(
    "dist/ root holds " + JSON.stringify(shippedRoot) + " — expected " + JSON.stringify(expected)
  );
}
if (!failures) {
  console.log("OK: dist/ holds the site and nothing else.");
}

/* 5. No log file anywhere in the release, and no local artefact. */
function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const shipped = walk(DIST);
for (const retired of ["tools/calculators/weather-live.html", "assets/js/tools/weather-live.js"]) {
  if (fs.existsSync(path.join(DIST, retired))) fail("retired file shipped: " + retired);
}
const strayLogs = shipped.filter((f) => f.endsWith(".log"));
if (strayLogs.length > 0) {
  fail(strayLogs.length + " log file(s) shipped in dist/, e.g. " + strayLogs[0]);
}
const unexpected = shipped.filter((file) => {
  const rel = path.relative(DIST, file);
  const rootEntry = rel.split(path.sep)[0];
  return !shipsFromRoot(rootEntry) || neverShip(rel) ||
    !fs.existsSync(path.join(ROOT, rel));
});
if (unexpected.length) {
  fail(unexpected.length + " unexpected file(s) shipped, e.g. " + path.relative(DIST, unexpected[0]));
}
if (!failures) {
  console.log(
    "OK: " + shipped.length + " files shipped, none of them a log."
  );
}

if (failures > 0) {
  console.error("\n" + failures + " package check(s) failed.");
  process.exit(1);
}
console.log("Package check: all good.");
