/* Measured contrast probe (VisualAudit.md §3.5/§4): computed color vs effective
   background for representative text/control elements, both themes.
   Plain Node + Playwright library (not a test-runner run). page.evaluate verified
   via Context7 (/websites/playwright_dev). Ratios computed here, never estimated
   from screenshots. Usage: node tests/visual-audit/contrast.js [--run=<id>]
*/
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..", "..");
const runArg = process.argv.find((a) => a.startsWith("--run="));
const RUN = runArg ? runArg.slice("--run=".length) : "2026-12-16-0a71854";
const OUT = path.join(ROOT, "test-results", "visual-audit", RUN);
const BASE = process.env.AUDIT_BASE || "http://127.0.0.1:9876";
const PAGES = ["/", "/tools/calculators/bmi.html", "/privacy.html", "/search.html"];
const SELECTORS = ["h1", "p", "a", "button", ".lbl", "input", ".callout"];

const COLLECT = (selectors) => {
  function parseRgba(bg) {
    const m = bg.match(/[\d.]+/g);
    if (!m) return null;
    return { r: +m[0], g: +m[1], b: +m[2], a: m.length > 3 ? +m[3] : 1 };
  }
  function effBg(el) {
    // Composite translucent ancestor backgrounds, top-down, over the first
    // opaque background (or the html background as the page base).
    const layers = [];
    let node = el;
    let base = null;
    while (node) {
      const parsed = parseRgba(getComputedStyle(node).backgroundColor || "");
      if (parsed && parsed.a > 0) {
        layers.push(parsed);
        if (parsed.a >= 1) { base = parsed; break; }
      }
      node = node.parentElement;
    }
    if (!base) {
      const htmlBg = parseRgba(getComputedStyle(document.documentElement).backgroundColor || "");
      base = htmlBg && htmlBg.a >= 1 ? htmlBg : { r: 255, g: 255, b: 255, a: 1 };
    }
    let acc = { r: base.r, g: base.g, b: base.b };
    for (let i = layers.length - 1; i >= 0; i--) {
      const L = layers[i];
      if (L === base) continue;
      acc = {
        r: Math.round(L.r * L.a + acc.r * (1 - L.a)),
        g: Math.round(L.g * L.a + acc.g * (1 - L.a)),
        b: Math.round(L.b * L.a + acc.b * (1 - L.a)),
      };
    }
    return `rgb(${acc.r}, ${acc.g}, ${acc.b})`;
  }
  const out = [];
  for (const sel of selectors) {
    const els = [...document.querySelectorAll(sel)];
    const el = els.find((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && (e.innerText || e.value || "").trim().length > 0;
    });
    if (!el) continue;
    const cs = getComputedStyle(el);
    out.push({
      sel, text: (el.innerText || el.value || "").trim().slice(0, 40),
      color: cs.color, bg: effBg(el),
      fontPx: parseFloat(cs.fontSize), bold: parseInt(cs.fontWeight, 10) >= 700,
    });
  }
  return out;
};

function lum(rgb) {
  const m = rgb.match(/[\d.]+/g).map(Number);
  const [r, g, b] = m.slice(0, 3).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(fg, bg) {
  const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
  return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const results = [];
  try {
    for (const theme of ["dark", "light"]) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: theme,
      });
      for (const url of PAGES) {
        const page = await context.newPage();
        await page.addInitScript((t) => {
          try { localStorage.setItem("tb-theme", t); } catch (e) { /* ignore */ }
        }, theme);
        await page.goto(BASE + url, { waitUntil: "load", timeout: 45000 });
        await page.evaluate(() => document.fonts.ready).catch(() => {});
        const samples = await page.evaluate(COLLECT, SELECTORS);
        for (const s of samples) {
          const r = ratio(s.color, s.bg);
          const large = s.fontPx >= 24 || (s.fontPx >= 18.66 && s.bold);
          const aa = large ? 3 : 4.5;
          results.push({ url, theme, ...s, ratio: r, wcagAAmin: aa, pass: r >= aa });
        }
        await page.close().catch(() => {});
      }
      await context.close().catch(() => {});
    }
  } finally {
    await browser.close().catch(() => {});
  }
  fs.writeFileSync(path.join(OUT, "contrast.json"), JSON.stringify(results, null, 2));
  const fails = results.filter((r) => !r.pass);
  console.log(`samples=${results.length} fails=${fails.length}`);
  for (const r of results) console.log(`${r.pass ? "PASS" : "FAIL"} ${r.ratio}:1 (>=${r.wcagAAmin}) ${r.theme} ${r.url} ${r.sel} "${r.text}" fg=${r.color} bg=${r.bg}`);
}
main().catch((err) => { console.error(err); process.exit(1); });
