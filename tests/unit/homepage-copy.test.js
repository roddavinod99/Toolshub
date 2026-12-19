/* ==========================================================================
   DevstackIO Tools — Unit tests: homepage copy
   index.html is authored by hand, so its numbers drift whenever a tool is
   added. The lede under "Pick a Tool" is the one sentence that states the
   size of the bench, and it is held to the registry: the static text is the
   no-JS fallback, home.js rewrites it from TB.totals on load, and both must
   say the same thing.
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
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const homeJs = fs.readFileSync(path.join(ROOT, "assets", "js", "home.js"), "utf8");

/* The sentence both sources must produce. One shape, so the static fallback
   and the script can never disagree about more than the numbers. */
const LEDE_RE = /(\d+) workbenches, (\d+) tools\. Most run locally\. Some use a server\./;

test("the static lede states the registry's category and tool counts", () => {
  const m = /<p id="cats-lede">([^<]*)<\/p>/.exec(html);
  assert.ok(m, 'index.html has no <p id="cats-lede">');
  const lede = LEDE_RE.exec(m[1]);
  assert.ok(lede, `incorrect counts or processing disclosure: ${m[1]}`);
  assert.strictEqual(Number(lede[1]), TB.totals.categories, "workbench count is not the registry's");
  assert.strictEqual(Number(lede[2]), TB.totals.tools, "tool count is not the registry's");
});

test("home.js writes the lede from TB.totals in the same sentence shape", () => {
  const start = homeJs.indexOf("function renderStat()");
  const end = homeJs.indexOf("function renderFeatured");
  assert.ok(start !== -1 && end > start, "renderStat not found");
  const body = homeJs.slice(start, end);

  /* renderStat binds `var t = TB.totals`, so the counts may be spelled
     t.categories / t.tools as well as TB.totals.categories / TB.totals.tools. */
  const alias = /var\s+t\s*=\s*TB\.totals\s*;/.exec(body);
  const totals = alias ? "(?:TB\\.totals|t)" : "TB\\.totals";
  const m = /getElementById\("cats-lede"\)\.textContent\s*=\s*([^;]+);/.exec(body);
  assert.ok(m, "renderStat does not set #cats-lede");
  const expr = m[1];
  assert.match(expr, new RegExp(`${totals}\\.categories`), "the workbench count does not come from the registry");
  assert.match(expr, new RegExp(`${totals}\\.tools`), "the tool count does not come from the registry");
  assert.match(expr, /workbenches, /, "the sentence shape differs from the static lede");
  assert.match(expr, / tools\. Most run locally\. Some use a server\./, "the sentence shape differs from the static lede");
});

test("the lede is set inside renderStat, which runs on tb:ready", () => {
  const start = homeJs.indexOf("function renderStat()");
  const end = homeJs.indexOf("function renderFeatured");
  assert.ok(start !== -1 && end > start, "renderStat not found");
  assert.ok(
    homeJs.slice(start, end).includes('getElementById("cats-lede")'),
    "the lede is not set in renderStat"
  );
});

test("home.js parses as a script", () => {
  /* home.js is only string-matched by the tests above; a syntax error in it
     silently kills the hero search mount while every copy test stays green. */
  assert.doesNotThrow(() => new vm.Script(homeJs));
});

test("homepage copy has no 'tools stays open' typo", () => {
  assert.doesNotMatch(html, /tools stays open/);
  assert.match(html, /The tool stays open\./);
});
