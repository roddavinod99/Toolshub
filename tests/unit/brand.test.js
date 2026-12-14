/* ==========================================================================
   DevstackIO Tools — Unit tests: one brand, one locale
   Every hand-authored page names the site the same way: "DevstackIO Tools",
   capitalised, wherever it appears — title, share titles, descriptions,
   JSON-LD, prose and human-readable attributes — and every page declares
   lang="en-GB". The lowercase form survives only inside URLs, e-mail
   addresses, paths and code, which are not prose.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");
const { pages } = require(path.join(ROOT, "tests", "build", "codemod-pages.js"));

const BRAND = "DevstackIO Tools";
const LOWER = "devstackio tools";

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

/* The page with its script bodies, styles, preformatted text and code
   removed: what a reader, a crawler or a screen reader actually meets. */
function prose(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, "")
    .replace(/<code\b[^>]*>[\s\S]*?<\/code>/gi, "");
}

/* The brand in a text node or an attribute value, lowercase. */
function lowercaseBrand(html) {
  const found = [];
  const text = prose(html);
  for (const m of text.matchAll(/>([^<]*)</g)) {
    if (m[1].includes(LOWER)) found.push(`text: ${m[1].trim().slice(0, 80)}`);
  }
  for (const tag of text.matchAll(/<[a-zA-Z][^>]*>/g)) {
    for (const attr of tag[0].matchAll(/\s([a-zA-Z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const name = attr[1].toLowerCase();
      const value = attr[2] !== undefined ? attr[2] : attr[3];
      if (/^(href|src|srcset|action|formaction|poster|cite|data-|on)/.test(name)) continue;
      if (value.includes(LOWER)) found.push(`@${name}: ${value.slice(0, 80)}`);
    }
  }
  return found;
}

test("every page declares lang=\"en-GB\"", () => {
  const offenders = pages().filter((rel) => !/<html\b[^>]*\slang="en-GB"/.test(read(rel)));
  assert.deepStrictEqual(offenders, [], `pages without lang="en-GB": ${offenders.join(", ")}`);
});

test("every page's title carries the capitalised brand", () => {
  const offenders = [];
  for (const rel of pages()) {
    const m = /<title>([^<]*)<\/title>/.exec(read(rel));
    if (!m) {
      offenders.push(`${rel}: no <title>`);
      continue;
    }
    const title = m[1];
    const ok = rel === "index.html" ? title.startsWith(`${BRAND} — `) : title.endsWith(` — ${BRAND}`);
    if (!ok) offenders.push(`${rel}: ${title}`);
  }
  assert.deepStrictEqual(offenders, [], `titles without the brand in the right form: ${offenders.join("; ")}`);
});

test("og:title and twitter:title carry the same brand as the title", () => {
  const offenders = [];
  for (const rel of pages()) {
    const html = read(rel);
    for (const key of ["og:title", "twitter:title"]) {
      const re = new RegExp(`<meta\\b[^>]*\\b(?:property|name)="${key}"[^>]*\\bcontent="([^"]*)"`, "i");
      const m = re.exec(html);
      if (!m) {
        offenders.push(`${rel}: no ${key}`);
        continue;
      }
      if (!m[1].includes(BRAND) || m[1].includes(LOWER)) offenders.push(`${rel}: ${key} = ${m[1]}`);
    }
  }
  assert.deepStrictEqual(offenders, [], offenders.join("; "));
});

test("JSON-LD name and description never carry the lowercase brand", () => {
  const offenders = [];
  for (const rel of pages()) {
    for (const block of read(rel).matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
      let data;
      try {
        data = JSON.parse(block[1]);
      } catch (e) {
        offenders.push(`${rel}: JSON-LD does not parse (${e.message})`);
        continue;
      }
      const nodes = Array.isArray(data["@graph"]) ? data["@graph"] : [data];
      for (const node of nodes) {
        for (const key of ["name", "description"]) {
          const value = node && node[key];
          if (typeof value === "string" && value.includes(LOWER)) offenders.push(`${rel}: ${key} = ${value.slice(0, 80)}`);
          if (node && node.publisher && typeof node.publisher.name === "string" && node.publisher.name.includes(LOWER)) {
            offenders.push(`${rel}: publisher.name = ${node.publisher.name}`);
          }
        }
      }
    }
  }
  assert.deepStrictEqual(offenders, [], offenders.join("; "));
});

test("no lowercase brand in any text node or human-readable attribute", () => {
  const offenders = [];
  for (const rel of pages()) {
    for (const hit of lowercaseBrand(read(rel))) offenders.push(`${rel}: ${hit}`);
  }
  assert.deepStrictEqual(offenders, [], `lowercase brand survives:\n  ${offenders.join("\n  ")}`);
});

test("the brand is never glued into a longer word", () => {
  const offenders = [];
  for (const rel of pages()) {
    const html = read(rel);
    for (const m of html.matchAll(/[\w-]devstackio\s+tools|devstackio\s+tools[\w-]/gi)) {
      offenders.push(`${rel}: …${html.slice(Math.max(0, m.index - 20), m.index + 30).replace(/\s+/g, " ")}…`);
    }
  }
  assert.deepStrictEqual(offenders, [], offenders.join("\n"));
});
