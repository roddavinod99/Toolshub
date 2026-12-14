/* ==========================================================================
   DevstackIO Tools — E2E: Functional tests for API-backed tools
   Browser tests with responses mocked at the site's API boundary, plus
   offline tools that process input without an API request.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

/* --------------------------------------------------------------------------
   Live Currency Converter
   ------------------------------------------------------------------------ */
test.describe("currency-live", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/api/currencies", (route) =>
      route.fulfill({ json: { USD: "US dollar", EUR: "Euro", GBP: "British pound", JPY: "Japanese yen" } }));
    await page.route("**/api/convert?**", route =>
      route.fulfill({ json: { from: "USD", to: "EUR", amount: 1, rate: 0.92, result: 0.92, date: "2026-12-12" } }));
    await page.route("**/api/latest-rates?**", route =>
      route.fulfill({ json: { base: "USD", rates: { EUR: 0.92, GBP: 0.79, JPY: 149.5 } } }));
    await page.goto(BASE_URL + "/tools/converters/currency-live.html");
    await expect(page.locator("#cl-result")).toContainText("0.92 EUR");
  });

  test("converts USD to EUR with a mocked rate", async ({ page }) => {
    await page.route("**/api/convert?**", (route) =>
      route.fulfill({ json: { from: "USD", to: "EUR", amount: 100, rate: 0.92, result: 92, date: "2026-12-12" } }));
    await page.route("**/api/latest-rates?**", (route) =>
      route.fulfill({ json: { base: "USD", rates: { EUR: 0.92, GBP: 0.79, JPY: 149.5 } } }));

    await page.fill("#cl-amount", "100");
    await page.selectOption("#cl-from", "USD");
    await page.selectOption("#cl-to", "EUR");

    await expect(page.locator("#cl-result")).toContainText("92 EUR");
    await expect(page.locator("#cl-rate")).toContainText("0.92");
    await expect(page.locator("#cl-rate-date")).toContainText("2026-12-12");
    await expect(page.locator("#cl-line")).toContainText("100 USD = 92 EUR");
  });

  test("swap button exchanges currencies and reconverts", async ({ page }) => {
    await page.route("**/api/convert?**", (route) =>
      route.fulfill({ json: { from: "EUR", to: "USD", amount: 100, rate: 1.087, result: 108.7, date: "2026-12-12" } }));
    await page.route("**/api/latest-rates?**", (route) =>
      route.fulfill({ json: { base: "EUR", rates: { USD: 1.087, GBP: 0.86, JPY: 162.5 } } }));

    await page.fill("#cl-amount", "100");
    await page.selectOption("#cl-from", "USD");
    await page.selectOption("#cl-to", "EUR");
    await page.waitForTimeout(300);

    await page.click("#cl-swap");
    await page.waitForTimeout(500);

    await expect(page.locator("#cl-from")).toHaveValue("EUR");
    await expect(page.locator("#cl-to")).toHaveValue("USD");
    await expect(page.locator("#cl-result")).toContainText("108.7 USD");
  });

  test("reset button restores defaults and reconverts", async ({ page }) => {
    await page.route("**/api/convert?**", (route) =>
      route.fulfill({ json: { from: "USD", to: "EUR", amount: 1, rate: 0.92, result: 0.92, date: "2026-12-12" } }));
    await page.route("**/api/latest-rates?**", (route) =>
      route.fulfill({ json: { base: "USD", rates: { EUR: 0.92, GBP: 0.79, JPY: 149.5 } } }));

    await page.fill("#cl-amount", "500");
    await page.selectOption("#cl-from", "GBP");
    await page.selectOption("#cl-to", "JPY");
    await page.waitForTimeout(300);

    await page.click("#cl-reset");
    await page.waitForTimeout(500);

    await expect(page.locator("#cl-amount")).toHaveValue("1");
    await expect(page.locator("#cl-from")).toHaveValue("USD");
    await expect(page.locator("#cl-to")).toHaveValue("EUR");
  });

  test("copy button copies the result line", async ({ page }) => {
    await page.route("**/api/convert?**", (route) =>
      route.fulfill({ json: { from: "USD", to: "EUR", amount: 100, rate: 0.92, result: 92, date: "2026-12-12" } }));
    await page.route("**/api/latest-rates?**", (route) =>
      route.fulfill({ json: { base: "USD", rates: { EUR: 0.92, GBP: 0.79, JPY: 149.5 } } }));

    await page.fill("#cl-amount", "100");
    await page.selectOption("#cl-from", "USD");
    await page.selectOption("#cl-to", "EUR");
    await page.waitForTimeout(300);

    await page.click("#cl-copy-line");
    await expect(page.locator("#cl-copy-line")).toContainText("copied");
  });

  test("rate table loads for the base currency", async ({ page }) => {
    await expect(page.locator("#cl-rates tr")).toHaveCount(3);
    await expect(page.locator("#cl-rates tr").first()).toContainText("EUR");
    await expect(page.locator("#cl-rates tr").first()).toContainText("0.92");
  });
});

