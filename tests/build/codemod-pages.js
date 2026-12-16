/* ==========================================================================
   DevstackIO Tools — codemod-pages.js
   Rewrites the hand-authored HTML pages for the frontend-review plan. Every
   transform is a pure function of the page text and is idempotent, so a page
   can go through one twice and the second pass changes nothing.

   The default is a dry run: one line per page that would change, nothing
   written. Pass --write to apply.

     node tests/build/codemod-pages.js <transform> [kind] [--write]

   Transforms:
     dedupe-inline-scripts    one inline theme script per page
     remove-block breadcrumb  drop the static <nav class="breadcrumb">
     remove-block see-also    drop the static <section class="see-also">
     brand                    "DevstackIO Tools" everywhere a page says it: title, share
                              titles, descriptions, JSON-LD name/description, prose and
                              human-readable attributes; lang="en-GB"
     theme-color              <meta name="theme-color"> after the color-scheme meta
     social-image             one Open Graph and X large-image share card on every page
   ========================================================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");

/* ------------------------------------------------------------------ pages */

/* Every hand-authored page: the repo root, the category pages and the tool
   pages. Paths are relative to the repo root with forward slashes, sorted. */
function pages(root = ROOT) {
  const found = [];
  const isPage = (entry) => entry.isFile() && entry.name.endsWith(".html");
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (isPage(entry)) found.push(entry.name);
  }
  const toolsDir = path.join(root, "tools");
  if (fs.existsSync(toolsDir)) {
    for (const entry of fs.readdirSync(toolsDir, { withFileTypes: true })) {
      if (isPage(entry)) found.push(`tools/${entry.name}`);
      else if (entry.isDirectory()) {
        for (const page of fs.readdirSync(path.join(toolsDir, entry.name), { withFileTypes: true })) {
          if (isPage(page)) found.push(`tools/${entry.name}/${page.name}`);
        }
      }
    }
  }
  return found.sort();
}

/* --------------------------------------------------------- inline scripts */

const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const JS_TYPES = new Set([
  "",
  "module",
  "text/javascript",
  "application/javascript",
  "application/x-javascript",
  "text/ecmascript",
  "application/ecmascript",
]);

function attrValue(attrs, name) {
  const m = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(attrs);
  return m ? m[1] ?? m[2] ?? m[3] : null;
}

/* A block the browser runs as JavaScript: no src, and no type or a JavaScript
   type. A data block (application/json, application/ld+json) is never one. */
function isJavaScript(attrs) {
  if (/\bsrc\s*=/i.test(attrs)) return false;
  const type = attrValue(attrs, "type");
  return type === null || JS_TYPES.has(type.toLowerCase());
}

/* Every JavaScript block, with its position, so a caller can splice. */
function inlineScripts(html) {
  const blocks = [];
  for (const m of html.matchAll(SCRIPT_RE)) {
    if (!isJavaScript(m[1])) continue;
    blocks.push({
      start: m.index,
      end: m.index + m[0].length,
      open: m[0].slice(0, m[0].indexOf(">") + 1),
      attrs: m[1],
      body: m[2],
    });
  }
  return blocks;
}

/* ------------------------------------------------- dedupeInlineScripts */

/* What a block runs: comments and whitespace removed, and the try{ … }catch(…){}
   wrapper removed, because the wrapper is scaffolding and the statements inside
   are what matter. Block comments inside string literals would fool this; the
   pages have none. Line comments are not stripped on purpose — "//" also
   appears inside string literals, and a comparison that can be fooled by one
   is worse than none. */
function normaliseBody(body) {
  return body
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, "")
    .replace(/^try\{/, "")
    .replace(/\}catch\([^)]*\)\{\}$/, "");
}

/* Drop a JavaScript block when an earlier block already runs everything it
   runs. The first block always wins: the theme block sits before the
   stylesheet so the stored theme is applied before first paint, and the
   codemod never moves a later block up to take its place. A subset that comes
   first is therefore left alone (redundant, but harmless); the page-level test
   in inline-scripts.test.js is what catches it. */
function dedupeInlineScripts(html) {
  const blocks = inlineScripts(html);
  const bodies = blocks.map((b) => normaliseBody(b.body));
  const redundant = blocks.filter(
    (_, i) => bodies[i].length > 0 && bodies.slice(0, i).some((earlier) => earlier.includes(bodies[i]))
  );
  return removeRanges(html, redundant.map((b) => [b.start, b.end]));
}

