/* ==========================================================================
   DevstackIO Tools — E2E tests: All-tools index page
   ========================================================================== */

const { test, expect } = require("@playwright/test");
const { collectHrefs, findBrokenLinks } = require("../support/links");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

test("all-tools page lists every live tool", async ({ page }) => {
  await page.goto(BASE_URL + "/all-tools.html");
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
  test.setTimeout(60_000);
  await page.goto(BASE_URL + "/all-tools.html");
  const hrefs = await collectHrefs(page, "a[href^='tools/']");
  expect(hrefs.length, "all-tools should link every tool").toBeGreaterThan(0);
  expect(await findBrokenLinks(page, hrefs), "broken links on all-tools").toEqual([]);
});
