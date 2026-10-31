/* Spec: checklist — Checklist Generator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      total: document.getElementById("cl-stat-total").textContent,
      done: document.getElementById("cl-stat-done").textContent,
      pct: document.getElementById("cl-stat-pct").textContent,
      stat: document.getElementById("cl-stat").textContent,
      items: document.querySelectorAll("#cl-items .cl-item").length,
      title: document.getElementById("cl-title").value
    }));

  /* Set up dialog handler with a queue of responses */
  const dialogQueue = ["Buy milk", "Buy eggs", "Buy bread"];
  await page.on("dialog", async (dialog) => {
    const text = dialogQueue.shift() || "";
    await dialog.accept(text);
  });

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("starts with zero items", s.total === "0", s.total);
  check("starts with zero done", s.done === "0", s.done);
  check("starts at 0% complete", s.pct === "0%", s.pct);
  check("default title", s.title === "Weekly Checklist", s.title);

  /* --------------------------------------------------------------- add items */

  await page.locator("#cl-add-item").click();
  await page.waitForTimeout(300);
  s = await read();
  check("adding one item", s.total === "1", s.total);
  check("item not done", s.done === "0", s.done);
  check("zero percent complete", s.pct === "0%", s.pct);

  /* Check the item */
  await page.locator("#cl-chk-0").click();
  await page.waitForTimeout(300);
  s = await read();
  check("item marked done", s.done === "1", s.done);
  check("100% complete", s.pct === "100%", s.pct);
  check("stat shows 100%", s.stat === "100%", s.stat);

  /* Add more items */
  await page.locator("#cl-add-item").click();
  await page.waitForTimeout(300);
  await page.locator("#cl-add-item").click();
  await page.waitForTimeout(300);
  s = await read();
  check("three items total", s.total === "3", s.total);
  check("one done", s.done === "1", s.done);
  check("33 percent complete", s.pct === "33%", s.pct);

  /* --------------------------------------------------------------- remove item */

  await page.locator("#cl-del-1").click();
  await page.waitForTimeout(300);
  s = await read();
  check("two items after remove", s.total === "2", s.total);

  /* --------------------------------------------------------------- samples */

  await page.locator("[data-cl-sample='travel']").click();
  await page.waitForTimeout(300);
  s = await read();
  check("travel sample has 4 items", s.total === "4", s.total);

  await page.locator("[data-cl-sample='meeting']").click();
  await page.waitForTimeout(300);
  s = await read();
  check("meeting sample has 4 items", s.total === "4", s.total);

  /* --------------------------------------------------------------- copy markdown */

  await page.locator("#cl-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives markdown checklist",
    clip.indexOf("# ") > -1 && clip.indexOf("- [") > -1,
    clip.slice(0, 80));

  /* --------------------------------------------------------------- copy text */

  await page.locator("#cl-copy-text").click();
  await page.waitForTimeout(300);
  const clipText = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives plain text",
    clipText.indexOf("==========") > -1 || clipText.indexOf("[x]") > -1,
    clipText.slice(0, 80));
};
