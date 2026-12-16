/* ==========================================================================
   DevstackIO Tools — Unit tests: page codemod
   tests/build/codemod-pages.js rewrites the hand-authored HTML pages for the
   frontend-review plan: one inline theme script per page, one brand and one
   locale, no dead static nav, a theme-color meta. Every transform is held to
   the shapes the real pages have (the fixtures below are copied from them)
   and to idempotence: a transform run on its own output changes nothing.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..", "..");
const CODEMOD = path.join(ROOT, "tests", "build", "codemod-pages.js");
const {
  pages,
  inlineScripts,
  dedupeInlineScripts,
  removeBlock,
  brand,
  themeColor,
  socialImage,
  transforms,
} = require(CODEMOD);

/* --------------------------------------------------------------- fixtures */

/* The two inline blocks every tool page carries, copied from
   tools/text/json-fmt.html with the comments shortened. The second block
   re-applies the contrast the first block already applied. It is wrapped in
   its own try/catch, so it is not a literal substring of the first. */
const THEME_BLOCK = [
  "<script>",
  "  /* Dark is the default on every device. */",
  "  try {",
  '    var t = localStorage.getItem("tb-theme");',
  '    if (t === "light" || t === "dark")',
  '      document.documentElement.setAttribute("data-theme", t);',
  '    var c = localStorage.getItem("tb-contrast");',
  '    if (c === "high" || c === "normal")',
  '      document.documentElement.setAttribute("data-contrast", c);',
  "  } catch (e) {}",
  "</script>",
].join("\n");

const CONTRAST_BLOCK = [
  "<script>",
  "  /* High contrast is a state, not a third theme. */",
  "  try {",
  '    var c = localStorage.getItem("tb-contrast");',
  '    if (c === "high" || c === "normal")',
  '      document.documentElement.setAttribute("data-contrast", c);',
  "  } catch (e) {}",
  "</script>",
].join("\n");

const JS_CLASS_BLOCK = '<script>document.documentElement.classList.add("js");</script>';
const LD_JSON = '<script type="application/ld+json">{"name":"devstackio tools"}</script>';
const SRC = '<script src="../../assets/js/toolkit.js" defer></script>';

function head(...lines) {
  return [
    "<!doctype html>",
    '<html lang="en" data-theme="dark">',
    "<head>",
    ...lines,
    "</head>",
    "<body></body>",
    "</html>",
    "",
  ].join("\n");
}

function count(haystack, needle) {
  return haystack.split(needle).length - 1;
}

/* ---------------------------------------------------- dedupeInlineScripts */

test("dedupe: a tool page's contrast block is dropped — the theme block already applies it", () => {
  const out = dedupeInlineScripts(head(THEME_BLOCK, CONTRAST_BLOCK));
  assert.strictEqual(inlineScripts(out).length, 1);
  assert.ok(out.includes('getItem("tb-theme")'), "the theme block is the one kept");
  assert.ok(!out.includes("High contrast is a state"), "the contrast block is gone");
});

test("dedupe: a category page's [theme, contrast, theme, contrast] collapses to one theme block", () => {
  const out = dedupeInlineScripts(head(THEME_BLOCK, CONTRAST_BLOCK, THEME_BLOCK, CONTRAST_BLOCK));
  assert.strictEqual(inlineScripts(out).length, 1);
  assert.strictEqual(count(out, 'getItem("tb-contrast")'), 1);
  assert.strictEqual(count(out, 'getItem("tb-theme")'), 1);
});

test("dedupe: exact duplicates collapse to the first", () => {
  const out = dedupeInlineScripts(head(JS_CLASS_BLOCK, JS_CLASS_BLOCK));
  assert.strictEqual(inlineScripts(out).length, 1);
});

test("dedupe: two different scripts are both kept", () => {
  const out = dedupeInlineScripts(head(THEME_BLOCK, JS_CLASS_BLOCK));
  assert.strictEqual(inlineScripts(out).length, 2);
});

test("dedupe: a script that reads the same key but does something else is not a subset", () => {
  const other = '<script>try { var c = localStorage.getItem("tb-contrast"); window.__c = c; } catch (e) {}</script>';
  const out = dedupeInlineScripts(head(THEME_BLOCK, other));
  assert.strictEqual(inlineScripts(out).length, 2);
});

