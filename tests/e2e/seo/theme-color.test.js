/* ==========================================================================
   DevstackIO Tools — E2E tests: the theme-color meta

   The browser chrome — the tab strip, the address bar on a phone — takes
   its colour from the page's theme-color meta. Without one, the browser
   guesses, and a reader on the light theme gets a dark bar above a pale
   page.

   The meta is in the markup for the dark theme, and site.js keeps it in
   step with the toggle: the content is the page canvas of the theme in
   force, #111111 in the dark theme and #f1faee in the light one.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

const PAGES = ["/", "/tools/text.html", "/tools/text/json-fmt.html"];

for (const p of PAGES) {
  test(`${p} carries exactly one theme-color meta`, async ({ page }) => {
    /* The meta is in the head, so the assertion does not need the page's
       scripts, fonts and registry to finish loading. */
    await page.goto(BASE_URL + p, { waitUntil: "domcontentloaded" });
    const meta = page.locator('meta[name="theme-color"]');
    await expect(meta).toHaveCount(1);
  });

  test(`${p} keeps the theme-color meta next to the color-scheme meta`, async ({ page }) => {
    await page.goto(BASE_URL + p, { waitUntil: "domcontentloaded" });
    const order = await page.evaluate(() => {
      const head = Array.from(document.head.querySelectorAll("meta"));
      const scheme = head.findIndex((m) => m.getAttribute("name") === "color-scheme");
      const theme = head.findIndex((m) => m.getAttribute("name") === "theme-color");
      return { scheme, theme };
    });
    expect(order.scheme).toBeGreaterThanOrEqual(0);
    expect(order.theme).toBe(order.scheme + 1);
  });

  test(`${p} shows the dark canvas in the dark theme`, async ({ page }) => {
    await page.goto(BASE_URL + p, { waitUntil: "domcontentloaded" });
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#111111");
  });
}

test("a stored light theme is reflected in the meta on load", async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("tb-theme", "light");
    } catch (e) {}
  });
  for (const p of PAGES) {
    await page.goto(BASE_URL + p, { waitUntil: "domcontentloaded" });
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#f1faee");
  }
});

test("the theme button flips the meta with the theme", async ({ page }) => {
  await page.goto(BASE_URL + "/");
  const meta = page.locator('meta[name="theme-color"]');
  await expect(meta).toHaveAttribute("content", "#111111");

  const theme = page.locator("#theme");
  await theme.waitFor();
  await theme.click();
  await expect(meta).toHaveAttribute("content", "#f1faee");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await theme.click();
  await expect(meta).toHaveAttribute("content", "#111111");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the meta follows a theme chosen in another tab", async ({ page }) => {
  await page.goto(BASE_URL + "/");
  const meta = page.locator('meta[name="theme-color"]');
  await expect(meta).toHaveAttribute("content", "#111111");

  await page.locator("#theme").waitFor();
  await page.evaluate(() => {
    localStorage.setItem("tb-theme", "light");
    window.dispatchEvent(new StorageEvent("storage", { key: "tb-theme", newValue: "light" }));
  });
  await expect(meta).toHaveAttribute("content", "#f1faee");
});
