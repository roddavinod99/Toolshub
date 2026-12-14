const { test, expect } = require("@playwright/test");
const sharp = require("sharp");

test("only an explicit upload converts a non-local format", async ({ page }) => {
  const png = await sharp({ create: { width: 20, height: 10, channels: 3, background: "blue" } }).png().toBuffer();
  const gif = await sharp(png).resize(10).gif().toBuffer();
  const uploads = [];
  await page.route("**/api/convert", route => {
    uploads.push(route.request().postDataBuffer());
    return route.fulfill({ contentType: "image/gif", body: gif });
  });
  await page.goto("/tools/image/convert.html");
  const tool = page.locator("#tool-root");
  await tool.locator('input[type="file"]').setInputFiles({ name: "blue.png", mimeType: "image/png", buffer: png });
  await expect(tool).toContainText("20 × 10");
  const format = tool.getByLabel("Output format");
  await expect(format.locator("option")).toHaveCount(6);
  await tool.getByLabel("Maximum width").fill("10");
  const link = tool.getByRole("link", { name: /Download/ });
  async function download(type) {
    const pending = page.waitForEvent("download");
    await link.click();
    const meta = await sharp(await (await pending).path()).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual([type, 10, 5]);
  }
  await format.selectOption({ label: "PNG" });
  await tool.getByRole("button", { name: "Convert", exact: true }).click();
  await download("png");
  await format.selectOption({ label: "GIF" });
  await expect(link).toBeHidden();
  await tool.getByRole("button", { name: "Convert", exact: true }).click();
  const confirm = tool.getByRole("button", { name: "Upload and convert" });
  await expect(confirm).toBeVisible();
  await tool.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(confirm).toBeHidden();
  await tool.getByRole("button", { name: "Convert", exact: true }).click();
  expect(uploads).toHaveLength(0);
  await confirm.click();
  await download("gif");
  expect(uploads).toHaveLength(1);
  expect(uploads[0].toString()).toContain("image/gif");
  await page.route("**/api/convert", route => route.fulfill({ status: 503 }));
  await tool.getByRole("button", { name: "Convert", exact: true }).click();
  await confirm.click();
  await expect(tool.getByRole("status")).toContainText("Conversion failed");
  await expect(link).toBeHidden();
  await tool.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(link).toBeHidden();
  await expect(confirm).toBeHidden();
});
