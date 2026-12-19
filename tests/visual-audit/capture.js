/* Visual audit capture harness (VisualAudit.md §3).
   Plain Node script using the Playwright library — NOT a test-runner run.
   APIs verified via Context7 (/websites/playwright_dev) + official docs:
   page.screenshot({path,fullPage}), browser.newContext({viewport,deviceScaleFactor,colorScheme,reducedMotion}),
   page.setViewportSize, page.addInitScript, page.emulateMedia, page.route/route.abort,
   locator.setInputFiles, locator.fill, page.keyboard.press, page.evaluate, page.on('console'|'response').
   Usage: node tests/visual-audit/capture.js <gate|tierA|tierB|interactions> [--run=<run-id>]
*/
("use strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const zlib = require("node:zlib");
const { spawn } = require("node:child_process");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..", "..");
const args = process.argv.slice(2);
const mode = args.find((a) => !a.startsWith("--")) || "gate";
const runArg = args.find((a) => a.startsWith("--run="));
const RUN = runArg ? runArg.slice("--run=".length) : "2026-12-16-0a71854";
const OUT = path.join(ROOT, "test-results", "visual-audit", RUN);
const FIXTURES = path.join(__dirname, "fixtures");
const BASE = process.env.AUDIT_BASE || "http://127.0.0.1:9876";
const PROD = "https://www.devstackio.com/";
const VP8 = [
  [320, 568], [360, 800], [390, 844], [430, 932],
  [768, 1024], [1366, 768], [1440, 900], [1920, 1080],
];
const VP3 = [[390, 844], [768, 1024], [1440, 900]];
const SOURCES = [
  "https://playwright.dev/docs/api/class-page",
  "https://playwright.dev/docs/screenshots",
  "https://playwright.dev/docs/emulation",
  "https://playwright.dev/docs/network",
];
const CONTEXT7 = ["/websites/playwright_dev"];

function slugify(p) {
  let s = String(p).split("?")[0].replace(/\.html$/, "").replace(/^\//, "").replace(/\//g, "-");
  return s || "home";
}
function manifestPath() { return path.join(OUT, "manifest.json"); }
function loadManifest() {
  try { return JSON.parse(fs.readFileSync(manifestPath(), "utf8")); }
  catch { return { runId: RUN, entries: [] }; }
}
function saveManifest(m) { fs.writeFileSync(manifestPath(), JSON.stringify(m, null, 2)); }
function upsert(m, entry) {
  const i = m.entries.findIndex((e) => e.file === entry.file);
  if (i >= 0) m.entries[i] = entry; else m.entries.push(entry);
}

/* --- synthetic fixtures (no real data) --- */
const CRC_TABLE = (() => {
  const t = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function makePng(w, h) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolor
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = Math.round((x / w) * 255);
      raw[o + 1] = Math.round((y / h) * 200);
      raw[o + 2] = 140;
    }
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
function ensureFixtures() {
  fs.mkdirSync(FIXTURES, { recursive: true });
  fs.writeFileSync(path.join(FIXTURES, "sample-320x240.png"), makePng(320, 240));
  fs.writeFileSync(path.join(FIXTURES, "sample.csv"),
    "name,score\nAda,98\nGrace,97\nEdsger,95\n");
  fs.writeFileSync(path.join(FIXTURES, "malformed.json"), "{bad json,,,");
  const sentence = "The quick brown fox jumps over the lazy dog. ";
  fs.writeFileSync(path.join(FIXTURES, "long-text.txt"), sentence.repeat(300));
  return {
    png: path.join(FIXTURES, "sample-320x240.png"),
    csv: fs.readFileSync(path.join(FIXTURES, "sample.csv"), "utf8"),
    longText: fs.readFileSync(path.join(FIXTURES, "long-text.txt"), "utf8"),
  };
}

/* --- local server (reuse if already serving, like playwright.config.js) --- */
function health() {
  return new Promise((resolve) => {
    const req = http.get(BASE + "/api/health", { timeout: 3000 }, (res) => {
      res.resume(); resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => { req.destroy(); resolve(false); });
  });
}
let spawned = null;
async function ensureServer() {
  if (await health()) { console.log("server: reusing", BASE); return; }
  spawned = spawn(process.execPath, ["server.js"], {
    cwd: ROOT, env: { ...process.env, PORT: "9876" }, stdio: "ignore",
  });
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await health()) { console.log("server: spawned"); return; }
  }
  throw new Error("local server did not come up on " + BASE);
}

let browserVersion = "";
async function settle(page) {
  await page.evaluate(() =>
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 4000))])
  ).catch(() => {});
  await page.waitForTimeout(300);
}
async function snap(page, opts) {
  const { slug, url, w, h, theme, state, fullPage, extra } = opts;
  const file = `${slug}_${w}x${h}_${theme}_${state}${fullPage ? "_full" : ""}.png`;
  const dest = path.join(OUT, file);
  const entry = {
    file, page: slug, url, viewport: `${w}x${h}`, theme, zoom: "100%",
    motion: opts.motion || "no-preference", consent: "unset", state,
    browserVersion, os: process.platform, deviceScaleFactor: 1,
    inspected: false, inspectionNote: "", sources: SOURCES, context7: CONTEXT7,
    ...(extra || {}),
  };
  try {
    await settle(page);
    entry.dataTheme = await page.evaluate(() => document.documentElement.getAttribute("data-theme")).catch(() => null);
    entry.finalUrl = page.url();
    entry.title = await page.title().catch(() => "");
    await page.screenshot({ path: dest, fullPage: !!fullPage });
  } catch (err) {
    entry.error = String(err && err.message || err);
  }
  const m = loadManifest(); upsert(m, entry); m.browserVersion = browserVersion; saveManifest(m);
  console.log(`${entry.error ? "ERROR " : "ok "}${file}${entry.title ? " | " + entry.title : ""}`);
  return entry;
}
async function captureOne(browser, opts) {
  const { url, slug, w, h, theme, state, fullPage, routeAbortApi, reducedMotion, setup } = opts;
  const context = await browser.newContext({
    viewport: { width: w, height: h }, deviceScaleFactor: 1,
    colorScheme: theme, reducedMotion: reducedMotion ? "reduce" : "no-preference",
  });
  const page = await context.newPage();
  await page.addInitScript((t) => {
    try { localStorage.setItem("tb-theme", t); } catch (e) { /* private mode */ }
  }, theme);
  if (routeAbortApi) await page.route("**/api/**", (r) => r.abort());
  const entry = { file: "", page: slug, url };
  try {
    await page.goto(url, { waitUntil: "load", timeout: 60000 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: reducedMotion ? "reduce" : "no-preference" });
    if (setup) await setup(page);
    const e = await snap(page, { slug, url, w, h, theme, state, fullPage, motion: reducedMotion ? "reduce" : "no-preference" });
    Object.assign(entry, e);
  } catch (err) {
    entry.error = String(err && err.message || err);
    console.log("ERROR", slug, entry.error);
  } finally {
    await context.close().catch(() => {});
  }
  return entry;
}

