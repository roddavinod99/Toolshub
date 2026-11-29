# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: security\xss.test.js >> JWT debugger renders untrusted payload as text, not markup
- Location: tests\e2e\security\xss.test.js:10:1

# Error details

```
Error: page.goto: Target page, context or browser has been closed
Call log:
  - navigating to "http://127.0.0.1:9876/tools/jwt-debugger.html", waiting until "load"

```

# Test source

```ts
  1  | /* ==========================================================================
  2  |    Devstackio Tools — E2E tests: XSS / injection prevention
  3  |    Enterprise-grade: untrusted data must never execute as markup or script.
  4  |    ========================================================================== */
  5  | 
  6  | const { test, expect } = require("@playwright/test");
  7  | 
  8  | const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";
  9  | 
  10 | test("JWT debugger renders untrusted payload as text, not markup", async ({ page }) => {
  11 |   const errors = [];
  12 |   page.on("pageerror", (err) => errors.push(err.message));
  13 | 
> 14 |   await page.goto(BASE_URL + "/tools/jwt-debugger.html");
     |              ^ Error: page.goto: Target page, context or browser has been closed
  15 | 
  16 |   // Hostile payload that would execute if reflected as HTML
  17 |   const hostile = '<img src=x onerror=window.__jwtXss=1>';
  18 |   const encoded = Buffer.from(JSON.stringify({ sub: hostile })).toString("base64url");
  19 |   await page.fill('textarea[id="jwt-input"]', `eyJhbGciOiJIUzI1NiJ9.${encoded}.signature`);
  20 |   await page.click("#jwt-decode");
  21 |   await page.waitForTimeout(500);
  22 | 
  23 |   const payloadText = await page.locator("#jwt-payload").textContent();
  24 |   expect(payloadText).toContain(hostile);
  25 |   expect(await page.locator("#jwt-payload img").count()).toBe(0);
  26 |   expect(await page.evaluate(() => window.__jwtXss)).toBeUndefined();
  27 |   if (errors.length > 0) {
  28 |     throw new Error(`console errors: ${errors.join(" | ")}`);
  29 |   }
  30 | });
  31 | 
  32 | test("JSON formatter renders untrusted data as text, not markup", async ({ page }) => {
  33 |   const errors = [];
  34 |   page.on("pageerror", (err) => errors.push(err.message));
  35 | 
  36 |   await page.goto(BASE_URL + "/tools/json-formatter-enhanced.html");
  37 | 
  38 |   const hostile = '<img src=x onerror=window.__jsonXss=1>';
  39 |   await page.fill('textarea[id="jfa-in-a"]', `{"name":"${hostile}"}`);
  40 |   await page.click("#jfa-format");
  41 |   await page.waitForTimeout(500);
  42 | 
  43 |   const outText = await page.locator("#jfa-out").textContent();
  44 |   expect(outText).toContain(hostile);
  45 |   expect(await page.locator("#jfa-out img").count()).toBe(0);
  46 |   expect(await page.evaluate(() => window.__jsonXss)).toBeUndefined();
  47 |   if (errors.length > 0) {
  48 |     throw new Error(`console errors: ${errors.join(" | ")}`);
  49 |   }
  50 | });
  51 | 
  52 | test("no inline event handlers in shipped HTML", async ({ page }) => {
  53 |   await page.goto("/");
  54 |   const inlineHandlers = await page.evaluate(() => {
  55 |     const els = document.querySelectorAll("[onclick],[onerror],[onload],[onmouseover]");
  56 |     return Array.from(els).map((e) => e.tagName + " " + (e.getAttribute("onclick") || e.getAttribute("onerror") || e.getAttribute("onload") || e.getAttribute("onmouseover")));
  57 |   });
  58 |   expect(inlineHandlers.length).toBe(0);
  59 | });
  60 | 
  61 | test("no javascript: URLs in links", async ({ page }) => {
  62 |   await page.goto("/");
  63 |   const jsLinks = await page.evaluate(() => {
  64 |     const els = document.querySelectorAll("a[href^='javascript:']");
  65 |     return Array.from(els).map((e) => e.getAttribute("href"));
  66 |   });
  67 |   expect(jsLinks.length).toBe(0);
  68 | });
  69 | 
  70 | test("no eval or innerHTML with user-controlled data in tool scripts", async ({ page }) => {
  71 |   await page.goto("/tools/jwt-debugger.html");
  72 |   const scripts = await page.evaluate(() => {
  73 |     const srcs = Array.from(document.querySelectorAll("script[src]"))
  74 |       .map((s) => s.getAttribute("src"));
  75 |     return srcs;
  76 |   });
  77 |   // Verify all tool scripts are local (no external CDN execution of untrusted code)
  78 |   for (const src of scripts) {
  79 |     if (src && src.startsWith("http")) {
  80 |       throw new Error(`external script loaded: ${src}`);
  81 |     }
  82 |   }
  83 | });
  84 | 
```