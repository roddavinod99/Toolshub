/* ==========================================================================
   Devstackio Tools — E2E: Simple Calculator
   A desk calculator is only useful if the keys, the keyboard and the error
   states all agree, so these tests drive the real page.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

test.describe("simple-calc", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL + "/tools/calculators/simple-calc.html");
    await page.evaluate(() => {
      localStorage.removeItem("simple-calc.memory");
      localStorage.removeItem("simple-calc.history");
    });
    await page.reload();
  });

  test("the keypad adds two numbers", async ({ page }) => {
    await page.click('button[data-action="digit"][data-value="1"]');
    await page.click('button[data-action="digit"][data-value="2"]');
    await page.click('button[data-action="op"][data-value="+"]');
    await page.click('button[data-action="digit"][data-value="5"]');
    await page.click('button[data-action="equals"]');

    await expect(page.locator("#sc-display")).toHaveText("17");
    await expect(page.locator("#sc-expr")).toHaveText("12 + 5 =");
  });

  test("chained operations work out in order", async ({ page }) => {
    await page.click('button[data-action="digit"][data-value="2"]');
    await page.click('button[data-action="op"][data-value="×"]');
    await page.click('button[data-action="digit"][data-value="3"]');
    await page.click('button[data-action="op"][data-value="+"]');
    await page.click('button[data-action="digit"][data-value="4"]');
    await page.click('button[data-action="equals"]');

    await expect(page.locator("#sc-display")).toHaveText("10");
  });

  test("the keyboard types into the calculator", async ({ page }) => {
    await page.locator("body").click({ position: { x: 5, y: 5 } });
    await page.keyboard.type("8*7");
    await page.keyboard.press("Enter");

    await expect(page.locator("#sc-display")).toHaveText("56");
  });

  test("slash divides instead of opening search", async ({ page }) => {
    await page.locator("body").click({ position: { x: 5, y: 5 } });
    await page.keyboard.type("9/3");
    await page.keyboard.press("Enter");

    await expect(page.locator("#sc-display")).toHaveText("3");
    /* The search box must not have been focused by the site's shortcut. */
    const focused = await page.evaluate(() => document.activeElement.tagName);
    expect(focused).not.toBe("INPUT");
  });

  test("dividing by zero says so instead of showing Infinity", async ({ page }) => {
    await page.click('button[data-action="digit"][data-value="5"]');
    await page.click('button[data-action="op"][data-value="÷"]');
    await page.click('button[data-action="digit"][data-value="0"]');
    await page.click('button[data-action="equals"]');

    await expect(page.locator("#sc-display")).toHaveText("Error");
    await expect(page.locator("#sc-expr")).toContainText("Cannot divide by zero");
  });

  test("memory stores, recalls and clears", async ({ page }) => {
    await page.click('button[data-action="digit"][data-value="7"]');
    await page.click('button[data-mem="add"]');
    await expect(page.locator("#sc-memory")).toBeVisible();

    await page.click('button[data-action="clear"]');
    await expect(page.locator("#sc-display")).toHaveText("0");

    await page.click('button[data-mem="recall"]');
    await expect(page.locator("#sc-display")).toHaveText("7");

    await page.click('button[data-mem="clear"]');
    await expect(page.locator("#sc-memory")).toBeHidden();
  });

  test("history keeps the last result and restores it", async ({ page }) => {
    await page.click('button[data-action="digit"][data-value="4"]');
    await page.click('button[data-action="op"][data-value="+"]');
    await page.click('button[data-action="digit"][data-value="6"]');
    await page.click('button[data-action="equals"]');

    await page.click("#sc-history-btn");
    await expect(page.locator(".calc-history-item")).toHaveCount(1);
    await expect(page.locator(".calc-history-item")).toContainText("4 + 6 =");

    await page.click('button[data-action="clear"]');
    await page.click(".calc-history-item");
    await expect(page.locator("#sc-display")).toHaveText("10");
  });

  test("history survives a reload", async ({ page }) => {
    await page.click('button[data-action="digit"][data-value="4"]');
    await page.click('button[data-action="op"][data-value="+"]');
    await page.click('button[data-action="digit"][data-value="6"]');
    await page.click('button[data-action="equals"]');

    await page.reload();
    await page.click("#sc-history-btn");
    await expect(page.locator(".calc-history-item")).toHaveCount(1);
  });

  test("percent divides the displayed number by 100", async ({ page }) => {
    await page.click('button[data-action="digit"][data-value="5"]');
    await page.click('button[data-action="digit"][data-value="0"]');
    await page.click('button[data-action="percent"]');

    await expect(page.locator("#sc-display")).toHaveText("0.5");
  });

  test("the page loads without console errors", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto(BASE_URL + "/tools/calculators/simple-calc.html");
    await expect(page.locator("#sc-display")).toHaveText("0");
    expect(errors).toEqual([]);
  });
});