/* --------------------------------------------------------------------------
   Public Holidays
   ------------------------------------------------------------------------ */
test.describe("holidays-live", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/api/countries", (route) =>
      route.fulfill({ json: [{ countryCode: "US", name: "United States" }, { countryCode: "GB", name: "United Kingdom" }, { countryCode: "DE", name: "Germany" }] }));
    await page.route("**/api/holidays?**", route => route.fulfill({ json: [] }));
    await page.goto(BASE_URL + "/tools/converters/holidays-live.html");
    await expect(page.locator("#hl-count")).toHaveText("0");
  });

  test("shows holidays for a country and year", async ({ page }) => {
    await page.route("**/api/holidays?**", (route) =>
      route.fulfill({
        json: [
          { date: "2026-01-01", name: "New Year's Day", nationalHoliday: true, holidayTypes: ["Public"], subdivisionCodes: [] },
          { date: "2026-07-04", name: "Independence Day", nationalHoliday: true, holidayTypes: ["Public"], subdivisionCodes: [] },
          { date: "2026-12-25", name: "Christmas Day", nationalHoliday: true, holidayTypes: ["Public"], subdivisionCodes: [] },
        ],
      }));

    await page.selectOption("#hl-country", "US");
    await page.fill("#hl-year", "2026");
    await page.click("#hl-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#hl-title")).toContainText("US — 2026");
    await expect(page.locator("#hl-count")).toContainText("3");
    await expect(page.locator("#hl-first")).toContainText("1 Jan 2026");
    await expect(page.locator("#hl-last")).toContainText("25 Dec 2026");
    await expect(page.locator("#hl-rows tr")).toHaveCount(3);
    await expect(page.locator("#hl-rows tr").first()).toContainText("New Year's Day");
    await expect(page.locator("#hl-rows tr").first()).toContainText("National");
  });

  test("common country chips trigger lookup", async ({ page }) => {
    await page.route("**/api/holidays?**", (route) =>
      route.fulfill({
        json: [{ date: "2026-01-01", name: "New Year's Day", nationalHoliday: true, holidayTypes: ["Public"], subdivisionCodes: [] }],
      }));

    await page.click('[data-country="US"]');
    await page.waitForTimeout(500);

    await expect(page.locator("#hl-country")).toHaveValue("US");
    await expect(page.locator("#hl-count")).toContainText("1");
  });

  test("changing year triggers lookup", async ({ page }) => {
    await page.route("**/api/holidays?**", (route) =>
      route.fulfill({
        json: [{ date: "2025-01-01", name: "New Year's Day", nationalHoliday: true, holidayTypes: ["Public"], subdivisionCodes: [] }],
      }));

    await page.selectOption("#hl-country", "US");
    await page.fill("#hl-year", "2025");
    await page.press("#hl-year", "Enter");
    await page.waitForTimeout(500);

    await expect(page.locator("#hl-title")).toContainText("US — 2025");
    await expect(page.locator("#hl-count")).toContainText("1");
  });

  test("shows informative message when no holidays found", async ({ page }) => {
    await page.route("**/api/holidays?**", (route) =>
      route.fulfill({ status: 404, json: { error: "no_holidays_found" } }));

    await page.selectOption("#hl-country", "US");
    await page.fill("#hl-year", "1900");
    await page.click("#hl-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#hl-notice")).toBeVisible();
    await expect(page.locator("#hl-notice-text")).toContainText("No holidays are recorded for US in 1900");
    await expect(page.locator("#hl-notice-text")).not.toHaveAttribute("data-tone", "bad");
  });

  test("validates country selection", async ({ page }) => {
    await page.selectOption("#hl-country", []);
    await page.fill("#hl-year", "2026");
    await page.click("#hl-lookup");
    await expect(page.locator("#hl-notice-text")).toContainText("Choose a country from the list");
  });

  test("validates year range", async ({ page }) => {
    await page.selectOption("#hl-country", "US");
    await page.fill("#hl-year", "1899");
    await page.click("#hl-lookup");
    await expect(page.locator("#hl-notice-text")).toContainText("Enter a four-digit year between 1900 and 2100");
  });
});

