/* ==========================================================================
   Devstackio Tools — E2E tests: Legal pages
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

const LEGAL_PAGES = [
  { path: "/privacy.html", title: /privacy/i },
  { path: "/terms.html", title: /terms/i },
  { path: "/cookies.html", title: /cookie/i },
  { path: "/about.html", title: /about/i },
  { path: "/accessibility.html", title: /accessibility/i },
  { path: "/contact.html", title: /contact/i },
  { path: "/disclosures.html", title: /disclos/i },
  { path: "/do-not-sell.html", title: /do not/i }
];

for (const pageDef of LEGAL_PAGES) {
  test(`legal page ${pageDef.path} loads with title`, async ({ page }) => {
    await page.goto(BASE_URL + pageDef.path);
    await expect(page).toHaveTitle(pageDef.title);
    await expect(page.locator("main, body")).toHaveText(/./);
    const canonical = page.locator('link[rel="canonical"]');
    if ((await canonical.count()) > 0) {
      await expect(canonical).toHaveAttribute(
        "href",
        `https://www.devstackio.com${pageDef.path}`
      );
    }
  });

  test(`legal page ${pageDef.path} has no broken internal links`, async ({ page }) => {
    await page.goto(BASE_URL + pageDef.path);
    const links = page.locator("a[href]");
    const count = await links.count();
    const broken = [];
    for (let i = 0; i < count; i++) {
      const href = await links.nth(i).getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("http")) {
        continue;
      }
      const res = await page.request.get(new URL(href, page.url()).href);
      if (res.status() !== 200) broken.push(`${href} (${res.status()})`);
    }
    if (broken.length > 0) {
      throw new Error(`broken links on ${pageDef.path}: ${broken.join(", ")}`);
    }
  });
}
