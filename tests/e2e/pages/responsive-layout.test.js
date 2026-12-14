const { test, expect } = require("@playwright/test");

test.use({ viewport: { width: 320, height: 800 }, reducedMotion: "reduce" });

const query = "X".repeat(100);
for (const [url, filter] of [
  ["/tools/calculators.html", "#filter"],
  ["/all-tools.html", "#all-filter"],
  ["/search.html?q=" + query, null],
]) {
  test(`long query reflows on ${url.split("?")[0]}`, async ({ page }) => {
    await page.goto(url);
    if (filter) await page.fill(filter, query);
    await expect(
      page.locator(filter ? ".tool-empty" : ".sr-count"),
    ).toContainText(/x{100}/i);
    expect(
      await page.evaluate(() => {
        const root = document.documentElement;
        return root.scrollWidth - root.clientWidth;
      }),
    ).toBe(0);
  });
}

test("primary search is larger than compact header search", async ({
  page,
}) => {
  await page.goto("/search.html");
  await expect(page.locator(".search--big input")).toHaveCSS(
    "font-size",
    "17px",
  );
});

test("header controls fit and desktop search has typing space", async ({
  page,
}) => {
  await page.goto("/privacy.html");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 401, 561, 621, 1001, 1024, 1180, 1181, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const collisions = await page
      .locator(".masthead-in > *")
      .evaluateAll((items) =>
        items
          .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.className),
      );
    expect.soft(collisions, `${width}px`).toEqual([]);
    expect
      .soft((await page.locator("#head-search input").boundingBox()).width)
      .toBeGreaterThan(150);
  }
});

test("header and category names fit at double text size", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 800 });
  await page.goto("/");
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
    return document.fonts.ready;
  });
  await expect(page.locator(".cat-name").first()).toBeVisible();
  expect(
    await page
      .locator(".brand, .cat-name")
      .evaluateAll((items) =>
        items.every((el) => el.scrollWidth <= el.clientWidth + 1),
      ),
  ).toBe(true);
});

test("inline privacy links are distinguishable without color", async ({
  page,
}) => {
  await page.goto("/privacy.html");
  await expect(page.locator(".prose p a").first()).toHaveCSS(
    "text-decoration-line",
    "underline",
  );
});

test("tool panels contain controls and provide local scrolling for wide results", async ({
  page,
}) => {
  for (const tool of [
    "color/color-contrast-audit",
    "color/design-token-exporter",
    "converters/pdf-text",
    "image/svg-png",
    "image/png-ico",
    "image/pdf-images",
    "image/image-pdf",
    "productivity/wheel-of-names",
    "generators/css-shadow",
    "generators/barcode",
    "web/sitemap-gen",
  ]) {
    await page.goto(`/tools/${tool}.html`);
    await expect(page.locator("#tool-root .pane").first()).toBeVisible();
    if (tool === "color/color-contrast-audit") {
      const results = page.getByRole("region", { name: "Contrast results" });
      await expect(results).toHaveAttribute("aria-live", "polite");
      await expect(results.locator("tbody tr").first()).toHaveCSS(
        "display",
        "table-row",
      );
      await expect(results.locator(".swatch").first()).toBeVisible();
      await results.focus();
      await expect(results).toBeFocused();
      await page.keyboard.press("ArrowRight");
      await expect
        .poll(() => results.evaluate((el) => el.scrollLeft))
        .toBeGreaterThan(0);
    }
    for (const width of [320, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page
        .locator(".pane, .grid2")
        .evaluateAll((items) =>
          items
            .filter((e) => e.scrollWidth > e.clientWidth + 1)
            .map((e) => e.className),
        );
      expect.soft(overflow, `${tool} at ${width}px`).toEqual([]);
    }
  }
});

test("calculator fullscreen keeps its keys accessible on short screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto("/tools/calculators/sci-calc.html");
  await page.locator("#cb-reject").click();
  await page.locator("#calc-btn-fs").click();
  await expect(page.locator("#tool-root:fullscreen")).toHaveCSS(
    "overflow-y",
    "auto",
  );
  const last = page.locator(".calc-keys button").last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
});
