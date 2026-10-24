/* Dev only: check the shipping token pairs against WCAG 2.2.

   This is the independent check on the solver. The solver derives the
   tokens with colorjs.io; this script measures the pairs with the raw
   sRGB relative-luminance formula from WCAG 2.2, written out longhand
   and with no colour library at all, so a bug in one is very unlikely
   to hide in the other.

   It reads the tokens straight out of assets/css/base.css, so it
   always checks what is actually shipping.

     node .shots/verify-pairs.js
*/
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const css = ["base.css", "home.css", "tool.css", "tools.css"]
  .map((f) => fs.readFileSync(path.join(root, "assets/css", f), "utf8"))
  .join("\n");

function block(re) {
  const m = css.match(re);
  const out = {};
  if (!m) return out;
  m[1].replace(/(--[\w-]+)\s*:\s*([^;]+);/g, function (all, name, value) {
    out[name] = value.trim();
    return all;
  });
  return out;
}

const dark = block(/:root\s*\{([\s\S]*?)\n\}/);
const light = block(/html\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/);

/* --- the WCAG 2.2 maths, longhand --------------------------------------- */

function parseColour(s) {
  if (!s) return null;
  s = s.trim();
  let m = s.match(/^#([0-9a-f]{6})$/i);
  if (m) {
    const h = m[1];
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16)
    ];
  }
  m = s.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const p = m[1].split(",").map((x) => parseFloat(x));
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  return null;
}

function compositeOver(fg, bg) {
  const a = fg.length > 3 ? fg[3] : 1;
  if (a >= 1) return fg.slice(0, 3);
  return [
    fg[0] * a + bg[0] * (1 - a),
    fg[1] * a + bg[1] * (1 - a),
    fg[2] * a + bg[2] * (1 - a)
  ];
}

function luminance(rgb) {
  const c = rgb.map(function (v) {
    v = v / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/* --- the pairs that matter ------------------------------------------------ */

/* text on a surface, and a surface on a surface */
const PAIRS = [
  ["ink on canvas", "--ink", "--panel", 4.5],
  ["ink on card", "--ink", "--panel-2", 4.5],
  ["ink on raised", "--ink", "--panel-3", 4.5],
  ["ink-mid on raised", "--ink-mid", "--panel-3", 4.5],
  ["ink-dim on raised", "--ink-dim", "--panel-3", 4.5],
  ["ink-faint on raised", "--ink-faint", "--panel-3", 4.5],
  ["ink-faint on card", "--ink-faint", "--panel-2", 4.5],
  ["signal on canvas", "--signal", "--panel", 4.5],
  ["signal on card", "--signal", "--panel-2", 4.5],
  ["signal on raised", "--signal", "--panel-3", 4.5],
  ["on-signal on signal", "--on-signal", "--signal", 4.5],
  ["accent-ink on raised", "--accent-ink", "--panel-3", 4.5],
  ["accent-ink on card", "--accent-ink", "--panel-2", 4.5],
  ["ok on raised", "--ok", "--panel-3", 4.5],
  ["bad on raised", "--bad", "--panel-3", 4.5],
  ["bad on card", "--bad", "--panel-2", 4.5]
];

/* a text colour on its own tinted background, and the surfaces that tint
   can land on. A translucent tint is composited over whatever is behind
   it, so each row names the surfaces its component actually sits on. */
const TINTS = [
  ["signal on its own tint", "--signal", "--signal-soft", ["--panel", "--panel-2", "--panel-3"]],
  ["accent-ink on its own tint", "--accent-ink", "--accent-soft", ["--panel-2", "--panel-3"]],
  ["ok on its own tint", "--ok", "--ok-soft", ["--panel-2"]]
];

/* a non-text element against a surface */
const NONTEXT = [
  ["focus ring on canvas", "--signal", "--panel", 3],
  ["focus ring on card", "--signal", "--panel-2", 3],
  ["rule on card", "--rule", "--panel-2", 1.2],
  ["rule-strong on card", "--rule-strong", "--panel-2", 1.5],
  ["raised on card", "--panel-3", "--panel-2", 1.05]
];

let bad = 0;

function check(label, fg, bg, target) {
  const ratio = contrast(fg, bg);
  const ok = ratio >= target;
  if (!ok) bad++;
  console.log(
    "  " + (ok ? "ok  " : "FAIL") + " " + label.padEnd(28) +
    ratio.toFixed(2) + ":1   target " + target
  );
}

[["dark", dark], ["light", light]].forEach(function (row) {
  const name = row[0];
  const t = row[1];
  console.log("\n=== " + name + " theme ===");

  PAIRS.forEach(function (p) {
    const fg = parseColour(t[p[1]]);
    const bg = parseColour(t[p[2]]);
    if (!fg || !bg) { console.log("  ?? " + p[0] + " (missing token)"); return; }
    check(p[0], fg, bg, p[3]);
  });

  TINTS.forEach(function (p) {
    const fg = parseColour(t[p[1]]);
    const tint = parseColour(t[p[2]]);
    const surfaces = p[3]
      .map(function (key) { return parseColour(t[key]); })
      .filter(Boolean);
    if (!fg || !tint || !surfaces.length) { console.log("  ?? " + p[0] + " (missing token)"); return; }
    /* The tint is translucent, so it takes the surface behind it. Measure
       it on the surface that gives the least contrast, not on the card
       alone: the light theme's page and raised strip are darker than its
       card, and that is where the old check was blind. */
    const worst = surfaces
      .map(function (bg) { return compositeOver(tint, bg); })
      .reduce(function (a, b) { return contrast(fg, b) < contrast(fg, a) ? b : a; });
    check(p[0], fg, worst, 4.5);
  });

  NONTEXT.forEach(function (p) {
    const fg = parseColour(t[p[1]]);
    const bg = parseColour(t[p[2]]);
    if (!fg || !bg) { console.log("  ?? " + p[0] + " (missing token)"); return; }
    check(p[0], fg, bg, p[3]);
  });
});

console.log(
  bad
    ? "\n" + bad + " pair(s) below target"
    : "\nevery pair clears its target"
);
process.exit(bad ? 1 : 0);
