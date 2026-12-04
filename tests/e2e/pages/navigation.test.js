/* ==========================================================================
   Devstackio Tools — E2E tests: navigation surfaces
   Every page that lists or links a tool must hand the browser the real
   tools/<category>/<id>.html path. These are the surfaces that broke when
   the tool pages moved out of tools/ into category folders.
   ========================================================================== */

const { test, expect } = require("@playwright/test");
const { collectHrefs, findBrokenLinks } = require("../support/links");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

test("search results link to live pages", async ({ page }) => {
  await page.goto(BASE_URL + "/search.html?q=random");
  const hrefs = await collectHrefs(page, "a.sr-link");
  expect(hrefs.length, "search should return hits").toBeGreaterThan(0);
  expect(hrefs.filter((h) => !/^tools\/[a-z0-9-]+\/[a-z0-9-]+\.html$/.test(h))).toEqual([]);
  expect(await findBrokenLinks(page, hrefs), "broken links in search results").toEqual([]);
});

/* The header search renders clickable rows, not anchors. Choosing a row is
   the path a visitor takes, so the test follows it instead of reading HTML. */
test("header search navigates to the tool page", async ({ page }) => {
  await page.goto(BASE_URL + "/index.html");
  await page.fill("#q", "random number");

  const first = page.locator(".result").first();
  await expect(first).toBeVisible();
  const cat = await first.getAttribute("data-cat");
  const id = await first.getAttribute("data-id");
  expect(cat, "result should carry its category").toBeTruthy();

  const [response] = await Promise.all([page.waitForNavigation(), first.click()]);
  expect(response.status(), "navigation response").toBe(200);
  expect(new URL(page.url()).pathname).toBe(`/tools/${cat}/${id}.html`);
});

test("tool page chrome links back to its category and siblings", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/generators/random.html");

  const categoryLink = page.locator(".tp-head a.btn");
  await expect(categoryLink).toHaveAttribute("href", "../generators.html");
  const categoryRes = await page.request.get(
    new URL(await categoryLink.getAttribute("href"), page.url()).href
  );
  expect(categoryRes.status(), "back to category").toBe(200);

  const chips = await collectHrefs(page, ".tool-more-list a.chip");
  expect(chips.length, "sibling chips").toBeGreaterThan(0);
  expect(await findBrokenLinks(page, chips), "broken sibling chips").toEqual([]);
});
