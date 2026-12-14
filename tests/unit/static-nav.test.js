/* ==========================================================================
   DevstackIO Tools — Unit tests: one sibling nav, no dead static nav

   Every tool page used to ship two static blocks the shared chrome
   replaces: a breadcrumb and a "See also" list. Neither had any style —
   there is no .breadcrumb or .see-also rule in any stylesheet — and the
   toolkit draws its own breadcrumb and its own sibling nav (.tool-more)
   once the page boots. What was left on the page was a second, unstyled
   copy of the same navigation.

   This file holds the pages to one navigation:

   - no tool page carries the static breadcrumb or the static see-also;
   - the toolkit still draws the sibling nav, so removing the static copy
     leaves the reader with one nav, not none;
   - #tool-root is still there, on its own line, empty for the toolkit;
   - the .tp-crumb rules in tool.css are gone, since nothing ever used
     them.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");
const { pages, inlineScripts } = require(path.join(ROOT, "tests", "build", "codemod-pages.js"));

const TOOL_PAGES = pages().filter((rel) => /^tools\/[^/]+\/[^/]+\.html$/.test(rel));

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

test("the tool page set is the one the plan works on", () => {
  assert.ok(TOOL_PAGES.length >= 180, `tool pages: ${TOOL_PAGES.length}`);
});

test("no tool page carries the static breadcrumb", () => {
  const offenders = TOOL_PAGES.filter((rel) => /<nav\b[^>]*\bclass="breadcrumb"/.test(read(rel)));
  assert.deepStrictEqual(offenders, [], "tool pages with a static breadcrumb");
});

test("no tool page carries the static see-also section", () => {
  const offenders = TOOL_PAGES.filter((rel) => /<section\b[^>]*\bclass="see-also"/.test(read(rel)));
  assert.deepStrictEqual(offenders, [], "tool pages with a static see-also");
});

test("the toolkit still draws the sibling nav", () => {
  const toolkit = fs.readFileSync(path.join(ROOT, "assets", "js", "toolkit.js"), "utf8");
  assert.ok(toolkit.includes("tool-more"), "the toolkit's sibling nav is gone");
  assert.ok(
    toolkit.includes("tool-more-list"),
    "the toolkit's sibling nav has no list to put the chips in"
  );
});

test("every live tool page keeps an empty #tool-root on its own line", () => {
  const offenders = [];
  for (const rel of TOOL_PAGES) {
    const html = read(rel);
    /* The five formula pages are static articles: no data-tool, no
       #tool-root, nothing for the toolkit to fill. */
    if (!/data-tool="/.test(html)) continue;
    if (!/\n[ \t]*<div id="tool-root"><\/div>\n/.test(html)) offenders.push(rel);
  }
  assert.deepStrictEqual(offenders, [], "tool pages without #tool-root on its own line");
});

test("the static nav's classes are not used by any page", () => {
  const offenders = [];
  for (const rel of pages()) {
    const html = read(rel);
    if (/\bclass="[^"]*\bbreadcrumb\b/.test(html)) offenders.push(`${rel}: breadcrumb`);
    if (/\bclass="[^"]*\bsee-also\b/.test(html)) offenders.push(`${rel}: see-also`);
  }
  assert.deepStrictEqual(offenders, [], "pages still using the static nav classes");
});

test("tool.css has no rule for the breadcrumb that was never used", () => {
  const css = fs.readFileSync(path.join(ROOT, "assets", "css", "tool.css"), "utf8");
  assert.ok(!css.includes(".tp-crumb"), "the .tp-crumb rules are still there");
});

test("the pages still carry their own scripts after the static nav goes", () => {
  const offenders = [];
  for (const rel of TOOL_PAGES) {
    const html = read(rel);
    if (/data-tool="/.test(html) && !/assets\/js\/toolkit\.js/.test(html)) {
      offenders.push(`${rel}: toolkit.js`);
    }
    const blocks = inlineScripts(html);
    if (blocks.length !== 1) offenders.push(`${rel}: ${blocks.length} inline scripts`);
  }
  assert.deepStrictEqual(offenders, [], "tool pages that lost their scripts");
});