/* Remove the [start, end) ranges, each with its whole line: the newline after
   it and, when the whole line goes, the indentation before it. A block that
   shares its line with what follows (</nav><div id="tool-root">) keeps that
   indentation for the survivor. With trailingBlank, one whitespace-only line
   after the block goes too, so a block that was followed by a blank line does
   not leave two. Ranges go from the end so earlier positions stay valid. */
function removeRanges(html, ranges, { trailingBlank = false } = {}) {
  let out = html;
  for (const [start, end] of [...ranges].sort((a, b) => b[0] - a[0])) {
    let e = end;
    while (e < out.length && (out[e] === " " || out[e] === "\t")) e++;
    let wholeLine = false;
    if (out[e] === "\r" && out[e + 1] === "\n") {
      e += 2;
      wholeLine = true;
    } else if (out[e] === "\n") {
      e++;
      wholeLine = true;
    }
    if (trailingBlank) {
      const nl = out.indexOf("\n", e);
      if (nl !== -1 && out.slice(e, nl).trim() === "") e = nl + 1;
    }
    let s = start;
    if (wholeLine) {
      while (s > 0 && (out[s - 1] === " " || out[s - 1] === "\t")) s--;
    }
    out = out.slice(0, s) + out.slice(e);
  }
  return out;
}

/* ------------------------------------------------------------ removeBlock */

const BLOCKS = {
  breadcrumb: { tag: "nav", cls: "breadcrumb" },
  "see-also": { tag: "section", cls: "see-also" },
};

/* The static block the shared chrome replaces (plan D3, D4). Anchored on the
   exact class token, so breadcrumb-list and see-also-list are never matched. */
function removeBlock(html, kind) {
  const spec = BLOCKS[kind];
  if (!spec) {
    throw new Error(`removeBlock: unknown block "${kind}" (known: ${Object.keys(BLOCKS).join(", ")})`);
  }
  const re = new RegExp(`<${spec.tag}\\b[^>]*\\sclass="${spec.cls}"[^>]*>[\\s\\S]*?<\\/${spec.tag}>`, "g");
  const ranges = Array.from(html.matchAll(re), (m) => [m.index, m.index + m[0].length]);
  return removeRanges(html, ranges, { trailingBlank: true });
}

/* ------------------------------------------------------------------ brand */

const BRAND_LOWER = "devstackio tools";
const BRAND = "DevstackIO Tools";
/* Whole words only: "devstackio toolsmith" and "mydevstackio tools" are not
   the brand, and neither is the path /devstackio/tools. Case-insensitive so
   any stray casing is normalised to BRAND. */
const BRAND_RE = /(?<![\w-])devstackio tools(?![\w-])/gi;
const capitalise = (s) => s.replace(BRAND_RE, BRAND);

/* Elements whose text is never prose: code, preformatted text, styles and
   scripts. JSON-LD is handled separately, by key. */
const OPAQUE = new Set(["script", "style", "pre", "code", "textarea", "kbd", "samp", "var"]);

/* Attributes that carry a URL, a path or a machine value. Everything else
   that holds text (alt, title, aria-label, content, placeholder, …) is prose
   to a reader or a screen reader and is capitalised. */
const URL_ATTRS = new Set([
  "href", "src", "srcset", "action", "formaction", "poster", "data", "cite",
  "background", "longdesc", "usemap", "manifest", "ping", "icon", "srcdoc",
  "itemid", "itemtype", "xmlns", "profile", "archive", "codebase", "classid",
]);

function isUrlAttr(name) {
  return URL_ATTRS.has(name) || name.startsWith("data-") || name.startsWith("on");
}

/* Capitalise the brand in a tag's human-readable attributes. */
function capitaliseAttrs(tag) {
  return tag.replace(
    /(\s)([a-zA-Z-]+)(\s*=\s*)("([^"]*)"|'([^']*)')/g,
    (m, sp, name, eq, quoted, dq, sq) => {
      if (isUrlAttr(name.toLowerCase())) return m;
      const q = quoted[0];
      const value = dq !== undefined ? dq : sq;
      return sp + name + eq + q + capitalise(value) + q;
    }
  );
}

/* Capitalise the brand in text nodes and attributes of a body fragment,
   skipping opaque elements and their content. */
