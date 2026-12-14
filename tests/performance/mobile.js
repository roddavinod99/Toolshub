// A rendered mobile inventory, not a claim that every calculation is correct.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const window = {};
vm.runInNewContext(fs.readFileSync("dist/assets/js/registry.js", "utf8"), { window });
const tools = window.TB.tools.filter(t => t.status === "live");
const origin = "http://127.0.0.1:19749";

async function run() {
  const server = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, STATIC_ROOT: "dist", HOST: "127.0.0.1", PORT: "19749" },
    stdio: ["ignore", "pipe", "inherit"]
  });
  let browser;
  const rows = [];
  try {
    await once(server.stdout, "data", { signal: AbortSignal.timeout(15000) });
    browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
    for (const { id, cat, name } of tools) {
      const page = await context.newPage();
      const errors = [], requests = [];
      page.on("pageerror", e => errors.push(e.message));
      page.on("console", m => { if (m.type() === "error") errors.push(m.text().slice(0, 150)); });
      page.on("response", r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
      page.on("requestfailed", r => errors.push(`failed ${r.url()}`));
      page.on("request", r => {
        if (r.url().startsWith(origin + "/api/") || /^https?:/.test(r.url()) && !r.url().startsWith(origin + "/"))
          requests.push(`${r.method()} ${r.url()}`);
        if (r.method() === "POST") errors.push("Automatic POST");
      });
      const row = { id, cat, name, errors, requests };
      rows.push(row);
      try {
        await page.goto(`${origin}/tools/${cat}/${id}.html`);
        await page.locator("#tool-root > *").first().waitFor({ state: "attached", timeout: 5000 });
        await page.evaluate(() => document.fonts.ready);
        Object.assign(row, await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth - innerWidth,
          h1: document.querySelectorAll("h1").length,
          about: document.querySelector(".tool-about")?.innerText.length || 0,
          links: [...document.links].filter(a => a.origin === location.origin).map(a => a.pathname),
          loaded: document.querySelector("#tool-root").getBoundingClientRect().height > 0
        })));
        for (const path of row.links) {
          if (!fs.existsSync("dist" + path)) errors.push(`Missing link ${path}`);
        }
        delete row.links;
      } catch (e) { errors.push(e.message.slice(0, 120)); }
      await page.close();
      if (errors.length || row.overflow || row.h1 !== 1 || !row.loaded) console.log(id, row.overflow, row.h1, errors);
    }
    fs.writeFileSync("lighthouse-reports/mobile-tools.json", JSON.stringify(rows, null, 2));
    console.log("Rendered", rows.filter(r => r.loaded).length, "of", tools.length);
    assert(rows.every(r => r.loaded && r.h1 === 1 && r.overflow === 0 && !r.errors.length));
  } finally {
    server.kill();
    await browser?.close();
  }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
