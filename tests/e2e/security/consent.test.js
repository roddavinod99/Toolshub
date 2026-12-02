/* ==========================================================================
   Devstackio Tools — E2E tests: Analytics Consent Mode v2
   Advanced mode: GA4 loads immediately with consent signals.
   Consent default is "granted" (opt-out model), GPC/refusal sets "denied".
   User choices update consent via gtag("consent", "update").
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

/* Intercept analytics.js and serve a version that runs on localhost */
const mockAnalyticsForLocalhost = async (page) => {
  await page.route("/assets/js/analytics.js", async (route) => {
    const response = await route.fetch();
    let body = await response.text();
    // Replace the hostname check to always pass on localhost
    body = body.replace(
      'if (location.hostname !== "www.devstackio.com") return;',
      '// hostname check bypassed for testing'
    );
    await route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: body
    });
  });
};

test("GA4 loads on production host with consent default granted", async ({ page }) => {
  await mockAnalyticsForLocalhost(page);
  await page.goto(BASE_URL + "/");

  // Check dataLayer for consent default
  const layer = await page.evaluate(() => window.dataLayer);
  const consentDefault = layer.find(call => call[0] === "consent" && call[1] === "default");
  expect(consentDefault).toBeTruthy();
  expect(consentDefault[2].analytics_storage).toBe("granted");
  expect(consentDefault[2].ad_storage).toBe("denied");
  expect(consentDefault[2].ad_user_data).toBe("denied");
  expect(consentDefault[2].ad_personalization).toBe("denied");
});

test("GA4 consent default is denied when GPC is active", async ({ page }) => {
  await mockAnalyticsForLocalhost(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'globalPrivacyControl', {
      value: true,
      configurable: true
    });
  });

  await page.goto(BASE_URL + "/");

  const layer = await page.evaluate(() => window.dataLayer);
  const consentDefault = layer.find(call => call[0] === "consent" && call[1] === "default");
  expect(consentDefault).toBeTruthy();
  expect(consentDefault[2].analytics_storage).toBe("denied");
});

test("GA4 consent updates to denied when user rejects analytics", async ({ page }) => {
  await mockAnalyticsForLocalhost(page);
  await page.goto(BASE_URL + "/");
  
  // Wait for banner and click reject
  await page.locator("#cb-reject").click();
  await page.waitForTimeout(100);

  const layer = await page.evaluate(() => window.dataLayer);
  const consentUpdate = layer.find(call => call[0] === "consent" && call[1] === "update");
  expect(consentUpdate).toBeTruthy();
  expect(consentUpdate[2].analytics_storage).toBe("denied");
});

test("GA4 consent updates to granted when user accepts analytics after rejection", async ({ page }) => {
  await mockAnalyticsForLocalhost(page);
  // First set a refusal in localStorage
  await page.addInitScript(() => {
    localStorage.setItem("tb-consent", JSON.stringify({
      analytics: false,
      updated: new Date().toISOString()
    }));
  });

  await page.goto(BASE_URL + "/");
  
  // The banner should not appear since there's already a stored refusal
  // Call setAnalytics directly via the privacy API
  await page.evaluate(() => window.TB_PRIVACY.setAnalytics(true));
  await page.waitForTimeout(100);

  const layer = await page.evaluate(() => window.dataLayer);
  const consentUpdate = layer.find(call => call[0] === "consent" && call[1] === "update");
  expect(consentUpdate).toBeTruthy();
  expect(consentUpdate[2].analytics_storage).toBe("granted");
});

test("GA4 is disabled on non-production hosts", async ({ page }) => {
  // Verify the analytics.js loader guards on hostname
  const res = await page.request.get("/assets/js/analytics.js");
  const src = await res.text();
  expect(src).toContain('www.devstackio.com');
  expect(src).not.toContain('tools.devstackio.com');
});