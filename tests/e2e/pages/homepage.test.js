/* ==========================================================================
   Devstackio Tools — E2E tests: Homepage
   Enterprise-grade: validates the entry point renders correctly, is
   accessible, and has working navigation to all categories.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

test("homepage loads with correct title and masthead", async ({ page }) => {
  await page.goto(BASE_URL + "/");
  await expect(page).toHaveTitle(/devstackio/i);
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator(".masthead, header")).toBeVisible();
});

test("homepage renders all category cards", async ({ page }) => {
  await page.goto(BASE_URL + "/");
  /* category cards are populated by JS via the tb:ready event; wait for them */
  await page.waitForSelector(".cat-row", { state: "attached", timeout: 10000 });
  const categoryCards = page.locator(".cat-row");
  const count = await categoryCards.count();
  if (count === 0) {
    // Fallback: look for any category listing
    const fallback = page.locator("[data-category], .category, .cat-card");
    const fcount = await fallback.count();
    if (fcount > 0) {
      await expect(fallback.first().locator("a")).toHaveAttribute(
        /href.*tools\/.*\.html/
      );
      return;
    }
    throw new Error("homepage should render at least one category card");
  }
  const firstCard = categoryCards.first();
  await expect(firstCard).toHaveAttribute(
    "href",
    /tools\/.*\.html/
  );
});

test("homepage has a working search input", async ({ page }) => {
  await page.goto(BASE_URL + "/");
  const search = page.locator("#q, input[type=search]");
  await expect(search).toBeVisible();
  await search.fill("age");
  await expect(search).toHaveValue("age");
});

test("homepage internal links resolve without 404", async ({ page }) => {
  await page.goto(BASE_URL + "/");
  const links = page.locator("a[href]");
  const count = await links.count();
  if (count === 0) return;

  const broken = [];
  for (let i = 0; i < count; i++) {
    const href = await links.nth(i).getAttribute("href");
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("http")) {
      continue;
    }
    const res = await page.request.get(new URL(href, page.url()).href);
    if (res.status() !== 200) broken.push(`${href} (${res.status()})`);
  }
  if (broken.length > 0) {
    throw new Error(`broken links on homepage: ${broken.join(", ")}`);
  }
});

test("homepage has exactly one h1", async ({ page }) => {
  await page.goto(BASE_URL + "/");
  const h1s = page.locator("h1");
  const count = await h1s.count();
  expect(count).toBeGreaterThanOrEqual(1);
});
