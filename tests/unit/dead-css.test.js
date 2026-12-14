/* ==========================================================================
   DevstackIO Tools — Unit tests: dead CSS and the blog code nothing renders

   The site never had a blog. The stylesheets and the site script still
   carried a blog's worth of features — an article hero, a social share
   toggle, a reading-progress bar, related posts, an author card, a
   newsletter form, a table of contents — and not one page rendered any
   of them. The homepage closing note was declared twice: a three-column
   rule, then a four-column rule after it, and the same h3/p pair twice.

   This file holds the cleanup in place:

   - home.css declares the closing note once, on four columns, with one
     h3 and p pair;
   - page.css carries none of the blog selectors, inside a media query
     or outside one;
   - site.js wires neither the share toggle nor the progress bar;
   - no page and no other script refers to any of it either.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

/* Every file under a directory, recursively. */
function filesIn(dir, ext, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) filesIn(p, ext, out);
    else if (entry.name.endsWith(ext)) out.push(p);
  }
  return out;
}

/* Remove every @media block, brace by brace, so a rule can be counted
   once: what is left is the cascade that applies at every width. */
function stripMedia(css) {
  let out = "";
  let i = 0;
  while (i < css.length) {
    const at = css.indexOf("@media", i);
    if (at === -1) {
      out += css.slice(i);
      break;
    }
    out += css.slice(i, at);
    const brace = css.indexOf("{", at);
    if (brace === -1) {
      out += css.slice(at);
      break;
    }
    let depth = 0;
    let j = brace;
    for (; j < css.length; j++) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    i = j + 1;
  }
  return out;
}

function count(haystack, needle) {
  return haystack.split(needle).length - 1;
}

/* The blog features that no page renders. Each is a class or a selector
   that only ever appeared in the blog CSS. */
const BLOG_SELECTORS = [
  "reading-time",
  "article-hero",
  "hero-badge",
  "hero-dek",
  "article-share",
  "share-toggle",
  "share-list",
  "share-item",
  "share-link",
  "reading-progress",
  "reading-progress-bar",
  "related-posts",
  "related-heading",
  "related-list",
  "related-item",
  "author-bio",
  "author-heading",
  "author-content",
  "author-avatar",
  "author-info",
  "author-link",
  "newsletter-form",
  "toc-title",
  "toc-list",
  "toc-l1",
  "toc-sublist",
  "toc-l2"
];

/* Selectors that are not classes but belong to the same dead features. */
const BLOG_COMPOUND = ["nav.toc", "article#main-content.page-body.prose"];

test("home.css declares the closing note once", () => {
  const css = read("assets/css/home.css");
  const base = stripMedia(css);
  assert.strictEqual(count(base, ".note {"), 1, "the .note rule is declared more than once");
  assert.strictEqual(count(base, ".note div h3 {"), 1, "the .note h3 rule is declared more than once");
  assert.strictEqual(count(base, ".note div p {"), 1, "the .note p rule is declared more than once");
});

test("the one closing-note rule is the four-column one", () => {
  const css = stripMedia(read("assets/css/home.css"));
  const rule = css.match(/\.note \{[^}]*\}/);
  assert.ok(rule, "no .note rule");
  assert.match(rule[0], /grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)/);
  assert.ok(!/repeat\(3,/.test(rule[0]), "the note is still declared three columns wide");
});

test("the closing note keeps its own padding, border and gap", () => {
  const css = stripMedia(read("assets/css/home.css"));
  const rule = css.match(/\.note \{[^}]*\}/);
  assert.ok(rule, "no .note rule");
  assert.match(rule[0], /border-top:\s*var\(--hairline\)/);
  assert.match(rule[0], /padding-block:\s*clamp\(/);
  assert.match(rule[0], /display:\s*grid/);
  assert.match(rule[0], /gap:\s*32px/);
});

test("page.css carries none of the blog selectors", () => {
  const css = read("assets/css/page.css");
  const found = [];
  for (const sel of BLOG_SELECTORS) {
    if (new RegExp("\\." + sel + "\\b").test(css)) found.push(sel);
  }
  for (const sel of BLOG_COMPOUND) {
    if (css.includes(sel)) found.push(sel);
  }
  assert.deepStrictEqual(found, [], "page.css still carries blog selectors");
});

test("site.js wires neither the share toggle nor the progress bar", () => {
  const js = read("assets/js/site.js");
  for (const s of ["share-toggle", "share-list", "reading-progress", "wireShare", "wireProgress"]) {
    assert.ok(!js.includes(s), "site.js still has " + s);
  }
});

test("no page and no other script refers to the blog features", () => {
  const pattern = /share-toggle|article-hero|reading-progress|related-posts|author-bio|newsletter-form/;
  const offenders = [];

  for (const file of filesIn(ROOT, ".html")) {
    if (file.includes(path.join("node_modules", "")) || file.includes(path.join("dist", ""))) continue;
    if (pattern.test(fs.readFileSync(file, "utf8"))) offenders.push(path.relative(ROOT, file));
  }
  for (const file of filesIn(path.join(ROOT, "assets", "js"), ".js")) {
    if (pattern.test(fs.readFileSync(file, "utf8"))) offenders.push(path.relative(ROOT, file));
  }
  assert.deepStrictEqual(offenders, [], "files still referring to the blog features");
});

test("the pages that consume page.css still load their own stylesheet", () => {
  const offenders = [];
  for (const rel of ["about.html", "privacy.html", "terms.html", "contact.html", "cookies.html"]) {
    const html = read(rel);
    if (!/assets\/css\/page\.css/.test(html)) offenders.push(rel);
  }
  assert.deepStrictEqual(offenders, [], "pages that lost the page stylesheet");
});
