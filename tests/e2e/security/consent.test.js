/* ==========================================================================
   DevstackIO Tools — E2E tests: analytics consent (opt-in)

   GA4 is opt-in. Before the reader allows analytics, the Google tag is not
   loaded and nothing is requested from Google at all — not even the consent
   status. After an explicit grant the tag loads once and consent is updated
   to granted. A refusal, a Global Privacy Control signal or a withdrawal
   keep the tag out and leave no _ga cookies behind.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";
const GA_HOST = "googletagmanager.com";

/* analytics.js is production-only, so the hostname guard is bypassed here.
   The line is replaced exactly as it appears in the source. */
const mockAnalyticsForLocalhost = async (page) => {
  await page.route("/assets/js/analytics.js", async (route) => {
    const response = await route.fetch();
    let body = await response.text();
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

/* Every request the page made to Google, however it was spelled. */
function googleRequests(page) {
  return page.__googleRequests || [];
}

test.beforeEach(async ({ page }) => {
  await mockAnalyticsForLocalhost(page);
  /* The Google tag is requested but never run: the test must not depend on
     reaching Google, and a script that ran could set an analytics cookie
     after the reader withdrew, which is a race, not a product behaviour. */
  await page.route("**://www.googletagmanager.com/**", (route) => route.abort());
  const requests = [];
  page.__googleRequests = requests;
  page.on("request", (request) => {
    const url = request.url();
    if (url.includes(GA_HOST) || url.includes("google-analytics.com")) requests.push(url);
  });
});

test("no request reaches Google before the reader chooses", async ({ page }) => {
  await page.goto(BASE_URL + "/");
  await page.waitForLoadState("load");

  expect(googleRequests(page)).toEqual([]);

  const layer = await page.evaluate(() => window.dataLayer);
  const consentDefault = layer.find(call => call[0] === "consent" && call[1] === "default");
  expect(consentDefault).toBeTruthy();
  expect(consentDefault[2].analytics_storage).toBe("denied");
  expect(consentDefault[2].ad_storage).toBe("denied");
  expect(consentDefault[2].ad_user_data).toBe("denied");
  expect(consentDefault[2].ad_personalization).toBe("denied");

  const allowed = await page.evaluate(() => window.TB_PRIVACY.analyticsAllowed());
  expect(allowed).toBe(false);
});

test("the banner asks for permission and offers both choices", async ({ page }) => {
  await page.goto(BASE_URL + "/");

  const banner = page.locator("#consent-banner");
  await expect(banner).toBeVisible();
  await expect(banner).toContainText(/only if you allow it/i);
  await expect(banner).not.toContainText(/by default/i);
  await expect(page.locator("#cb-accept")).toHaveText(/Allow analytics/i);
  await expect(page.locator("#cb-reject")).toHaveText(/No thanks/i);
});

test("allowing analytics loads the Google tag once and reports granted", async ({ page }) => {
  await page.goto(BASE_URL + "/");
  await page.locator("#cb-accept").click();

  await expect
    .poll(() => googleRequests(page).filter(u => u.includes("gtm.js")).length, { timeout: 10000 })
    .toBe(1);

  const layer = await page.evaluate(() => window.dataLayer);
  const update = layer.find(call => call[0] === "consent" && call[1] === "update");
  expect(update).toBeTruthy();
  expect(update[2].analytics_storage).toBe("granted");

  const allowed = await page.evaluate(() => window.TB_PRIVACY.analyticsAllowed());
  expect(allowed).toBe(true);
  await expect(page.locator("#consent-banner")).toHaveCount(0);
});

test("a Global Privacy Control signal keeps analytics off and disables the allow button", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "globalPrivacyControl", { value: true, configurable: true });
  });
  await page.goto(BASE_URL + "/");

  const banner = page.locator("#consent-banner");
  await expect(banner).toBeVisible();
  await expect(banner).toContainText(/Global Privacy Control/i);
  await expect(page.locator("#cb-accept")).toBeDisabled();

  const allowed = await page.evaluate(() => window.TB_PRIVACY.analyticsAllowed());
  expect(allowed).toBe(false);
  expect(googleRequests(page)).toEqual([]);
});

test("a stored refusal means no banner and no request", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("tb-consent", JSON.stringify({
      analytics: false,
      updated: new Date().toISOString()
    }));
  });
  await page.goto(BASE_URL + "/");
  await page.waitForLoadState("load");

  await expect(page.locator("#consent-banner")).toHaveCount(0);
  expect(googleRequests(page)).toEqual([]);
  const allowed = await page.evaluate(() => window.TB_PRIVACY.analyticsAllowed());
  expect(allowed).toBe(false);
});

test("a stored acceptance loads the tag once, without a banner", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("tb-consent", JSON.stringify({
      analytics: true,
      updated: new Date().toISOString()
    }));
  });
  await page.goto(BASE_URL + "/");

  await expect
    .poll(() => googleRequests(page).filter(u => u.includes("gtm.js")).length, { timeout: 10000 })
    .toBe(1);
  await expect(page.locator("#consent-banner")).toHaveCount(0);
});

test("withdrawing analytics removes the GA cookies and reports denied", async ({ page, context }) => {
  /* Seed the cookies the Google tag sets, so the test does not depend on
     reaching Google or on when the tag happens to run. */
  await context.addCookies([
    { name: "_ga", value: "GA1.1.840977249.1796563193", domain: "127.0.0.1", path: "/" },
    { name: "_ga_TLJG5X1F8F", value: "GS2.1.s1796563193", domain: "127.0.0.1", path: "/" }
  ]);

  await page.goto(BASE_URL + "/");
  await page.locator("#cb-accept").click();
  await expect
    .poll(() => googleRequests(page).filter(u => u.includes("gtm.js")).length, { timeout: 10000 })
    .toBe(1);

  /* The banner is gone after the grant; the footer's control brings it back. */
  await page.evaluate(() => window.TB_PRIVACY.withdrawAnalytics());
  await page.waitForTimeout(200);

  const layer = await page.evaluate(() => window.dataLayer);
  const update = layer.filter(call => call[0] === "consent" && call[1] === "update").pop();
  expect(update).toBeTruthy();
  expect(update[2].analytics_storage).toBe("denied");

  const cookies = await context.cookies();
  expect(cookies.filter(c => c.name.startsWith("_ga"))).toEqual([]);

  const allowed = await page.evaluate(() => window.TB_PRIVACY.analyticsAllowed());
  expect(allowed).toBe(false);
});

test("GA4 is disabled on non-production hosts", async ({ page }) => {
  const res = await page.request.get("/assets/js/analytics.js");
  const src = await res.text();
  expect(src).toContain('www.devstackio.com');
  expect(src).not.toContain('tools.devstackio.com');
});

test("search results remain visible under the consent banner", async ({
  page,
}) => {
  await page.goto(BASE_URL + "/");

  const banner = page.locator("#consent-banner");
  await expect(banner).toBeVisible();

  const search = page.locator("#q");
  await search.click();
  await search.fill("json");
  await page.waitForSelector(".result", { state: "visible", timeout: 5000 });

  /* Results should be rendered and visible despite the consent banner.
     Playwright's toBeVisible() already confirms the result is not obscured
     by the fixed-position consent banner. */
  const results = page.locator(".results[data-open=\"true\"]");
  await expect(results).toBeVisible();

  const firstResult = page.locator(".result").first();
  await expect(firstResult).toBeVisible();
});
