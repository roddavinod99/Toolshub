/* ==========================================================================
   DevstackIO Tools — Unit tests: SEO copy limits flagged by the crawl

   Two metadata strings exceeded the search-result limits in the Screaming
   Frog report. These assertions keep the trimmed versions inside the limits
   without changing the legal page's visible heading.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("the homepage meta description fits within 155 characters", () => {
  const html = read("index.html");
  const content = /<meta name="description" content="([^"]+)"/.exec(html);
  assert.ok(content, "homepage has no meta description");
  assert.ok(content[1].length <= 155, `description is ${content[1].length} characters`);
  for (const tag of ['<meta property="og:description"', '<meta name="twitter:description"']) {
    assert.ok(html.includes(tag + ` content="${content[1]}">`), `${tag} should match the description`);
  }
});

test("the do-not-sell title fits within 60 characters and keeps its meaning", () => {
  const html = read("do-not-sell.html");
  const title = /<title>([^<]+)<\/title>/.exec(html);
  assert.ok(title, "page has no title");
  assert.ok(title[1].length <= 60, `title is ${title[1].length} characters`);
  assert.match(title[1], /Do Not Sell/i);
  assert.ok(html.includes(`<meta property="og:title" content="${title[1]}">`));
  assert.ok(html.includes(`<meta name="twitter:title" content="${title[1]}">`));
  assert.match(html, /<h1[^>]*>Do Not Sell or Share My Personal Information<\/h1>/);
});
