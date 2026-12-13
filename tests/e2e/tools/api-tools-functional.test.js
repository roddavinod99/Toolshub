/* ==========================================================================
   Devstackio Tools — E2E: Functional tests for API-backed tools
   These tests exercise the full browser→proxy→upstream→browser path with
   mocked upstream responses, verifying that tools render correct results.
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
    await page.goto(BASE_URL + "/tools/converters/currency-live.html");
  });

  test("converts USD to EUR with a mocked rate", async ({ page }) => {
    await page.route("**/api/convert?**", (route) =>
      route.fulfill({ json: { from: "USD", to: "EUR", amount: 100, rate: 0.92, result: 92, date: "2026-12-12" } }));
    await page.route("**/api/latest-rates?**", (route) =>
      route.fulfill({ json: { base: "USD", rates: { EUR: 0.92, GBP: 0.79, JPY: 149.5 } } }));

    await page.fill("#cl-amount", "100");
    await page.selectOption("#cl-from", "USD");
    await page.selectOption("#cl-to", "EUR");
    await page.click("#cl-swap"); // swap to trigger conversion
    await page.waitForTimeout(500);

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
    await page.route("**/api/latest-rates?**", (route) =>
      route.fulfill({ json: { base: "USD", rates: { EUR: 0.92, GBP: 0.79, JPY: 149.5 } } }));

    await page.waitForTimeout(500);
    await expect(page.locator("#cl-rates tr")).toHaveCount(3);
    await expect(page.locator("#cl-rates tr").first()).toContainText("EUR");
    await expect(page.locator("#cl-rates tr").first()).toContainText("0.92");
  });
});

/* --------------------------------------------------------------------------
   Live Weather
   ------------------------------------------------------------------------ */
test.describe("weather-live", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL + "/tools/calculators/weather-live.html");
  });

  test("shows current conditions and 7-day forecast for mocked coordinates", async ({ page }) => {
    await page.route("**/api/weather?**", (route) =>
      route.fulfill({
        json: {
          timezone: "Asia/Kolkata",
          latitude: 28.6139,
          longitude: 77.209,
          current: {
            time: "2026-12-12T23:30",
            temperature_2m: 14,
            apparent_temperature: 13,
            relative_humidity_2m: 40,
            wind_speed_10m: 5,
            precipitation: 0,
            weather_code: 1,
          },
          daily: {
            time: ["2026-12-13", "2026-12-14", "2026-12-15"],
            weather_code: [1, 2, 3],
            temperature_2m_min: [10, 11, 9],
            temperature_2m_max: [20, 21, 19],
            sunrise: ["2026-12-13T06:00", "2026-12-14T06:01", "2026-12-15T06:02"],
            sunset: ["2026-12-13T18:00", "2026-12-14T18:01", "2026-12-15T18:02"],
          },
        },
      }));

    await page.fill("#wx-lat", "28.6139");
    await page.fill("#wx-lon", "77.209");
    await page.click("#wx-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#wx-temp")).toContainText("14.0°C");
    await expect(page.locator("#wx-desc")).toContainText("Mainly clear");
    await expect(page.locator("#wx-t")).toContainText("14.0°C");
    await expect(page.locator("#wx-feels")).toContainText("13.0°C");
    await expect(page.locator("#wx-humidity")).toContainText("40%");
    await expect(page.locator("#wx-wind")).toContainText("5.0 km/h");
    await expect(page.locator("#wx-precip")).toContainText("0.0 mm");
    await expect(page.locator("#wx-time")).toContainText("23:30 (Asia/Kolkata)");
    await expect(page.locator("#wx-days tr")).toHaveCount(3);
    await expect(page.locator("#wx-days tr").first()).toContainText("13 Dec");
    await expect(page.locator("#wx-days tr").first()).toContainText("06:00");
    await expect(page.locator("#wx-days tr").first()).toContainText("18:00");
  });

  test("validates latitude range", async ({ page }) => {
    await page.fill("#wx-lat", "95");
    await page.fill("#wx-lon", "0");
    await page.click("#wx-lookup");
    await expect(page.locator("#wx-error-text")).toContainText("Latitude must be a number between −90 and 90");
  });

  test("validates longitude range", async ({ page }) => {
    await page.fill("#wx-lat", "0");
    await page.fill("#wx-lon", "200");
    await page.click("#wx-lookup");
    await expect(page.locator("#wx-error-text")).toContainText("Longitude must be a number between −180 and 180");
  });

  test("Enter key in latitude field triggers lookup", async ({ page }) => {
    await page.route("**/api/weather?**", (route) =>
      route.fulfill({
        json: {
          timezone: "UTC",
          latitude: 0,
          longitude: 0,
          current: { time: "2026-12-12T12:00", temperature_2m: 20, apparent_temperature: 19, relative_humidity_2m: 50, wind_speed_10m: 3, precipitation: 0, weather_code: 0 },
          daily: { time: ["2026-12-13"], weather_code: [0], temperature_2m_min: [15], temperature_2m_max: [25], sunrise: ["2026-12-13T06:00"], sunset: ["2026-12-13T18:00"] },
        },
      }));

    await page.fill("#wx-lat", "0");
    await page.fill("#wx-lon", "0");
    await page.press("#wx-lat", "Enter");
    await page.waitForTimeout(500);

    await expect(page.locator("#wx-temp")).toContainText("20.0°C");
  });
});

