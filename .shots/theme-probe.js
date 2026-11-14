/* Dev only: the theme and contrast invariants, checked at the boundaries
   they break.

   node .shots/theme-probe.js

   The rules the site has to keep:

     - dark is the default on every device, whatever the operating system
       asks for;
     - the reader can choose light or dark and have that choice stick;
     - high contrast is a state, not a theme, and is reachable two ways:
       the reader's stored choice, applied before the first paint, and the
       operating system's prefers-contrast query when the reader has not
       chosen;
     - an explicit "normal" beats a high-contrast OS, because turning the
       state off is a choice too.

   The probes sit where the state actually changes, not on the outcome:

     - the raw HTML, read off disk, for the default. The first paint is
       decided by the markup, before any script runs, so that is the only
       honest place to check it.
     - a patched setAttribute, for a stored choice. It records the value
       that was passed, whether the body had been parsed yet, and what the
       browser already thought the colour scheme was. That is the
       first-paint boundary: if the state is applied while document.body
       is still null, the content has not been laid out yet, so there is
       nothing to flash.
     - the computed value of a token the state re-points, for the OS
       query. That distinguishes the media path from the attribute path:
       with the OS asking for more contrast and nothing stored, the
       attribute stays absent and the token must still move.

   Every case runs in a fresh browser context with its own colour scheme
   and contrast preference, so the operating system's settings are part of
   the evidence and nothing leaks from one case to the next.
*/
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const BASE = "http://127.0.0.1:8817";
const THEME_KEY = "tb-theme";
const CONTRAST_KEY = "tb-contrast";

/* the two values each theme paints when the state is off and on */
const FAINT = { normal: "#939b90", high: "#a8b0a5" };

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

/* the state is decided in the head, before the body exists. This records
   the exact call, the value passed, and what the browser knew at the
   time, for both attributes. */
const SPY = () => {
  window.__applied = { theme: null, contrast: null };
  const orig = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    const key = name === "data-theme" ? "theme" : name === "data-contrast" ? "contrast" : null;
    const isTarget =
      this === document.documentElement && key && !window.__applied[key];
    /* the real call goes first, so the evidence is read at the moment
       the attribute is actually in force, not before it */
    const out = orig.call(this, name, value);
    if (isTarget) {
      window.__applied[key] = {
        value: String(value),
        bodyExists: !!document.body,
        readyState: document.readyState,
        scheme: getComputedStyle(this).colorScheme
      };
    }
    return out;
  };
};