test("dedupe: the rule keeps the first block — a subset that comes before its superset is left alone", () => {
  // The theme block's position before first paint is load-bearing; the codemod
  // never moves a later block up, so a subset that comes first stays.
  const out = dedupeInlineScripts(head(CONTRAST_BLOCK, THEME_BLOCK));
  assert.strictEqual(inlineScripts(out).length, 2);
});

test("dedupe: ld+json and src blocks are never touched, even when identical", () => {
  const out = dedupeInlineScripts(head(LD_JSON, THEME_BLOCK, SRC, LD_JSON, CONTRAST_BLOCK));
  assert.strictEqual(inlineScripts(out).length, 1, "one JavaScript block left");
  assert.strictEqual(count(out, "application/ld+json"), 2, "both ld+json blocks kept");
  assert.strictEqual(count(out, "toolkit.js"), 1, "the src block kept");
});

test("dedupe: a non-JavaScript type is never touched", () => {
  const json = '<script type="application/json">{"a":1}</script>';
  const out = dedupeInlineScripts(head(json, json));
  assert.strictEqual(count(out, "application/json"), 2);
});

test("dedupe: a comment-only or empty block is left alone", () => {
  const out = dedupeInlineScripts(head("<script>/* nothing to run */</script>", THEME_BLOCK));
  assert.strictEqual(inlineScripts(out).length, 2);
});

test("dedupe: dropping a block removes its line, not a blank line", () => {
  const out = dedupeInlineScripts(head(THEME_BLOCK, CONTRAST_BLOCK));
  assert.ok(!/\n[ \t]*\n[ \t]*<\/head>/.test(out), "no stray blank line before </head>");
});

test("dedupe: idempotent", () => {
  const inputs = [
    head(THEME_BLOCK, CONTRAST_BLOCK),
    head(THEME_BLOCK, CONTRAST_BLOCK, THEME_BLOCK, CONTRAST_BLOCK),
    head(THEME_BLOCK, JS_CLASS_BLOCK),
  ];
  for (const html of inputs) {
    const once = dedupeInlineScripts(html);
    assert.strictEqual(dedupeInlineScripts(once), once);
  }
});

/* ------------------------------------------------------------- removeBlock */

const BREADCRUMB_SAME_LINE = [
  "  </header>",
  "  ",
  '  <nav class="breadcrumb" aria-label="Breadcrumb">',
  '    <ol class="breadcrumb-list">',
  '      <li class="breadcrumb-item"><a href="../../index.html">Home</a></li>',
  '      <li class="breadcrumb-item" aria-current="page">JSON Formatter</li>',
  "    </ol>",
  '  </nav><div id="tool-root"></div>',
  '  <section class="see-also" aria-labelledby="see-also-heading">',
  '    <h2 id="see-also-heading">See also</h2>',
  '    <ul class="see-also-list">',
  '<li><a href="word-count.html">Word Counter</a></li>',
  "    </ul>",
  "  </section>",
  "</main>",
].join("\n");

test("removeBlock breadcrumb: removes the nav and leaves #tool-root on its own line", () => {
  const out = removeBlock(BREADCRUMB_SAME_LINE, "breadcrumb");
  assert.ok(!out.includes('class="breadcrumb"'));
  assert.ok(
    out.includes('\n  <div id="tool-root"></div>\n'),
    "tool-root kept, with its indentation, on its own line"
  );
  assert.ok(out.includes('class="see-also"'), "the section is untouched");
});

test("removeBlock breadcrumb: a nav followed by a blank line leaves no double blank line", () => {
  const html = [
    "  </header>",
    "",
    '  <nav class="breadcrumb" aria-label="Breadcrumb">',
    "    <ol></ol>",
    "  </nav>",
    "",
    '  <div class="wb">',
    "</main>",
  ].join("\n");
  const out = removeBlock(html, "breadcrumb");
  assert.strictEqual(out, ["  </header>", "", '  <div class="wb">', "</main>"].join("\n"));
});

test("removeBlock see-also: removes the section up to </main>", () => {
  const out = removeBlock(BREADCRUMB_SAME_LINE, "see-also");
  assert.ok(!out.includes('class="see-also"'));
  assert.ok(out.includes('<div id="tool-root"></div>\n</main>'), "</main> follows tool-root directly");
});

