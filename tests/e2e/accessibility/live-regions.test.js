/* A few real interactions cover the shared result-announcement contract.
   Tool-specific workflows live in tests/e2e/tools. */
const { test, expect } = require("@playwright/test");

const TOOLS = [
  {
    name: "bmi",
    path: "/tools/calculators/bmi.html",
    produce: async (page) => {
      await page.locator("#bmi-kg").fill("72");
      await page.locator("#bmi-cm").fill("178");
    }
  },
  {
    name: "age",
    path: "/tools/calculators/age.html",
    produce: async (page) => page.locator("#age-dob").fill("1990-01-01")
  },
  {
    name: "hex-rgb",
    path: "/tools/color/hex-rgb.html",
    produce: async (page) => page.locator("#hx-in").fill("#ff0000")
  }
];

for (const tool of TOOLS) {
  test(`${tool.name}: a requested result is announced politely`, async ({ page }) => {
    await page.goto(tool.path);
    const region = page.locator("#tool-root [aria-live]");
    await expect(region).toHaveCount(1);
    expect(await region.locator("input, textarea, select").count()).toBe(0);

    await tool.produce(page);
    await expect(region).toHaveAttribute("aria-live", "polite");
    await expect(region).not.toBeEmpty();
    expect((await region.innerText()).trim()).not.toBe("—");
  });
}

test("the live region does not chatter while the reader types", async ({ page }) => {
  await page.goto("/tools/text/word-count.html");
  const region = page.locator("#tool-root [aria-live]").first();
  await expect(region).toHaveCount(1);

  await page.locator("#wc-text").fill("hello");
  await expect(region).toContainText("5");
  await expect(region).toContainText("words");
  await expect(region).not.toContainText("hello");
  await expect(region).toHaveAttribute("aria-live", "polite");
});

test("a clock stops reading itself out, and the reader still gets an answer", async ({ page }) => {
  await page.goto("/tools/developer/timestamp.html");
  const region = page.locator("#tool-root [aria-live]").first();
  await expect(region).toHaveCount(1);
  await expect(region).toHaveAttribute("aria-live", "off");

  await page.locator("#ts-input").fill("1700000000");
  await expect(region).toHaveAttribute("aria-live", "polite");
  await expect(region).toContainText("2023");
});

test("a countdown the reader starts stops reading itself out", async ({ page }) => {
  await page.goto("/tools/productivity/timer.html");
  const region = page.locator("#tool-root [aria-live]").first();
  await expect(region).toHaveCount(1);

  await page.locator("#timer-s").fill("3");
  await page.locator("#timer-start").click();
  await expect(region).toHaveAttribute("aria-live", "polite");
  await expect(region).toContainText("00:00:03");
  await expect(region).toHaveAttribute("aria-live", "off", { timeout: 10000 });
});