async function visit(browser, osScheme, stored, osContrast, storedContrast) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    colorScheme: osScheme,
    contrast: osContrast || "no-preference"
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
      [THEME_KEY, stored]
    );
  }
  if (storedContrast !== undefined) {
    await page.addInitScript(
      ([k, v]) => {
        try {
          if (v === null) localStorage.removeItem(k);
          else localStorage.setItem(k, v);
        } catch (e) {}
      },
      [CONTRAST_KEY, storedContrast]
    );
  }
  await page.goto(BASE + "/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(250);
  /* a real keyboard focus, so :focus-visible is genuinely in play */
  await page.keyboard.press("Tab");
  const s = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute("data-theme"),
    contrast: document.documentElement.getAttribute("data-contrast"),
    scheme: getComputedStyle(document.documentElement).colorScheme,
    bg: getComputedStyle(document.body).backgroundColor,
    faint: getComputedStyle(document.documentElement).getPropertyValue("--ink-faint").trim(),
    signalText: getComputedStyle(document.documentElement).getPropertyValue("--signal-text").trim(),
    ring: document.activeElement
      ? getComputedStyle(document.activeElement).outlineWidth
      : null,
    ringOn: document.activeElement
      ? document.activeElement.tagName.toLowerCase() + "." + (document.activeElement.className || "")
      : null,
    stored: localStorage.getItem("tb-theme"),
    storedContrast: localStorage.getItem("tb-contrast"),
    applied: window.__applied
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
  check(p1.applied.theme !== null, "the theme was set by a script", JSON.stringify(p1.applied.theme));
  if (p1.applied.theme) {
    check(
      p1.applied.theme.value === "light",
      "and the value passed to setAttribute was \"light\"",
      "value=" + p1.applied.theme.value
    );
    check(
      p1.applied.theme.bodyExists === false,
      "and it was set while document.body was still null, so no content had been laid out to flash",
      "bodyExists=" + p1.applied.theme.bodyExists + " readyState=" + p1.applied.theme.readyState
    );
    check(
      /light/.test(p1.applied.theme.scheme),
      "and the browser already knew the colour scheme was light",
      "color-scheme=" + p1.applied.theme.scheme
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

  console.log("\n=== high contrast, default and OS-driven ===");

  const h0 = await visit(browser, "dark", undefined, "no-preference", undefined);
  check(h0.contrast === null, "with no stored choice the attribute stays absent", "data-contrast=" + String(h0.contrast));
  check(h0.faint === FAINT.normal, "and the normal faint tier is in force", "--ink-faint=" + h0.faint);
  check(h0.ring === "2px", "and the focus ring keeps its normal 2px width", "outline-width=" + h0.ring + " on " + h0.ringOn);

  const h1 = await visit(browser, "dark", undefined, "more", undefined);
  check(h1.contrast === null, "a high-contrast OS still writes no attribute", "data-contrast=" + String(h1.contrast));
  check(h1.faint === FAINT.high, "but the media query re-points the faint tier", "--ink-faint=" + h1.faint);
  check(h1.ring === "3px", "and the media query thickens the focus ring too", "outline-width=" + h1.ring + " on " + h1.ringOn);
  check(h1.storedContrast === null, "and nothing was written to storage", "tb-contrast=" + String(h1.storedContrast));

  const h2 = await visit(browser, "dark", undefined, "more", "normal");
  check(h2.contrast === "normal", "a stored normal choice wins over a high-contrast OS", "data-contrast=" + h2.contrast);
  check(h2.faint === FAINT.normal, "and the normal faint tier is in force", "--ink-faint=" + h2.faint);
  check(h2.ring === "2px", "and the focus ring stays at 2px", "outline-width=" + h2.ring);

  const h3 = await visit(browser, "dark", undefined, "no-preference", "banana");
  check(h3.contrast === null, "an unknown stored contrast leaves the attribute absent", "data-contrast=" + String(h3.contrast));
  check(h3.faint === FAINT.normal, "and the page stays normal", "--ink-faint=" + h3.faint);

  console.log("\n=== a stored contrast choice is applied before the first paint ===");

  const h4 = await visit(browser, "dark", undefined, "no-preference", "high");
  check(h4.applied.contrast !== null, "the contrast state was set by a script", JSON.stringify(h4.applied.contrast));
  if (h4.applied.contrast) {
    check(
      h4.applied.contrast.value === "high",
      "and the value passed to setAttribute was \"high\"",
      "value=" + h4.applied.contrast.value
    );
    check(
      h4.applied.contrast.bodyExists === false,
      "and it was set while document.body was still null",
      "bodyExists=" + h4.applied.contrast.bodyExists + " readyState=" + h4.applied.contrast.readyState
    );
    check(
      /dark/.test(h4.applied.contrast.scheme),
      "and the colour scheme was already dark",
      "color-scheme=" + h4.applied.contrast.scheme
    );
  }
  check(h4.contrast === "high", "and the page ends up in high contrast", "data-contrast=" + h4.contrast);
  check(h4.faint === FAINT.high, "and the high faint tier is painted", "--ink-faint=" + h4.faint);
  check(h4.ring === "3px", "and the attribute path thickens the focus ring", "outline-width=" + h4.ring + " on " + h4.ringOn);
  check(h4.storedContrast === "high", "and the choice was not duplicated", "tb-contrast=" + h4.storedContrast);

  console.log("\n=== the toggle ===");

  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      colorScheme: "light",
      contrast: "more"
    });
    const page = await ctx.newPage();
    await page.goto(BASE + "/index.html", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      localStorage.removeItem("tb-theme");
      localStorage.removeItem("tb-contrast");
    });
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

    /* the OS is asking for more contrast, so the first click must turn the
       state off and the choice must beat the query on the next load */
    const hc0 = await page.evaluate(() => ({
      attr: document.documentElement.getAttribute("data-contrast"),
      faint: getComputedStyle(document.documentElement).getPropertyValue("--ink-faint").trim(),
      pressed: document.getElementById("contrast").getAttribute("aria-pressed"),
      label: document.getElementById("contrast").getAttribute("aria-label")
    }));
    check(hc0.attr === null, "before the choice the contrast attribute is absent", "data-contrast=" + String(hc0.attr));
    check(hc0.faint === FAINT.high, "and the OS query is painting high contrast", "--ink-faint=" + hc0.faint);
    check(hc0.pressed === "true", "and the toggle reports itself pressed", "aria-pressed=" + hc0.pressed);
    check(!!hc0.label && /off/i.test(hc0.label), "and says it will turn the state off", "aria-label=" + hc0.label);

    await page.locator("#contrast").click();
    await page.waitForTimeout(150);
    const hcOff = await page.evaluate(() => ({
      attr: document.documentElement.getAttribute("data-contrast"),
      stored: localStorage.getItem("tb-contrast"),
      faint: getComputedStyle(document.documentElement).getPropertyValue("--ink-faint").trim(),
      pressed: document.getElementById("contrast").getAttribute("aria-pressed")
    }));
    check(hcOff.attr === "normal", "the toggle writes an explicit normal", "data-contrast=" + hcOff.attr);
    check(hcOff.stored === "normal", "and remembers it", "tb-contrast=" + String(hcOff.stored));
    check(hcOff.faint === FAINT.normal, "and the normal faint tier is painted", "--ink-faint=" + hcOff.faint);
    check(hcOff.pressed === "false", "and the toggle reports itself unpressed", "aria-pressed=" + hcOff.pressed);

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(200);
    const hcReload = await page.evaluate(() => ({
      attr: document.documentElement.getAttribute("data-contrast"),
      faint: getComputedStyle(document.documentElement).getPropertyValue("--ink-faint").trim()
    }));
    check(hcReload.attr === "normal", "the explicit normal survives a reload", "data-contrast=" + hcReload.attr);
    check(hcReload.faint === FAINT.normal, "and still beats the high-contrast OS", "--ink-faint=" + hcReload.faint);

    await page.locator("#contrast").click();
    await page.waitForTimeout(150);
    const hcOn = await page.evaluate(() => ({
      attr: document.documentElement.getAttribute("data-contrast"),
      stored: localStorage.getItem("tb-contrast"),
      faint: getComputedStyle(document.documentElement).getPropertyValue("--ink-faint").trim()
    }));
    check(hcOn.attr === "high", "the toggle switches high contrast on", "data-contrast=" + hcOn.attr);
    check(hcOn.stored === "high", "and stores that", "tb-contrast=" + String(hcOn.stored));
    check(hcOn.faint === FAINT.high, "and the high faint tier is painted", "--ink-faint=" + hcOn.faint);

    await ctx.close();
  }

  console.log("\n=== two tabs, one choice ===");
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, contrast: "no-preference" });
    const page = await ctx.newPage();
    await page.goto(BASE + "/index.html", { waitUntil: "networkidle" });
    const other = await ctx.newPage();
    await other.goto(BASE + "/index.html", { waitUntil: "networkidle" });

    await page.locator("#theme").click();
    await page.waitForTimeout(400);
    const theme = await other.evaluate(() => document.documentElement.getAttribute("data-theme"));
    check(theme === "light", "a theme choice in one tab reaches the other", "data-theme=" + theme);

    await page.locator("#contrast").click();
    await page.waitForTimeout(400);
    const contrast = await other.evaluate(() => document.documentElement.getAttribute("data-contrast"));
    check(contrast === "high", "a contrast choice in one tab reaches the other", "data-contrast=" + contrast);

    /* clearing the choice is not the same as choosing normal: the other tab
       must go back to letting the OS decide, so the attribute is removed */
    await page.evaluate(() => localStorage.removeItem("tb-contrast"));
    await page.waitForTimeout(400);
    const cleared = await other.evaluate(() => ({
      attr: document.documentElement.getAttribute("data-contrast")
    }));
    check(
      cleared.attr === null,
      "clearing the stored choice in one tab removes the attribute in the other, rather than pinning normal",
      "data-contrast=" + String(cleared.attr)
    );
    const clearedBtn = await other.evaluate(() =>
      document.getElementById("contrast").getAttribute("aria-pressed")
    );
    check(
      clearedBtn === "false",
      "and the other tab's toggle goes back to reporting the state off",
      "aria-pressed=" + clearedBtn
    );

    await ctx.close();
  }

  await browser.close();
  console.log(bad ? "\n" + bad + " theme invariant(s) broken" : "\nevery theme invariant holds");
  process.exit(bad ? 1 : 0);
})();
