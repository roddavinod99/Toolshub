/* Dev only: GA4 is present everywhere, and nowhere unexpected.

   node .shots/analytics-check.js

   The approved analytics is GA4, measurement ID G-TLJG5X1F8F. It is loaded
   by a local script only when the page is on the production host, so local
   QA and file:// stay offline. AdSense is not loaded at all.

   The last two checks use Playwright with a host-resolver rule: the production
   hostname is mapped to the local server, the Google request is fulfilled with
   an empty script, and the page is inspected. No request reaches the network.
*/
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const ID = "G-TLJG5X1F8F";
const PROD = "tools.devstackio.com";
let fail = 0;

const check = (name, ok, detail) => {
  if (!ok) {
    fail++;
    console.log("FAIL " + name + (detail ? "  -> " + detail : ""));
  } else {
    console.log("ok   " + name);
  }
};

function pages() {
  const out = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".shots" || entry.name === "shots" || entry.name === ".agents") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.html$/.test(entry.name)) out.push(full);
    }
  })(root);
  return out.sort();
}

function shipped() {
  const out = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".shots" || entry.name === "shots" || entry.name === ".agents") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(html|css|js)$/.test(entry.name)) out.push(full);
    }
  })(root);
  return out.sort();
}

const allPages = pages();
const loaderProblems = [];
for (const file of allPages) {
  const text = fs.readFileSync(file, "utf8");
  const rel = path
    .relative(path.dirname(file), path.join(root, "assets/js/analytics.js"))
    .replace(/\\/g, "/");
  const tag = '<script src="' + rel + '"></script>';
  const at = text.indexOf(tag);
  if (at < 0) {
    loaderProblems.push(path.relative(root, file) + " has no " + rel + " loader");
  } else {
    const stylesheet = text.indexOf('<link rel="stylesheet"');
    if (stylesheet > -1 && at > stylesheet) {
      loaderProblems.push(path.relative(root, file) + " loads analytics after the stylesheets");
    }
  }
  if (/googletagmanager\.com|gtag\(/.test(text)) {
    loaderProblems.push(path.relative(root, file) + " loads GA directly");
  }
}
check("every page carries the local analytics loader", loaderProblems.length === 0, loaderProblems.slice(0, 4).join("; "));
check("all pages were checked", allPages.length > 0, allPages.length + " pages checked");

const loaderFile = path.join(root, "assets/js/analytics.js");
const loader = fs.existsSync(loaderFile) ? fs.readFileSync(loaderFile, "utf8") : "";
check("the loader names the approved GA4 property", loader.indexOf(ID) > -1, ID);
check("the loader is limited to the production host", loader.indexOf('if (location.hostname !== "' + PROD + '") return;') > -1, PROD);
check("the loader requests gtag asynchronously", /script\.async\s*=\s*true/.test(loader) && /googletagmanager\.com\/gtag\/js/.test(loader), "analytics.js");
check("the loader does not send the retired UA anonymize_ip flag", !/["']anonymize_ip["']\s*:/.test(loader), "analytics.js");
check(
  "the loader turns Google signals and ad personalisation off",
  /allow_google_signals:\s*false/.test(loader) && /allow_ad_personalization_signals:\s*false/.test(loader),
  "analytics.js"
);

const allShipped = shipped();
const ads = [];
const ids = [];
for (const file of allShipped) {
  const text = fs.readFileSync(file, "utf8");
  if (/adsbygoogle|ca-pub-|pagead2\.googlesyndication\.com/i.test(text)) {
    ads.push(path.relative(root, file));
  }
  const found = text.match(/\bG-[A-Z0-9]{10}\b/g) || [];
  for (const id of found) {
    if (id !== ID) ids.push(path.relative(root, file) + " " + id);
  }
}
check("no AdSense tag is shipped", ads.length === 0, ads.slice(0, 5).join(", "));
check("no analytics property other than the approved GA4 ID", ids.length === 0, ids.slice(0, 5).join(", "));

(async () => {
  const browser = await chromium.launch({
    args: ["--host-resolver-rules=MAP " + PROD + " 127.0.0.1"]
  });
  const ctx = await browser.newContext();
  const hits = [];
  await ctx.route("https://www.googletagmanager.com/**", (route) => {
    hits.push(route.request().url());
    route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });

  const page = await ctx.newPage();
  await page.goto("http://" + PROD + ":8817/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(450);
  const prod = await page.evaluate(() => ({
    host: location.hostname,
    layer: Array.from(window.dataLayer || []).map((entry) => Array.from(entry)),
    hasGtag: typeof window.gtag === "function"
  }));

  check("the production host is the production host", prod.host === PROD, prod.host);
  check("the production page requests gtag once", hits.length === 1, hits.join(", "));
  check("the gtag request carries the approved ID", hits.length === 1 && hits[0].indexOf("id=" + ID) > -1, hits.join(", "));
  check("gtag is exposed on the production page", prod.hasGtag, String(prod.hasGtag));
  const config = prod.layer.find((entry) => entry[0] === "config");
  check("GA4 is configured with the approved ID", !!config && config[1] === ID, JSON.stringify(prod.layer));
  check("GA4 keeps Google signals off", !!config && config[2] && config[2].allow_google_signals === false, JSON.stringify(config));
  check("GA4 keeps ad personalisation off", !!config && config[2] && config[2].allow_ad_personalization_signals === false, JSON.stringify(config));
  check("GA4 never sends the retired anonymize_ip flag", !!config && config[2] && !("anonymize_ip" in config[2]), JSON.stringify(config));

  const before = hits.length;
  const local = await ctx.newPage();
  await local.goto("http://127.0.0.1:8817/index.html", { waitUntil: "domcontentloaded" });
  await local.waitForTimeout(350);
  const localState = await local.evaluate(() => ({
    host: location.hostname,
    layer: Array.isArray(window.dataLayer) ? window.dataLayer.length : null
  }));
  check("the local QA host does not request gtag", hits.length === before, hits.slice(before).join(", "));
  check("the local QA host leaves dataLayer untouched", localState.layer === null || localState.layer === 0, String(localState.layer));

  await browser.close();
  console.log(fail ? "\n" + fail + " analytics check(s) failed" : "\nanalytics check green");
  process.exit(fail ? 1 : 0);
})();
