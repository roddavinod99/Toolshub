/* Dev only: theme and contrast compatibility audit.

   Runs the axe-core accessibility engine over every page in BOTH themes and
   BOTH contrast states, then checks the contract itself:

     - every CSS custom property used is defined in both themes
     - the two themes define the same set of tokens (no token added to one
       theme only)
     - both high contrast states override the same tokens, and every one of
       them is a token the normal themes already define
     - color-scheme is set per theme so form controls and scrollbars match
     - the theme and contrast toggles persist and survive a reload

   Thresholds are WCAG 2.2: 4.5:1 for normal text, 3:1 for large text and for
   non-text UI (SC 1.4.3 and 1.4.11). Ratios are not rounded.
   https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
/* axe-core is vendored for dev only, so the audit runs with no install and
   no network. It is MPL-2.0; the licence sits next to the build. */
const AXE = path.join(root, ".shots/vendor/axe-core/axe.min.js");
if (!fs.existsSync(AXE)) {
  console.error("axe-core is missing from .shots/vendor/axe-core/axe.min.js");
  process.exit(1);
}

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "assets/js/registry.js"), "utf8"),
  sandbox
);
const { tools, categories } = sandbox.window.TB;

/* ------------------------------------------------------------------ pages */
const pages = ["index.html"];
categories.forEach((c) => pages.push("tools/" + c.id + ".html"));
tools
  .filter((t) => t.status === "live")
  .forEach((t) => pages.push("tools/" + t.id + ".html"));

const STATES = [
  { name: "dark", theme: "dark", contrast: "normal" },
  { name: "light", theme: "light", contrast: "normal" },
  { name: "dark high", theme: "dark", contrast: "high" },
  { name: "light high", theme: "light", contrast: "high" }
];

/* ------------------------------------------------- the token contract */
function tokenContract() {
  const css = ["base.css", "home.css", "tool.css", "tools.css"]
    .map((f) => fs.readFileSync(path.join(root, "assets/css", f), "utf8"))
    .join("\n");

  /* the :root block, the html[data-theme="light"] block, and the two high
     contrast blocks reached by the attribute */
  const rootBlock = css.match(/:root\s*\{([\s\S]*?)\n\}/);
  const lightBlock = css.match(/html\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/);
  const highDarkBlock = css.match(/html\[data-contrast="high"\]\s*\{([\s\S]*?)\n\}/);
  const highLightBlock = css.match(/html\[data-theme="light"\]\[data-contrast="high"\]\s*\{([\s\S]*?)\n\}/);

  function names(block) {
    const out = {};
    if (!block) return out;
    block[1].replace(/(--[\w-]+)\s*:/g, function (m, name) {
      out[name] = true;
      return m;
    });
    return out;
  }

  const base = names(rootBlock);
  const light = names(lightBlock);
  const highDark = names(highDarkBlock);
  const highLight = names(highLightBlock);

  /* Only colour tokens have to change between themes. Geometry, type and
     motion tokens are shared by design. */
  const COLOURISH = /^(--(ink|signal|ok|panel|rule|on-signal|wait|bad|good|warn|accent))/;
  const colourTokens = (map) =>
    Object.keys(map).filter((k) => COLOURISH.test(k));

  /* every custom property referenced anywhere */
  const used = {};
  css.replace(/var\(\s*(--[\w-]+)\s*(,|\))/g, function (m, name, sep) {
    /* a var() with a fallback is defined even if the token is not */
    if (sep === ",") return m;
    used[name] = true;
    return m;
  });

  const baseColours = colourTokens(base);
  const lightColours = colourTokens(light);
  const highDarkColours = colourTokens(highDark);
  const highLightColours = colourTokens(highLight);
  const missingInLight = baseColours.filter((k) => !light[k]);
  const onlyInLight = lightColours.filter((k) => !base[k]);
  const missingEverywhere = Object.keys(used).filter(
    (k) => !base[k] && !light[k]
  );

  /* both high contrast states have to override the same tokens, and they
     may only override tokens the normal themes already define: a state is
     a re-pointing, not a second palette. */
  const highOnlyDark = highDarkColours.filter((k) => !highLight[k]);
  const highOnlyLight = highLightColours.filter((k) => !highDark[k]);
  const highUnknown = highDarkColours
    .concat(highLightColours)
    .filter((k) => !base[k])
    .filter((k, i, all) => all.indexOf(k) === i);

  return {
    baseTokens: Object.keys(base).length,
    lightTokens: Object.keys(light).length,
    colourTokens: baseColours.length,
    highTokens: highDarkColours.length,
    missingInLight,
    onlyInLight,
    missingEverywhere,
    highOnlyDark,
    highOnlyLight,
    highUnknown
  };
}

