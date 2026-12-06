/* ==========================================================================
   Devstackio Tools — E2E: tool results are announced

   A tool that computes something has to say the result out. The toolkit
   marks the tool's own output block as a polite live region after the tool
   mounts, so every tool announces its result without every tool having to
   remember to. A tool that already manages its own region keeps it.

   The rules the test pins:
   - exactly one live region inside the tool;
   - it holds no form control (a live region around an input would read the
     reader's own typing back at them);
   - after a result is produced, it has something to say;
   - a block that updates by itself — a clock, a running timer — stops
     reading itself out, and the reader still gets the answer they asked
     for.
   ========================================================================== */

const { test, expect } = require("@playwright/test");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

const TOOLS = [
  {
    name: "bmi",
    path: "/tools/calculators/bmi.html",
    produce: async (page) => {
      await page.fill("#bmi-kg", "72");
      await page.fill("#bmi-cm", "178");
    }
  },
  {
    name: "json-fmt",
    path: "/tools/text/json-fmt.html",
    produce: async (page) => {
      await page.fill("#jf-in", '{"a":1}');
      await page.waitForTimeout(300);
      await page.locator('.jf-key:text-is("a")').click();
    }
  },
  {
    name: "word-count",
    path: "/tools/text/word-count.html",
    produce: async (page) => {
      await page.fill("#wc-text", "one two three");
    }
  },
  {
    name: "simple-calc",
    path: "/tools/calculators/simple-calc.html",
    produce: async (page) => {
      await page.click('button[data-action="digit"][data-value="7"]');
      await page.click('button[data-action="digit"][data-value="8"]');
    }
  },
  {
    name: "timestamp",
    path: "/tools/developer/timestamp.html",
    produce: async (page) => {
      await page.fill("#ts-input", "1700000000");
    }
  }
];

for (const tool of TOOLS) {
  test(`${tool.name}: the result is a polite live region`, async ({ page }) => {
    await page.goto(BASE_URL + tool.path);
    await page.waitForFunction(() => document.documentElement.getAttribute("data-tb-ready") === "true");

    const regions = page.locator("#tool-root [aria-live]");
    await expect(regions).toHaveCount(1);

    const holdsControl = await regions.first().evaluate(function (el) {
      return !!el.querySelector("input, textarea, select");
    });
    expect(holdsControl, "a live region must not hold a form control").toBe(false);

    await tool.produce(page);

    /* The region answers the reader, so it is live by the time the answer
       lands. (A block that updates by itself is muted; the reader's own
       action turns it back on before the tool answers.) */
    await expect(regions.first()).toHaveAttribute("aria-live", "polite");

    const text = (await regions.first().innerText()).trim();
    expect(text.length, "the live region should have something to say").toBeGreaterThan(0);
    expect(text).not.toBe("—");
  });
}

test("the live region does not chatter while the reader types", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/text/word-count.html");
  await page.waitForFunction(() => document.documentElement.getAttribute("data-tb-ready") === "true");

  const region = page.locator("#tool-root [aria-live]").first();
  await expect(region).toHaveCount(1);

  await page.locator("#wc-text").focus();
  for (const ch of "hello") {
    await page.keyboard.type(ch);
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(400);

  const text = (await region.innerText()).trim();
  /* The region holds the latest state, not a queue of every keystroke. */
  expect(text).toContain("words");
  expect(text).toContain("5");
  expect(text).not.toContain("hello");

  /* A result the reader asked for stays live. */
  await expect(region).toHaveAttribute("aria-live", "polite");
});

test("a clock stops reading itself out, and the reader still gets an answer", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/developer/timestamp.html");
  await page.waitForFunction(() => document.documentElement.getAttribute("data-tb-ready") === "true");

  const region = page.locator("#tool-root [aria-live]").first();
  await expect(region).toHaveCount(1);

  /* The timestamp tool's headline is a clock: it changes once a second
     with nobody doing anything. A live region that does that would read
     itself out forever, so it goes quiet (aria-live="off"). */
  await expect(region).toHaveAttribute("aria-live", "off", { timeout: 10000 });

  /* The reader asks for a moment, and gets it read out. */
  await page.fill("#ts-input", "1700000000");
  await expect(region).toHaveAttribute("aria-live", "polite");
  await expect(region).toContainText("2023");
});

test("a countdown the reader starts stops reading itself out", async ({ page }) => {
  await page.goto(BASE_URL + "/tools/productivity/timer.html");
  await page.waitForFunction(() => document.documentElement.getAttribute("data-tb-ready") === "true");

  const region = page.locator("#tool-root [aria-live]").first();
  await expect(region).toHaveCount(1);

  await page.fill("#timer-s", "3");
  await page.click("#timer-start");

  /* The value the reader asked for is read out ... */
  await expect(region).toHaveAttribute("aria-live", "polite");
  await expect(region).toContainText("00:00:03");

  /* ... and then the countdown goes quiet, instead of being read out five
     times a second for as long as it runs. */
  await expect(region).toHaveAttribute("aria-live", "off", { timeout: 10000 });
});
