/* Dev only: theme compatibility audit.

   Runs the axe-core accessibility engine over every page in BOTH the dark and
   the light theme, then checks the theme contract itself:

     - every CSS custom property used is defined in both themes
     - the two themes define the same set of tokens (no token added to one
       theme only)
     - color-scheme is set per theme so form controls and scrollbars match
     - the toggle persists and survives a reload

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

const THEMES = ["dark", "light"];

/* ------------------------------------------------- the token contract */
function tokenContract() {
  const css = ["base.css", "home.css", "tool.css", "tools.css"]
    .map((f) => fs.readFileSync(path.join(root, "assets/css", f), "utf8"))
    .join("\n");

  /* the :root block and the html[data-theme="light"] block */
  const rootBlock = css.match(/:root\s*\{([\s\S]*?)\n\}/);
  const lightBlock = css.match(/html\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/);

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
  const missingInLight = baseColours.filter((k) => !light[k]);
  const onlyInLight = lightColours.filter((k) => !base[k]);
  const missingEverywhere = Object.keys(used).filter(
    (k) => !base[k] && !light[k]
  );

  return {
    baseTokens: Object.keys(base).length,
    lightTokens: Object.keys(light).length,
    colourTokens: baseColours.length,
    missingInLight,
    onlyInLight,
    missingEverywhere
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
  console.log(
    "     " + tokens.baseTokens + " tokens in dark, " + tokens.lightTokens +
    " in light, " + tokens.colourTokens + " of them colour"
  );

  /* ------------------------------------------------------------ axe-core */
  console.log("\n=== axe-core, both themes ===");
  const browser = await chromium.launch();
  /* Reduced motion so a decorative entrance fade cannot be scanned mid-flight
     and reported as a contrast failure; see the note in qa-pages.js. */
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce"
  });
  const page = await ctx.newPage();
  const axeSource = fs.readFileSync(AXE, "utf8");

  const summary = {
    dark: { aa: 0, aaa: 0, pages: 0 },
    light: { aa: 0, aaa: 0, pages: 0 }
  };
  const aaViolations = [];
  const aaaViolations = [];

  for (const theme of THEMES) {
    for (const p of pages) {
      await page.goto("http://127.0.0.1:8817/" + p, { waitUntil: "networkidle" });
      await page.evaluate((t) => {
        localStorage.setItem("tb-theme", t);
        document.documentElement.setAttribute("data-theme", t);
      }, theme);
      await page.waitForTimeout(150);

      await page.addScriptTag({ content: axeSource });
      const result = await page.evaluate(async () => {
        /* eslint-disable no-undef */
        return await window.axe.run(document, {
          runOnly: { type: "rule", values: ["color-contrast", "color-contrast-enhanced"] },
          resultTypes: ["violations"]
        });
      });

      summary[theme].pages++;
      (result.violations || []).forEach(function (viol) {
        /* color-contrast is WCAG 2.2 SC 1.4.3, level AA: a hard requirement.
           color-contrast-enhanced is SC 1.4.6, level AAA: optional. */
        const isAA = viol.id === "color-contrast";
        if (isAA) summary[theme].aa += viol.nodes.length;
        else summary[theme].aaa += viol.nodes.length;
        (isAA ? aaViolations : aaaViolations).push({
          page: p,
          theme: theme,
          id: viol.id,
          nodes: viol.nodes.slice(0, 3).map((n) => ({
            target: n.target.join(" "),
            summary: (n.failureSummary || "").split("\n").slice(0, 2).join(" ")
          }))
        });
      });
    }
  }

  console.log(
    "     dark:  " + summary.dark.pages + " pages, " + summary.dark.aa +
    " AA failures, " + summary.dark.aaa + " below AAA"
  );
  console.log(
    "     light: " + summary.light.pages + " pages, " + summary.light.aa +
    " AA failures, " + summary.light.aaa + " below AAA"
  );

  if (aaViolations.length) {
    console.log("\n  --- WCAG AA failures (SC 1.4.3, needs 4.5:1) ---");
    aaViolations.forEach((v) => {
      console.log("  " + v.theme.padEnd(6) + v.page.padEnd(34) + v.id);
      v.nodes.forEach((n) => console.log("      " + n.target + "  " + n.summary));
    });
    fail(aaViolations.length + " AA contrast failures");
  } else {
    pass("no WCAG AA contrast failures in either theme");
  }

  if (aaaViolations.length) {
    console.log(
      "\n  --- below AAA (SC 1.4.6, needs 7:1) on " + aaaViolations.length +
      " element groups. Level AAA is optional; listed for information ---"
    );
    const seen = {};
    aaaViolations.forEach((v) => {
      v.nodes.forEach((n) => {
        const key = v.theme + "|" + n.summary.replace(/[\d.]+/g, "N");
        if (seen[key]) return;
        seen[key] = true;
        console.log("  " + v.theme.padEnd(6) + n.target + "  " + n.summary);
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
