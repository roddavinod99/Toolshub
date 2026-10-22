const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const shots = [
    ["home-1440", "http://localhost:8817/index.html", 1440, 1500],
    ["home-390", "http://localhost:8817/index.html", 390, 1400],
    ["cat-1440", "http://localhost:8817/tools/security.html", 1440, 1200],
    ["cat-390", "http://localhost:8817/tools/security.html", 390, 1200],
    ["home-light", "http://localhost:8817/index.html", 1440, 1400, "light"]
  ];
  for (const [name, url, w, h, theme] of shots) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", e => errors.push("PAGEERROR " + e.message));
    if (theme) await page.addInitScript(t => localStorage.setItem("tb-theme", t), theme);
    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `shots/${name}.png` });
    if (errors.length) console.log(name, "ERRORS:", errors.join(" | "));
    else console.log(name, "clean");
    await ctx.close();
  }
  await browser.close();
})();