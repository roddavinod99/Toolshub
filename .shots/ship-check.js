/* Dev only: shipping checks.
   1. every live tool has a script and a generated page
   2. no shipped file references node_modules or .shots
   3. the site works from the file system, not just over http
   4. every internal link resolves */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const BASE = "http://127.0.0.1:8817/";
let fail = 0;
const check = (name, ok, detail) => {
  if (!ok) {
    fail++;
    console.log("FAIL " + name + (detail ? "  -> " + detail : ""));
  } else {
    console.log("ok   " + name);
  }
};

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "assets/js/registry.js"), "utf8"),
  sandbox
);
const { tools } = sandbox.window.TB;
const live = tools.filter((t) => t.status === "live");

/* ------------------------------------------------------------- 1. pages */
const missingScript = live.filter(
  (t) => !fs.existsSync(path.join(root, "assets/js/tools", t.id + ".js"))
);
check("every live tool has a script", missingScript.length === 0,
  missingScript.map((t) => t.id).join(","));

const missingPage = live.filter(
  (t) => !fs.existsSync(path.join(root, "tools", t.id + ".html"))
);
check("every live tool has a page", missingPage.length === 0,
  missingPage.map((t) => t.id).join(","));

const catIds = sandbox.window.TB.categories.map((c) => c.id);
const orphanPages = fs
  .readdirSync(path.join(root, "tools"))
  .filter((f) => f.endsWith(".html"))
  .filter((f) => {
    const id = f.slice(0, -5);
    if (catIds.indexOf(id) > -1) return false;
    return !fs.existsSync(path.join(root, "assets/js/tools", id + ".js"));
  });
check("no orphan tool pages", orphanPages.length === 0, orphanPages.join(","));

/* ------------------------------------------------------ 2. no dev paths */
/* Only files that actually ship are walked. `.agents` holds the committed
   agent skills, which include third-party snippet packs under
   `assets/snippets/`; those are dev tooling, never served, and this guard is
   about what the browser downloads. Scanning them only lets someone else's
   text decide whether this site ships. */
const shipped = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".shots" || entry.name === "shots" || entry.name === ".agents") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(html|js|css)$/.test(entry.name)) shipped.push(full);
  }
})(root);

const offenders = [];
for (const file of shipped) {
  const text = fs.readFileSync(file, "utf8");
  if (/node_modules|\.shots\//.test(text)) {
    offenders.push(path.relative(root, file));
  }
}
check("no shipped file points at dev folders", offenders.length === 0, offenders.join(","));

/* ------------------------------------------------- 3. file:// operation */
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();

  const fileUrl = "file:///" + path.join(root, "tools", "hex-rgb.html").replace(/\\/g, "/");
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(fileUrl);
  await page.waitForTimeout(900);
  const fileState = await page.evaluate(() => ({
    title: document.title,
    rows: document.querySelectorAll("#hx-rows .out-line").length,
    about: document.querySelectorAll(".tool-about p").length
  }));
  check("tool page works from file://", fileState.rows === 9 && fileState.about > 0,
    JSON.stringify(fileState));
  check("no errors from file://", errors.length === 0, errors.join(" | "));

  const homeUrl = "file:///" + path.join(root, "index.html").replace(/\\/g, "/");
  await page.goto(homeUrl);
  await page.waitForTimeout(900);
  const homeState = await page.evaluate(() => ({
    cats: document.querySelectorAll(".cat-row").length,
    rows: document.querySelectorAll(".queue-row").length,
    tools: document.querySelectorAll("#results .result").length
  }));
  check("home page works from file://", homeState.cats === sandbox.window.TB.categories.length && homeState.rows > 0,
    JSON.stringify(homeState));

  /* ------------------------------------------------------- 4. link check */
  const pages = ["index.html"];
  for (const c of sandbox.window.TB.categories) pages.push("tools/" + c.id + ".html");
  for (const t of live) pages.push("tools/" + t.id + ".html");

  const links = new Map();
  for (const p of pages) {
    await page.goto(BASE + p, { waitUntil: "domcontentloaded" });
    const hrefs = await page.evaluate(() =>
      Array.from(document.querySelectorAll("a[href]")).map((a) => a.getAttribute("href"))
    );
    hrefs.forEach((h) => {
      const key = new URL(h, BASE + p).href;
      links.set(key, h);
    });
  }

  const skip = /^(#|mailto:|https?:|data:)/;
  const broken = [];
  for (const [target, raw] of links) {
    if (skip.test(raw)) continue;
    const res = await page.request.get(target);
    if (res.status() !== 200) broken.push(raw + " (" + res.status() + ")");
  }
  check("no broken internal links", broken.length === 0, broken.join(", "));

  await browser.close();
  console.log(fail ? "\n" + fail + " ship check failures" : "\nship check clean");
  process.exit(fail ? 1 : 0);
})();
