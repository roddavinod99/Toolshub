/* Dev only: the contrast matrix for the design tokens in both themes.

   Every ink token against every surface token, with the WCAG 2.2 AA
   threshold (4.5:1 for normal text) and the non-text threshold (3:1). */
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

function hexToRgb(h) {
  h = h.trim();
  if (h.charAt(0) !== "#") return null;
  if (h.length === 4) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 7) return null;
  return [
    parseInt(h.slice(1, 3), 16),
    parseInt(h.slice(3, 5), 16),
    parseInt(h.slice(5, 7), 16)
  ];
}

function luminance(rgb) {
  var c = rgb.map(function (v) {
    v = v / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contrast(a, b) {
  var la = luminance(a);
  var lb = luminance(b);
  var hi = Math.max(la, lb);
  var lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/* --signal-text is the text step of the brand hue; --signal itself is a
   fill and a focus ring, so it is listed with the accents. */
const INKS = ["--ink", "--ink-mid", "--ink-dim", "--ink-faint", "--signal-text", "--accent-ink"];
const SURFACES = ["--panel", "--panel-2", "--panel-3"];
const ACCENTS = ["--signal", "--ok", "--accent"];

function report(label, tokens) {
  console.log("\n=== " + label + " ===");
  const inks = {};
  INKS.forEach(function (n) {
    inks[n] = hexToRgb(tokens[n]);
  });
  const acc = {};
  ACCENTS.forEach(function (n) {
    acc[n] = hexToRgb(tokens[n]);
  });

  console.log("ink token      " + SURFACES.map((s) => s.padEnd(11)).join(""));
  INKS.forEach(function (n) {
    const row = SURFACES.map(function (s) {
      const bg = hexToRgb(tokens[s]);
      const c = contrast(inks[n], bg);
      const mark = c >= 4.5 ? "  " : c >= 3 ? " ~" : " X";
      return c.toFixed(2) + mark;
    });
    console.log(n.padEnd(15) + row.join(""));
  });

  console.log("\naccent on surface");
  ACCENTS.forEach(function (n) {
    const row = SURFACES.map(function (s) {
      const bg = hexToRgb(tokens[s]);
      const c = contrast(acc[n], bg);
      const mark = c >= 4.5 ? "  " : c >= 3 ? " ~" : " X";
      return c.toFixed(2) + mark;
    });
    console.log(n.padEnd(15) + row.join(""));
  });

  /* the accent on its own tinted backgrounds */
  console.log("\ntext on tinted tag backgrounds");
  function composite(rgba, over) {
    var m = rgba.match(/rgba?\(([^)]+)\)/);
    var p = m[1].split(",").map(function (x) { return parseFloat(x); });
    var a = p.length > 3 ? p[3] : 1;
    return [
      p[0] * a + over[0] * (1 - a),
      p[1] * a + over[1] * (1 - a),
      p[2] * a + over[2] * (1 - a)
    ];
  }
  [["dark", dark], ["light", light]].forEach(function (row) {
    var label = row[0];
    var tokens = row[1];
    var tint = composite(tokens["--ok-soft"], hexToRgb(tokens["--panel-2"]));
    console.log(
      "  " + label.padEnd(6) + "--ok on its own tint " +
      contrast(hexToRgb(tokens["--ok"]), tint).toFixed(2) +
      "   --accent-ink on its tint " +
      contrast(hexToRgb(tokens["--accent-ink"]),
        composite(tokens["--accent-soft"], hexToRgb(tokens["--panel-2"]))).toFixed(2) +
      "   --signal-text on its tint " +
      contrast(hexToRgb(tokens["--signal-text"]),
        composite(tokens["--signal-soft"], hexToRgb(tokens["--panel-2"]))).toFixed(2)
    );
  });
}

report("dark theme", dark);
report("light theme", light);

console.log("\nlegend: two spaces = passes AA 4.5:1, ~ = large text only 3:1, X = fails");
console.log("WCAG 2.2 SC 1.4.3 (minimum) and SC 1.4.11 (non-text contrast)");
