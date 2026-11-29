# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: pages\all-tools.test.js >> all-tools page lists every live tool
- Location: tests\e2e\pages\all-tools.test.js:9:1

# Error details

```
Error: expect(page).toHaveTitle(expected) failed

Expected pattern: /all tools/i
Received string:  ""
Timeout: 10000ms

Call log:
  - Expect "toHaveTitle" with timeout 10000ms
    21 × locator resolved to <html>…</html>
       - unexpected value ""

```

```yaml
- text: 404 /tools/all-tools.html
```

# Test source

```ts
  1  | /* ==========================================================================
  2  |    Devstackio Tools — E2E tests: All-tools index page
  3  |    ========================================================================== */
  4  | 
  5  | const { test, expect } = require("@playwright/test");
  6  | 
  7  | const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";
  8  | 
  9  | test("all-tools page lists every live tool", async ({ page }) => {
  10 |   await page.goto(BASE_URL + "/tools/all-tools.html");
> 11 |   await expect(page).toHaveTitle(/all tools/i);
     |                      ^ Error: expect(page).toHaveTitle(expected) failed
  12 |   const toolLinks = page.locator(".tool, [data-tool], .result");
  13 |   const count = await toolLinks.count();
  14 |   if (count === 0) {
  15 |     const fallback = page.locator("a[href*='tools/']");
  16 |     const fcount = await fallback.count();
  17 |     if (fcount > 0) return;
  18 |     throw new Error("all-tools page should list tools");
  19 |   }
  20 | });
  21 | 
  22 | test("all-tools page links resolve to existing tool pages", async ({ page }) => {
  23 |   await page.goto(BASE_URL + "/tools/all-tools.html");
  24 |   const links = page.locator("a[href^='tools/']");
  25 |   const count = await links.count();
  26 |   const broken = [];
  27 |   for (let i = 0; i < count; i++) {
  28 |     const href = await links.nth(i).getAttribute("href");
  29 |     if (!href) continue;
  30 |     const res = await page.request.get(new URL(href, page.url()).href);
  31 |     if (res.status() !== 200) broken.push(`${href} (${res.status()})`);
  32 |   }
  33 |   if (broken.length > 0) {
  34 |     throw new Error(`broken links on all-tools: ${broken.join(", ")}`);
  35 |   }
  36 | });
  37 | 
```