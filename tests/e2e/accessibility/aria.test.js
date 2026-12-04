/* ==========================================================================
   Devstackio Tools — E2E tests: Accessibility — ARIA, labels, images
   Enterprise-grade: every image has alt, every control has a name.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

const PAGES = [
  "/",
  "/about.html",
  "/tools/calculators/age.html",
  "/tools/color/contrast.html",
  "/tools/security/md5.html",
  "/tools/text/word-count.html",
  "/tools/developer/regex.html",
  "/tools/developer/timestamp.html"
];

for (const p of PAGES) {
  test(`${p} all images have alt text`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    const imgsNoAlt = await page.evaluate(() =>
      Array.from(document.querySelectorAll("img:not([alt])")).length
    );
    expect(imgsNoAlt).toBe(0);
  });

  test(`${p} every form control has an accessible name`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    const unlabelled = await page.evaluate(() => {
      const controls = Array.from(
        document.querySelectorAll("input:not([type=hidden]), select, textarea")
      );
      return controls.filter((c) => {
        if (c.closest("label")) return false;
        if (c.id && document.querySelector('label[for="' + CSS.escape(c.id) + '"]')) return false;
        return !(
          c.getAttribute("aria-label") ||
          c.getAttribute("aria-labelledby") ||
          c.getAttribute("title")
        );
      }).map((c) => c.tagName + "#" + (c.id || "?"));
    });
    expect(unlabelled.length).toBe(0, `unlabelled controls: ${unlabelled.join(", ")}`);
  });

  test(`${p} no meta keywords`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    const keywords = await page.locator('meta[name="keywords"]').count();
    expect(keywords).toBe(0);
  });
}
