/* ==========================================================================
   Devstackio Tools — E2E: Ohm's Law Calculator
   The calculator is close to useless if the arithmetic is right but the
   wiring is wrong, so these tests drive the real page: first paint, both
   directions of the law, SI unit conversion and the refusal states.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

test.describe("ohms-law", () => {
  test("first paint works out the mains example", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto(BASE_URL + "/tools/calculators/ohms-law.html");

    await expect(page.locator("#oh-out-v")).toHaveText("230 V");
    await expect(page.locator("#oh-out-p")).toHaveText("60 W");
    await expect(page.locator("#oh-out-i")).toHaveText("260.9 mA");
    await expect(page.locator("#oh-out-r")).toHaveText("881.7 Ω");
    await expect(page.locator("#oh-formula")).toContainText("V² ÷ P");

    expect(errors).toEqual([]);
  });

  test("typing two values replaces the pair and derives the rest", async ({ page }) => {
    await page.goto(BASE_URL + "/tools/calculators/ohms-law.html");

    /* The first paint leaves computed fields in whichever prefix fitted the
       example, so start from a cleared form in base units. */
    await page.click("#oh-reset");
    await page.fill("#oh-v", "12");
    await page.fill("#oh-i", "2");

    await expect(page.locator("#oh-out-r")).toHaveText("6 Ω");
    await expect(page.locator("#oh-out-p")).toHaveText("24 W");
    await expect(page.locator("#oh-formula")).toContainText("R = V ÷ I");
    await expect(page.locator("#oh-rating")).toContainText("dissipates 24 W");
  });

  test("SI prefixes are converted before the arithmetic", async ({ page }) => {
    await page.goto(BASE_URL + "/tools/calculators/ohms-law.html");

    await page.click("#oh-reset");
    await page.selectOption("#oh-v-unit", "0.001");
    await page.fill("#oh-v", "500");
    await page.selectOption("#oh-i-unit", "0.001");
    await page.fill("#oh-i", "2");

    await expect(page.locator("#oh-out-r")).toHaveText("250 Ω");
    await expect(page.locator("#oh-out-p")).toHaveText("1 mW");
    await expect(page.locator("#oh-error-box")).toBeHidden();
  });

  test("zero is refused with a sentence that says what to do", async ({ page }) => {
    await page.goto(BASE_URL + "/tools/calculators/ohms-law.html");

    await page.click("#oh-reset");
    await page.fill("#oh-v", "0");
    await page.fill("#oh-i", "2");

    await expect(page.locator("#oh-error-box")).toBeVisible();
    await expect(page.locator("#oh-error")).toContainText("greater than zero");
    await expect(page.locator("#oh-out-p")).toHaveText("—");
  });

  test("a preset fills two fields and computes", async ({ page }) => {
    await page.goto(BASE_URL + "/tools/calculators/ohms-law.html");

    await page.click('button.chip:has-text("USB")');

    await expect(page.locator("#oh-v")).toHaveValue("5");
    await expect(page.locator("#oh-out-p")).toHaveText("5 W");
    await expect(page.locator("#oh-out-r")).toHaveText("5 Ω");
  });
});