async function runGate(browser) {
  const e = await captureOne(browser, {
    url: PROD, slug: "prod-home", w: 390, h: 844, theme: "dark", state: "first-visit",
  });
  const m = loadManifest();
  m.visualAccess = {
    finalUrl: e.finalUrl || null, title: e.title || null,
    verdict: e.error ? "capture-failed" : "captured-pending-inspection",
    note: "Set to confirmed/blocked only after PNG is viewed via read tool.",
  };
  saveManifest(m);
  console.log("GATE", JSON.stringify(m.visualAccess));
}

const ARCHETYPES = [
  ["/tools/calculators/bmi.html", "tools-calculators-bmi"],
  ["/tools/text/csv-json.html", "tools-text-csv-json"],
  ["/tools/image/compress.html", "tools-image-compress"],
  ["/tools/converters/currency-converter.html", "tools-converters-currency-converter"],
  ["/tools/security/pw-gen.html", "tools-security-pw-gen"],
  ["/tools/character/ascii.html", "tools-character-ascii"],
  ["/tools/text/json-fmt.html", "tools-text-json-fmt"],
];
async function runTierA(browser) {
  const pages = [
    ["/", "home"], ["/search.html", "search"], ["/all-tools.html", "all-tools"],
    ["/tools/calculators.html", "tools-calculators"], ...ARCHETYPES,
  ];
  for (const theme of ["dark", "light"]) {
    for (const [url, slug] of pages) {
      for (const [w, h] of VP8) {
        await captureOne(browser, { url: BASE + url, slug, w, h, theme, state: "loaded" });
        if ((w === 390 && h === 844) || (w === 1440 && h === 900)) {
          await captureOne(browser, { url: BASE + url, slug, w, h, theme, state: "loaded", fullPage: true });
        }
      }
    }
  }
}

