/* Dev only: run every live tool page through a common battery of checks,
   then run that tool's own spec from .shots/specs/<id>.js if it exists. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const BASE = "http://127.0.0.1:8817/";
const only = process.argv.slice(2).filter((a) => a[0] !== "-");

/* registry */
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "assets/js/registry.js"), "utf8"),
  sandbox
);
const { tools } = sandbox.window.TB;

/* the same bundle map the page generator uses */
const LIBS = {
  color: ["vendor/colorjs.global.min.js", "lib/color.js"],
  dates: ["lib/dates.js"],
  sha: [
    "lib/hash.js",
    "vendor/js-sha1.min.js",
    "vendor/js-sha256.min.js",
    "vendor/js-sha512.min.js",
    "vendor/js-sha3.min.js"
  ],
  qr: ["vendor/qrcode.js"],
  barcode: ["vendor/jsbarcode.all.min.js"],
  yaml: ["vendor/js-yaml.min.js"],
  diff: ["vendor/diff.min.js"],
  uni: ["data/unicode-blocks.js"],
  emoji: ["data/emoji.js", "data/symbols.js"],
  mime: ["data/mime.js"],
  markdown: ["vendor/marked.min.js", "vendor/turndown.browser.umd.js"]
};

const live = tools.filter((t) => t.status === "live");
/* an explicit id list tests that tool whatever its registry status */
const targets = only.length
  ? tools.filter((t) => only.indexOf(t.id) > -1)
  : live;

/* every live tool must have a script on disk */
const scriptDir = path.join(root, "assets/js/tools");
const missing = live.filter(
  (t) => !fs.existsSync(path.join(scriptDir, t.id + ".js"))
);
if (missing.length) {
  console.log(
    "MISSING tool scripts: " + missing.map((t) => t.id).join(", ")
  );
}