test("removeBlock: other navs and lists are left alone", () => {
  const html =
    '<nav class="tb-nav"><a href="/">Home</a></nav>\n' +
    '<ol class="breadcrumb-list"><li>x</li></ol>\n' +
    '<ul class="see-also-list"><li>y</li></ul>';
  assert.strictEqual(removeBlock(html, "breadcrumb"), html);
  assert.strictEqual(removeBlock(html, "see-also"), html);
});

test("removeBlock: only the exact class token matches", () => {
  const html = '<nav class="breadcrumb-list">x</nav>\n<section class="see-also-list">y</section>';
  assert.strictEqual(removeBlock(html, "breadcrumb"), html);
  assert.strictEqual(removeBlock(html, "see-also"), html);
});

test("removeBlock: an unknown kind throws", () => {
  assert.throws(() => removeBlock("<nav></nav>", "footer"), /unknown block/i);
});

test("removeBlock: idempotent", () => {
  for (const kind of ["breadcrumb", "see-also"]) {
    const once = removeBlock(BREADCRUMB_SAME_LINE, kind);
    assert.strictEqual(removeBlock(once, kind), once);
  }
});

/* ------------------------------------------------------------------- brand */

const BRAND_PAGE = [
  "<!doctype html>",
  '<html lang="en" data-theme="dark">',
  "<head>",
  "<title>About — devstackio tools</title>",
  '<meta name="description" content="The page you requested is not on the devstackio tools bench.">',
  '<link rel="canonical" href="https://www.devstackio.com/about.html">',
  '<meta property="og:title" content="About — devstackio tools">',
  '<meta property="og:site_name" content="DevstackIO Tools">',
  '<meta name="twitter:title" content="About — devstackio tools">',
  '<script type="application/ld+json">',
  "{",
  '  "@context": "https://schema.org",',
  '  "name": "About — devstackio tools",',
  '  "description": "The page you requested is not on the devstackio tools bench.",',
  '  "publisher": { "@type": "Organization", "name": "devstackio tools", "url": "https://www.devstackio.com/", "email": "contact@devstackio.com" }',
  "}",
  "</script>",
  "</head>",
  "<body><h1>About devstackio tools</h1></body>",
  "</html>",
  "",
].join("\n");

test("brand: the title, og:title and twitter:title carry the capitalised brand", () => {
  const out = brand(BRAND_PAGE);
  assert.ok(out.includes("<title>About — DevstackIO Tools</title>"));
  assert.ok(out.includes('<meta property="og:title" content="About — DevstackIO Tools">'));
  assert.ok(out.includes('<meta name="twitter:title" content="About — DevstackIO Tools">'));
});

test("brand: the home page's brand-first title is capitalised too", () => {
  const html = "<title>devstackio tools — free online calculators and utility tools</title>";
  assert.strictEqual(
    brand(html),
    "<title>DevstackIO Tools — free online calculators and utility tools</title>"
  );
});

test("brand: JSON-LD name values are capitalised, with or without a page prefix or a space after the colon", () => {
  const out = brand(BRAND_PAGE);
  assert.ok(out.includes('"name": "About — DevstackIO Tools"'));
  assert.ok(out.includes('"name": "DevstackIO Tools"'));
  assert.ok(!out.includes('"name": "devstackio tools"'));
  const tight = brand('<script type="application/ld+json">{"name":"devstackio tools"}</script>');
  assert.ok(tight.includes('"name":"DevstackIO Tools"'));
});

test("brand: meta, og/twitter and JSON-LD descriptions are capitalised too", () => {
  const out = brand(BRAND_PAGE);
  assert.ok(
    out.includes('content="The page you requested is not on the DevstackIO Tools bench."'),
    "meta description still lowercase"
  );
  assert.ok(
    out.includes('"description": "The page you requested is not on the DevstackIO Tools bench."'),
    "JSON-LD description still lowercase"
  );
  assert.ok(!/devstackio tools/.test(out.split("<body>")[0]), "a lowercase brand survives in the head");
});

test("brand: visible body prose is capitalised — one brand everywhere", () => {
  const out = brand(BRAND_PAGE);
  assert.ok(out.includes("<h1>About DevstackIO Tools</h1>"), "body prose still lowercase");
  assert.ok(!out.includes("devstackio tools"), "a lowercase brand survives somewhere on the page");
});

test("brand: the already-correct site name is not touched", () => {
  const out = brand(BRAND_PAGE);
  assert.ok(out.includes('<meta property="og:site_name" content="DevstackIO Tools">'));
  assert.strictEqual(count(out, 'og:site_name'), 1);
});