/* --------------------------------------------------------------------------
   WHOIS Lookup
   ------------------------------------------------------------------------ */
test.describe("whois", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL + "/tools/networking/whois.html");
  });

  test("looks up a domain and shows RDAP result", async ({ page }) => {
    await page.route("**/api/rdap?**", (route) =>
      route.fulfill({
        json: { objectClassName: "domain", ldhName: "EXAMPLE.COM", status: ["active"], events: [{ eventAction: "registration", eventDate: "1995-08-14T04:00:00Z" }] },
      }));

    await page.fill("#who-input", "example.com");
    await page.click("#who-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#who-status")).toHaveText("looked up");
    await expect(page.locator("#who-result")).toContainText("EXAMPLE.COM");
    await expect(page.locator("#who-status-chips")).toContainText("active");
  });

  test("handles missing domain input", async ({ page }) => {
    await page.fill("#who-input", "");
    await page.click("#who-lookup");
    await expect(page.locator("#who-status")).toHaveText("no target");
  });
});

/* --------------------------------------------------------------------------
   Pokédex Lookup
   ------------------------------------------------------------------------ */
test.describe("pokemon-api", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/api/pokemon/**", route =>
      route.fulfill({ status: 404, json: { error: "pokemon_not_found" } }));
    await page.goto(BASE_URL + "/tools/developer/pokemon-api.html");
    await expect(page.locator("#pk-error-text")).toContainText("No Pokémon is filed");
  });

  test("looks up a Pokémon by name and shows stats", async ({ page }) => {
    await page.route("**/api/pokemon/**", (route) =>
      route.fulfill({
        json: {
          name: "pikachu",
          id: 25,
          height: 4,
          weight: 60,
          types: ["electric"],
          stats: [
            { name: "hp", value: 35 },
            { name: "attack", value: 55 },
            { name: "speed", value: 90 },
          ],
          sprites: {},
        },
      }));

    await page.fill("#pk-name", "pikachu");
    await page.click("#pk-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#pk-name-out")).toHaveText("Pikachu");
    await expect(page.locator("#pk-id")).toHaveText("#25");
    await expect(page.locator("#pk-types")).toContainText("Electric");
    await expect(page.locator("#pk-height")).toContainText("0.4 m");
    await expect(page.locator("#pk-weight")).toContainText("6.0 kg");
    await expect(page.locator("#pk-stats tr")).toHaveText([/HP\s*35/i, /Attack\s*55/i, /Speed\s*90/i]);
  });

  test("looks up a Pokémon by Pokédex number", async ({ page }) => {
    await page.route("**/api/pokemon/**", (route) =>
      route.fulfill({
        json: {
          name: "bulbasaur",
          id: 1,
          height: 7,
          weight: 69,
          types: ["grass", "poison"],
          stats: [],
          sprites: {},
        },
      }));

    await page.fill("#pk-name", "1");
    await page.click("#pk-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#pk-name-out")).toHaveText("Bulbasaur");
    await expect(page.locator("#pk-id")).toHaveText("#1");
    await expect(page.locator("#pk-types")).toContainText("Grass");
    await expect(page.locator("#pk-types")).toContainText("Poison");
  });

  test("handles not found", async ({ page }) => {
    await page.fill("#pk-name", "notapokemon");
    await page.click("#pk-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#pk-error")).toBeVisible();
    await expect(page.locator("#pk-error-text")).toContainText("No Pokémon is filed under “notapokemon”");
  });
});

/* --------------------------------------------------------------------------
   IP Lookup (Offline)
   ------------------------------------------------------------------------ */
test.describe("ip-lookup-offline", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/geoip-sample.js", route => route.fulfill({
      contentType: "application/javascript",
      body: 'window.TB_GEOIP = [{start: 0x08080800, end: 0x080808ff, country_code: "US", asn: 15169, asn_name: "Google LLC"}];',
    }));
    await page.goto(BASE_URL + "/tools/networking/ip-lookup-offline.html");
  });

  test("looks up an IP address and shows country, ASN, network", async ({ page }) => {
    await page.fill("#ip-input", "8.8.8.8");
    await page.click("#ip-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#ip-output dd")).toHaveText(["US", "AS15169", "Google LLC", "8.8.8.0 - 8.8.8.255"]);
  });

  test("validates IP address format", async ({ page }) => {
    await page.fill("#ip-input", "not-an-ip");
    await page.click("#ip-lookup");
    await expect(page.locator("#ip-output")).toContainText("Invalid IP address format");
  });
});

/* --------------------------------------------------------------------------
   EU VAT Number Validator
   ------------------------------------------------------------------------ */
