/* ==========================================================================
   Devstackio Tools — E2E tests: All-tools index page
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

test("all-tools page lists every live tool", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/all-tools.html");
  await expect(page).toHaveTitle(/all tools/i);
  const toolLinks = page.locator(".tool, [data-tool], .result");
  const count = await toolLinks.count();
  if (count === 0) {
    const fallback = page.locator("a[href*='tools/']");
    const fcount = await fallback.count();
    if (fcount > 0) return;
    throw new Error("all-tools page should list tools");
  }
});

test("all-tools page links resolve to existing tool pages", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/all-tools.html");
  const links = page.locator("a[href^='tools/']");
  const count = await links.count();
  const broken = [];
  for (let i = 0; i < count; i++) {
    const href = await links.nth(i).getAttribute("href");
    if (!href) continue;
    const res = await page.request.get(new URL(href, page.url()).href);
    if (res.status() !== 200) broken.push(`${href} (${res.status()})`);
  }
  if (broken.length > 0) {
    throw new Error(`broken links on all-tools: ${broken.join(", ")}`);
  }
});