test("brand: prose in every element, and human-readable attributes, are capitalised", () => {
  const html = [
    "<body>",
    '  <p>What devstackio tools does with data.</p>',
    '  <li>By using devstackio tools you agree.</li>',
    '  <h2>How devstackio tools is funded</h2>',
    '  <img alt="devstackio tools logo" src="/logo.svg">',
    '  <button aria-label="About devstackio tools" title="devstackio tools">x</button>',
    '  <a href="/about.html" title="About devstackio tools">About</a>',
    "</body>",
  ].join("\n");
  const out = brand(html);
  assert.ok(!out.includes("devstackio tools"), "a lowercase brand survives");
  assert.strictEqual(count(out, "DevstackIO Tools"), 7, "seven capitalised: p, li, h2, alt, aria-label, title×2");
  assert.ok(out.includes('src="/logo.svg"'), "src untouched");
  assert.ok(out.includes('href="/about.html"'), "href untouched");
});

test("brand: URLs, e-mail addresses, paths and code are never touched", () => {
  const html = [
    "<body>",
    '  <a href="https://www.devstackio.com/devstackio-tools">x</a>',
    '  <a href="mailto:contact@devstackio.com">contact@devstackio.com</a>',
    '  <code>https://github.com/devstackio/tools</code>',
    '  <pre>git clone https://github.com/devstackio/tools.git</pre>',
    '  <p>See /tools/devstackio-tools/index.html</p>',
    "</body>",
  ].join("\n");
  assert.strictEqual(brand(html), html);
});

test("brand: script bodies other than JSON-LD are left alone", () => {
  const html = '<script>var brand = "devstackio tools";</script>';
  assert.strictEqual(brand(html), html);
});

test("brand: a word that merely contains the brand is not split", () => {
  const html = "<p>mydevstackio toolsmith and devstackio toolset</p>";
  assert.strictEqual(brand(html), html);
});

test("brand: URLs and e-mail addresses are untouched", () => {
  const out = brand(BRAND_PAGE);
  assert.ok(out.includes('href="https://www.devstackio.com/about.html"'));
  assert.ok(out.includes('"url": "https://www.devstackio.com/"'));
  assert.ok(out.includes('"email": "contact@devstackio.com"'));
});

test("brand: lang becomes en-GB only where it is exactly en", () => {
  assert.ok(brand(BRAND_PAGE).includes('<html lang="en-GB" data-theme="dark">'));
  assert.strictEqual(brand('<html lang="en-GB">'), '<html lang="en-GB">');
  assert.strictEqual(brand('<html lang="es">'), '<html lang="es">');
  assert.strictEqual(brand('<html lang="en">'), '<html lang="en-GB">');
});

test("brand: idempotent", () => {
  const once = brand(BRAND_PAGE);
  assert.strictEqual(brand(once), once);
});

/* ------------------------------------------------------------- themeColor */

test("themeColor: inserts the meta after color-scheme with the same indentation", () => {
  const html = [
    "<head>",
    '  <meta name="color-scheme" content="dark light">',
    '  <link rel="canonical" href="/">',
    "</head>",
  ].join("\n");
  const out = themeColor(html);
  assert.ok(
    out.includes(
      '  <meta name="color-scheme" content="dark light">\n' +
        '  <meta name="theme-color" content="#111111">\n' +
        "  <link"
    )
  );
});

test("themeColor: idempotent — a page that already has the meta is unchanged", () => {
  const html = "<head>\n" + '  <meta name="color-scheme" content="dark light">\n' + "</head>";
  const once = themeColor(html);
  assert.strictEqual(themeColor(once), once);
  assert.strictEqual(count(once, 'name="theme-color"'), 1);
});

test("themeColor: a page without a color-scheme meta is left alone", () => {
  const html = "<head>\n" + '  <meta charset="utf-8">\n' + "</head>";
  assert.strictEqual(themeColor(html), html);
});

/* ------------------------------------------------------------------ pages */