function capitaliseMarkup(html) {
  let out = "";
  let i = 0;
  const lower = html.toLowerCase();
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt === -1) {
      out += capitalise(html.slice(i));
      break;
    }
    out += capitalise(html.slice(i, lt));
    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4);
      const stop = end === -1 ? html.length : end + 3;
      out += html.slice(lt, stop);
      i = stop;
      continue;
    }
    const gt = html.indexOf(">", lt + 1);
    if (gt === -1) {
      out += html.slice(lt);
      break;
    }
    const tag = html.slice(lt, gt + 1);
    const name = /^<\/?\s*([a-zA-Z][a-zA-Z0-9-]*)/.exec(tag);
    const tagName = name ? name[1].toLowerCase() : "";
    const closing = tag[1] === "/";
    out += closing || tag.endsWith("/>") || !OPAQUE.has(tagName) ? capitaliseAttrs(tag) : tag;
    i = gt + 1;
    if (!closing && OPAQUE.has(tagName) && !tag.endsWith("/>")) {
      const closeRe = new RegExp(`</${tagName}\\s*>`, "i");
      const m = closeRe.exec(lower.slice(i));
      const stop = m ? i + m.index + m[0].length : html.length;
      out += html.slice(i, stop);
      i = stop;
    }
  }
  return out;
}

/* One brand everywhere (owner ruling, Task 4): the title, the share titles,
   every description, the JSON-LD name and description, and every visible
   sentence or human-readable attribute. URLs, e-mail addresses, paths, code
   and script bodies are never touched; og:site_name is already correct. */
