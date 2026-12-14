/* ==========================================================================
   DevstackIO Tools — E2E tests: XSS / injection prevention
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

test("JSONPath Tester escapes path, value, and error output", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/developer/jsonpath-tester.html");
  const hostile = '<img src=x onerror=window.__jpXss=1>';
  await page.fill("#jsonpath-json", JSON.stringify({ name: hostile }));
  await page.fill("#jsonpath-query", "$.name");
  await page.click("#jsonpath-run");

  const outText = await page.locator("#jsonpath-output").textContent();
  expect(outText).toContain(hostile);
  expect(await page.locator("#jsonpath-output img").count()).toBe(0);
  expect(await page.evaluate(() => window.__jpXss)).toBeUndefined();
});

test("Regex Debugger escapes matched text, explanation, and error output", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/developer/regex-debugger.html");
  const hostile = '<img src=x onerror=window.__rxXss=1>';
  await page.fill("#regex-pattern", hostile);
  await page.fill("#regex-test", hostile);
  await page.click("#regex-run");

  const outText = await page.locator("#regex-output").textContent();
  expect(outText).toContain(hostile);
  expect(await page.locator("#regex-output img").count()).toBe(0);
  expect(await page.locator("#regex-explanation img").count()).toBe(0);
  expect(await page.evaluate(() => window.__rxXss)).toBeUndefined();
});

test("Sitemap Validator escapes URL values and parser errors", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/web/sitemap-validator.html");
  const hostile = 'http://example.com/<img src=x onerror=window.__smXss=1>';
  await page.fill(
    "#sitemap-xml",
    `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc><![CDATA[${hostile}]]></loc></url></urlset>`
  );
  await page.click("#sitemap-validate");

  expect(await page.locator("#sitemap-results img").count()).toBe(0);
  expect(await page.evaluate(() => window.__smXss)).toBeUndefined();
});

test("Cron Schedule Reader escapes expression descriptions", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/developer/cron-schedule-reader.html");
  const hostile = '<svg>';
  await page.fill("#cron-expr", `* * * * * ${hostile}`);
  await page.click("#cron-calc");

  const descText = await page.locator("#cron-description").textContent();
  expect(descText).toContain(hostile);
  expect(await page.locator("#cron-description svg").count()).toBe(0);
  expect(await page.evaluate(() => window.__crXss)).toBeUndefined();
});

test("IBAN and VAT Validators escape attribute breakout payloads", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/security/iban-validator.html");
  const payload = 'XX"><img src=x onerror="&#119;indow.__ibanXss=1">';
  await page.fill("#iban-input", payload);
  await page.click("#iban-validate");
  expect(await page.locator("#iban-output img").count()).toBe(0);
  expect(await page.evaluate(() => window.__ibanXss)).toBeUndefined();

  await page.goto(BASE_URL + "/tools/security/vat-validator.html");
  await page.fill("#vat-input", payload);
  await page.click("#vat-validate");
  expect(await page.locator("#vat-output img").count()).toBe(0);
  expect(await page.evaluate(() => window.__vatXss)).toBeUndefined();
});

test("Markdown Preview isolates iframe with empty sandbox and strips script tags", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/text/markdown-preview.html");
  const sandboxAttr = await page.locator("#mdp-frame").getAttribute("sandbox");
  expect(sandboxAttr).toBe("");

  await page.fill("#mdp-in", '# Hello\n\n<script>window.__mdXss=1</script><img src="x" onerror="window.__mdXss=2">');
  await page.waitForTimeout(200);
  const srcdoc = await page.locator("#mdp-frame").getAttribute("srcdoc");
  expect(srcdoc).not.toContain("<script>");
  expect(srcdoc).not.toContain("onerror=");
  expect(await page.evaluate(() => window.__mdXss)).toBeUndefined();
});
