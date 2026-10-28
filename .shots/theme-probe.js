/* Dev only: the theme invariants, checked at the boundaries they break.

   node .shots/theme-probe.js

   The rule the site has to keep: dark is the default on every device,
   whatever the operating system asks for, and the reader can choose
   light or dark and have that choice stick.

   The probes sit where the theme actually changes, not on the outcome:

     - the raw HTML, read off disk, for the default. The first paint is
       decided by the markup, before any script runs, so that is the
       only honest place to check it.
     - a patched setAttribute, for a stored choice. It records the value
       that was passed, whether the body had been parsed yet, and what
       the browser already thought the colour scheme was. That is the
       first-paint boundary: if the theme is applied while document.body
       is still null, the content has not been laid out yet, so there is
       nothing to flash.

   Every case runs in a fresh browser context with its own colour
   scheme, so the operating system's preference is part of the evidence
   and nothing leaks from one case to the next.
*/
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const BASE = "http://127.0.0.1:8817";
const KEY = "tb-theme";

let bad = 0;
function check(ok, label, evidence) {
  if (!ok) bad++;
  console.log("  " + (ok ? "PASS" : "FAIL") + "  " + label + (evidence ? "   " + evidence : ""));
}

/* every page, read off disk, so the check does not depend on a browser */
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

/* the theme is decided in the head, before the body exists. This records
   the exact call, the value passed, and what the browser knew at the
   time. */
const SPY = () => {
  window.__theme = { applied: null };
  const orig = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    const isTheme =
      this === document.documentElement && name === "data-theme" && !window.__theme.applied;
    /* the real call goes first, so the evidence is read at the moment
       the attribute is actually in force, not before it */
    const out = orig.call(this, name, value);
    if (isTheme) {
      window.__theme.applied = {
        value: String(value),
        bodyExists: !!document.body,
        readyState: document.readyState,
        scheme: getComputedStyle(this).colorScheme
      };
    }
    return out;
  };
};

async function visit(browser, osScheme, stored) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    colorScheme: osScheme
  });
  await ctx.addInitScript(SPY);
  const page = await ctx.newPage();
  if (stored !== undefined) {
    await page.addInitScript(
      ([k, v]) => {
        try {
          if (v === null) localStorage.removeItem(k);
          else localStorage.setItem(k, v);
        } catch (e) {}
      },
      [KEY, stored]
    );
  }
  await page.goto(BASE + "/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(250);
  const s = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute("data-theme"),
    scheme: getComputedStyle(document.documentElement).colorScheme,
    bg: getComputedStyle(document.body).backgroundColor,
    stored: localStorage.getItem("tb-theme"),
    applied: window.__theme ? window.__theme.applied : null
  }));
  await ctx.close();
  return s;
}

