/* Tier C automated sweep (VisualAudit.md §3/§4): geometry/console/network
   measurements for every tool page. DOM evidence only — never a visual pass.
   Plain Node + Playwright library (not a test-runner run).
   APIs verified via Context7 (/websites/playwright_dev): page.evaluate,
   page.on('console'|'response'|'requestfailed'|'pageerror'), addInitScript, goto.
   Usage: node tests/visual-audit/sweep.js [--run=<run-id>]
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
const COMBOS = [
  { w: 390, h: 844, theme: "dark" },
  { w: 768, h: 1024, theme: "dark" },
  { w: 1440, h: 900, theme: "dark" },
  { w: 390, h: 844, theme: "light" },
];

function toolUrls() {
  const toolsDir = path.join(ROOT, "tools");
  const urls = [];
  for (const cat of fs.readdirSync(toolsDir).sort()) {
    const catDir = path.join(toolsDir, cat);
    if (!fs.statSync(catDir).isDirectory()) continue;
    for (const f of fs.readdirSync(catDir).sort()) {
      if (f.endsWith(".html")) urls.push(`/tools/${cat}/${f}`);
    }
  }
  return urls;
}

const MEASURE = () => {
  const root = document.documentElement;
  const vw = window.innerWidth;
  const overflowPx = root.scrollWidth - root.clientWidth;
  const offenders = [];
  const els = document.querySelectorAll("body *");
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const excess = Math.max(r.right - vw, -r.left);
    if (excess > 1) {
      const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
      offenders.push({ sel: el.tagName.toLowerCase() + (cls ? "." + cls : "") + (el.id ? "#" + el.id : ""), excess: Math.round(excess) });
      if (offenders.length >= 8) break;
    }
  }
  let minTap = null;
  let smallTaps = 0;
  for (const el of document.querySelectorAll("a,button,input,select,textarea,[role=button],[role=tab]")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.bottom < 0 || r.top > window.innerHeight * 4) continue;
    const m = Math.min(r.width, r.height);
    if (minTap === null || m < minTap) minTap = Math.round(m * 10) / 10;
    if (m < 24) smallTaps++;
  }
  return { overflowPx, offenders, minTapTargetPx: minTap, smallTapCount: smallTaps };
};

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const urls = toolUrls();
  console.log(`sweep pages=${urls.length} combos=${COMBOS.length}`);
  const browser = await chromium.launch({ headless: true });
  const records = [];
  try {
    for (const combo of COMBOS) {
      const context = await browser.newContext({
        viewport: { width: combo.w, height: combo.h },
        deviceScaleFactor: 1, colorScheme: combo.theme,
      });
      for (const url of urls) {
        const page = await context.newPage();
        const consoleErrors = [];
        const failedRequests = [];
        page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 200)); });
        page.on("pageerror", (err) => consoleErrors.push("pageerror: " + String(err.message || err).slice(0, 200)));
        page.on("response", (res) => {
          if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url().replace(BASE, "")}`);
        });
        page.on("requestfailed", (req) => {
          failedRequests.push(`FAILED ${req.url().replace(BASE, "")} ${req.failure() ? req.failure().errorText : ""}`);
        });
        await page.addInitScript((t) => {
          try { localStorage.setItem("tb-theme", t); } catch (e) { /* ignore */ }
        }, combo.theme);
        const rec = { url, viewport: `${combo.w}x${combo.h}`, theme: combo.theme, error: null, overflowPx: null, offenders: [], minTapTargetPx: null, smallTapCount: 0, consoleErrors, failedRequests };
        try {
          await page.goto(BASE + url, { waitUntil: "load", timeout: 45000 });
          await page.evaluate(() => Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 3000))])).catch(() => {});
          await page.waitForTimeout(200);
          Object.assign(rec, await page.evaluate(MEASURE));
        } catch (err) {
          rec.error = String((err && err.message) || err).slice(0, 300);
        }
        records.push(rec);
        await page.close().catch(() => {});
      }
      await context.close().catch(() => {});
      const bad = records.filter((r) => r.viewport === `${combo.w}x${combo.h}` && r.theme === combo.theme && (r.overflowPx > 0 || r.error));
      console.log(`combo ${combo.w}x${combo.h} ${combo.theme}: overflow/error pages=${bad.length}`);
    }
  } finally {
    await browser.close().catch(() => {});
  }
  fs.writeFileSync(path.join(OUT, "triage.json"), JSON.stringify(records, null, 2));
  const overflow = records.filter((r) => r.overflowPx > 0);
  const consoleErr = records.filter((r) => r.consoleErrors.length);
  const failed = records.filter((r) => r.failedRequests.length);
  const errors = records.filter((r) => r.error);
  console.log(`DONE records=${records.length} overflow=${overflow.length} consoleErrorPages=${consoleErr.length} failedReqPages=${failed.length} loadErrors=${errors.length}`);
  for (const r of overflow.slice(0, 25)) console.log(`OVERFLOW ${r.overflowPx}px ${r.viewport} ${r.theme} ${r.url} ${JSON.stringify(r.offenders.slice(0, 3))}`);
  for (const r of consoleErr.slice(0, 15)) console.log(`CONSOLE ${r.url} :: ${r.consoleErrors[0]}`);
  for (const r of failed.slice(0, 15)) console.log(`FAILEDREQ ${r.url} :: ${r.failedRequests[0]}`);
  for (const r of errors.slice(0, 10)) console.log(`LOADERR ${r.url} :: ${r.error}`);
}
main().catch((err) => { console.error(err); process.exit(1); });