(async () => {
  let failures = 0;
  const fail = (msg) => {
    failures++;
    console.log("FAIL " + msg);
  };
  const pass = (msg) => console.log("ok   " + msg);

  /* ------------------------------------------------------ token contract */
  console.log("=== theme token contract ===");
  const tokens = tokenContract();
  if (tokens.missingInLight.length) {
    fail("colour tokens defined in dark but not light: " + tokens.missingInLight.join(", "));
  } else {
    pass("every dark colour token is redefined in light");
  }
  if (tokens.onlyInLight.length) {
    fail("colour tokens defined in light but not dark: " + tokens.onlyInLight.join(", "));
  } else {
    pass("both themes define the same colour token set");
  }
  if (tokens.missingEverywhere.length) {
    fail("tokens used but never defined: " + tokens.missingEverywhere.join(", "));
  } else {
    pass("every var() reference resolves");
  }
  if (tokens.highOnlyDark.length || tokens.highOnlyLight.length) {
    fail(
      "the high contrast states override different tokens (dark only: " +
      tokens.highOnlyDark.join(", ") + "; light only: " +
      tokens.highOnlyLight.join(", ") + ")"
    );
  } else {
    pass("both high contrast states override the same " + tokens.highTokens + " tokens");
  }
  if (tokens.highUnknown.length) {
    fail("high contrast defines tokens the themes do not: " + tokens.highUnknown.join(", "));
  } else {
    pass("high contrast only re-points existing tokens");
  }
  console.log(
    "     " + tokens.baseTokens + " tokens in dark, " + tokens.lightTokens +
    " in light, " + tokens.colourTokens + " of them colour, " +
    tokens.highTokens + " re-pointed in high contrast"
  );

  /* ------------------------------------------------------------ axe-core */
  console.log("\n=== axe-core, all four states ===");
  const browser = await chromium.launch();
  /* Reduced motion so a decorative entrance fade cannot be scanned mid-flight
     and reported as a contrast failure; see the note in qa-pages.js. */
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce"
  });
  const page = await ctx.newPage();
  const axeSource = fs.readFileSync(AXE, "utf8");

  const summary = {};
  STATES.forEach((s) => {
    summary[s.name] = { aa: 0, aaa: 0, pages: 0 };
  });
  const aaViolations = [];
  const aaaViolations = [];

  for (const state of STATES) {
    for (const p of pages) {
      await page.goto("http://127.0.0.1:8817/" + p, { waitUntil: "networkidle" });
      await page.evaluate((s) => {
        localStorage.setItem("tb-theme", s.theme);
        localStorage.setItem("tb-contrast", s.contrast);
        document.documentElement.setAttribute("data-theme", s.theme);
        document.documentElement.setAttribute("data-contrast", s.contrast);
      }, state);
      await page.waitForTimeout(150);

      await page.addScriptTag({ content: axeSource });
      const result = await page.evaluate(async () => {
        /* eslint-disable no-undef */
        return await window.axe.run(document, {
          runOnly: { type: "rule", values: ["color-contrast", "color-contrast-enhanced"] },
          resultTypes: ["violations"]
        });
      });

      summary[state.name].pages++;
      (result.violations || []).forEach(function (viol) {
        /* color-contrast is WCAG 2.2 SC 1.4.3, level AA: a hard requirement.
           color-contrast-enhanced is SC 1.4.6, level AAA: optional. */
        const isAA = viol.id === "color-contrast";
        if (isAA) summary[state.name].aa += viol.nodes.length;
        else summary[state.name].aaa += viol.nodes.length;
        (isAA ? aaViolations : aaaViolations).push({
          page: p,
          state: state.name,
          id: viol.id,
          nodes: viol.nodes.slice(0, 3).map((n) => ({
            target: n.target.join(" "),
            summary: (n.failureSummary || "").split("\n").slice(0, 2).join(" ")
          }))
        });
      });
    }
  }

  STATES.forEach((s) => {
    const row = summary[s.name];
    console.log(
      "     " + s.name.padEnd(11) + row.pages + " pages, " + row.aa +
      " AA failures, " + row.aaa + " below AAA"
    );
  });

  if (aaViolations.length) {
    console.log("\n  --- WCAG AA failures (SC 1.4.3, needs 4.5:1) ---");
    aaViolations.forEach((v) => {
      console.log("  " + v.state.padEnd(11) + v.page.padEnd(34) + v.id);
      v.nodes.forEach((n) => console.log("      " + n.target + "  " + n.summary));
    });
    fail(aaViolations.length + " AA contrast failures");
  } else {
    pass("no WCAG AA contrast failures in any theme or contrast state");
  }

  if (aaaViolations.length) {
    console.log(
      "\n  --- below AAA (SC 1.4.6, needs 7:1) on " + aaaViolations.length +
      " element groups. Level AAA is optional; listed for information ---"
    );
    const seen = {};
    aaaViolations.forEach((v) => {
      v.nodes.forEach((n) => {
        const key = v.state + "|" + n.summary.replace(/[\d.]+/g, "N");
        if (seen[key]) return;
        seen[key] = true;
        console.log("  " + v.state.padEnd(11) + n.target + "  " + n.summary);
      });
    });
  } else {
    pass("no elements below AAA either");
  }

  /* --------------------------------------------------- the toggle itself */
  console.log("\n=== the toggle ===");
  await page.goto("http://127.0.0.1:8817/index.html", { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.removeItem("tb-theme"));
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(300);

  const defaultTheme = await page.evaluate(() =>
    document.documentElement.getAttribute("data-theme")
  );
  if (defaultTheme === "dark") pass("default theme is dark");
  else fail("default theme is " + defaultTheme);

  const schemeDark = await page.evaluate(() =>
    getComputedStyle(document.documentElement).colorScheme
  );
  if (/dark/.test(schemeDark)) pass("color-scheme is dark in the dark theme");
  else fail("color-scheme in dark theme is " + schemeDark);

  await page.locator("#theme").click();
  await page.waitForTimeout(200);
  const afterClick = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute("data-theme"),
    stored: localStorage.getItem("tb-theme"),
    scheme: getComputedStyle(document.documentElement).colorScheme
  }));
  if (afterClick.theme === "light" && afterClick.stored === "light") {
    pass("the toggle switches to light and stores the choice");
  } else {
    fail("the toggle did not switch and store: " + JSON.stringify(afterClick));
  }
  if (/light/.test(afterClick.scheme)) pass("color-scheme is light in the light theme");
  else fail("color-scheme in light theme is " + afterClick.scheme);

  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const afterReload = await page.evaluate(() =>
    document.documentElement.getAttribute("data-theme")
  );
  if (afterReload === "light") pass("the choice survives a reload");
  else fail("after reload the theme is " + afterReload);

  /* ------------------------------------------------- the contrast toggle */
  await page.evaluate(() => localStorage.removeItem("tb-contrast"));
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const c0 = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute("data-contrast"),
    pressed: document.getElementById("contrast").getAttribute("aria-pressed")
  }));
  if (c0.attr === null && c0.pressed === "false") {
    pass("high contrast is off until chosen, and the toggle says so");
  } else {
    fail("the default contrast state is " + JSON.stringify(c0));
  }

  await page.locator("#contrast").click();
  await page.waitForTimeout(200);
  const c1 = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute("data-contrast"),
    stored: localStorage.getItem("tb-contrast"),
    pressed: document.getElementById("contrast").getAttribute("aria-pressed"),
    faint: getComputedStyle(document.documentElement).getPropertyValue("--ink-faint").trim()
  }));
  if (c1.attr === "high" && c1.stored === "high" && c1.pressed === "true") {
    pass("the contrast toggle turns the state on and stores it");
  } else {
    fail("the contrast toggle did not switch and store: " + JSON.stringify(c1));
  }

  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const c2 = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute("data-contrast"),
    faint: getComputedStyle(document.documentElement).getPropertyValue("--ink-faint").trim()
  }));
  if (c2.attr === "high") pass("the contrast choice survives a reload");
  else fail("after reload the contrast state is " + c2.attr);

  await page.locator("#contrast").click();
  await page.waitForTimeout(200);
  const c3 = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute("data-contrast"),
    stored: localStorage.getItem("tb-contrast")
  }));
  if (c3.attr === "normal" && c3.stored === "normal") {
    pass("the toggle turns it off and stores the explicit normal");
  } else {
    fail("the contrast toggle did not turn off: " + JSON.stringify(c3));
  }

  /* the two contrast states must not render the same quiet tier */
  await page.goto("http://127.0.0.1:8817/tools/hex-rgb.html", { waitUntil: "networkidle" });
  const tiers = await page.evaluate(() => {
    function read(c) {
      document.documentElement.setAttribute("data-contrast", c);
      const s = getComputedStyle(document.documentElement);
      return {
        faint: s.getPropertyValue("--ink-faint").trim(),
        rule: s.getPropertyValue("--rule").trim()
      };
    }
    const normal = read("normal");
    const high = read("high");
    document.documentElement.setAttribute("data-contrast", "normal");
    return { normal: normal, high: high };
  });
  if (tiers.normal.faint !== tiers.high.faint && tiers.normal.rule !== tiers.high.rule) {
    pass(
      "high contrast really re-points the quiet tokens (" +
      tiers.normal.faint + "/" + tiers.normal.rule + " vs " +
      tiers.high.faint + "/" + tiers.high.rule + ")"
    );
  } else {
    fail("high contrast did not change the quiet tokens: " + JSON.stringify(tiers));
  }

  /* the two themes must not render the same page */
  await page.goto("http://127.0.0.1:8817/tools/hex-rgb.html", { waitUntil: "networkidle" });
  const bg = await page.evaluate(() => {
    function read(t) {
      document.documentElement.setAttribute("data-theme", t);
      return getComputedStyle(document.body).backgroundColor;
    }
    const d = read("dark");
    const l = read("light");
    document.documentElement.setAttribute("data-theme", "dark");
    return { d: d, l: l };
  });
  if (bg.d !== bg.l) pass("the two themes really paint different surfaces (" + bg.d + " vs " + bg.l + ")");
  else fail("both themes paint the same background " + bg.d);

  await browser.close();
  console.log(
    failures ? "\n" + failures + " theme checks failed" : "\ntheme audit clean"
  );
  process.exit(failures ? 1 : 0);
})();
