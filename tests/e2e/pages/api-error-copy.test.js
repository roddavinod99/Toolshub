const { test, expect } = require("@playwright/test");

test("currency errors explain missing conversion inputs", async ({ page }) => {
  await page.route("**/api/currencies", (route) =>
    route.fulfill({ json: { USD: "US dollar", EUR: "Euro" } }));
  await page.route("**/api/convert?**", (route) =>
    route.fulfill({ status: 400, json: { error: "missing_conversion_parameters" } }));
  await page.goto("/tools/converters/currency-live.html");
  await expect(page.locator("#cl-error-text")).toContainText("amount and both currencies");
});

test("weather errors explain missing coordinates", async ({ page }) => {
  await page.route("**/api/weather?**", (route) =>
    route.fulfill({ status: 400, json: { error: "missing_coordinates" } }));
  await page.goto("/tools/calculators/weather-live.html");
  await page.locator("#wx-lat").fill("51");
  await page.locator("#wx-lon").fill("0");
  await page.locator("#wx-lookup").click();
  await expect(page.locator("#wx-error-text")).toContainText("latitude and longitude");
});

test("holiday errors explain missing country or year", async ({ page }) => {
  await page.route("**/api/countries", (route) =>
    route.fulfill({ json: [{ countryCode: "US", name: "United States" }] }));
  await page.route("**/api/holidays?**", (route) =>
    route.fulfill({ status: 400, json: { error: "missing_holiday_parameters" } }));
  await page.goto("/tools/converters/holidays-live.html");
  await page.locator("#hl-country").selectOption("US");
  await page.locator("#hl-lookup").click();
  await expect(page.locator("#hl-notice-text")).toContainText("country and year");
});

for (const [error, message] of [
  ["invalid_currency_code", "valid currencies"],
  ["invalid_amount", "positive amount"],
]) {
  test(`currency ${error} is actionable`, async ({ page }) => {
    await page.route("**/api/currencies", (route) =>
      route.fulfill({ json: { USD: "US dollar", EUR: "Euro" } }));
    await page.route("**/api/convert?**", (route) =>
      route.fulfill({ status: 400, json: { error } }));
    await page.goto("/tools/converters/currency-live.html");
    await expect(page.locator("#cl-error-text")).toContainText(message);
  });
}

for (const [error, message] of [
  ["invalid_country_code", "valid country"],
  ["invalid_year", "year between 1900 and 2100"],
]) {
  test(`holidays ${error} is actionable`, async ({ page }) => {
    await page.route("**/api/countries", (route) =>
      route.fulfill({ json: [{ countryCode: "US", name: "United States" }] }));
    await page.route("**/api/holidays?**", (route) =>
      route.fulfill({ status: 400, json: { error } }));
    await page.goto("/tools/converters/holidays-live.html");
    await page.locator("#hl-country").selectOption("US");
    await page.locator("#hl-lookup").click();
    await expect(page.locator("#hl-notice-text")).toContainText(message);
  });
}
