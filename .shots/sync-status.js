/* Dev only: sync the registry statuses with what is actually built.

   A tool is:
     live    - the script exists, renders, and has a QA spec
     wip     - the script exists but is not finished, or has no spec yet
     planned - no script yet

   Run this after a batch of tools lands, then regenerate the pages. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const scriptDir = path.join(root, "assets/js/tools");
const specDir = path.join(root, ".shots/specs");

const registryPath = path.join(root, "assets/js/registry.js");

function readRegistry() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(registryPath, "utf8"), sandbox);
  return sandbox.window.TB;
}

(async () => {
  const TB = readRegistry();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    permissions: ["clipboard-read", "clipboard-write"]
  });
  const page = await ctx.newPage();

  const state = {};
  for (const tool of TB.tools) {
    const hasScript = fs.existsSync(path.join(scriptDir, tool.id + ".js"));
    const hasSpec = fs.existsSync(path.join(specDir, tool.id + ".js"));
    if (!hasScript) {
      state[tool.id] = "planned";
      continue;
    }
    let renders = false;
    try {
      await page.goto("http://127.0.0.1:8817/tools/" + tool.id + ".html", {
        waitUntil: "domcontentloaded",
        timeout: 15000
      });
      await page.waitForTimeout(300);
      renders = await page.evaluate(() => {
        const root = document.getElementById("tool-root");
        if (!root) return false;
        const bad = root.querySelector('.callout[data-tone="bad"]');
        if (bad && /threw an error|no implementation/i.test(bad.textContent)) return false;
        return root.innerHTML.length > 400;
      });
    } catch (e) {
      renders = false;
    }
    state[tool.id] = renders && hasSpec ? "live" : "wip";
  }

  await browser.close();

  /* rewrite the statuses in the registry */
  let src = fs.readFileSync(registryPath, "utf8");
  let changed = 0;
  src = src.replace(
    /\{ id: "([^"]+)", cat: "([^"]+)", name: "([^"]+)", ([\s\S]*?)\},\r?\n/g,
    function (whole, id, cat, name, body) {
      const next = state[id];
      if (!next) return whole;
      const before = (body.match(/status: "(\w+)"/) || [])[1];
      if (before === next) return whole;
      changed++;
      const after = body.replace(/status: "\w+"/, 'status: "' + next + '"');
      return '{ id: "' + id + '", cat: "' + cat + '", name: "' + name + '", ' + after + "},\r\n";
    }
  );
  fs.writeFileSync(registryPath, src);

  const counts = { live: 0, wip: 0, planned: 0 };
  Object.keys(state).forEach((id) => counts[state[id]]++);
  console.log(
    "registry synced: " + changed + " changed -> live " + counts.live +
    ", in build " + counts.wip + ", queued " + counts.planned
  );

  fs.writeFileSync(
    path.join(root, ".shots/build-state.json"),
    JSON.stringify({ state, counts }, null, 2)
  );
})();
