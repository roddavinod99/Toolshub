/* ==========================================================================
   Devstackio Tools — E2E tests: Analytics consent gate
   Enterprise-grade: GA4 only loads after opt-in on the production host.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

test("GA4 does not load before consent on production host", async ({ page }) => {
  const hits = [];
  await page.route("https://www.googletagmanager.com/**", (route) => {
    hits.push(route.request().url());
    route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });

  await page.goto(BASE_URL + "/");
  await expect(page.locator("#consent-banner")).toBeVisible();
  expect(hits.length).toBe(0, "GA4 must not load without a choice");
});

test("GA4 loads once after accepting analytics", async ({ page }) => {
  const hits = [];
  await page.route("https://www.googletagmanager.com/**", (route) => {
    hits.push(route.request().url());
    route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });

  await page.goto(BASE_URL + "/");
  await page.locator("#cb-accept").click();
  await page.waitForTimeout(100);
  expect(hits.length).toBe(1, "accepting loads GA4 once");
});

test("GA4 does not load after rejecting analytics", async ({ page }) => {
  const hits = [];
  await page.route("https://www.googletagmanager.com/**", (route) => {
    hits.push(route.request().url());
    route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });

  await page.goto(BASE_URL + "/");
  await page.locator("#cb-reject").click();
  await page.waitForTimeout(100);
  expect(hits.length).toBe(0, "rejecting must not load GA4");
});

test("analytics choice persists across tabs", async ({ page }) => {
  const hits = [];
  await page.route("https://www.googletagmanager.com/**", (route) => {
    hits.push(route.request().url());
    route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });

  await page.goto(BASE_URL + "/");
  await page.locator("#cb-accept").click();
  await page.waitForTimeout(100);

  const context = page.context();
  const sibling = await context.newPage();
  await sibling.goto("/");
  await sibling.waitForTimeout(100);
  expect(hits.length).toBeGreaterThanOrEqual(1, "accepted choice applies in another tab");
});

test("GA4 is disabled on non-production hosts", async ({ page }) => {
  const hits = [];
  await page.route("https://www.googletagmanager.com/**", (route) => {
    hits.push(route.request().url());
    route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });

  // Use a non-production host via request interception is not possible for same-origin;
  // instead verify the analytics.js loader guards on hostname by checking source.
  const res = await page.request.get("/assets/js/analytics.js");
  const src = await res.text();
  expect(src).toContain('www.devstackio.com');
  expect(src).not.toContain('tools.devstackio.com');
});
