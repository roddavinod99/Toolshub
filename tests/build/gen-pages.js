/* ==========================================================================
   DevstackIO Tools — gen-pages.js
   Validates that every live tool in the registry has its HTML page and
   script on disk. Static HTML pages are authored by hand; this script is the
   build-time check that they exist.
   ========================================================================== */

"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..", "..");

let failures = 0;
function fail(msg) {
  failures++;
  console.error("FAIL: " + msg);
}

/* Load the registry. */
const registrySrc = fs.readFileSync(
  path.join(ROOT, "assets", "js", "registry.js"),
  "utf8"
);
const window = {};
vm.runInContext(registrySrc, vm.createContext({ window }));
const { tools } = window.TB;

/* Every live tool must have a page at tools/<cat>/<id>.html. */
for (const tool of tools) {
  if (tool.status !== "live") continue;
  const page = path.join(ROOT, "tools", tool.cat, tool.id + ".html");
  if (!fs.existsSync(page)) {
    fail("missing tool page: " + page);
    continue;
  }
  const html = fs.readFileSync(page, "utf8");
  if (!html.includes("assets/js/toolkit.js")) {
    fail("tool page does not load toolkit.js: " + tool.id);
  }
  if (!html.includes(`data-tool="${tool.id}"`)) {
    fail("tool page missing data-tool: " + tool.id);
  }
  const match = /<div id="tool-root"[^>]*>([\s\S]*?)<\/div>/.exec(html);
  if (!match || match[1].trim() !== "") {
    fail("tool page #tool-root is not empty: " + tool.id);
  }
}

/* Every live tool must have a script at assets/js/tools/<id>.js calling TK.mount. */
for (const tool of tools) {
  if (tool.status !== "live") continue;
  const script = path.join(ROOT, "assets", "js", "tools", tool.id + ".js");
  if (!fs.existsSync(script)) {
    fail("missing tool script: " + script);
    continue;
  }
  const src = fs.readFileSync(script, "utf8");
  if (!/TK\.mount\(/.test(src)) {
    fail("tool script does not call TK.mount: " + tool.id);
  }
}

if (failures > 0) {
  console.error("\n" + failures + " build check(s) failed.");
  process.exit(1);
}
console.log(
  "Build check OK: " +
    tools.filter((t) => t.status === "live").length +
    " live tools have pages and scripts."
);