test.describe("vat-validator", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL + "/tools/security/vat-validator.html");
  });

  test("validates a correct EU VAT number", async ({ page }) => {
    await page.fill("#vat-input", "DE136695976");
    await page.click("#vat-validate");
    await page.waitForTimeout(500);

    await expect(page.locator("#vat-output .label")).toHaveText("Valid");
    await expect(page.locator("#vat-output")).toContainText("Germany (DE999999999)");
  });

  test("rejects an invalid EU VAT number", async ({ page }) => {
    await page.fill("#vat-input", "DE12345678");
    await page.click("#vat-validate");
    await page.waitForTimeout(500);

    await expect(page.locator("#vat-output .label")).toHaveText("Invalid");
  });

  test("handles empty input", async ({ page }) => {
    await page.click("#vat-validate");
    await expect(page.locator("#vat-status")).toHaveText("Please enter a VAT number");
  });
});

/* --------------------------------------------------------------------------
   IBAN Validator
   ------------------------------------------------------------------------ */
test.describe("iban-validator", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL + "/tools/security/iban-validator.html");
  });

  test("validates a correct IBAN", async ({ page }) => {
    await page.fill("#iban-input", "DE89370400440532013000");
    await page.click("#iban-validate");
    await page.waitForTimeout(500);

    await expect(page.locator("#iban-output .label")).toHaveText("Valid");
    await expect(page.locator("#iban-output")).toContainText("DE (length: 22, SEPA: Yes)");
    await expect(page.locator("#iban-output")).toContainText("BBAN: 37040044 0532013000");
  });

  test("rejects an invalid IBAN", async ({ page }) => {
    await page.fill("#iban-input", "DE89370400440532013001");
    await page.click("#iban-validate");
    await page.waitForTimeout(500);

    await expect(page.locator("#iban-output .label")).toHaveText("Invalid");
  });

  test("handles empty input", async ({ page }) => {
    await page.click("#iban-validate");
    await expect(page.locator("#iban-status")).toHaveText("Please enter an IBAN");
  });
});

/* --------------------------------------------------------------------------
   Coordinate Converter
   ------------------------------------------------------------------------ */
test.describe("coordinate-converter", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL + "/tools/converters/coordinate-converter.html");
  });

  test("converts lat/lon to UTM", async ({ page }) => {
    await page.fill("#coord-input", "28.6139, 77.209");
    await page.click("#coord-convert");
    await expect(page.locator("#coord-output")).toContainText("43N 715980 3167205");
    await expect(page.locator("#coord-output")).toContainText("43R");
  });

  test("converts UTM to lat/lon", async ({ page }) => {
    await page.fill("#coord-input", "43N 715980 3167205");
    await page.click("#coord-convert");
    await expect(page.locator("#coord-output")).toContainText("28.613902° N, 77.208997° E");
    await expect(page.locator("#coord-output")).toContainText("EPSG:32643");
  });

  test("validates coordinate input", async ({ page }) => {
    await page.fill("#coord-input", "95, 0");
    await page.click("#coord-convert");
    await expect(page.locator("#coord-status")).toContainText("Latitude must be between");
    await expect(page.locator("#coord-output")).toBeEmpty();
    await page.fill("#coord-input", "0, 181");
    await page.click("#coord-convert");
    await expect(page.locator("#coord-status")).toContainText("Longitude must be between");
    await expect(page.locator("#coord-output")).toBeEmpty();
  });

  test("DMS respects west longitude and rejects impossible minutes", async ({ page }) => {
    await page.fill("#coord-input", `51° 30' 0" N, 0° 15' 0" W`);
    await page.click("#coord-convert");
    await expect(page.locator("#coord-output")).toContainText("51.500000° N, 0.250000° W");
    await page.fill("#coord-input", "");
    await page.click("#coord-convert");
    await expect(page.locator("#coord-output")).toBeEmpty();
    await expect(page.locator("#coord-copy-all")).toBeDisabled();
    await page.fill("#coord-input", `51° 60' 0" N, 0° 15' 0" W`);
    await page.click("#coord-convert");
    await expect(page.locator("#coord-output")).toBeEmpty();
    await expect(page.locator("#coord-copy-all")).toBeDisabled();
  });

  test("southern UTM coordinates use the southern false northing", async ({ page }) => {
    await page.fill("#coord-input", "56S 500000 9000000");
    await page.click("#coord-convert");
    await expect(page.locator("#coord-output")).toContainText(/9\.0465\d+° S, 153\.000000° E/);
    await expect(page.locator("#coord-output")).toContainText("EPSG:32756");
  });
});
