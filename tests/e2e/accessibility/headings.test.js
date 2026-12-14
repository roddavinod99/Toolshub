/* ==========================================================================
   DevstackIO Tools — E2E tests: Accessibility — heading hierarchy
   Enterprise-grade: every page must have exactly one h1 and no skipped levels
   within <main>.
   Representative rendered pages; authored heading presence is checked
   across every non-category page in the unit suite.
   ========================================================================== */

const { test, expect } = require("@playwright/test");
const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

const PAGES = [
  "/",
  "/privacy.html",
  "/tools/calculators.html",
  "/tools/calculators/bmi.html",
  "/tools/converters/country-info.html",
  "/tools/developer/code-format.html",
  "/tools/security/md5.html",
  "/tools/text/json-fmt.html"
];

for (const p of PAGES) {
  test(`${p} has exactly one h1`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    const h1s = page.locator("main h1, body > h1");
    await expect(h1s).toHaveCount(1);
  });

  test(`${p} does not skip heading levels`, async ({ page }) => {
    await page.goto(BASE_URL + p);
    const headings = await page.locator("main h1, main h2, main h3, main h4, main h5, main h6")
      .evaluateAll((els) => els.map((h) => ({ tag: h.tagName, text: h.textContent.trim() })));
    let lastLevel = 0;
    let skipped = false;
    for (const h of headings) {
      const level = parseInt(h.tag[1]);
      if (level > lastLevel + 1) {
        skipped = true;
        break;
      }
      lastLevel = level;
    }
    expect(skipped).toBe(false);
  });
}