/* --------------------------------------------------------------------------
   Public Holidays
   ------------------------------------------------------------------------ */
test.describe("holidays-live", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/api/countries", (route) =>
      route.fulfill({ json: [{ countryCode: "US", name: "United States" }, { countryCode: "GB", name: "United Kingdom" }, { countryCode: "DE", name: "Germany" }] }));
    await page.goto(BASE_URL + "/tools/converters/holidays-live.html");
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
      route.fulfill({ status: 400, json: { error: "no_holidays_found" } }));

    await page.selectOption("#hl-country", "US");
    await page.fill("#hl-year", "1800");
    await page.click("#hl-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#hl-notice")).toBeVisible();
    await expect(page.locator("#hl-notice-text")).toContainText("No holidays are recorded");
    await expect(page.locator("#hl-notice-text")).not.toHaveAttribute("data-tone", "bad");
  });

  test("validates country selection", async ({ page }) => {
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
    await expect(page.locator("#who-result")).toContainText("active");
  });

  test("handles missing domain input", async ({ page }) => {
    await page.click("#who-lookup");
    await expect(page.locator("#who-status")).toHaveText("enter a domain");
  });
});

/* --------------------------------------------------------------------------
   Pokédex Lookup
   ------------------------------------------------------------------------ */
test.describe("pokemon-api", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL + "/tools/developer/pokemon-api.html");
  });

  test("looks up a Pokémon by name and shows stats", async ({ page }) => {
    await page.route("**/api/pokemon/**", (route) =>
      route.fulfill({
        json: {
          name: "pikachu",
          id: 25,
          height: 4,
          weight: 60,
          types: [{ type: { name: "electric" } }],
          stats: [
            { base_stat: 35, stat: { name: "hp" } },
            { base_stat: 55, stat: { name: "attack" } },
            { base_stat: 40, stat: { name: "defense" } },
            { base_stat: 50, stat: { name: "special-attack" } },
            { base_stat: 50, stat: { name: "special-defense" } },
            { base_stat: 90, stat: { name: "speed" } },
          ],
          sprites: { front_default: "https://example.com/pikachu.png" },
        },
      }));

    await page.fill("#pk-input", "pikachu");
    await page.click("#pk-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#pk-name")).toContainText("Pikachu");
    await expect(page.locator("#pk-id")).toContainText("#025");
    await expect(page.locator("#pk-types")).toContainText("Electric");
    await expect(page.locator("#pk-height")).toContainText("0.4 m");
    await expect(page.locator("#pk-weight")).toContainText("6.0 kg");
    await expect(page.locator("#pk-hp")).toContainText("35");
    await expect(page.locator("#pk-attack")).toContainText("55");
    await expect(page.locator("#pk-speed")).toContainText("90");
  });

  test("looks up a Pokémon by Pokédex number", async ({ page }) => {
    await page.route("**/api/pokemon/**", (route) =>
      route.fulfill({
        json: {
          name: "bulbasaur",
          id: 1,
          height: 7,
          weight: 69,
          types: [{ type: { name: "grass" } }, { type: { name: "poison" } }],
          stats: [
            { base_stat: 45, stat: { name: "hp" } },
            { base_stat: 49, stat: { name: "attack" } },
            { base_stat: 49, stat: { name: "defense" } },
            { base_stat: 65, stat: { name: "special-attack" } },
            { base_stat: 65, stat: { name: "special-defense" } },
            { base_stat: 45, stat: { name: "speed" } },
          ],
          sprites: { front_default: "https://example.com/bulbasaur.png" },
        },
      }));

    await page.fill("#pk-input", "1");
    await page.click("#pk-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#pk-name")).toContainText("Bulbasaur");
    await expect(page.locator("#pk-id")).toContainText("#001");
    await expect(page.locator("#pk-types")).toContainText("Grass");
    await expect(page.locator("#pk-types")).toContainText("Poison");
  });

  test("handles not found", async ({ page }) => {
    await page.route("**/api/pokemon/**", (route) =>
      route.fulfill({ status: 404, json: { detail: "Not found" } }));

    await page.fill("#pk-input", "notapokemon");
    await page.click("#pk-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#pk-error")).toBeVisible();
    await expect(page.locator("#pk-error-text")).toContainText("not found");
  });
});

