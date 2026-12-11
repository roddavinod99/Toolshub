const { test, expect } = require("@playwright/test");

test("the currency converter loads historical rates through the local API", async ({ page }) => {
  const requests = [];
  await page.route("**/api/latest-rates?**", async (route) => {
    requests.push(route.request().url());
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        amount: 1, base: "USD", date: "2024-05-15",
        rates: { EUR: 0.92319 },
      }),
    });
  });
  await page.goto("/tools/converters/currency-converter.html");
  await page.locator("#cc-source").selectOption("api");
  await page.locator("#cc-date").fill("2024-05-15");
  await page.locator("#cc-amount").fill("10");
  await expect(page.locator("#cc-converted")).toHaveText("€9.23");
  expect(requests.some((url) => url.includes("date=2024-05-15"))).toBe(true);
});

test("a non-USD base uses its own unit rate, not the old USD base", async ({ page }) => {
  await page.route("**/api/latest-rates?**", (route) =>
    route.fulfill({
      json: { amount: 1, base: "EUR", date: "2024-05-15", rates: { USD: 1.2 } },
    }));
  await page.goto("/tools/converters/currency-converter.html");
  await page.locator("#cc-from").selectOption("EUR");
  await page.locator("#cc-to").selectOption("USD");
  await page.locator("#cc-amount").fill("10");
  await page.locator("#cc-source").selectOption("api");
  await page.locator("#cc-date").fill("2024-05-15");
  await expect(page.locator("#cc-converted")).toHaveText("$12.00");
});

test("missing historical data is marked as a static fallback, not a dated rate", async ({ page }) => {
  await page.route("**/api/latest-rates?**", (route) =>
    route.fulfill({ status: 404, json: { error: "no_rates_found" } }));
  await page.goto("/tools/converters/currency-converter.html");
  await page.locator("#cc-amount").fill("10");
  await page.locator("#cc-source").selectOption("api");
  await page.locator("#cc-date").fill("2024-05-15");
  await expect(page.locator("#cc-breakdown-grid")).toContainText("static (fallback)");
  await expect(page.locator("#cc-breakdown-grid")).not.toContainText("2024-05-15");
});

test("the converter does not display static numbers as API rates while loading", async ({ page }) => {
  let release;
  await page.route("**/api/latest-rates?**", (route) => new Promise((resolve) => {
    release = async () => {
      await route.fulfill({ json: {
        amount: 1, base: "USD", date: "2024-05-15", rates: { EUR: 0.92319 },
      } });
      resolve();
    };
  }));
  try {
    await page.goto("/tools/converters/currency-converter.html");
    await page.locator("#cc-amount").fill("10");
    await expect(page.locator("#cc-converted")).toHaveText("€9.20");
    await page.locator("#cc-source").selectOption("api");
    await expect.poll(() => Boolean(release)).toBe(true);
    await expect(page.locator("#cc-result")).toBeHidden();
    await release();
    release = null;
    await expect(page.locator("#cc-converted")).toHaveText("€9.23");
  } finally {
    if (release) await release();
  }
});

test("an unavailable API pair clears an earlier result and explains the next step", async ({ page }) => {
  await page.route("**/api/latest-rates?**", (route) =>
    route.fulfill({ json: { base: "USD", date: "2024-05-15", rates: { EUR: 0.92319 } } }));
  await page.goto("/tools/converters/currency-converter.html");
  await page.locator("#cc-amount").fill("10");
  await page.locator("#cc-source").selectOption("api");
  await expect(page.locator("#cc-converted")).toHaveText("€9.23");
  await page.locator("#cc-to").selectOption("ZWL");
  await expect(page.locator("#cc-result")).toBeHidden();
  await expect(page.locator("#cc-empty")).toContainText("Choose another pair or use Static");
});

test("an upstream date cannot inject markup into the result", async ({ page }) => {
  await page.route("**/api/latest-rates?**", (route) =>
    route.fulfill({ json: {
      base: "USD", date: '<img src=x onerror="alert(1)">', rates: { EUR: 0.92319 },
    } }));
  await page.goto("/tools/converters/currency-converter.html");
  await page.locator("#cc-amount").fill("10");
  await page.locator("#cc-source").selectOption("api");
  await expect(page.locator("#cc-converted")).toHaveText("€9.23");
  await expect(page.locator("#cc-breakdown-grid img")).toHaveCount(0);
});
