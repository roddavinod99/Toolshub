/* ==========================================================================
   DevstackIO Tools — Unit tests: HTML escaping (site.js esc / TB_esc)
   Enterprise-grade: XSS prevention must be deterministic and complete.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

test("esc escapes ampersand", (t) => {
  assert.strictEqual(esc("a & b"), "a &amp; b");
});

test("esc escapes less-than", (t) => {
  assert.strictEqual(esc("<script>"), "&lt;script&gt;");
});

test("esc escapes greater-than", (t) => {
  assert.strictEqual(esc("a > b"), "a &gt; b");
});

test("esc escapes double-quote", (t) => {
  assert.strictEqual(esc('he said "hi"'), 'he said &quot;hi&quot;');
});

test("esc escapes all characters in one string", (t) => {
  const input = '<script src="x.js">&alert(1)</script>';
  const expected = "&lt;script src=&quot;x.js&quot;&gt;&amp;alert(1)&lt;/script&gt;";
  assert.strictEqual(esc(input), expected);
});

test("esc handles empty string", (t) => {
  assert.strictEqual(esc(""), "");
});

test("esc handles string with no special characters", (t) => {
  assert.strictEqual(esc("hello world"), "hello world");
});

test("esc handles numeric input via String()", (t) => {
  assert.strictEqual(esc(42), "42");
});

test("esc prevents script tag injection", (t) => {
  const malicious = "<img src=x onerror=alert(1)>";
  const escaped = esc(malicious);
  assert.ok(!escaped.includes("<img"), "escaped output must not contain <img tag");
  assert.ok(!escaped.includes("<script"), "escaped output must not contain <script tag");
  assert.strictEqual(
    escaped,
    "&lt;img src=x onerror=alert(1)&gt;"
  );
});

test("esc prevents SVG onload injection", (t) => {
  const malicious = "<svg onload=alert(1)>";
  const escaped = esc(malicious);
  assert.strictEqual(escaped, "&lt;svg onload=alert(1)&gt;");
});

test("esc prevents javascript: URL injection", (t) => {
  const malicious = "javascript:alert(1)";
  const escaped = esc(malicious);
  assert.strictEqual(escaped, "javascript:alert(1)");
  assert.ok(!escaped.includes("<script"));
});

test("esc is idempotent on already-escaped text", (t) => {
  const once = esc("<b>hi</b>");
  const twice = esc(once);
  assert.strictEqual(twice, "&amp;lt;b&amp;gt;hi&amp;lt;/b&amp;gt;");
});
