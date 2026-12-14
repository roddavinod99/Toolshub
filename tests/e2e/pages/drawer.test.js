const { test, expect } = require("@playwright/test");

test("mobile drawer builds live links once and returns focus on escape", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  const toggle = page.locator("#tb-sidebar-toggle");
  const links = page.locator("#tb-sidebar-list a");
  await expect(toggle).toBeVisible();
  await expect(links).toHaveCount(0);
  const live = await page.evaluate(() => window.TB.tools.filter(t => t.status === "live").length);
  await toggle.click();
  await expect(links).toHaveCount(live);
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await toggle.click();
  await expect(links).toHaveCount(live);
  await links.first().click();
  await expect(page.locator("#tool-root")).not.toBeEmpty();
  await expect(page.getByRole("link", { name: "Terms and Conditions", exact: true })).toHaveJSProperty(
    "href", new URL("/terms.html", page.url()).href
  );
});
