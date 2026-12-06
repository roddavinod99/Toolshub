/* ==========================================================================
   Devstackio Tools — E2E tests: Tool pages
   Enterprise-grade: validates representative live tools render, execute,
   and expose correct metadata. Tests are parameterised so adding a new tool
   only requires adding its id to the list below.
   ========================================================================== */

const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

/* The category comes from the registry, never from a second copy of the
   mapping: a stale `cat` here sent every tool URL to the old flat path. */
function loadRegistry() {
  const src = fs.readFileSync(
    path.resolve(__dirname, "..", "..", "..", "assets", "js", "registry.js"),
    "utf8"
  );
  const window = {};
  vm.runInContext(src, vm.createContext({ window }));
  return window.TB;
}

const TB = loadRegistry();

const REPRESENTATIVE_TOOLS = [
  { id: "age" },
  { id: "bmi" },
  { id: "emi" },
  { id: "md5" },
  { id: "sha256", name: "SHA-256 Hash Generator" },
  { id: "jwt" },
  { id: "word-count", name: "Word Counter" },
  { id: "case" },
  { id: "ascii" },
  { id: "unicode" },
  { id: "image-base64", name: "Image and Base64" },
  { id: "contrast" },
  { id: "hex-rgb", name: "HEX / RGB / HSL Converter" },
  { id: "regex" },
  { id: "timestamp" },
  { id: "url-encode", name: "URL Encode & Decode" },
  { id: "ip-check", name: "IP Address Validator" },
  { id: "subnet" },
  { id: "currency-converter", name: "Currency Converter" },
  { id: "units", name: "Unit Converter" },
  { id: "pw-gen", name: "Password Generator" },
  { id: "uuid" },
  { id: "barcode" },
  { id: "qr" }
];

for (const tool of REPRESENTATIVE_TOOLS) {
  const entry = TB.byId[tool.id];
  const cat = entry && entry.cat;
  test(`tool page ${tool.id} loads without console errors`, async ({ page }) => {
    expect(cat, `${tool.id} is not in the registry`).toBeTruthy();
    const errors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto(BASE_URL + `/tools/${cat}/${tool.id}.html`);
    await expect(page).toHaveTitle(new RegExp(tool.name || tool.id, "i"));

    const canonical = page.locator('link[rel="canonical"]');
    if ((await canonical.count()) > 0) {
      await expect(canonical).toHaveAttribute(
        "href",
        `https://www.devstackio.com/tools/${cat}/${tool.id}.html`
      );
    }

    // Tool should render its main container
    const root = page.locator("#tool-root, main, .tool-page");
    await expect(root.first()).toBeVisible();

    // No unhandled script errors
    if (errors.length > 0) {
      throw new Error(`console errors on ${tool.id}: ${errors.join(" | ")}`);
    }
  });

  test(`tool page ${tool.id} has working interactive controls`, async ({ page }) => {
    await page.goto(BASE_URL + `/tools/${cat}/${tool.id}.html`);

    const buttons = page.locator("button");
    const inputs = page.locator("input, select, textarea");
    const hasControls = (await buttons.count()) > 0 || (await inputs.count()) > 0;

    if (!hasControls) {
      // Some tools are read-only viewers; skip control check
      return;
    }

    // Clicking any primary button must not throw an unhandled error.
    // Scoped to #tool-root: the shared chrome's first type=button is the
    // sidebar's close control, which is inert while the sidebar is collapsed,
    // so an unscoped locator waited on it until the test timed out.
    const primary = page
      .locator("#tool-root button.btn--primary:visible, #tool-root button[type=button]:visible")
      .first();
    if ((await primary.count()) > 0) {
      const errors = [];
      page.on("pageerror", (err) => errors.push(err.message));
      await primary.click();
      await page.waitForTimeout(300);
      if (errors.length > 0) {
        throw new Error(`unhandled error after clicking on ${tool.id}: ${errors.join(" | ")}`);
      }
    }
  });
}