function tierBPages() {
  const reg = fs.readFileSync(path.join(ROOT, "assets/js/registry.js"), "utf8");
  const firstLive = {};
  for (const m of reg.matchAll(/\{\s*id:\s*"([^"]+)",\s*cat:\s*"([^"]+)"[^}]*?status:\s*"live"/g)) {
    if (!firstLive[m[2]]) firstLive[m[2]] = m[1];
  }
  const cats = fs.readdirSync(path.join(ROOT, "tools"))
    .filter((f) => f.endsWith(".html")).map((f) => f.replace(/\.html$/, "")).sort();
  const pages = [];
  for (const c of cats) pages.push([`/tools/${c}.html`, `tools-${c}`]);
  const roots = ["about", "accessibility", "contact", "cookies", "disclosures", "do-not-sell", "privacy", "terms", "404"];
  for (const r of roots) {
    if (fs.existsSync(path.join(ROOT, r + ".html"))) pages.push([`/${r}.html`, r]);
  }
  for (const c of Object.keys(firstLive).sort()) {
    pages.push([`/tools/${c}/${firstLive[c]}.html`, `tools-${c}-${firstLive[c]}`]);
  }
  return pages;
}
async function runTierB(browser) {
  const pages = tierBPages();
  console.log("tierB pages:", pages.length, JSON.stringify(pages));
  for (const theme of ["dark", "light"]) {
    for (const [url, slug] of pages) {
      for (const [w, h] of VP3) {
        await captureOne(browser, { url: BASE + url, slug, w, h, theme, state: "loaded" });
        if (w === 390) await captureOne(browser, { url: BASE + url, slug, w, h, theme, state: "loaded", fullPage: true });
      }
    }
  }
}

