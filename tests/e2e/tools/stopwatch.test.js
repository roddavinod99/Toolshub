/* ==========================================================================
   Devstackio Tools — E2E: Stopwatch
   A stopwatch has to count up accurately, freeze when stopped, split the
   time into laps and start again from zero.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

test.describe("stopwatch", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL + "/tools/productivity/stopwatch.html");
    await page.evaluate(() => localStorage.removeItem("tb.stopwatch.state"));
    await page.reload();
  });

  test("the page opens stopped at zero", async ({ page }) => {
    await expect(page.locator("#sw-clock")).toHaveText("00:00.000");
    await expect(page.locator("#sw-state")).toHaveText("stopped");
    await expect(page.locator("#sw-start")).toBeEnabled();
    await expect(page.locator("#sw-stop")).toBeDisabled();
    await expect(page.locator("#sw-lap")).toBeDisabled();
  });

  test("the clock counts up and stops on demand", async ({ page }) => {
    await page.click("#sw-start");
    await expect(page.locator("#sw-state")).toHaveText("running");
    await expect(page.locator("#sw-stop")).toBeEnabled();
    await expect(page.locator("#sw-lap")).toBeEnabled();

    await page.waitForTimeout(400);
    const running = await page.locator("#sw-clock").textContent();
    expect(running).not.toBe("00:00.000");

    await page.click("#sw-stop");
    await expect(page.locator("#sw-state")).toHaveText("stopped");
    const stopped = await page.locator("#sw-clock").textContent();
    await page.waitForTimeout(500);
    await expect(page.locator("#sw-clock")).toHaveText(stopped);
  });

  test("laps record the split and the running total", async ({ page }) => {
    await page.click("#sw-start");
    await page.waitForTimeout(300);
    await page.click("#sw-lap");
    await page.waitForTimeout(400);
    await page.click("#sw-lap");
    await page.click("#sw-stop");

    await expect(page.locator("#sw-laps tr")).toHaveCount(2);
    await expect(page.locator("#sw-laps tr").first()).toContainText("Lap 1");
    await expect(page.locator("#sw-laps tr").nth(1)).toContainText("Lap 2");

    const secondTotal = await page
      .locator("#sw-laps tr")
      .nth(1)
      .locator("td")
      .nth(2)
      .textContent();
    const firstTotal = await page
      .locator("#sw-laps tr")
      .first()
      .locator("td")
      .nth(2)
      .textContent();
    expect(secondTotal > firstTotal).toBe(true);
  });

  test("reset stops the clock and clears the laps", async ({ page }) => {
    await page.click("#sw-start");
    await page.waitForTimeout(200);
    await page.click("#sw-lap");
    await page.click("#sw-reset");

    await expect(page.locator("#sw-clock")).toHaveText("00:00.000");
    await expect(page.locator("#sw-state")).toHaveText("stopped");
    await expect(page.locator("#sw-laps tr")).toHaveCount(0);
    await expect(page.locator("#sw-empty")).toBeVisible();
  });

  test("the laps can be copied as text", async ({ page }) => {
    await page.click("#sw-start");
    await page.waitForTimeout(200);
    await page.click("#sw-lap");
    await page.click("#sw-stop");
    await page.click("#sw-copy");

    await expect(page.locator(".tb-toast[data-on='true']")).toContainText("Laps copied");
  });

  test("a running stopwatch survives a reload", async ({ page }) => {
    await page.click("#sw-start");
    await page.waitForTimeout(600);

    await page.reload();

    await expect(page.locator("#sw-state")).toHaveText("running");
    const shown = await page.locator("#sw-clock").textContent();
    expect(shown).not.toBe("00:00.000");
  });

  test("the page loads without console errors", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto(BASE_URL + "/tools/productivity/stopwatch.html");
    await expect(page.locator("#sw-clock")).toHaveText("00:00.000");
    expect(errors).toEqual([]);
  });
});
