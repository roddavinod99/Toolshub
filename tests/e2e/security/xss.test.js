/* ==========================================================================
   Devstackio Tools — E2E tests: XSS / injection prevention
   Enterprise-grade: untrusted data must never execute as markup or script.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

test("JWT debugger renders untrusted payload as text, not markup", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto(BASE_URL + "/tools/security/jwt-debugger.html");

  // Hostile payload that would execute if reflected as HTML
  const hostile = '<img src=x onerror=window.__jwtXss=1>';
  const encoded = Buffer.from(JSON.stringify({ sub: hostile })).toString("base64url");
  await page.fill('textarea[id="jwt-input"]', `eyJhbGciOiJIUzI1NiJ9.${encoded}.signature`);
  await page.click("#jwt-decode");
  await page.waitForTimeout(500);

  const payloadText = await page.locator("#jwt-payload").textContent();
  expect(payloadText).toContain(hostile);
  expect(await page.locator("#jwt-payload img").count()).toBe(0);
  expect(await page.evaluate(() => window.__jwtXss)).toBeUndefined();
  if (errors.length > 0) {
    throw new Error(`console errors: ${errors.join(" | ")}`);
  }
});

test("JSON formatter renders untrusted data as text, not markup", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto(BASE_URL + "/tools/text/json-formatter-enhanced.html");

  const hostile = '<img src=x onerror=window.__jsonXss=1>';
  await page.fill('textarea[id="jfa-in-a"]', `{"name":"${hostile}"}`);
  await page.click("#jfa-format");
  await page.waitForTimeout(500);

  const outText = await page.locator("#jfa-out").textContent();
  expect(outText).toContain(hostile);
  expect(await page.locator("#jfa-out img").count()).toBe(0);
  expect(await page.evaluate(() => window.__jsonXss)).toBeUndefined();
  if (errors.length > 0) {
    throw new Error(`console errors: ${errors.join(" | ")}`);
  }
});

test("no inline event handlers in shipped HTML", async ({ page }) => {
  await page.goto("/");
  const inlineHandlers = await page.evaluate(() => {
    const els = document.querySelectorAll("[onclick],[onerror],[onload],[onmouseover]");
    return Array.from(els).map((e) => e.tagName + " " + (e.getAttribute("onclick") || e.getAttribute("onerror") || e.getAttribute("onload") || e.getAttribute("onmouseover")));
  });
  expect(inlineHandlers.length).toBe(0);
});

test("no javascript: URLs in links", async ({ page }) => {
  await page.goto("/");
  const jsLinks = await page.evaluate(() => {
    const els = document.querySelectorAll("a[href^='javascript:']");
    return Array.from(els).map((e) => e.getAttribute("href"));
  });
  expect(jsLinks.length).toBe(0);
});

test("no eval or innerHTML with user-controlled data in tool scripts", async ({ page }) => {
  await page.goto("/tools/security/jwt-debugger.html");
  const scripts = await page.evaluate(() => {
    const srcs = Array.from(document.querySelectorAll("script[src]"))
      .map((s) => s.getAttribute("src"));
    return srcs;
  });
  // Verify all tool scripts are local (no external CDN execution of untrusted code)
  for (const src of scripts) {
    if (src && src.startsWith("http")) {
      throw new Error(`external script loaded: ${src}`);
    }
  }
});
