/* ==========================================================================
   Devstackio Tools — E2E: JSON Formatter tree accessibility

   The tree is a list of node buttons. Each one has to say what the node is
   (its key, its type and, for a branch, how many children it has), because
   the key on its own — "a", "root", "0" — tells a screen-reader user
   nothing. The node that is selected has to say so as well.

   The tree buttons do not collapse anything, so they carry no
   aria-expanded: WAI-ARIA 1.2 defines that state for "a focusable,
   interactive element that toggles visibility of content in another
   element". The selected node carries aria-current instead.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

const SAMPLE = '{"a":{"b":1},"c":[1,2]}';

async function openWithSample(page) {
  await page.goto(BASE_URL + "/tools/text/json-fmt.html");
  await page.waitForFunction(() => document.documentElement.getAttribute("data-tb-ready") === "true");
  await page.fill("#jf-in", SAMPLE);
  /* the tree is redrawn 140 ms after the last keystroke */
  await expect(page.locator(".jf-key")).toHaveCount(6);
}

test("every tree button says what the node is", async ({ page }) => {
  await openWithSample(page);

  const labels = await page.locator(".jf-key").evaluateAll(function (buttons) {
    return buttons.map(function (b) {
      return { text: b.textContent.trim(), label: b.getAttribute("aria-label") };
    });
  });

  for (const item of labels) {
    expect(item.label, "button " + item.text + " needs an accessible name").toBeTruthy();
    expect(item.label.toLowerCase()).toContain(item.text.toLowerCase());
  }
});

test("a branch says its type and how many children it has", async ({ page }) => {
  await openWithSample(page);

  const root = page.locator(".jf-key").first();
  await expect(root).toHaveAttribute("aria-label", /root, object, 2 keys/i);

  await expect(page.locator('.jf-key:text-is("a")')).toHaveAttribute(
    "aria-label",
    /a, object, 1 key/i
  );
  await expect(page.locator('.jf-key:text-is("c")')).toHaveAttribute(
    "aria-label",
    /c, array, 2 items/i
  );
});

test("a leaf says its type and nothing more", async ({ page }) => {
  await openWithSample(page);

  const leaf = page.locator('.jf-key:text-is("b")');
  await expect(leaf).toHaveAttribute("aria-label", /^b, number$/i);
});

test("the selected node is marked, and only the selected node", async ({ page }) => {
  await openWithSample(page);

  const a = page.locator('.jf-key:text-is("a")');
  const c = page.locator('.jf-key:text-is("c")');

  await expect(page.locator(".jf-key[aria-current]")).toHaveCount(0);

  await a.click();
  await expect(a).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".jf-key[aria-current]")).toHaveCount(1);

  await c.click();
  await expect(c).toHaveAttribute("aria-current", "true");
  await expect(a).not.toHaveAttribute("aria-current", "true");
  await expect(page.locator(".jf-key[aria-current]")).toHaveCount(1);
});

test("clicking a node still shows its JSON Pointer", async ({ page }) => {
  await openWithSample(page);

  await page.locator('.jf-key:text-is("a")').click();
  await expect(page.locator("#jf-pointer")).toHaveText("/a");
  await expect(page.locator("#jf-pointer-value")).not.toHaveText("—");
});

test("the pointer line is read out when the node changes", async ({ page }) => {
  await openWithSample(page);

  /* Chromium does not expose aria-current on a button, so the state change
     has to be announced where it happens. */
  const pointer = page.locator("#jf-pointer");
  await expect(pointer).toHaveAttribute("aria-live", "polite");
  await expect(pointer).toHaveAttribute("aria-atomic", "true");

  await page.locator('.jf-key:text-is("c")').click();
  await expect(pointer).toHaveText("/c");
});

test("the tree buttons do not claim to expand anything", async ({ page }) => {
  await openWithSample(page);

  /* Nothing in this tree collapses, so aria-expanded would be a lie: a
     screen reader would announce "collapsed" for a button that only
     selects a node. */
  const count = await page.locator(".jf-key[aria-expanded]").count();
  expect(count).toBe(0);
});