/* --------------------------------------------------------------------------
   IP Lookup (Offline)
   ------------------------------------------------------------------------ */
test.describe("ip-lookup-offline", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL + "/tools/networking/ip-lookup-offline.html");
  });

  test("looks up an IP address and shows country, ASN, network", async ({ page }) => {
    await page.route("**/api/geoip?**", (route) =>
      route.fulfill({
        json: {
          ip: "8.8.8.8",
          country: { code: "US", name: "United States" },
          asn: { number: 15169, name: "Google LLC" },
          network: "8.8.8.0/24",
        },
      }));

    await page.fill("#ip-input", "8.8.8.8");
    await page.click("#ip-lookup");
    await page.waitForTimeout(500);

    await expect(page.locator("#ip-country")).toContainText("United States (US)");
    await expect(page.locator("#ip-asn")).toContainText("AS15169 Google LLC");
    await expect(page.locator("#ip-network")).toContainText("8.8.8.0/24");
  });

  test("validates IP address format", async ({ page }) => {
    await page.fill("#ip-input", "not-an-ip");
    await page.click("#ip-lookup");
    await expect(page.locator("#ip-error")).toBeVisible();
    await expect(page.locator("#ip-error-text")).toContainText("valid IP");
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
    await page.fill("#vat-input", "DE123456789");
    await page.click("#vat-validate");
    await page.waitForTimeout(500);

    await expect(page.locator("#vat-result")).toContainText("Valid");
    await expect(page.locator("#vat-country")).toContainText("Germany (DE)");
  });

  test("rejects an invalid EU VAT number", async ({ page }) => {
    await page.fill("#vat-input", "DE12345678");
    await page.click("#vat-validate");
    await page.waitForTimeout(500);

    await expect(page.locator("#vat-result")).toContainText("Invalid");
  });

  test("handles empty input", async ({ page }) => {
    await page.click("#vat-validate");
    await expect(page.locator("#vat-error")).toBeVisible();
    await expect(page.locator("#vat-error-text")).toContainText("Enter a VAT number");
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

    await expect(page.locator("#iban-result")).toContainText("Valid");
    await expect(page.locator("#iban-country")).toContainText("Germany (DE)");
    await expect(page.locator("#iban-bban")).toContainText("370400440532013000");
  });

  test("rejects an invalid IBAN", async ({ page }) => {
    await page.fill("#iban-input", "DE89370400440532013001");
    await page.click("#iban-validate");
    await page.waitForTimeout(500);

    await expect(page.locator("#iban-result")).toContainText("Invalid");
  });

  test("handles empty input", async ({ page }) => {
    await page.click("#iban-validate");
    await expect(page.locator("#iban-error")).toBeVisible();
    await expect(page.locator("#iban-error-text")).toContainText("Enter an IBAN");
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
    await page.fill("#cc-lat", "28.6139");
    await page.fill("#cc-lon", "77.209");
    await page.selectOption("#cc-from", "latlon");
    await page.selectOption("#cc-to", "utm");
    await page.click("#cc-convert");
    await page.waitForTimeout(500);

    await expect(page.locator("#cc-result")).toContainText("43");
    await expect(page.locator("#cc-result")).toContainText("R");
  });

  test("converts UTM to lat/lon", async ({ page }) => {
    await page.fill("#cc-zone", "43");
    await page.fill("#cc-band", "R");
    await page.fill("#cc-easting", "720000");
    await page.fill("#cc-northing", "3165000");
    await page.selectOption("#cc-from", "utm");
    await page.selectOption("#cc-to", "latlon");
    await page.click("#cc-convert");
    await page.waitForTimeout(500);

    await expect(page.locator("#cc-result")).toContainText("28.61");
    await expect(page.locator("#cc-result")).toContainText("77.21");
  });

  test("validates coordinate input", async ({ page }) => {
    await page.fill("#cc-lat", "95");
    await page.fill("#cc-lon", "0");
    await page.selectOption("#cc-from", "latlon");
    await page.selectOption("#cc-to", "utm");
    await page.click("#cc-convert");
    await expect(page.locator("#cc-error")).toBeVisible();
    await expect(page.locator("#cc-error-text")).toContainText("Latitude must be between");
  });
});