const specDir = path.join(__dirname, "specs");

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
    permissions: ["clipboard-read", "clipboard-write"]
  });
  const page = await ctx.newPage();

  const results = [];
  let totalPass = 0;
  let totalFail = 0;

  for (const tool of targets) {
    const out = [];
    const errors = [];
    const check = (name, ok, detail) => {
      out.push({
        name,
        ok: !!ok,
        detail: ok ? "" : String(detail == null ? "" : detail).slice(0, 300)
      });
    };

    const onConsole = (m) => {
      if (m.type() === "error") errors.push("console: " + m.text());
    };
    const onError = (e) => errors.push("pageerror: " + e.message);
    page.on("console", onConsole);
    page.on("pageerror", onError);

    let loaded = false;
    try {
      await page.goto(BASE + "tools/" + tool.id + ".html", {
        waitUntil: "networkidle",
        timeout: 20000
      });
      await page.waitForTimeout(500);
      loaded = true;
    } catch (e) {
      check("page loads", false, e.message);
    }

    if (loaded) {
      /* ---------- generic checks ---------- */
      check("title matches registry", (await page.title()).startsWith(tool.name + " — Toolbench"), await page.title());
      check("h1 rendered", (await page.locator(".tp-head h1.tp-title").innerText()).trim() === tool.name);
      check("crumb links", (await page.locator(".tp-crumb a").count()) === 2);
      check("about section", (await page.locator(".tool-about p").count()) > 0);
      check("more section", (await page.locator(".tool-more .chip").count()) > 0);

      const shape = await page.evaluate(() => {
        const root = document.getElementById("tool-root");
        const ids = Array.from(document.querySelectorAll("[id]")).map((n) => n.id);
        const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
        const controls = Array.from(root.querySelectorAll("input, select, textarea"));
        return {
          rootHtml: root ? root.innerHTML.length : 0,
          panes: root ? root.querySelectorAll(".pane").length : 0,
          dupes: Array.from(new Set(dupes)),
          controlsWithoutId: controls.filter((c) => !c.id).length,
          controlsUnlabelled: controls.filter((c) => {
            if (c.type === "hidden") return false;
            if (c.closest("label")) return false;
            if (c.id && root.querySelector('label[for="' + CSS.escape(c.id) + '"]')) return false;
            return !(c.getAttribute("aria-label") || c.getAttribute("aria-labelledby") || c.getAttribute("title"));
          }).map((c) => c.tagName.toLowerCase() + "#" + (c.id || "?")),
          badCallout: Array.from(root.querySelectorAll('.callout[data-tone="bad"]'))
            .map((n) => n.textContent.trim().slice(0, 160))
            .filter((t) => /threw an error|no implementation registered/i.test(t)),
          scripts: Array.from(document.querySelectorAll("script[src]")).map((s) => s.getAttribute("src")),
          bodyText: document.body.innerText.trim().length
        };
      });

      check("tool rendered something", shape.rootHtml > 400, shape.rootHtml + " bytes");
      check("has panes", shape.panes >= 1, shape.panes);
      check("no duplicate ids", shape.dupes.length === 0, shape.dupes.join(","));
      check("all controls have ids", shape.controlsWithoutId === 0, shape.controlsWithoutId);
      check("every control has a label", shape.controlsUnlabelled.length === 0, shape.controlsUnlabelled.join(", "));
      check("no toolkit error callout", shape.badCallout.length === 0, shape.badCallout.join(" | "));
      check("page has content", shape.bodyText > 300, shape.bodyText);

      /* a tool the user cannot operate is broken */
      const operable = await page.evaluate(() => {
        const root = document.getElementById("tool-root");
        return {
          inputs: root.querySelectorAll("input, select, textarea").length,
          buttons: root.querySelectorAll("button").length,
          links: root.querySelectorAll("a").length
        };
      });
      check("has an interactive control",
        operable.inputs + operable.buttons + operable.links > 0,
        JSON.stringify(operable));

      /* outputs must be copyable */
      const copyable = await page.evaluate(() => {
        const root = document.getElementById("tool-root");
        const named = Array.from(root.querySelectorAll("button, a")).filter((n) =>
          /copy|download|save|export/i.test(n.textContent || "")
        ).length;
        const attrs = root.querySelectorAll("[data-copy]").length;
        const cls = root.querySelectorAll(".copy").length;
        return named + attrs + cls;
      });
      check("has a copy or download action", copyable > 0, copyable);

      /* the tool script and every lib it asked for must have loaded */
      const expected = [];
      (tool.libs || []).forEach((n) => {
        (LIBS[n] || []).forEach((f) => expected.push(f));
      });
      const missingLibs = expected.filter(
        (f) => shape.scripts.indexOf("../assets/js/" + f) === -1
      );
      check("library bundles loaded", missingLibs.length === 0, missingLibs.join(","));

      /* the globals a bundle is supposed to provide must really exist */
      const globalsWanted = [];
      (tool.libs || []).forEach((n) => {
        if (n === "color") globalsWanted.push("Color", "TCL");
        if (n === "dates") globalsWanted.push("TDA");
        if (n === "sha") globalsWanted.push("THash", "sha256", "sha512", "sha3_256");
        if (n === "qr") globalsWanted.push("qrcode");
        if (n === "barcode") globalsWanted.push("JsBarcode");
        if (n === "yaml") globalsWanted.push("jsyaml");
        if (n === "diff") globalsWanted.push("Diff");
        if (n === "uni") globalsWanted.push("TB_UNICODE_BLOCKS");
        if (n === "emoji") globalsWanted.push("TB_EMOJI", "TB_SYMBOLS");
        if (n === "mime") globalsWanted.push("TB_MIME");
        if (n === "markdown") globalsWanted.push("marked", "TurndownService");
      });
      const missingGlobals = await page.evaluate((names) => {
        return names.filter((n) => typeof window[n] === "undefined");
      }, globalsWanted);
      check("library globals present", missingGlobals.length === 0, missingGlobals.join(","));

      /* ---------- overflow + clipping ---------- */
      const overflow = await page.evaluate(() => ({
        w: document.documentElement.scrollWidth,
        vw: window.innerWidth
      }));
      check("no horizontal overflow 1440", overflow.w <= overflow.vw + 1, overflow.w + ">" + overflow.vw);

      const statIssues = await page.evaluate(() => {
        const bad = [];
        document.querySelectorAll(".stat").forEach((el) => {
          const b = el.querySelector("b");
          if (!b) return;
          const lh = parseFloat(getComputedStyle(b).lineHeight) || 20;
          const lines = Math.round(b.getBoundingClientRect().height / lh);
          if (lines > 2 || b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1) {
            bad.push(b.textContent.trim().slice(0, 40) + " (" + lines + " lines)");
          }
        });
        return bad;
      });
      check("stat values fit", statIssues.length === 0, statIssues.join(" | "));

      await page.setViewportSize({ width: 390, height: 900 });
      await page.waitForTimeout(250);
      const overflowM = await page.evaluate(() => ({
        w: document.documentElement.scrollWidth,
        vw: window.innerWidth
      }));
      check("no horizontal overflow 390", overflowM.w <= overflowM.vw + 1, overflowM.w + ">" + overflowM.vw);

      const statIssuesM = await page.evaluate(() => {
        const bad = [];
        document.querySelectorAll(".stat").forEach((el) => {
          const b = el.querySelector("b");
          if (!b) return;
          const lh = parseFloat(getComputedStyle(b).lineHeight) || 20;
          const lines = Math.round(b.getBoundingClientRect().height / lh);
          if (lines > 2) bad.push(b.textContent.trim().slice(0, 40) + " (" + lines + " lines)");
        });
        return bad;
      });
      check("stat values <= 2 lines at 390", statIssuesM.length === 0, statIssuesM.join(" | "));
      await page.setViewportSize({ width: 1440, height: 1000 });

      /* ---------- tool specific spec ---------- */
      const specFile = path.join(specDir, tool.id + ".js");
      if (fs.existsSync(specFile)) {
        const spec = require(specFile);
        try {
          await spec(page, check, ctx);
        } catch (e) {
          check("spec ran without throwing", false, e.message);
        }
      }

      check("no console errors", errors.length === 0, errors.join(" | "));
    }

    page.off("console", onConsole);
    page.off("pageerror", onError);

    const pass = out.filter((r) => r.ok).length;
    const fail = out.length - pass;
    totalPass += pass;
    totalFail += fail;
    results.push({ id: tool.id, pass, fail, out });

    const bad = out.filter((r) => !r.ok);
    console.log(
      (bad.length ? "FAIL " : "ok   ") +
        tool.id.padEnd(16) +
        " pass " + String(pass).padEnd(3) +
        " fail " + String(fail).padEnd(3) +
        (bad.length ? "  :: " + bad.map((b) => b.name + (b.detail ? " [" + b.detail + "]" : "")).join(" | ") : "")
    );
  }

  await browser.close();
  console.log("\nTOTAL  pass " + totalPass + "  fail " + totalFail);
  process.exit(totalFail ? 1 : 0);
})();
