/* ==========================================================================
   DevstackIO Tools — E2E tests: keyboard shortcuts
   WCAG 2.1 SC 2.1.4 (Character Key Shortcuts) asks for a mechanism to turn a
   single-character shortcut off. The site has one: a persisted toggle in the
   masthead. With it off, "/" and "f" do nothing, typing is never blocked,
   and Ctrl+K still opens the search because a modifier shortcut is exempt.
   ========================================================================== */

const { test, expect } = require("@playwright/test");
const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

/* The home page and the category page are slow to paint on a loaded
   machine; the same accommodation as homepage.test.js and all-tools.test.js. */
test.setTimeout(60_000);

/* site.js sets data-tb-ready when it has built the chrome and wired the
   handlers. Waiting for it removes the race where a key arrives before the
   listener exists. */
async function ready(page) {
  await page.waitForFunction(() => document.documentElement.getAttribute("data-tb-ready") === "true");
}

/* Put the focus back on the body without clicking a coordinate: a click can
   land on a link and navigate, which would lose the keypress. */
async function focusBody(page) {
  await page.evaluate(() => {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  });
}

/* The shortcut handler is shared; the text bench exercises search and filter. */
const SHORTCUT_PAGES = ["/tools/text.html"];

for (const p of SHORTCUT_PAGES) {
  test(`${p} by default, / focuses the search box`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    await ready(page);
    await focusBody(page);
    await page.keyboard.press("/");
    await expect(page.locator("#q")).toBeFocused();
  });

  test(`${p} the toggle turns the shortcuts off and the choice survives a reload`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    await ready(page);
    const keys = page.locator("#keys");
    await expect(keys).toHaveAttribute("aria-pressed", "true");
    await expect(keys).toHaveAttribute("aria-label", /turn off keyboard shortcuts/i);

    await keys.click();
    await expect(keys).toHaveAttribute("aria-pressed", "false");
    await expect(keys).toHaveAttribute("aria-label", /turn on keyboard shortcuts/i);
    expect(await page.evaluate(() => localStorage.getItem("tb-keys"))).toBe("off");

    await page.reload();
    await ready(page);
    await focusBody(page);
    await page.keyboard.press("/");
    const focused = await page.evaluate(() => document.activeElement.id);
    expect(focused).toBe("");
    expect(await page.evaluate(() => document.activeElement.tagName)).toBe("BODY");
  });

  test(`${p} turning the shortcuts back on restores them`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    await ready(page);
    await page.locator("#keys").click();
    await expect(page.locator("#keys")).toHaveAttribute("aria-pressed", "false");
    await page.locator("#keys").click();
    await expect(page.locator("#keys")).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => localStorage.getItem("tb-keys"))).toBeNull();

    await focusBody(page);
    await page.keyboard.press("/");
    await expect(page.locator("#q")).toBeFocused();
  });

  test(`${p} f does not filter a bench when the shortcuts are off`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    await ready(page);
    await page.locator("#keys").click();
    await focusBody(page);
    await page.keyboard.press("f");
    expect(await page.evaluate(() => document.activeElement.id)).not.toBe("filter");
  });

  test(`${p} f filters a bench when the shortcuts are on`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    await ready(page);
    await focusBody(page);
    await page.keyboard.press("f");
    await expect(page.locator("#filter")).toBeFocused();
  });

  test(`${p} typing in a field is never blocked, even with the shortcuts off`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    await ready(page);
    await page.locator("#keys").click();
    await page.locator("#q").focus();
    await page.keyboard.type("/");
    await expect(page.locator("#q")).toHaveValue("/");
  });

  test(`${p} Ctrl+K opens the search whatever the toggle says`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    await ready(page);
    await page.locator("#keys").click();
    await focusBody(page);
    await page.keyboard.press("Control+k");
    await expect(page.locator("#q")).toBeFocused();
  });

  test(`${p} the toggle is reachable by keyboard and says whether it is pressed`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    await ready(page);
    const keys = page.locator("#keys");
    await keys.focus();
    await expect(keys).toBeFocused();
    const snapshot = await page.locator("body").ariaSnapshot();
    expect(snapshot).toMatch(/keys/i);
    await page.keyboard.press("Enter");
    await expect(keys).toHaveAttribute("aria-pressed", "false");
  });
}
