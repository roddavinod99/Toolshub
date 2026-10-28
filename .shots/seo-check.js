/* Dev only: SEO check for all pages. */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const BASE = "http://127.0.0.1:8817";

let fail = 0;
const check = (name, ok, detail) => {
  if (!ok) { fail++; console.log("FAIL " + name + (detail ? "  -> " + detail : "")); }
  else { console.log("ok   " + name); }
};

function collectPages() {
  const out = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      /* `.agents` holds committed agent skills; their HTML snippets are not
         pages this site serves and must not be held to the page contract. */
      if (entry.name === "node_modules" || entry.name === ".shots" ||
          entry.name === "shots" || entry.name === ".agents") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.html$/.test(entry.name)) out.push(full);
    }
  })(root);
  return out.sort();
}

const seenTitles = new Map();
const seenDescs = new Map();

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  const allPages = collectPages();
  console.log("SEO checking " + allPages.length + " pages...");

  for (const file of allPages) {
    const rel = path.relative(root, file).replace(/\\/g, "/");
    const url = BASE + "/" + rel;
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(200);

    const title = await page.title();
    check(rel + " title exists", title.length > 0, title);
    check(rel + " title length", title.length >= 10 && title.length <= 70, title.length);
    if (seenTitles.has(title)) {
      check(rel + " title unique", false, "Duplicate: " + seenTitles.get(title));
    } else { seenTitles.set(title, rel); }

    const desc = await page.$eval('meta[name="description"]', (el) => el.getAttribute("content")).catch(() => null);
    check(rel + " meta description exists", !!desc, desc);
    if (desc) {
      check(rel + " meta description length", desc.length >= 50 && desc.length <= 160, desc.length);
      if (seenDescs.has(desc)) {
        check(rel + " meta description unique", false, "Duplicate: " + seenDescs.get(desc));
      } else { seenDescs.set(desc, rel); }
    }

    const canonical = await page.$eval('link[rel="canonical"]', (el) => el.getAttribute("href")).catch(() => null);
    check(rel + " canonical exists", !!canonical, canonical);
    if (canonical) {
      const expected =
        rel === "index.html"
          ? "https://tools.devstackio.com/"
          : "https://tools.devstackio.com/" + rel;
      check(rel + " canonical absolute", canonical.startsWith("https://"), canonical);
      check(rel + " canonical self-ref", canonical === expected, canonical + " vs " + expected);
    }

    const ogTitle = await page.$eval('meta[property="og:title"]', (el) => el.getAttribute("content")).catch(() => null);
    check(rel + " og:title", !!ogTitle, ogTitle);
    const ogDesc = await page.$eval('meta[property="og:description"]', (el) => el.getAttribute("content")).catch(() => null);
    check(rel + " og:description", !!ogDesc, ogDesc);
    const ogUrl = await page.$eval('meta[property="og:url"]', (el) => el.getAttribute("content")).catch(() => null);
    check(rel + " og:url", !!ogUrl, ogUrl);
    check(rel + " og:url matches canonical", ogUrl === canonical, ogUrl + " vs " + canonical);
    const ogSite = await page.$eval('meta[property="og:site_name"]', (el) => el.getAttribute("content")).catch(() => null);
    check(rel + " og:site_name", !!ogSite && ogSite === "Toolbench", ogSite);
    const ogLocale = await page.$eval('meta[property="og:locale"]', (el) => el.getAttribute("content")).catch(() => null);
    check(rel + " og:locale", !!ogLocale && ogLocale === "en_GB", ogLocale);

    const twitterCard = await page.$eval('meta[name="twitter:card"]', (el) => el.getAttribute("content")).catch(() => null);
    check(rel + " twitter:card", !!twitterCard && twitterCard === "summary", twitterCard);
    const twitterTitle = await page.$eval('meta[name="twitter:title"]', (el) => el.getAttribute("content")).catch(() => null);
    check(rel + " twitter:title", !!twitterTitle, twitterTitle);
    const twitterDesc = await page.$eval('meta[name="twitter:description"]', (el) => el.getAttribute("content")).catch(() => null);
    check(rel + " twitter:description", !!twitterDesc, twitterDesc);

    const jsonLd = await page.$eval('script[type="application/ld+json"]', (el) => el.textContent).catch(() => null);
    check(rel + " JSON-LD exists", !!jsonLd, jsonLd ? jsonLd.slice(0, 80) : "none");
    if (jsonLd) {
      try { JSON.parse(jsonLd); check(rel + " JSON-LD valid", true); }
      catch (e) { check(rel + " JSON-LD valid", false, e.message); }
    }

    const robots = await page.$eval('meta[name="robots"]', (el) => el.getAttribute("content")).catch(() => null);
    if (rel === "search.html" || rel === "404.html") {
      check(rel + " robots noindex", robots && robots.indexOf("noindex") > -1, robots);
    } else {
      check(rel + " robots not blocking index", !robots || robots.indexOf("noindex") === -1, robots);
    }

    const h1Count = await page.$$eval("h1", (els) => els.length);
    check(rel + " exactly one h1", h1Count === 1, h1Count);
    const headings = await page.evaluate(() =>
      Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6")).map((h) => ({
        tag: h.tagName.toLowerCase(), text: h.textContent.trim()
      }))
    );
    let lastLevel = 0, headingOk = true;
    for (const h of headings) {
      const level = parseInt(h.tag[1]);
      if (level > lastLevel + 1) headingOk = false;
      lastLevel = level;
    }
    check(rel + " heading hierarchy", headingOk, headings.map(h => h.tag + ": " + h.text.slice(0, 40)).join(" | "));

    const imgsNoAlt = await page.evaluate(() =>
      Array.from(document.querySelectorAll("img:not([alt])")).length
    );
    check(rel + " all images have alt", imgsNoAlt === 0, imgsNoAlt);

    const keywords = await page.$eval('meta[name="keywords"]', (el) => el.getAttribute("content")).catch(() => null);
    check(rel + " no meta keywords", !keywords, keywords);

    const preloadFont = await page.$eval('link[rel="preload"][as="font"]', (el) => el.getAttribute("href")).catch(() => null);
    check(rel + " font preload", !!preloadFont, preloadFont);

    /* the first head script is the external analytics loader, which has
       no text. Find the inline script that carries the theme snippet. */
    const snippet = await page.evaluate(() => {
      const inline = Array.from(document.querySelectorAll("head script:not([src])"));
      const hit = inline.find((s) => s.textContent.indexOf('localStorage.getItem("tb-theme")') > -1);
      return hit ? hit.textContent.trim() : "";
    });
    check(rel + " theme snippet", snippet.indexOf("localStorage.getItem") > -1);
  }

  console.log(fail ? "\n" + fail + " seo check(s) failed" : "\nseo check green");
  await browser.close();
  process.exit(fail ? 1 : 0);
})();