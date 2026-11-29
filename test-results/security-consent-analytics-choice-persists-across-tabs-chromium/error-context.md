# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: security\consent.test.js >> analytics choice persists across tabs
- Location: tests\e2e\security\consent.test.js:48:1

# Error details

```
Error: expect(received).toBeGreaterThanOrEqual(expected)

Expected: >= 1
Received:    0
```

# Test source

```ts
  1  | /* ==========================================================================
  2  |    Devstackio Tools — E2E tests: Analytics consent gate
  3  |    Enterprise-grade: GA4 only loads after opt-in on the production host.
  4  |    ========================================================================== */
  5  | 
  6  | const { test, expect } = require("@playwright/test");
  7  | 
  8  | const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";
  9  | 
  10 | test("GA4 does not load before consent on production host", async ({ page }) => {
  11 |   const hits = [];
  12 |   await page.route("https://www.googletagmanager.com/**", (route) => {
  13 |     hits.push(route.request().url());
  14 |     route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  15 |   });
  16 | 
  17 |   await page.goto(BASE_URL + "/");
  18 |   await expect(page.locator("#consent-banner")).toBeVisible();
  19 |   expect(hits.length).toBe(0, "GA4 must not load without a choice");
  20 | });
  21 | 
  22 | test("GA4 loads once after accepting analytics", async ({ page }) => {
  23 |   const hits = [];
  24 |   await page.route("https://www.googletagmanager.com/**", (route) => {
  25 |     hits.push(route.request().url());
  26 |     route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  27 |   });
  28 | 
  29 |   await page.goto(BASE_URL + "/");
  30 |   await page.locator("#cb-accept").click();
  31 |   await page.waitForTimeout(100);
  32 |   expect(hits.length).toBe(1, "accepting loads GA4 once");
  33 | });
  34 | 
  35 | test("GA4 does not load after rejecting analytics", async ({ page }) => {
  36 |   const hits = [];
  37 |   await page.route("https://www.googletagmanager.com/**", (route) => {
  38 |     hits.push(route.request().url());
  39 |     route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  40 |   });
  41 | 
  42 |   await page.goto(BASE_URL + "/");
  43 |   await page.locator("#cb-reject").click();
  44 |   await page.waitForTimeout(100);
  45 |   expect(hits.length).toBe(0, "rejecting must not load GA4");
  46 | });
  47 | 
  48 | test("analytics choice persists across tabs", async ({ page }) => {
  49 |   const hits = [];
  50 |   await page.route("https://www.googletagmanager.com/**", (route) => {
  51 |     hits.push(route.request().url());
  52 |     route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  53 |   });
  54 | 
  55 |   await page.goto(BASE_URL + "/");
  56 |   await page.locator("#cb-accept").click();
  57 |   await page.waitForTimeout(100);
  58 | 
  59 |   const context = page.context();
  60 |   const sibling = await context.newPage();
  61 |   await sibling.goto("/");
  62 |   await sibling.waitForTimeout(100);
> 63 |   expect(hits.length).toBeGreaterThanOrEqual(1, "accepted choice applies in another tab");
     |                       ^ Error: expect(received).toBeGreaterThanOrEqual(expected)
  64 | });
  65 | 
  66 | test("GA4 is disabled on non-production hosts", async ({ page }) => {
  67 |   const hits = [];
  68 |   await page.route("https://www.googletagmanager.com/**", (route) => {
  69 |     hits.push(route.request().url());
  70 |     route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  71 |   });
  72 | 
  73 |   // Use a non-production host via request interception is not possible for same-origin;
  74 |   // instead verify the analytics.js loader guards on hostname by checking source.
  75 |   const res = await page.request.get("/assets/js/analytics.js");
  76 |   const src = await res.text();
  77 |   expect(src).toContain('www.devstackio.com');
  78 |   expect(src).not.toContain('tools.devstackio.com');
  79 | });
  80 | 
```