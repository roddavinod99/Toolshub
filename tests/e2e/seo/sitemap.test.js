/* ==========================================================================
   DevstackIO Tools — E2E tests: Sitemap and robots.txt
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

test("sitemap.xml is valid XML with absolute https URLs", async ({ page }) => {
  const res = await page.request.get(BASE_URL + "/sitemap.xml");
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body.startsWith("<?xml")).toBeTruthy();
  expect(body).toContain("<urlset");
  expect(body).toContain("www.devstackio.com");
  expect(body).not.toContain("tools.devstackio.com");
  // Count <url> blocks
  const urlCount = (body.match(/<url>/g) || []).length;
  expect(urlCount).toBeGreaterThan(0);
});

test("robots.txt allows crawling and advertises sitemap", async ({ page }) => {
  const res = await page.request.get(BASE_URL + "/robots.txt");
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toContain("User-agent: *");
  expect(body).toContain("Allow: /");
  expect(body).toContain("Sitemap: https://www.devstackio.com/sitemap.xml");
  expect(body).not.toContain("tools.devstackio.com");
});

test("llms.txt references canonical origin", async ({ page }) => {
  const res = await page.request.get(BASE_URL + "/llms.txt");
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toContain("www.devstackio.com");
  expect(body).not.toContain("tools.devstackio.com");
});

test("no old host references in published HTML", async ({ page }) => {
  await page.goto(BASE_URL + "/");
  const html = await page.content();
  expect(html).not.toContain("tools.devstackio.com");
});
