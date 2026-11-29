/* ==========================================================================
   Devstackio Tools — E2E tests: Category pages
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

const CATEGORIES = [
  "calculators",
  "networking",
  "security",
  "text",
  "character",
  "image",
  "developer",
  "color",
  "converters",
  "generators"
];

for (const cat of CATEGORIES) {
  test(`category page ${cat} loads with correct title`, async ({ page }) => {
    await page.goto(BASE_URL + `/tools/${cat}.html`);
    await expect(page).toHaveTitle(new RegExp(cat, "i"));
    await expect(page.locator("h1")).toBeVisible();
  });

  test(`category page ${cat} has no broken tool links`, async ({ page }) => {
    await page.goto(BASE_URL + `/tools/${cat}.html`);
    const links = page.locator("a[href*='tools/']");
    const count = await links.count();
    const broken = [];
    for (let i = 0; i < count; i++) {
      const href = await links.nth(i).getAttribute("href");
      if (!href) continue;
      const res = await page.request.get(new URL(href, page.url()).href);
      if (res.status() !== 200) broken.push(`${href} (${res.status()})`);
    }
    if (broken.length > 0) {
      throw new Error(`broken links on category ${cat}: ${broken.join(", ")}`);
    }
  });
}
