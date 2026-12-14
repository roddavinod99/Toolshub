/* ==========================================================================
   DevstackIO Tools — E2E: Countdown Timer
   A timer is only useful if it counts down accurately, pauses where you
   expect, survives a reload and says so when it is over.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

test.describe("timer", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL + "/tools/productivity/timer.html");
    await page.evaluate(() => localStorage.removeItem("tb.timer.state"));
    await page.reload();
  });

  test("the page opens ready with a zeroed clock", async ({ page }) => {
    await expect(page.locator("#timer-clock")).toHaveText("00:00:00");
    await expect(page.locator("#timer-state")).toHaveText("ready");
  });

  test("a preset fills the time fields", async ({ page }) => {
    await page.click('button.chip:has-text("5 min")');

    await expect(page.locator("#timer-m")).toHaveValue("5");
    await expect(page.locator("#timer-s")).toHaveValue("0");
    await expect(page.locator("#timer-clock")).toHaveText("00:05:00");
  });

  test("the countdown runs down and can be paused", async ({ page }) => {
    await page.fill("#timer-s", "10");
    await page.click("#timer-start");

    await expect(page.locator("#timer-state")).toHaveText("running");
    await expect(page.locator("#timer-clock")).not.toHaveText("00:00:10");

    await page.waitForTimeout(1200);
    await page.click("#timer-pause");
    const paused = await page.locator("#timer-clock").textContent();
    await page.waitForTimeout(700);
    await expect(page.locator("#timer-clock")).toHaveText(paused);
    await expect(page.locator("#timer-state")).toHaveText("paused");
  });

  test("the countdown reaches zero and says it is over", async ({ page }) => {
    await page.fill("#timer-s", "2");
    await page.click("#timer-start");

    await expect(page.locator("#timer-state")).toHaveText("time is up", {
      timeout: 8000
    });
    await expect(page.locator("#timer-clock")).toHaveText("00:00:00");
    await expect(page.locator("#timer-note")).toContainText("finished");
  });

  test("reset stops the countdown and clears the clock", async ({ page }) => {
    await page.fill("#timer-m", "4");
    await page.click("#timer-start");
    await page.waitForTimeout(300);
    await page.click("#timer-reset");

    await expect(page.locator("#timer-state")).toHaveText("ready");
    await expect(page.locator("#timer-clock")).toHaveText("00:00:00");
  });

  test("an empty time is refused with a sentence", async ({ page }) => {
    await page.click("#timer-start");

    await expect(page.locator("#timer-error-box")).toBeVisible();
    await expect(page.locator("#timer-error")).toContainText("at least one second");
    await expect(page.locator("#timer-state")).toHaveText("ready");
  });

  test("a running timer survives a reload", async ({ page }) => {
    await page.fill("#timer-m", "10");
    await page.click("#timer-start");
    await page.waitForTimeout(1300);

    await page.reload();

    await expect(page.locator("#timer-state")).toHaveText("running");
    const shown = await page.locator("#timer-clock").textContent();
    expect(shown).not.toBe("00:10:00");
  });

  test("the page loads without console errors", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto(BASE_URL + "/tools/productivity/timer.html");
    await expect(page.locator("#timer-clock")).toHaveText("00:00:00");
    expect(errors).toEqual([]);
  });
});
