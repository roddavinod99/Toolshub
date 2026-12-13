/* ==========================================================================
   Devstackio Tools — E2E tests: SEO metadata
   Browser spot checks; all authored canonical URLs are checked by node:test.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

const PAGES = [
  "/",
  "/tools/calculators.html",
  "/tools/calculators/bmi.html"
];

for (const p of PAGES) {
  test(`${p} has correct canonical URL`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    await expect(canonical).toHaveAttribute(
      "href",
      `https://www.devstackio.com${p}`
    );
  });

  test(`${p} has og:site_name`, async ({ page }) => {
    await page.goto(p);
    const siteName = page.locator('meta[property="og:site_name"]');
    await expect(siteName).toHaveCount(1);
    await expect(siteName).toHaveAttribute("content", "Devstackio Tools");
  });

  test(`${p} has valid JSON-LD`, async ({ page }) => {
    await page.goto(p);
    const jsonLd = page.locator('script[type="application/ld+json"]');
    expect(await jsonLd.count()).toBeGreaterThan(0);
    const content = await jsonLd.first().textContent();
    expect(() => JSON.parse(content)).not.toThrow();
  });

  test(`${p} is not noindex`, async ({ page }) => {
    await page.goto(p);
    const robots = page.locator('meta[name="robots"]');
    if ((await robots.count()) === 0) return;
    const content = await robots.getAttribute("content");
    expect(content).not.toContain("noindex");
  });
}

test("the search page is noindex", async ({ page }) => {
  await page.goto("/search.html");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
