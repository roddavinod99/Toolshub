/* Dev only: cross-check the colour library against the browser's own CSS
   colour engine. Chrome implements CSS Color 4 independently of colorjs.io,
   so any disagreement is a real bug in one of them.

   The check is end to end: TCL formats a colour, the browser parses that
   string, and the browser's own sRGB answer is compared with TCL's. */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");

const COLORS = [
  "#000000", "#ffffff", "#ff0000", "#00ff00", "#0000ff", "#3498db", "#e8a33d",
  "#663399", "#f0f8ff", "#808080", "#123456", "#fedcba", "#00ffff", "#ffa500",
  "#4b0082", "#2f4f4f", "#9acd32", "#ffe4b5", "#191970", "#5f9ea0", "#7fffd4",
  "#c0ffee", "#123abc", "#ff00ff", "#00aa88", "#010203", "#fefdfc"
];

const NOTATIONS = ["hex", "rgb", "hsl", "hsv", "oklab", "oklch", "lab", "cmyk"];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.close();
  const page2 = await browser.newPage();
  await page2.goto("http://127.0.0.1:8817/tools/hex-rgb.html", { waitUntil: "networkidle" });
  await page2.waitForTimeout(400);

  const results = await page2.evaluate(
    ({ seeds, notations }) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });

      /* the browser's own answer for a CSS colour string: paint one pixel
         and read it back, so the browser does the conversion */
      function browserRgb(css) {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = "#000000";
        ctx.fillStyle = css;
        const before = ctx.fillStyle;
        ctx.fillRect(0, 0, 1, 1);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        return { rgb: [d[0], d[1], d[2]], fillStyle: before };
      }

      const out = [];
      seeds.forEach(function (hex) {
        const c = TCL.parse(hex);
        notations.forEach(function (notation) {
          let text;
          if (notation === "hex") text = TCL.hex(c);
          else if (notation === "rgb") text = TCL.rgb(c);
          else if (notation === "hsl") text = TCL.hsl(c);
          else if (notation === "hsv") text = TCL.hsv(c);
          else if (notation === "oklab") text = TCL.oklab(c);
          else if (notation === "oklch") text = TCL.oklch(c);
          else if (notation === "lab") text = TCL.lab(c);
          else text = TCL.cmyk(c);

          const parsed = TCL.parse(text);
          const browser = browserRgb(text);
          out.push({
            hex: hex,
            notation: notation,
            text: text,
            cssValid: CSS.supports("color", text),
            tcl: parsed ? [parsed.r, parsed.g, parsed.b] : null,
            browser: browser.rgb,
            fillStyle: browser.fillStyle
          });
        });
      });
      return out;
    },
    { seeds: COLORS, notations: NOTATIONS }
  );

  await browser.close();

  let bad = 0;
  let checked = 0;
  let skipped = 0;
  results.forEach(function (r) {
    if (!r.cssValid) {
      skipped++;
      return;
    }
    if (!r.tcl) {
      bad++;
      console.log("DIFF " + r.notation + " " + r.hex + " TCL could not parse its own output: " + r.text);
      return;
    }
    checked++;
    const d = Math.max(
      Math.abs(r.tcl[0] - r.browser[0]),
      Math.abs(r.tcl[1] - r.browser[1]),
      Math.abs(r.tcl[2] - r.browser[2])
    );
    /* one unit of 255 is the rounding tolerance */
    if (d > 1.2) {
      bad++;
      console.log(
        "DIFF " + r.notation + " " + r.hex + " tcl=" + JSON.stringify(r.tcl) +
        " browser=" + JSON.stringify(r.browser) + " (" + r.text + ")"
      );
    }
  });

  console.log(
    bad === 0
      ? "PASS the colour library agrees with the browser on " + checked +
        " conversions (" + skipped + " skipped: not CSS syntaxes)"
      : bad + " disagreements"
  );
  process.exit(bad ? 1 : 0);
})();
