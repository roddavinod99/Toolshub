/* Dev only: QA for static site pages (home, about, contact, 404, all-tools, search,
   category indexes). Uses Playwright to check:
   - title present
   - theme snippet present
   - masthead + footer rendered
   - internal links return 200
   - no horizontal overflow at 390px and 1440px
   - no console errors
   - axe accessibility (WCAG AA)
   - canonical, OG, Twitter, JSON-LD present on all pages
*/
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const manifest = require("./page-manifest");

const BASE = "http://127.0.0.1:8817";
const root = path.resolve(__dirname, "..");

let fail = 0;
const check = (name, ok, detail) => {
  if (!ok) {
    fail++;
    console.log("FAIL " + name + (detail ? "  -> " + detail : ""));
  } else {
    console.log("ok   " + name);
  }
};

(async () => {
  const browser = await chromium.launch();
  /* Reduced motion, deliberately. The homepage fades its bench cells in over
     ~725ms; a scan that runs during that fade measures a half-transparent
     colour and reports a contrast failure the settled page never has. Motion
     is orthogonal to contrast, and the site already honours this preference
     (base.css zeroes transitions, home.js skips the reveal), so the audit
     measures the page as it actually reads once it has settled. */
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();

  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));

  const allPages = manifest.pages;

  for (const p of allPages) {
    const fullUrl = BASE + p.url;
    await page.goto(fullUrl, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(300);

    /* title */
    const title = await page.title();
    check(p.type + " " + p.url + " title", title.length > 0, title);

    /* theme snippet present. The first head script is the external
       analytics loader, so look at the inline scripts instead. */
    const snippet = await page.evaluate(() => {
      const inline = Array.from(document.querySelectorAll("head script:not([src])"));
      const hit = inline.find((s) => s.textContent.indexOf('localStorage.getItem("tb-theme")') > -1);
      return hit ? hit.textContent.trim() : "";
    });
    check(p.type + " " + p.url + " theme snippet", snippet.indexOf("localStorage.getItem") > -1, snippet.slice(0, 80));

    /* masthead + footer */
    const hasMasthead = await page.$("#masthead") !== null;
    const hasFooter = await page.$("#footer") !== null;
    check(p.type + " " + p.url + " masthead", hasMasthead);
    check(p.type + " " + p.url + " footer", hasFooter);

    /* canonical, OG, Twitter, JSON-LD */
    const canonical = await page.$eval('link[rel="canonical"]', (el) => el.getAttribute("href")).catch(() => null);
    const ogTitle = await page.$eval('meta[property="og:title"]', (el) => el.getAttribute("content")).catch(() => null);
    const ogDesc = await page.$eval('meta[property="og:description"]', (el) => el.getAttribute("content")).catch(() => null);
    const ogUrl = await page.$eval('meta[property="og:url"]', (el) => el.getAttribute("content")).catch(() => null);
    const ogSite = await page.$eval('meta[property="og:site_name"]', (el) => el.getAttribute("content")).catch(() => null);
    const twitterCard = await page.$eval('meta[name="twitter:card"]', (el) => el.getAttribute("content")).catch(() => null);
    const jsonLd = await page.$eval('script[type="application/ld+json"]', (el) => el.textContent).catch(() => null);

    check(p.type + " " + p.url + " canonical", !!canonical, canonical);
    check(p.type + " " + p.url + " og:title", !!ogTitle, ogTitle);
    check(p.type + " " + p.url + " og:description", !!ogDesc, ogDesc);
    check(p.type + " " + p.url + " og:url", !!ogUrl, ogUrl);
    check(p.type + " " + p.url + " og:site_name", !!ogSite, ogSite);
    check(p.type + " " + p.url + " twitter:card", !!twitterCard, twitterCard);
    check(p.type + " " + p.url + " JSON-LD", !!jsonLd, jsonLd ? jsonLd.slice(0, 80) : "none");

    /* check JSON-LD validity */
    if (jsonLd) {
      try {
        JSON.parse(jsonLd);
        check(p.type + " " + p.url + " JSON-LD valid", true);
      } catch (e) {
        check(p.type + " " + p.url + " JSON-LD valid", false, e.message);
      }
    }

    /* overflow check at 1440px and 390px.
       Measure documentElement, not body: a flex row that pushes past the
       viewport widens the root scroller while body can still report the
       viewport width, which is how the masthead overflow stayed green here
       while every phone showed it. Name the widest offender in the failure so
       the next regression is a one-line diagnosis. */
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(100);
      const overflow = await page.evaluate(() => {
        const de = document.documentElement;
        const over = de.scrollWidth - window.innerWidth;
        let offender = "";
        if (over > 0) {
          let worst = null;
          let worstRight = 0;
          const all = document.body.querySelectorAll("*");
          for (let i = 0; i < all.length; i++) {
            const r = all[i].getBoundingClientRect();
            if (r.right > worstRight) { worstRight = r.right; worst = all[i]; }
          }
          if (worst) {
            const cls = typeof worst.className === "string" && worst.className.trim()
              ? "." + worst.className.trim().split(/\s+/).join(".")
              : "";
            offender = worst.tagName.toLowerCase() + (worst.id ? "#" + worst.id : "") +
              cls + " right=" + Math.round(worstRight);
          }
        }
        return { over: over, sw: de.scrollWidth, vw: window.innerWidth, offender: offender };
      });
      check(
        p.type + " " + p.url + " no overflow @" + width + "px",
        overflow.over <= 0,
        overflow.sw + " > " + overflow.vw + "  " + overflow.offender
      );
    }

    /* no console errors */
    check(p.type + " " + p.url + " no console errors", errors.length === 0, errors.join(" | "));
    errors.length = 0;
  }

  /* theme snippet identical on all pages (reuse theme-snippet logic) */
  const { checkAll } = require("./theme-snippet");
  const snippetBad = checkAll();
  check("theme snippet identical on all pages", snippetBad === 0);

  /* axe accessibility on a sample of pages (home, category, tool, site) */
  const axe = require("./axe-runner");
  const samplePages = [
    BASE + "/",
    BASE + "/tools/calculators.html",
    BASE + "/tools/bmi.html",
    BASE + "/about.html",
    BASE + "/privacy.html"
  ];
  for (const sp of samplePages) {
    await page.goto(sp, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(300);
    const results = await axe.run(page);
    const detail = results.violations
      .map((v) => v.id + " " + v.nodes.map((n) => n.target.join(" ") + " [" + n.html.slice(0, 120) + "]").join(" | "))
      .join(" ;; ");
    check(sp + " WCAG AA", results.violations.length === 0, detail);
  }

  /* The bench must keep ticking for readers who ask for reduced motion. The
     reveal used to `return` before the 1s refresh was installed, freezing the
     clock and digest for exactly those readers. Raised by hand: the probe read
     11:22:22 twice, a second apart. */
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);
  const clockA = await page.textContent('[data-cell="clock"]');
  await page.waitForTimeout(1300);
  const clockB = await page.textContent('[data-cell="clock"]');
  check("home bench refreshes under reduced motion", clockA !== clockB,
    clockA + " then " + clockB);

  /* link check - sample internal links. Resolve each href against the
     page it was found on, not the site root: category pages link to
     "bmi.html", which is /tools/bmi.html, not /bmi.html. */
  const allHrefs = [];
  for (const p of allPages) {
    await page.goto(BASE + p.url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(200);
    const hrefs = await page.evaluate(() =>
      Array.from(document.querySelectorAll("a[href]")).map((a) => a.getAttribute("href"))
    );
    for (const raw of hrefs) {
      if (raw) allHrefs.push({ raw: raw, base: page.url() });
    }
  }
  const skip = /^(#|mailto:|https?:|data:)/;
  const targets = new Map();
  for (const link of allHrefs) {
    if (skip.test(link.raw)) continue;
    targets.set(new URL(link.raw, link.base).href, link.raw);
  }
  const broken = [];
  for (const [url, raw] of targets) {
    try {
      const res = await page.request.get(url);
      if (res.status() !== 200) broken.push(raw + " -> " + url + " (" + res.status() + ")");
    } catch (e) {
      broken.push(raw + " -> " + url + " (" + e.message + ")");
    }
  }
  check("no broken internal links (sample)", broken.length === 0, broken.slice(0, 10).join(", "));

  await browser.close();
  console.log(fail ? "\n" + fail + " qa-pages check(s) failed" : "\nqa-pages check green");
  process.exit(fail ? 1 : 0);
})();