(async () => {
  const browser = await chromium.launch();

  console.log("=== the default is dark, decided by the markup ===");
  const files = pages();
  const wrong = files.filter((f) => {
    const head = fs.readFileSync(f, "utf8").slice(0, 400);
    return !/<html[^>]*\sdata-theme="dark"/.test(head);
  });
  check(
    wrong.length === 0,
    "every page ships with data-theme=\"dark\" on the html tag",
    wrong.length ? wrong.map((f) => path.relative(root, f)).join(", ") : files.length + " pages checked"
  );

  console.log("\n=== the default is dark on every device ===");

  const d1 = await visit(browser, "light", undefined);
  check(d1.theme === "dark", "a device set to light gets the dark theme", "data-theme=" + d1.theme);
  check(/dark/.test(d1.scheme), "and the colour scheme says dark", d1.scheme);
  check(d1.stored === null, "and nothing was written to storage", "tb-theme=" + String(d1.stored));

  const d2 = await visit(browser, "dark", undefined);
  check(d2.theme === "dark", "a device set to dark gets the dark theme", "data-theme=" + d2.theme);
  check(d2.stored === null, "and nothing was written to storage", "tb-theme=" + String(d2.stored));

  const d3 = await visit(browser, "no-preference", undefined);
  check(d3.theme === "dark", "a device with no preference gets the dark theme", "data-theme=" + d3.theme);

  console.log("\n=== a stored choice is applied before the first paint ===");

  const p1 = await visit(browser, "dark", "light");
  check(p1.applied !== null, "the theme was set by a script", JSON.stringify(p1.applied));
  if (p1.applied) {
    check(
      p1.applied.value === "light",
      "and the value passed to setAttribute was \"light\"",
      "value=" + p1.applied.value
    );
    check(
      p1.applied.bodyExists === false,
      "and it was set while document.body was still null, so no content had been laid out to flash",
      "bodyExists=" + p1.applied.bodyExists + " readyState=" + p1.applied.readyState
    );
    check(
      /light/.test(p1.applied.scheme),
      "and the browser already knew the colour scheme was light",
      "color-scheme=" + p1.applied.scheme
    );
  }
  check(p1.theme === "light", "and the page ends up light", "data-theme=" + p1.theme);

  console.log("\n=== the reader's choice wins ===");

  const l1 = await visit(browser, "dark", "light");
  check(l1.theme === "light", "a stored light choice is honoured on a dark device", "data-theme=" + l1.theme);
  check(/light/.test(l1.scheme), "and the colour scheme says light", l1.scheme);

  const l2 = await visit(browser, "light", "light");
  check(l2.theme === "light", "a stored light choice is honoured on a light device", "data-theme=" + l2.theme);

  const k1 = await visit(browser, "light", "dark");
  check(k1.theme === "dark", "a stored dark choice is honoured on a light device", "data-theme=" + k1.theme);
  check(/dark/.test(k1.scheme), "and the colour scheme says dark", k1.scheme);

  console.log("\n=== rubbish in storage cannot break the page ===");

  const g1 = await visit(browser, "light", "banana");
  check(g1.theme === "dark", "an unknown stored theme leaves the page dark", "data-theme=" + g1.theme);
  check(/dark/.test(g1.scheme), "and the colour scheme says dark", g1.scheme);
  check(g1.bg === "rgb(17, 17, 17)", "and the page is still painted dark", g1.bg);

  console.log("\n=== the toggle ===");

  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: "light" });
    const page = await ctx.newPage();
    await page.goto(BASE + "/index.html", { waitUntil: "networkidle" });
    await page.evaluate(() => localStorage.removeItem("tb-theme"));
    await page.reload({ waitUntil: "networkidle" });

    const labelDark = await page.locator("#theme").getAttribute("aria-label");
    check(
      !!labelDark && /light/i.test(labelDark),
      "in the dark theme the button says it will offer light",
      "aria-label=" + String(labelDark)
    );

    await page.locator("#theme").click();
    await page.waitForTimeout(150);
    const on = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute("data-theme"),
      stored: localStorage.getItem("tb-theme"),
      scheme: getComputedStyle(document.documentElement).colorScheme
    }));
    check(on.theme === "light", "the toggle switches to light", "data-theme=" + on.theme);
    check(on.stored === "light", "and stores the choice", "tb-theme=" + String(on.stored));
    check(/light/.test(on.scheme), "and the colour scheme says light", on.scheme);

    const labelLight = await page.locator("#theme").getAttribute("aria-label");
    check(
      !!labelLight && /dark/i.test(labelLight),
      "in the light theme the button says it will offer dark",
      "aria-label=" + String(labelLight)
    );

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(200);
    const back = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    check(back === "light", "the choice survives a reload", "data-theme=" + back);

    await page.locator("#theme").click();
    await page.waitForTimeout(150);
    const off = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute("data-theme"),
      stored: localStorage.getItem("tb-theme")
    }));
    check(off.theme === "dark", "the toggle switches back to dark", "data-theme=" + off.theme);
    check(off.stored === "dark", "and stores that too", "tb-theme=" + String(off.stored));

    await ctx.close();
  }

  console.log("\n=== two tabs, one choice ===");
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(BASE + "/index.html", { waitUntil: "networkidle" });
    const other = await ctx.newPage();
    await other.goto(BASE + "/index.html", { waitUntil: "networkidle" });
    await page.locator("#theme").click();
    await page.waitForTimeout(400);
    const s = await other.evaluate(() => document.documentElement.getAttribute("data-theme"));
    check(s === "light", "a choice in one tab reaches the other", "data-theme=" + s);
    await ctx.close();
  }

  await browser.close();
  console.log(bad ? "\n" + bad + " theme invariant(s) broken" : "\nevery theme invariant holds");
  process.exit(bad ? 1 : 0);
})();
