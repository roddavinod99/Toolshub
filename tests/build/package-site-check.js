/* ==========================================================================
   Devstackio Tools — package-site-check.js
   Verifies the packaged dist/ artifact is complete: every source tool page
   must have a matching copy in dist/tools/, and every live tool script must
   be present. Exits non-zero on any mismatch so CI fails fast.
   ========================================================================== */

"use strict";

const fs = require("fs");
const path = require("path");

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

/* 1. Every source tool page must exist in dist/tools/. */
const sourceTools = fs
  .readdirSync(path.join(ROOT, "tools"))
  .filter((f) => f.endsWith(".html"));
let missingPages = 0;
for (const file of sourceTools) {
  if (!fs.existsSync(path.join(DIST, "tools", file))) {
    missingPages++;
    fail("missing tool page in dist/: " + file);
  }
}
if (missingPages === 0) {
  console.log("OK: all " + sourceTools.length + " source tool pages packaged.");
}

/* 2. Every live tool script must exist in dist/assets/js/tools/. */
const registrySrc = fs.readFileSync(
  path.join(ROOT, "assets", "js", "registry.js"),
  "utf8"
);
const window = {};
const context = require("node:vm").createContext({ window });
require("node:vm").runInContext(registrySrc, context);
const { tools } = window.TB;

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

/* 3. Sensitive files must not ship. */
const forbidden = [".git", "opencode.jsonc", "package-lock.json"];
for (const name of forbidden) {
  if (fs.existsSync(path.join(DIST, name))) {
    fail("forbidden file shipped in dist/: " + name);
  }
}
if (!failures) {
  console.log("OK: no forbidden files shipped.");
}

if (failures > 0) {
  console.error("\n" + failures + " package check(s) failed.");
  process.exit(1);
}
console.log("Package check: all good.");