test("pages: every hand-authored HTML page, and nothing else", () => {
  const list = pages();
  assert.ok(list.length >= 200, `expected at least 200 pages, got ${list.length}`);
  for (const rel of list) {
    assert.ok(rel.endsWith(".html"), `${rel} is not an HTML page`);
    assert.ok(!rel.includes("\\"), `${rel} must use forward slashes`);
    assert.ok(!/^(node_modules|dist|tests|\.shots-review)\//.test(rel), `${rel} is outside the page set`);
    assert.ok(
      /^[^/]+\.html$|^tools\/[^/]+\.html$|^tools\/[^/]+\/[^/]+\.html$/.test(rel),
      `${rel} is not a root, category or tool page`
    );
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `${rel} does not exist`);
  }
  assert.deepStrictEqual(list, Array.from(new Set(list)).sort(), "sorted and unique");
  for (const expected of ["index.html", "tools/text.html", "tools/text/json-fmt.html"]) {
    assert.ok(list.includes(expected), `${expected} is in the page set`);
  }
});

/* ------------------------------------------------------------- transforms */

const EVERYTHING = [
  "<!doctype html>",
  '<html lang="en" data-theme="dark">',
  "<head>",
  "<title>JSON Formatter — devstackio tools</title>",
  '<meta name="color-scheme" content="dark light">',
  '<meta property="og:title" content="JSON Formatter — devstackio tools">',
  '<meta name="twitter:title" content="JSON Formatter — devstackio tools">',
  LD_JSON,
  THEME_BLOCK,
  CONTRAST_BLOCK,
  "</head>",
  "<body>",
  '<nav class="breadcrumb" aria-label="Breadcrumb"><ol><li>Home</li></ol></nav><div id="tool-root"></div>',
  '<section class="see-also" aria-labelledby="see-also-heading"><h2>See also</h2></section>',
  "</body>",
  "</html>",
  "",
].join("\n");

test("transforms: every registered transform is idempotent on a page that has everything", () => {
  for (const [name, fn] of Object.entries(transforms)) {
    const once = fn(EVERYTHING);
    assert.notStrictEqual(once, EVERYTHING, `${name} changes the fixture`);
    assert.strictEqual(fn(once), once, `${name} is idempotent`);
  }
});

/* ------------------------------------------------------------- socialImage */

const SOCIAL_PAGE = [
  "<head>",
  '<meta property="og:title" content="BMI Calculator">',
  '<meta property="og:locale" content="en_GB">',
  '<meta name="twitter:card" content="summary">',
  '<meta name="twitter:title" content="BMI Calculator">',
  '<meta name="twitter:description" content="Body mass index">',
  "</head>",
].join("\n");

test("socialImage: adds one large-image card and swaps the old card type", () => {
  const out = socialImage(SOCIAL_PAGE);
  assert.strictEqual(count(out, 'property="og:image"'), 1);
  assert.strictEqual(count(out, 'property="og:image:width" content="1200"'), 1);
  assert.strictEqual(count(out, 'property="og:image:height" content="630"'), 1);
  assert.strictEqual(count(out, 'name="twitter:card" content="summary_large_image"'), 1);
  assert.strictEqual(count(out, 'name="twitter:image"'), 1);
  assert.strictEqual(count(out, 'name="twitter:card" content="summary"'), 0);
  assert.ok(out.includes("https://www.devstackio.com/assets/img/og-card.png"));
});

test("socialImage: replaces older image tags instead of duplicating them", () => {
  const withOld = SOCIAL_PAGE.replace(
    "</head>",
    [
      '<meta property="og:image" content="https://example.com/old.png">',
      '<meta name="twitter:image" content="https://example.com/old.png">',
      '<meta name="twitter:image:alt" content="Old">',
      "</head>",
    ].join("\n")
  );
  const out = socialImage(withOld);
  assert.ok(!out.includes("example.com/old.png"));
  assert.strictEqual(count(out, 'property="og:image"'), 1);
  assert.strictEqual(count(out, 'name="twitter:image"'), 1);
  assert.strictEqual(count(out, 'name="twitter:image:alt"'), 1);
});

test("socialImage: idempotent", () => {
  const once = socialImage(SOCIAL_PAGE);
  assert.strictEqual(socialImage(once), once);
});

/* -------------------------------------------------------------------- CLI */

function runCli(...args) {
  return spawnSync(process.execPath, [CODEMOD, ...args], { encoding: "utf8" });
}

test("cli: no transform name prints usage and exits 1", () => {
  const r = runCli();
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /usage/i);
});

test("cli: an unknown transform exits 1 and names it", () => {
  const r = runCli("no-such-transform");
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /no-such-transform/);
});

test("cli: remove-block without a kind exits 1", () => {
  const r = runCli("remove-block");
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /breadcrumb.*see-also|see-also.*breadcrumb/);
});
