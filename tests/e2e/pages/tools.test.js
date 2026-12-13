/* ==========================================================================
   Devstackio Tools — E2E tests: Tool pages
   Validates every live tool renders without errors and exposes metadata.
   Detailed interactions are tested in their own focused specs.
   Tests are parameterised from the registry
   so adding a new tool automatically gets coverage.
   ========================================================================== */

const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

/* The category comes from the registry, never from a second copy of the
   mapping: a stale `cat` here sent every tool URL to the old flat path. */
function loadRegistry() {
  const src = fs.readFileSync(
    path.resolve(__dirname, "..", "..", "..", "assets", "js", "registry.js"),
    "utf8"
  );
  const window = {};
  vm.runInContext(src, vm.createContext({ window }));
  return window.TB;
}

const TB = loadRegistry();

/* All live tools from the registry — single source of truth.
   No hardcoded list to maintain. */
const LIVE_TOOLS = TB.tools.filter((t) => t.status === "live");

for (const tool of LIVE_TOOLS) {
  const cat = tool.cat;
  const name = tool.name;

  test(`tool page ${tool.id} loads without console errors`, async ({ page }) => {
    expect(cat, `${tool.id} is not in the registry`).toBeTruthy();
    const errors = [];
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const message = msg.text();
      const source = msg.location().url;
      /* The static test server intentionally has no /api routes, and
         sandboxed HTML previews intentionally reject embedded scripts. */
      if (message.startsWith("Failed to load resource: the server responded with a status of 404") &&
          source.startsWith(BASE_URL + "/api/")) return;
      if (["markdown-preview", "html-preview", "html-boilerplate", "invoice"].includes(tool.id) &&
          message.startsWith("Blocked script execution in ") &&
          message.includes("frame is sandboxed and the 'allow-scripts' permission is not set")) return;
      errors.push(message);
    });
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto(BASE_URL + `/tools/${cat}/${tool.id}.html`);
    expect(await page.title()).toContain(name);

    const canonical = page.locator('link[rel="canonical"]');
    if ((await canonical.count()) > 0) {
      await expect(canonical).toHaveAttribute(
        "href",
        `https://www.devstackio.com/tools/${cat}/${tool.id}.html`
      );
    }

    // Tool should render its main container
    const root = page.locator("#tool-root");
    await expect(root).toBeVisible();
    await expect(root).not.toBeEmpty();

    // No unhandled script errors
    if (errors.length > 0) {
      throw new Error(`console errors on ${tool.id}: ${errors.join(" | ")}`);
    }
  });

}

/* The fold on a phone: the tool itself comes first, the sibling nav
   sits right under it, and the "how it works" line — which explains
   what the numbers mean to a reader who already knows the tool — is
   not what pushes the input field below the fold.

   The sibling nav and the "about" section are both appended by the
   toolkit, so their order in the DOM is the toolkit's decision: the
   nav belongs next to the tool, not below a paragraph of prose. */
test("a tool page folds tight on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE_URL + "/tools/text/json-fmt.html");
  await page.locator(".tool-more").waitFor();

  const order = await page.evaluate(() => {
    const more = document.querySelector(".tool-more");
    const about = document.querySelector(".tool-about");
    if (!more || !about) return "missing";
    return more.compareDocumentPosition(about) & Node.DOCUMENT_POSITION_FOLLOWING
      ? "siblings-first"
      : "about-first";
  });
  expect(order, "the sibling nav should come before the about section").toBe("siblings-first");

  /* The how-to line is hidden on a phone. */
  await expect(page.locator(".tool-static-how")).toBeHidden();

  /* And the first field of the tool is on the screen, not below it. */
  const top = await page
    .locator("#tool-root textarea, #tool-root input, #tool-root select")
    .first()
    .evaluate((el) => el.getBoundingClientRect().top);
  expect(top, "the first field should be near the top of a phone screen").toBeLessThan(480);

  /* On a wide screen the line comes back. */
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator(".tool-static-how")).toBeVisible();
});

test("code formatter preserves JavaScript, CSS, and HTML meaning", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/developer/code-format.html");

  await page.fill("#cf-in", "function add(a,b){return a+b;}");
  await expect(page.locator("#cf-out")).toContainText("return a + b");
  const js = await page.locator("#cf-out").textContent();
  expect(await page.evaluate((source) => {
    try {
      new Function(source);
      return true;
    } catch (_error) {
      return false;
    }
  }, js)).toBe(true);

  await page.locator("#cf-mode-css").click();
  await page.fill("#cf-in", ".card .title{color:red;}");
  await expect(page.locator("#cf-out")).toContainText(".card .title");
  await expect(page.locator("#cf-out")).toContainText("color: red;");

  await page.locator("#cf-mode-html").click();
  await page.fill("#cf-in", "<span>hello</span> <span>world</span>");
  await expect(page.locator("#cf-out")).toContainText("hello");
  const htmlText = await page.evaluate((source) => {
    const body = new DOMParser().parseFromString(source, "text/html").body;
    return body.textContent.replace(/\s+/g, " ").trim();
  }, await page.locator("#cf-out").textContent());
  expect(htmlText).toBe("hello world");
});

test("offline IP lookup finds an embedded address", async ({ page }) => {
  await page.goto("/tools/networking/ip-lookup-offline.html");
  await page.locator("#ip-input").fill("127.0.0.1", { timeout: 5000 });
  await page.locator("#ip-lookup").click();
  await expect(page.locator("#ip-status")).toHaveText("Lookup complete");
  await expect(page.locator("#ip-output")).toContainText("Loopback");
});

test("WHOIS lookup sends the target to the same-origin RDAP API", async ({ page }) => {
  await page.route("**/api/rdap?*", async (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("target")).toBe("example.com");
    await route.fulfill({
      status: 200,
      contentType: "application/rdap+json",
      body: JSON.stringify({ objectClassName: "domain", ldhName: "EXAMPLE.COM" }),
    });
  });

  await page.goto(BASE_URL + "/tools/networking/whois.html");
  await page.fill("#who-input", "example.com");
  await page.click("#who-lookup");
  await expect(page.locator("#who-status")).toHaveText("looked up");
  await expect(page.locator("#who-result")).toContainText("EXAMPLE.COM");
});

test("weather tool shows the API's location-local time and time zone", async ({ page }) => {
  await page.route("**/api/weather?*", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      timezone: "Asia/Kolkata",
      latitude: 28.6139,
      longitude: 77.209,
      current: {
        time: "2026-12-12T23:30",
        temperature_2m: 14,
        apparent_temperature: 13,
        relative_humidity_2m: 40,
        wind_speed_10m: 5,
        precipitation: 0,
        weather_code: 1,
      },
      daily: {
        time: ["2026-12-13"],
        weather_code: [1],
        temperature_2m_min: [10],
        temperature_2m_max: [20],
        sunrise: ["2026-12-13T06:00"],
        sunset: ["2026-12-13T18:00"],
      },
    }),
  }));

  await page.goto(BASE_URL + "/tools/calculators/weather-live.html");
  await expect(page.locator("#wx-time")).toHaveText("23:30 (Asia/Kolkata)");
  await expect(page.locator("#wx-days")).toContainText("06:00");
  await expect(page.locator("#wx-days")).toContainText("18:00");
});
