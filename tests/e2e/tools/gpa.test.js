/* ==========================================================================
   DevstackIO Tools — E2E: GPA Calculator
   A GPA is only right if the credits are weighted the way the reader
   expects and a broken row is never counted silently.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

const addCourse = async (page, name, grade, credits) => {
  await page.click("#gpa-add");
  const rows = page.locator("#gpa-rows tr");
  const row = rows.nth((await rows.count()) - 1);
  if (name !== undefined) await row.locator('input[data-field="name"]').fill(name);
  if (grade !== undefined) await row.locator('select[data-field="grade"]').selectOption(grade);
  if (credits !== undefined)
    await row.locator('input[data-field="credits"]').fill(String(credits));
};

test.describe("gpa", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL + "/tools/calculators/gpa.html");
    await page.evaluate(() => localStorage.removeItem("tb.gpa.courses"));
    await page.reload();
  });

  test("the page opens with an empty course list", async ({ page }) => {
    await expect(page.locator("#gpa-out")).toHaveText("—");
    await expect(page.locator("#gpa-rows tr")).toHaveCount(0);
    await expect(page.locator("#gpa-note")).toContainText("Add a course");
  });

  test("the GPA is weighted by credits", async ({ page }) => {
    await addCourse(page, "Maths", "A", 3);
    await addCourse(page, "History", "B", 1);

    /* (4 x 3 + 3 x 1) / 4 = 3.75 */
    await expect(page.locator("#gpa-out")).toHaveText("3.75");
    await expect(page.locator("#gpa-stat-credits")).toHaveText("4");
    await expect(page.locator("#gpa-stat-average")).toHaveText("3.50");
    await expect(page.locator("#gpa-stat-letter")).toHaveText("A");
  });

  test("a course can be removed", async ({ page }) => {
    await addCourse(page, "Maths", "A", 3);
    await addCourse(page, "History", "B", 1);
    await page.locator('#gpa-rows tr').first().locator("[data-remove]").click();

    await expect(page.locator("#gpa-rows tr")).toHaveCount(1);
    await expect(page.locator("#gpa-out")).toHaveText("3.00");
  });

  test("the scale changes the grades on offer", async ({ page }) => {
    await page.selectOption("#gpa-scale", "4.3");
    await addCourse(page, "Maths", "A+", 3);

    await expect(page.locator("#gpa-out")).toHaveText("4.30");
  });

  test("a row with bad credits is left out and says so", async ({ page }) => {
    await addCourse(page, "Maths", "A", 3);
    await addCourse(page, "History", "B", 0);

    await expect(page.locator("#gpa-out")).toHaveText("4.00");
    await expect(page.locator("#gpa-note")).toContainText("History");
    await expect(page.locator('#gpa-rows tr').nth(1).locator('input[data-field="credits"]'))
      .toHaveAttribute("aria-invalid", "true");
  });

  test("the result can be copied", async ({ page }) => {
    await addCourse(page, "Maths", "A", 3);
    await page.click("#gpa-copy");

    await expect(page.locator(".tb-toast[data-on='true']")).toContainText("Result copied");
  });

  test("the course list survives a reload", async ({ page }) => {
    await page.selectOption("#gpa-scale", "4.3");
    await addCourse(page, "Maths", "A", 3);
    await addCourse(page, "History", "B+", 1);
    await page.reload();

    await expect(page.locator("#gpa-rows tr")).toHaveCount(2);
    await expect(page.locator("#gpa-out")).toHaveText("3.83");
  });

  test("the page loads without console errors", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto(BASE_URL + "/tools/calculators/gpa.html");
    await expect(page.locator("#gpa-out")).toHaveText("—");
    expect(errors).toEqual([]);
  });
});
