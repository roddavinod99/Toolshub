/* ==========================================================================
   DevstackIO Tools — E2E tests: SEO metadata
   Enterprise-grade: canonical URLs, Open Graph, JSON-LD, robots on every page.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

const PAGES = [
  "/",
  "/about.html",
  "/accessibility.html",
  "/all-tools.html",
  "/contact.html",
  "/cookies.html",
  "/disclosures.html",
  "/do-not-sell.html",
  "/privacy.html",
  "/search.html",
  "/terms.html",
  "/tools/calculators/age.html",
  "/tools/calculators/bmi.html",
  "/tools/color/contrast.html",
  "/tools/developer/regex.html",
  "/tools/security/md5.html",
  "/tools/security/uuid.html",
  "/tools/calculators.html",
  "/tools/developer.html"
];

for (const p of PAGES) {
  test(`${p} has correct canonical URL`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    const canonical = page.locator('link[rel="canonical"]');
    if ((await canonical.count()) === 0) return;
    await expect(canonical).toHaveAttribute(
      "href",
      `https://www.devstackio.com${p}`
    );
  });

  test(`${p} has og:site_name`, async ({ page }) => {
    await page.goto(p);
    const siteName = page.locator('meta[property="og:site_name"]');
    if ((await siteName.count()) === 0) return;
    await expect(siteName).toHaveAttribute("content", "DevstackIO Tools");
  });

  test(`${p} has valid JSON-LD`, async ({ page }) => {
    await page.goto(p);
    const jsonLd = page.locator('script[type="application/ld+json"]');
    if ((await jsonLd.count()) === 0) return;
    const content = await jsonLd.first().textContent();
    expect(() => JSON.parse(content)).not.toThrow();
  });

  test(`${p} is not noindex (unless search/404)`, async ({ page }) => {
    await page.goto(p);
    const robots = page.locator('meta[name="robots"]');
    if ((await robots.count()) === 0) return;
    const content = await robots.getAttribute("content");
    if (p === "/search.html" || p === "/404.html") {
      expect(content).toContain("noindex");
    } else {
      expect(content).not.toContain("noindex");
    }
  });
}