function brand(html) {
  let out = html;
  out = out.replace(/(<title\b[^>]*>)([^<]*)(<\/title>)/gi, (m, open, text, close) => open + capitalise(text) + close);
  out = out.replace(
    /(<script\b[^>]*type=(["'])application\/ld\+json\2[^>]*>)([\s\S]*?)(<\/script>)/gi,
    (m, open, q, body, close) =>
      open +
      body.replace(/("(?:name|description)"\s*:\s*")((?:[^"\\]|\\.)*)(")/g, (mm, a, value, b) => a + capitalise(value) + b) +
      close
  );
  /* The head and body are walked as markup: meta descriptions and alt text
     are attributes, prose is text nodes. The ld+json blocks above are already
     capitalised by key, and the walker leaves every script body alone. */
  out = capitaliseMarkup(out);
  out = out.replace(/(<html\b[^>]*?\s)lang="en"(?=[\s/>])/, '$1lang="en-GB"');
  return out;
}

/* ------------------------------------------------------------- themeColor */

const THEME_COLOR_TAG = '<meta name="theme-color" content="#111111">';

/* The browser chrome's colour. Dark is the default theme, so the dark panel
   colour is the default here; site.js keeps it in step with the toggle. */
function themeColor(html) {
  if (/\bname=(["'])theme-color\1/i.test(html)) return html;
  const nl = html.includes("\r\n") ? "\r\n" : "\n";
  const re = /^([ \t]*)<meta\b[^>]*\bname=(["'])color-scheme\2[^>]*>/im;
  return html.replace(re, (m, indent) => `${m}${nl}${indent}${THEME_COLOR_TAG}`);
}

/* ----------------------------------------------------------- socialImage */

const SOCIAL_IMAGE = "https://www.devstackio.com/assets/img/og-card.png";
const SOCIAL_IMAGE_ALT =
  "DevstackIO Tools — free online calculators and utility tools";

/* One share card shared by every page. Existing image/card tags are removed
   and reinserted in a fixed place, so a second run produces identical HTML. */
function socialImage(html) {
  const nl = html.includes("\r\n") ? "\r\n" : "\n";
  const lines = html.split(nl);

  const isMeta = (line, test) => test.test(line);
  const ogImageRe = /^\s*<meta\b[^>]*\bproperty="og:image(?::(?:width|height|alt))?"[^>]*>\s*$/i;
  const twCardRe = /^\s*<meta\b[^>]*\bname="twitter:card"[^>]*>\s*$/i;
  const twImageRe = /^\s*<meta\b[^>]*\bname="twitter:image(?::alt)?"[^>]*>\s*$/i;

  let result = lines.filter(
    (line) =>
      !isMeta(line, ogImageRe) &&
      !isMeta(line, twCardRe) &&
      !isMeta(line, twImageRe)
  );

  const findLine = (tests) => {
    for (const test of tests) {
      const index = result.findIndex((line) => test.test(line));
      if (index !== -1) return index;
    }
    return -1;
  };
  const indentOf = (index) => {
    const m = /^([ \t]*)/.exec(result[index]);
    return m ? m[1] : "";
  };
  const insertAfter = (anchorIndex, block, fallbackBeforeClose = true) => {
    if (anchorIndex !== -1) {
      const indent = indentOf(anchorIndex);
      result.splice(anchorIndex + 1, 0, ...block.map((line) => indent + line));
      return;
    }
    const close = result.findIndex((line) => /^\s*<\/head>\s*$/i.test(line));
    if (close !== -1 || fallbackBeforeClose) {
      result.splice(close === -1 ? result.length : close, 0, ...block);
    }
  };

  const ogAnchor = findLine([
    /^\s*<meta\b[^>]*\bproperty="og:locale"[^>]*>\s*$/i,
    /^\s*<meta\b[^>]*\bproperty="og:site_name"[^>]*>\s*$/i,
    /^\s*<meta\b[^>]*\bproperty="og:url"[^>]*>\s*$/i
  ]);
  insertAfter(ogAnchor, [
    `<meta property="og:image" content="${SOCIAL_IMAGE}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${SOCIAL_IMAGE_ALT}">`,
    '<meta name="twitter:card" content="summary_large_image">'
  ]);

  const twAnchor = findLine([
    /^\s*<meta\b[^>]*\bname="twitter:description"[^>]*>\s*$/i,
    /^\s*<meta\b[^>]*\bname="twitter:title"[^>]*>\s*$/i,
    /^\s*<meta\b[^>]*\bname="twitter:card"[^>]*>\s*$/i
  ]);
  insertAfter(twAnchor, [
    `<meta name="twitter:image" content="${SOCIAL_IMAGE}">`,
    `<meta name="twitter:image:alt" content="${SOCIAL_IMAGE_ALT}">`
  ]);

  return result.join(nl);
}

/* ------------------------------------------------------------ transforms */

const transforms = {
  "dedupe-inline-scripts": dedupeInlineScripts,
  "remove-block:breadcrumb": (html) => removeBlock(html, "breadcrumb"),
  "remove-block:see-also": (html) => removeBlock(html, "see-also"),
  brand,
  "theme-color": themeColor,
  "social-image": socialImage,
};

function resolveTransform(name, kind) {
  if (!name) return null;
  const key = name === "remove-block" ? (kind ? `${name}:${kind}` : null) : name;
  return key && Object.prototype.hasOwnProperty.call(transforms, key) ? transforms[key] : null;
}

module.exports = {
  pages,
  inlineScripts,
  normaliseBody,
  dedupeInlineScripts,
  removeBlock,
  brand,
  themeColor,
  socialImage,
  transforms,
  resolveTransform,
};

/* ------------------------------------------------------------------- CLI */

const USAGE = [
  "usage: node tests/build/codemod-pages.js <transform> [kind] [--write]",
  `transforms: ${Object.keys(transforms).join(", ")}`,
  "  remove-block needs a kind: breadcrumb or see-also",
  "  dry run by default; --write rewrites the pages",
].join("\n");

/* Lines removed from and added to a page, as a multiset difference. */
function changedLines(before, after) {
  const a = before.split("\n");
  const b = after.split("\n");
  const left = new Map();
  for (const line of b) left.set(line, (left.get(line) || 0) + 1);
  let removed = 0;
  for (const line of a) {
    const n = left.get(line) || 0;
    if (n > 0) left.set(line, n - 1);
    else removed++;
  }
  return { removed, added: b.length - (a.length - removed) };
}

function main(argv) {
  const write = argv.includes("--write");
  const positional = argv.filter((a) => !a.startsWith("--"));
  const unknownFlags = argv.filter((a) => a.startsWith("--") && a !== "--write");
  const [name, kind] = positional;
  const fn = resolveTransform(name, kind);
  if (!fn || unknownFlags.length || positional.length > 2) {
    console.error(USAGE);
    if (name && !fn) console.error(`unknown transform: ${name}${kind ? " " + kind : ""}`);
    process.exit(1);
  }
  const list = pages();
  let changed = 0;
  for (const rel of list) {
    const abs = path.join(ROOT, rel);
    const before = fs.readFileSync(abs, "utf8");
    const after = fn(before);
    if (after === before) continue;
    changed++;
    const { removed, added } = changedLines(before, after);
    console.log(`${rel}  -${removed} +${added}`);
    if (write) fs.writeFileSync(abs, after, "utf8");
  }
  const label = kind ? `${name} ${kind}` : name;
  console.log(
    `${label}: ${changed} of ${list.length} pages ${write ? "rewritten" : "would change (dry run; pass --write to apply)"}`
  );
}

if (require.main === module) main(process.argv.slice(2));
