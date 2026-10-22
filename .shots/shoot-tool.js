const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const id = process.argv[2] || "pw-gen";
  const shots = [
    [id + "-1440", 1440, 1100],
    [id + "-390", 390, 900]
  ];
  for (const [name, w, h] of shots) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));
    await page.goto("http://127.0.0.1:8817/tools/" + id + ".html", { waitUntil: "networkidle" });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `shots/${name}.png`, fullPage: true });
    console.log(name, errors.length ? "ERRORS: " + errors.join(" | ") : "clean");
    await ctx.close();
  }
  await browser.close();
})();
