/* Dev only: capture the theme at three viewports, in both themes.

   node .shots/shoot-theme.js [label]

   Writes shots/theme-<label>-<page>-<theme>-<width>.png so a before and an
   after can be put next to each other. Also reports console errors and any
   horizontal overflow it finds on the page.
*/
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const label = process.argv[2] || "now";
const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "shots");
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

const BASE = "http://127.0.0.1:8817";
const VIEWPORTS = [[1440, 1100], [768, 1000], [390, 900]];
const PAGES = [
  ["home", "/index.html"],
  ["tool", "/tools/hex-rgb.html"],
  ["cat", "/tools/security.html"]
];

(async () => {
  const browser = await chromium.launch();
  let problems = 0;

  for (const [pageName, url] of PAGES) {
    for (const theme of ["dark", "light"]) {
      for (const [w, h] of VIEWPORTS) {
        const ctx = await browser.newContext({
          viewport: { width: w, height: h },
          deviceScaleFactor: 1
        });
        const page = await ctx.newPage();
        const errors = [];
        page.on("console", (m) => {
          if (m.type() === "error") errors.push(m.text());
        });
        page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));

        await page.addInitScript((t) => {
          try { localStorage.setItem("tb-theme", t); } catch (e) {}
        }, theme);

        await page.goto(BASE + url, { waitUntil: "networkidle" });
        await page.waitForTimeout(700);

        /* the search panel, with a result active */
        if (pageName === "home") {
          await page.evaluate(() => {
            const q = document.getElementById("q");
            if (q) {
              q.value = "hash";
              q.dispatchEvent(new Event("input", { bubbles: true }));
            }
          });
          await page.waitForTimeout(400);
        }

        const overflow = await page.evaluate(() => {
          const d = document.documentElement;
          return d.scrollWidth - d.clientWidth;
        });
        if (overflow > 1) {
          console.log("OVERFLOW " + pageName + " " + theme + " " + w + ": " + overflow + "px");
          problems++;
        }

        const name = "theme-" + label + "-" + pageName + "-" + theme + "-" + w;
        await page.screenshot({ path: path.join(outDir, name + ".png"), fullPage: true });
        if (errors.length) {
          console.log("ERRORS " + name + ": " + errors.join(" | "));
          problems++;
        }
        await ctx.close();
      }
    }
    console.log("captured " + pageName);
  }

  await browser.close();
  console.log(problems ? problems + " problem(s)" : "no console errors, no overflow");
})();
