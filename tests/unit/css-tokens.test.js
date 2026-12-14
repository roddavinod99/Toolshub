/* ==========================================================================
   DevstackIO Tools — Unit tests: every CSS custom property is defined

   The calculator block in tool.css names its colours by role — error,
   warning, success — and the site had no token for half of them: 17
   names were used with var() and no fallback, and nothing defined them,
   so the browser dropped the declaration and the button fell back to
   whatever it inherited. A button with no background colour is a button
   the reader cannot find.

   This file holds the tokens to the stylesheets:

   - every var(--x) without a fallback, anywhere in assets/css, has a
     --x: definition in base.css;
   - no definition points at a token that does not exist;
   - the theme blocks that need their own value carry it, and the two
     high-contrast copies — the attribute block and the media-query copy
     — declare the same tokens, so they cannot drift apart.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");
const CSS_DIR = path.join(ROOT, "assets", "css");

function cssFiles() {
  return fs.readdirSync(CSS_DIR).filter((f) => f.endsWith(".css"));
}

/* The body of a block that starts at `open` — brace matching, so nested
   rules come with it. */
function blockAt(css, open) {
  const start = css.indexOf("{", open);
  if (start === -1) return "";
  let depth = 0;
  for (let i = start; i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}") {
      depth--;
      if (depth === 0) return css.slice(start + 1, i);
    }
  }
  return "";
}

function definitions(css) {
  const found = new Map();
  for (const m of css.matchAll(/(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g)) {
    if (!found.has(m[1])) found.set(m[1], m[2].trim());
  }
  return found;
}

const BASE = fs.readFileSync(path.join(CSS_DIR, "base.css"), "utf8");
const DEFINED = definitions(BASE);

test("every custom property used without a fallback is defined in base.css", () => {
  const missing = new Map();
  for (const file of cssFiles()) {
    const css = fs.readFileSync(path.join(CSS_DIR, file), "utf8");
    const lines = css.split("\n");
    lines.forEach((line, i) => {
      for (const m of line.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)\s*\)/g)) {
        if (!DEFINED.has(m[1])) {
          if (!missing.has(m[1])) missing.set(m[1], []);
          missing.get(m[1]).push(file + ":" + (i + 1));
        }
      }
    });
  }
  const names = [...missing.keys()].sort();
  assert.deepStrictEqual(
    names,
    [],
    "custom properties used but never defined: " +
      names.map((n) => n + " (" + missing.get(n).length + " uses)").join(", ")
  );
});

test("no definition points at a token that does not exist", () => {
  const dangling = [];
  for (const [name, value] of DEFINED) {
    for (const m of value.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) {
      if (!DEFINED.has(m[1])) dangling.push(name + " -> " + m[1]);
    }
  }
  assert.deepStrictEqual(dangling, [], "definitions that point at nothing");
});

test("the theme blocks that need their own value carry it", () => {
  /* The role aliases follow the theme on their own, because a custom
     property is substituted at computed-value time: --err resolves to
     the --bad of the theme in force. What each theme has to state is
     the value that is not an alias: the pressed green, the fourth
     surface step and the stronger tints. */
  const needed = {
    ":root": ["--err", "--warn", "--ok-contrast", "--ok-ink", "--signal-contrast", "--accent-contrast", "--panel-4", "--step-4", "--accent-soft-strong", "--signal-soft-strong"],
    "html[data-theme=\"light\"]": ["--ok-ink", "--panel-4", "--accent-soft-strong", "--signal-soft-strong"]
  };
  const missing = [];
  for (const [selector, tokens] of Object.entries(needed)) {
    const block = definitions(blockAt(BASE, BASE.indexOf(selector)));
    for (const token of tokens) {
      if (!block.has(token)) missing.push(selector + " has no " + token);
    }
  }
  assert.deepStrictEqual(missing, [], "theme blocks missing their own value");
});

test("the two high-contrast copies declare the same tokens", () => {
  /* The attribute block and the media-query copy are the same state
     written twice, because CSS cannot share a declaration list across
     a media boundary. They must not drift — and that holds for the
     light high-contrast state as well as the dark one. */
  const mediaStart = BASE.indexOf("@media (prefers-contrast: more) {");
  const pairs = [
    ['html[data-contrast="high"] {', 'html:not([data-contrast="normal"]) {'],
    ['html[data-theme="light"][data-contrast="high"] {', 'html[data-theme="light"]:not([data-contrast="normal"]) {']
  ];

  for (const [attributeSelector, mediaSelector] of pairs) {
    const attribute = definitions(blockAt(BASE, BASE.indexOf(attributeSelector)));
    const media = definitions(blockAt(BASE, BASE.indexOf(mediaSelector, mediaStart)));

    const attrNames = [...attribute.keys()].sort();
    const mediaNames = [...media.keys()].sort();
    assert.deepStrictEqual(
      mediaNames,
      attrNames,
      attributeSelector + " and its media copy declare different tokens"
    );
    for (const name of attrNames) {
      assert.strictEqual(
        media.get(name),
        attribute.get(name),
        name + " differs between " + attributeSelector + " and its media copy"
      );
    }
  }
});

test("the high-contrast copies carry the pressed green and the strong tints", () => {
  const attribute = definitions(blockAt(BASE, BASE.indexOf('html[data-contrast="high"] {')));
  const mediaStart = BASE.indexOf("@media (prefers-contrast: more) {");
  const media = definitions(blockAt(BASE, BASE.indexOf("html:not([data-contrast=\"normal\"]) {", mediaStart)));
  for (const token of ["--ok-ink", "--accent-soft-strong", "--signal-soft-strong"]) {
    assert.ok(attribute.has(token), "the high-contrast block has no " + token);
    assert.ok(media.has(token), "the high-contrast media query has no " + token);
  }
});

test("the role aliases point at the tokens they mirror", () => {
  const root = definitions(blockAt(BASE, BASE.indexOf(":root {")));
  const expected = {
    "--err": "--bad",
    "--err-soft": "--bad-soft",
    "--err-soft-strong": "--bad-soft-strong",
    "--err-line": "--bad-line",
    "--warn": "--signal-text",
    "--warn-soft": "--signal-soft",
    "--warn-soft-strong": "--signal-soft-strong",
    "--warn-line": "--signal-line"
  };
  for (const [alias, target] of Object.entries(expected)) {
    assert.strictEqual(root.get(alias), "var(" + target + ")", alias + " does not mirror " + target);
  }
  /* The contrast tokens are the page canvas: the ink that sits on a
     saturated fill. */
  for (const token of ["--err-contrast", "--warn-contrast", "--ok-contrast", "--signal-contrast", "--accent-contrast"]) {
    assert.strictEqual(root.get(token), "var(--panel)", token + " is not the page canvas");
  }
});
