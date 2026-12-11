/* ==========================================================================
   DevstackIO Tools — E2E tests: Category pages
   ========================================================================== */

const { test, expect } = require("@playwright/test");
const { collectHrefs, findBrokenLinks } = require("../support/links");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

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
const CATEGORIES = TB.categories.map((c) => c.id);

for (const cat of CATEGORIES) {
  test(`category page ${cat} loads with correct title`, async ({ page }) => {
    await page.goto(BASE_URL + `/tools/${cat}.html`);
    await expect(page).toHaveTitle(new RegExp(cat, "i"));
    await expect(page.locator("h1")).toBeVisible();
  });

  /* Every card is a link the visitor will click, so every card is checked.
     The previous selector only matched hrefs containing "tools/", which
     skipped the broken ones that pointed at "<id>.html". */
  test(`category page ${cat} has no broken tool links`, async ({ page }) => {
    await page.goto(BASE_URL + `/tools/${cat}.html`);

    const cards = page.locator("#tool-list a.tool");
    const count = await cards.count();
    const expected = Array.from(TB.byCat[cat] || []).filter((t) => t.status === "live").length;
    expect(count, `tool cards rendered on ${cat}`).toBe(expected);
    expect(count).toBeGreaterThan(0);

    /* The href must name the category folder as well as resolving. A bare
       "<id>.html" resolves to tools/<id>.html, which is a 404 after the move. */
    const hrefs = await collectHrefs(page, "#tool-list a.tool");
    const wrong = hrefs.filter((href) => !href.startsWith(cat + "/"));
    expect(wrong, `cards on ${cat} that skip the category folder`).toEqual([]);

    expect(await findBrokenLinks(page, hrefs), `broken tool links on category ${cat}`).toEqual([]);
  });
}

test("the category filter says how many tools match", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/text.html");

  const count = page.locator("#tool-count");
  /* The count changes as the reader types, so it has to be read out; a
     number that only moves on screen is not an announcement. */
  await expect(count).toHaveAttribute("aria-live", "polite");
  await expect(count).toHaveAttribute("aria-atomic", "true");

  await page.fill("#filter", "json");
  await expect(count).toHaveText("4 of 20 match");
});

test("the category filter is a search field", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/text.html");

  const filter = page.locator("#filter");
  await expect(filter).toHaveAttribute("type", "search");
  /* the label it had before must survive the type change */
  await expect(filter).toHaveAttribute("aria-label", /filter tools in this category/i);
});
