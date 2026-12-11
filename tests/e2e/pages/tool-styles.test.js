const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const src = fs.readFileSync(path.resolve(__dirname, "../../../assets/js/registry.js"), "utf8");
const window = {};
vm.runInContext(src, vm.createContext({ window }));

const affected = [
  "ascii-art-generator", "b64", "calorie", "csv-json", "csv-report-generator",
  "csv-sample-generator", "csv-validator", "diff", "file-download-time",
  "gst-calculator", "json-fmt", "markdown-html", "sql-seed-generator",
  "text-stats", "url-encode", "wheel-of-names",
];

for (const id of affected) {
  test(`${id} uses shared styles without injecting CSS into its tool root`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const cat = window.TB.byId[id].cat;
    await page.goto(`/tools/${cat}/${id}.html`);
    await expect(page.locator("#tool-root .wb").first()).toBeVisible();
    await expect(page.locator("#tool-root style")).toHaveCount(0);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, `${id} should not cause horizontal overflow on a phone`).toBeLessThanOrEqual(390);
  });
}

test("wheel layout retains its interactive stage with shared CSS", async ({ page }) => {
  await page.goto("/tools/productivity/wheel-of-names.html");
  const stage = page.locator("#wo-stage");
  await expect(stage).toBeVisible();
  const layout = await stage.evaluate((el) => {
    const css = getComputedStyle(el);
    return { position: css.position, ratio: css.aspectRatio, width: el.getBoundingClientRect().width };
  });
  expect(layout.position).toBe("relative");
  expect(layout.ratio).toBe("1 / 1");
  expect(layout.width).toBeGreaterThan(200);
});
