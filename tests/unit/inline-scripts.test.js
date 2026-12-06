/* ==========================================================================
   Devstackio Tools — Unit tests: one inline theme script per page

   Every page used to carry the same theme script twice: once for the
   theme and the contrast together, and once for the contrast alone. The
   second copy ran the same code again on every load. The codemod keeps the
   first block — it sits before the stylesheet, so the stored theme is
   applied before the first paint — and drops the copies.

   What this file holds the pages to:

   - a tool page has exactly one inline script;
   - a category page has exactly one inline script (the plan said two; the
     codemod's own unit test, written in Task 1, says one, and so does the
     rule that tb-contrast is read at most once per page);
   - a root page has the theme script and, at most, one page script of its
     own;
   - no page reads tb-theme or tb-contrast more than once;
   - no page still has a script that an earlier script already runs, so the
     dedupe is a no-op everywhere.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");
const { pages, inlineScripts, dedupeInlineScripts } = require(path.join(
  ROOT,
  "tests",
  "build",
  "codemod-pages.js"
));

/* tools/<cat>/<id>.html is a tool page, tools/<cat>.html a category page,
   everything else a root page. */
function kindOf(rel) {
  const parts = rel.split("/");
  if (parts[0] === "tools" && parts.length === 3) return "tool";
  if (parts[0] === "tools" && parts.length === 2) return "category";
  return "root";
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function count(haystack, needle) {
  return haystack.split(needle).length - 1;
}

const LIST = pages();
const BY_KIND = { tool: [], category: [], root: [] };
for (const rel of LIST) BY_KIND[kindOf(rel)].push(rel);

test("the page set has the three kinds it is meant to have", () => {
  assert.ok(BY_KIND.tool.length >= 180, `tool pages: ${BY_KIND.tool.length}`);
  assert.ok(BY_KIND.category.length >= 12, `category pages: ${BY_KIND.category.length}`);
  assert.ok(BY_KIND.root.length >= 10, `root pages: ${BY_KIND.root.length}`);
});

test("every tool page has exactly one inline script", () => {
  const wrong = [];
  for (const rel of BY_KIND.tool) {
    const n = inlineScripts(read(rel)).length;
    if (n !== 1) wrong.push(`${rel}: ${n}`);
  }
  assert.deepStrictEqual(wrong, [], "tool pages with the wrong number of inline scripts");
});

test("every category page has exactly one inline script", () => {
  const wrong = [];
  for (const rel of BY_KIND.category) {
    const n = inlineScripts(read(rel)).length;
    if (n !== 1) wrong.push(`${rel}: ${n}`);
  }
  assert.deepStrictEqual(wrong, [], "category pages with the wrong number of inline scripts");
});

test("every root page has the theme script and at most one script of its own", () => {
  const wrong = [];
  for (const rel of BY_KIND.root) {
    const blocks = inlineScripts(read(rel));
    if (blocks.length < 1 || blocks.length > 2) wrong.push(`${rel}: ${blocks.length}`);
    /* The theme script is the one that reads the stored theme. */
    if (!blocks.some((b) => b.body.includes('getItem("tb-theme")'))) {
      wrong.push(`${rel}: no theme script`);
    }
    /* A page script of its own does not read the theme keys again. */
    const others = blocks.filter((b) => !b.body.includes('getItem("tb-theme")'));
    for (const b of others) {
      if (b.body.includes('getItem("tb-contrast")')) wrong.push(`${rel}: reads tb-contrast twice`);
    }
  }
  assert.deepStrictEqual(wrong, [], "root pages with the wrong scripts");
});

test("no page reads tb-theme or tb-contrast more than once", () => {
  const wrong = [];
  for (const rel of LIST) {
    const html = read(rel);
    if (count(html, 'getItem("tb-theme")') > 1) wrong.push(`${rel}: tb-theme read more than once`);
    if (count(html, 'getItem("tb-contrast")') > 1) wrong.push(`${rel}: tb-contrast read more than once`);
  }
  assert.deepStrictEqual(wrong, [], "pages reading a theme key more than once");
});

test("no page still has an inline script that an earlier one already runs", () => {
  const wrong = [];
  for (const rel of LIST) {
    const html = read(rel);
    if (dedupeInlineScripts(html) !== html) wrong.push(rel);
  }
  assert.deepStrictEqual(wrong, [], "pages with a duplicated inline script");
});
