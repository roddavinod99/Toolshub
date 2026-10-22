/* Dev only: report the true build state of every tool from disk + QA. */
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
const { tools } = sandbox.window.TB;

const scriptDir = path.join(root, "assets/js/tools");
const specDir = path.join(root, ".shots/specs");

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    permissions: ["clipboard-read", "clipboard-write"]
  });
  const page = await ctx.newPage();

  const rows = [];
  for (const tool of tools) {
    const hasScript = fs.existsSync(path.join(scriptDir, tool.id + ".js"));
    const hasSpec = fs.existsSync(path.join(specDir, tool.id + ".js"));
    let state = "planned";
    let detail = "no script";

    if (hasScript) {
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      try {
        await page.goto("http://127.0.0.1:8817/tools/" + tool.id + ".html", {
          waitUntil: "domcontentloaded",
          timeout: 15000
        });
        await page.waitForTimeout(350);
        const ok = await page.evaluate(() => {
          const root = document.getElementById("tool-root");
          if (!root) return false;
          const bad = root.querySelector('.callout[data-tone="bad"]');
          if (bad && /threw an error|no implementation/i.test(bad.textContent)) return false;
          return root.innerHTML.length > 400;
        });
        state = ok ? (hasSpec ? "live" : "wip") : "wip";
        detail = ok
          ? hasSpec
            ? "script + spec"
            : "script only, no spec"
          : "script present but does not render";
      } catch (e) {
        state = "wip";
        detail = "load error: " + e.message.slice(0, 60);
      }
    }

    rows.push({ id: tool.id, cat: tool.cat, state, detail, hasScript, hasSpec });
  }

  await browser.close();

  const counts = { live: 0, wip: 0, planned: 0 };
  rows.forEach((r) => counts[r.state]++);

  console.log("=== build state ===");
  rows.forEach((r) => {
    console.log(
      r.state.padEnd(8) + r.id.padEnd(16) + r.cat.padEnd(12) + r.detail
    );
  });
  console.log("\nlive " + counts.live + "  wip " + counts.wip + "  planned " + counts.planned);

  fs.writeFileSync(
    path.join(root, ".shots/build-state.json"),
    JSON.stringify({ rows, counts }, null, 2)
  );
})();
