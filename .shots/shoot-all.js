/* Dev only: screenshot every live tool at desktop and phone widths. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "assets/js/registry.js"), "utf8"),
  sandbox
);
const live = sandbox.window.TB.tools.filter((t) => t.status === "live");
const only = process.argv.slice(2);
const targets = only.length ? live.filter((t) => only.indexOf(t.id) > -1) : live;

(async () => {
  fs.mkdirSync(path.join(root, "shots"), { recursive: true });
  const browser = await chromium.launch();
  let bad = 0;

  for (const tool of targets) {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 1100 },
      deviceScaleFactor: 1
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));

    try {
      await page.goto("http://127.0.0.1:8817/tools/" + tool.id + ".html", {
        waitUntil: "networkidle",
        timeout: 20000
      });
      await page.waitForTimeout(700);
      await page.screenshot({
        path: path.join(root, "shots", tool.id + "-1440.png"),
        fullPage: true
      });
      await page.setViewportSize({ width: 390, height: 900 });
      await page.waitForTimeout(400);
      await page.screenshot({
        path: path.join(root, "shots", tool.id + "-390.png"),
        fullPage: true
      });
    } catch (e) {
      bad++;
      console.log("FAIL " + tool.id + " " + e.message);
      await ctx.close();
      continue;
    }

    if (errors.length) {
      bad++;
      console.log("ERRORS " + tool.id + " :: " + errors.join(" | "));
    }
    await ctx.close();
    process.stdout.write(".");
  }

  console.log("\n" + targets.length + " tools shot, " + bad + " with problems");
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
