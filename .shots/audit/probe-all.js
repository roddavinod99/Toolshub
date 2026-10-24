/* Dev only: post-change regression probe over every shipped page.

   Loads all 102 pages at 1440px and again at 390px, runs the reusable
   audit-page probe, and fails loudly on anything the audit fixes were meant
   to hold down: missing landmarks, heading skips, unlabelled controls,
   invalid label targets, horizontal overflow, console errors, failed
   requests and non-200 responses.

     node .shots/audit/probe-all.js
*/
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "../..");
const BASE = "http://127.0.0.1:8817";
const probe = eval("(" + fs.readFileSync(path.join(__dirname, "audit-page.js"), "utf8") + ")");

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "assets/js/registry.js"), "utf8"),
  sandbox
);
const { tools, categories } = sandbox.window.TB;

const pages = ["/"];
categories.forEach((c) => pages.push("/tools/" + c.id + ".html"));
tools
  .filter((t) => t.status === "live")
  .forEach((t) => pages.push("/tools/" + t.id + ".html"));

(async () => {
  const browser = await chromium.launch();
  const rows = [];

  for (const url of pages) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await ctx.newPage();
    let consoleMsgs = [];
    let pageErrors = [];
    let netFails = [];
    let badStatus = [];

    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning") {
        consoleMsgs.push(m.type() + ": " + m.text());
      }
    });
    page.on("pageerror", (e) => pageErrors.push(String((e && e.message) || e)));
    page.on("requestfailed", (r) =>
      netFails.push(r.url() + " :: " + ((r.failure() && r.failure().errorText) || "failed"))
    );
    page.on("response", (r) => {
      if (r.status() >= 400) badStatus.push(r.status() + " " + r.url());
    });

    async function load() {
      const resp = await page.goto(BASE + url, { waitUntil: "load", timeout: 30000 });
      await page.waitForSelector('[data-tb-ready="true"]', { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(120);
      return resp ? resp.status() : null;
    }

    let status = null;
    let desktop = null;
    try {
      status = await load();
      desktop = await page.evaluate(probe);
    } catch (e) {
      desktop = { error: String((e && e.message) || e) };
    }
    const deskConsole = consoleMsgs.slice();
    const deskErrors = pageErrors.slice();
    const deskNet = netFails.slice();
    const deskBad = badStatus.slice();
    consoleMsgs = [];
    pageErrors = [];
    netFails = [];
    badStatus = [];

    let mobile = null;
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await load();
      mobile = await page.evaluate(probe);
    } catch (e) {
      mobile = { error: String((e && e.message) || e) };
    }

    rows.push({
      url,
      status,
      desktop,
      mobile,
      console: deskConsole,
      pageErrors: deskErrors,
      netFails: deskNet,
      badStatus: deskBad,
      mobileConsole: consoleMsgs.slice(),
      mobilePageErrors: pageErrors.slice(),
      mobileNetFails: netFails.slice(),
      mobileBadStatus: badStatus.slice()
    });

    await ctx.close();
  }

  await browser.close();
  fs.writeFileSync(path.join(__dirname, "final-probe.json"), JSON.stringify(rows, null, 1));

  const pick = (fn) => rows.filter(fn);
  const list = (label, items, fmt) => {
    console.log((items.length ? "FAIL " : "ok   ") + label + " " + items.length);
    if (items.length) items.slice(0, 20).forEach((x) => console.log("       " + (fmt ? fmt(x) : x)));
  };

  console.log("pages " + rows.length);
  list("non-200 responses", pick((r) => r.status !== 200), (r) => r.url + " " + r.status);
  list("page errors", pick((r) => r.desktop && r.desktop.error), (r) => r.url + " " + r.desktop.error);
  list("mobile page errors", pick((r) => r.mobile && r.mobile.error), (r) => r.url + " " + r.mobile.error);

  list("no nav landmark", pick((r) => r.desktop && !r.desktop.landmarks.nav), (r) => r.url);
  list("no main landmark", pick((r) => r.desktop && !r.desktop.landmarks.main), (r) => r.url);
  list("no header landmark", pick((r) => r.desktop && !r.desktop.landmarks.header), (r) => r.url);
  list("no footer landmark", pick((r) => r.desktop && !r.desktop.landmarks.footer), (r) => r.url);

  const navSets = {};
  rows.forEach((r) => {
    const names = (r.desktop && r.desktop.navNames) || [];
    const key = names.join(" | ");
    navSets[key] = (navSets[key] || 0) + 1;
  });
  console.log("\nnav landmarks:");
  Object.keys(navSets).forEach((k) => console.log("  " + navSets[k] + " pages: " + k));

  list("heading skips", pick((r) => r.desktop && r.desktop.headingSkips && r.desktop.headingSkips.length),
    (r) => r.url + " " + r.desktop.headingSkips.join(","));
  list("unlabelled inputs", pick((r) => r.desktop && r.desktop.inputUnlabelled),
    (r) => r.url + " " + r.desktop.inputUnlabelled);
  list("invalid label targets", pick((r) => r.desktop && r.desktop.badLabels && r.desktop.badLabels.length),
    (r) => r.url + " " + r.desktop.badLabels.join(","));
  list("duplicate ids", pick((r) => r.desktop && r.desktop.dupIds && r.desktop.dupIds.length),
    (r) => r.url + " " + r.desktop.dupIds.join(","));
  list("unnamed buttons", pick((r) => r.desktop && r.desktop.buttonNoName), (r) => r.url + " " + r.desktop.buttonNoName);
  list("unnamed links", pick((r) => r.desktop && r.desktop.linkNoName), (r) => r.url + " " + r.desktop.linkNoName);

  list("desktop horizontal overflow", pick((r) => r.desktop && r.desktop.overflowX), (r) => r.url);
  list("mobile horizontal overflow", pick((r) => r.mobile && r.mobile.overflowX), (r) => r.url);

  list("console errors/warnings", pick((r) => r.console.length),
    (r) => r.url + " :: " + r.console[0]);
  list("mobile console errors/warnings", pick((r) => r.mobileConsole.length),
    (r) => r.url + " :: " + r.mobileConsole[0]);
  list("failed requests", pick((r) => r.netFails.length),
    (r) => r.url + " :: " + r.netFails[0]);
  list("mobile failed requests", pick((r) => r.mobileNetFails.length),
    (r) => r.url + " :: " + r.mobileNetFails[0]);
  list("bad HTTP responses", pick((r) => r.badStatus.length),
    (r) => r.url + " :: " + r.badStatus[0]);

  const bad =
    rows.filter(
      (r) =>
        r.status !== 200 ||
        (r.desktop && (r.desktop.error || !r.desktop.landmarks.nav || !r.desktop.landmarks.main ||
          r.desktop.headingSkips.length || r.desktop.inputUnlabelled || r.desktop.badLabels.length ||
          r.desktop.dupIds.length || r.desktop.buttonNoName || r.desktop.linkNoName ||
          r.desktop.overflowX)) ||
        (r.mobile && (r.mobile.error || r.mobile.overflowX)) ||
        r.console.length || r.mobileConsole.length || r.netFails.length ||
        r.mobileNetFails.length || r.badStatus.length || r.pageErrors.length
    ).length;

  console.log("\n" + (bad ? "FAIL " + bad + " page(s) need attention" : "PASS all " + rows.length + " pages clean"));
  process.exitCode = bad ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