async function runInteractions(browser, fx) {
  const log = [];
  const note = (journey, ok, detail) => { log.push({ journey, ok, detail }); console.log(journey, ok ? "OK" : "FAIL", detail || ""); };
  async function journey(name, fn) {
    try { await fn(); note(name, true); }
    catch (err) { note(name, false, String(err && err.message || err)); }
  }
  const opts = (slug, state, w = 390, h = 844, theme = "dark", extra) =>
    captureOne(browser, { url: BASE + extra.url, slug, w, h, theme, state, setup: extra.setup, routeAbortApi: extra.routeAbortApi });

  // Search journeys at 390 + 1440 (dark)
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const slug = `search_${w}x${h}`;
    await journey(`search-${w}`, async () => {
      await opts(slug, "populated", w, h, "dark", { url: "/search.html", setup: async (p) => {
        await p.locator(".search--big input, #q").first().fill("bm");
        await p.waitForTimeout(600);
      }});
      await opts(slug, "unmatched", w, h, "dark", { url: "/search.html", setup: async (p) => {
        await p.locator(".search--big input, #q").first().fill("zzzzqqqqx");
        await p.waitForTimeout(600);
      }});
      await captureOne(browser, { url: BASE + "/search.html", slug, w, h, theme: "dark", state: "after-escape", setup: async (p) => {
        await p.locator(".search--big input, #q").first().fill("bm");
        await p.waitForTimeout(400);
        await p.keyboard.press("Escape");
        await p.waitForTimeout(300);
        const active = await p.evaluate(() => {
          const a = document.activeElement;
          return a ? `${a.tagName}#${a.id || ""}.${a.className || ""}` : "none";
        });
        note(`search-escape-focus-${w}`, true, active);
      }});
    });
  }
  await journey("privacy-header-search", async () => {
    // Homepage uses hero search (data-search="hero" suppresses header search, site.js);
    // exercise the compact header search on a non-hero page instead.
    await opts("privacy", "search-suggest", 390, 844, "dark", { url: "/privacy.html", setup: async (p) => {
      await p.locator("#head-search input").fill("emi");
      await p.waitForTimeout(600);
    }});
  });

  // Archetype form states (390 dark)
  await journey("bmi-populated", async () => {
    const ids = [];
    await opts("tools-calculators-bmi", "populated", 390, 844, "dark", { url: "/tools/calculators/bmi.html", setup: async (p) => {
      const byId = { "bmi-age-yrs": "30", "bmi-kg": "75", "bmi-cm": "180", "bmi-waist": "80" };
      const found = await p.evaluate((vals) => {
        const out = [];
        for (const id of Object.keys(vals)) {
          const inp = document.getElementById(id);
          if (!inp) continue;
          inp.focus();
          inp.value = vals[id];
          inp.dispatchEvent(new Event("input", { bubbles: true }));
          inp.dispatchEvent(new Event("change", { bubbles: true }));
          out.push(id + "=" + vals[id]);
        }
        return out;
      }, byId);
      ids.push(...found);
      await p.waitForTimeout(700);
    }});
    note("bmi-inputs", true, ids.join(","));
  });
  await journey("csv-json-states", async () => {
    await opts("tools-text-csv-json", "populated", 390, 844, "dark", { url: "/tools/text/csv-json.html", setup: async (p) => {
      await p.locator("#tool-root textarea").first().fill(fx.csv);
      await p.waitForTimeout(700);
    }});
    await opts("tools-text-csv-json", "invalid", 390, 844, "dark", { url: "/tools/text/csv-json.html", setup: async (p) => {
      await p.locator("#tool-root textarea").first().fill("{bad csv,,,");
      await p.waitForTimeout(700);
    }});
  });
  await journey("json-fmt-states", async () => {
    await opts("tools-text-json-fmt", "populated", 390, 844, "dark", { url: "/tools/text/json-fmt.html", setup: async (p) => {
      await p.locator("#tool-root textarea").first().fill('{"name":"audit","n":42}');
      await p.waitForTimeout(700);
    }});
    await opts("tools-text-json-fmt", "invalid", 390, 844, "dark", { url: "/tools/text/json-fmt.html", setup: async (p) => {
      await p.locator("#tool-root textarea").first().fill("{bad");
      await p.waitForTimeout(700);
    }});
  });
  await journey("compress-populated", async () => {
    await opts("tools-image-compress", "populated", 390, 844, "dark", { url: "/tools/image/compress.html", setup: async (p) => {
      await p.locator("#tool-root input[type=file]").first().setInputFiles(fx.png);
      await p.waitForTimeout(1200);
    }});
  });
  await journey("currency-error-aborted-api", async () => {
    await opts("tools-converters-currency-converter", "error", 390, 844, "dark", {
      url: "/tools/converters/currency-converter.html", routeAbortApi: true,
      setup: async (p) => {
        const firstText = p.locator("#tool-root input[type=text], #tool-root input:not([type])").first();
        if (await firstText.count()) await firstText.fill("USD");
        const btn = p.locator("#tool-root button").filter({ hasText: /convert/i }).first();
        if (await btn.count()) await btn.click().catch(() => {});
        await p.waitForTimeout(1500);
        const domText = await p.evaluate(() => {
          const root = document.querySelector("#tool-root");
          const t = root ? root.innerText : document.body.innerText;
          return t.split("\n").map((s) => s.trim())
            .filter((s) => /error|fail|unavailable|offline|retry|rate/i.test(s))
            .slice(0, 5).join(" | ");
        });
        note("currency-error-dom", true, domText || "(no error/failure text in tool-root)");
      },
    });
  });
  await journey("pw-gen-populated", async () => {
    await opts("tools-security-pw-gen", "populated", 390, 844, "dark", { url: "/tools/security/pw-gen.html", setup: async (p) => {
      const btn = p.locator("#tool-root button").filter({ hasText: /generate/i }).first();
      if (await btn.count()) await btn.click().catch(() => {});
      await p.waitForTimeout(500);
    }});
  });

  // 200% text zoom + reduced motion on home/bmi (390 dark)
  await journey("home-200zoom", async () => {
    await opts("home", "200zoom", 390, 844, "dark", { url: "/", setup: async (p) => {
      await p.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
      await p.waitForTimeout(400);
    }});
  });
  await journey("bmi-reduced-motion", async () => {
    await captureOne(browser, {
      url: BASE + "/tools/calculators/bmi.html", slug: "tools-calculators-bmi",
      w: 390, h: 844, theme: "dark", state: "reducedmotion", reducedMotion: true,
    });
  });
  fs.writeFileSync(path.join(OUT, "interactions-log.json"), JSON.stringify(log, null, 2));
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const fx = ensureFixtures();
  if (mode !== "gate") await ensureServer();
  const browser = await chromium.launch({ headless: true });
  browserVersion = browser.version();
  try {
    if (mode === "gate") await runGate(browser);
    else if (mode === "tierA") await runTierA(browser);
    else if (mode === "tierB") await runTierB(browser);
    else if (mode === "interactions") await runInteractions(browser, fx);
    else throw new Error("unknown mode: " + mode);
  } finally {
    await browser.close().catch(() => {});
    if (spawned) spawned.kill();
  }
  const m = loadManifest();
  console.log(`DONE mode=${mode} entries=${m.entries.length} errors=${m.entries.filter((e) => e.error).length}`);
}
main().catch((err) => { console.error(err); process.exit(1); });
