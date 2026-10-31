/* Spec: profit-margin — margin, markup and target-price calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      profit: document.getElementById("pm-profit-out").textContent.trim(),
      margin: document.getElementById("pm-margin-out").textContent.trim(),
      markup: document.getElementById("pm-markup-out").textContent.trim(),
      total: document.getElementById("pm-total-profit").textContent.trim(),
      revenue: document.getElementById("pm-revenue").textContent.trim(),
      detail: document.getElementById("pm-detail").textContent,
      rows: document.getElementById("pm-rows").querySelectorAll("tr").length,
      error: document.getElementById("pm-error").hidden
        ? ""
        : document.getElementById("pm-error-text").textContent.trim()
    }));

  let s = await read();
  check("default profit is 40.00", s.profit === "40.00", s.profit);
  check("default margin is 40%", s.margin === "40%", s.margin);
  check("default markup is 66.67%", s.markup === "66.67%", s.markup);
  check("default total profit is 40.00", s.total === "40.00", s.total);
  check("default revenue is 100.00", s.revenue === "100.00", s.revenue);
  check("the breakdown has eight lines", s.rows === 8, s.rows);
  check("working separates margin and markup", /margin uses the selling price/.test(s.detail), s.detail);

  /* cost and target margin solve the price */
  await page.locator("#pm-mode").selectOption("price");
  await page.locator("#pm-cost").fill("60");
  await page.locator("#pm-margin").fill("40");
  await page.waitForTimeout(260);
  s = await read();
  check("cost 60 at 40% margin prices at 100", s.profit === "40.00", s.profit);
  check("target mode keeps the margin", s.margin === "40%", s.margin);
  check("target mode has no error", s.error === "", s.error);

  /* price and target margin solve the cost */
  await page.locator("#pm-mode").selectOption("cost");
  await page.locator("#pm-price").fill("100");
  await page.locator("#pm-margin").fill("40");
  await page.waitForTimeout(260);
  s = await read();
  check("price 100 at 40% margin costs 60", s.profit === "40.00", s.profit);
  check("cost mode keeps the markup", s.markup === "66.67%", s.markup);

  /* quantity multiplies the totals */
  await page.locator("#pm-mode").selectOption("margin");
  await page.locator("#pm-cost").fill("60");
  await page.locator("#pm-price").fill("100");
  await page.locator("#pm-qty").fill("10");
  await page.waitForTimeout(260);
  s = await read();
  check("ten units make 400 profit", s.total === "400.00", s.total);
  check("ten units make 1,000 revenue", s.revenue === "1,000.00", s.revenue);

  /* zero quantity is refused */
  await page.locator("#pm-qty").fill("0");
  await page.waitForTimeout(260);
  s = await read();
  check("zero quantity is refused", /more than zero/i.test(s.error), s.error);
  check("zero quantity shows no profit", s.profit === "—", s.profit);

  /* zero cost makes margin 100% but markup undefined */
  await page.locator("#pm-qty").fill("1");
  await page.locator("#pm-cost").fill("0");
  await page.locator("#pm-price").fill("100");
  await page.waitForTimeout(260);
  s = await read();
  check("zero cost gives a 100% margin", s.margin === "100%", s.margin);
  check("zero cost leaves markup undefined", s.markup === "—", s.markup);
  check("zero cost still shows profit", s.profit === "100.00", s.profit);

  /* a zero price cannot have a margin */
  await page.locator("#pm-price").fill("0");
  await page.waitForTimeout(260);
  s = await read();
  check("zero price is refused", /more than zero/i.test(s.error), s.error);
  check("zero price shows no margin", s.margin === "—", s.margin);

  /* a target margin of 100% is impossible */
  await page.locator("#pm-mode").selectOption("price");
  await page.locator("#pm-cost").fill("60");
  await page.locator("#pm-margin").fill("100");
  await page.waitForTimeout(260);
  s = await read();
  check("100% target margin is refused", /infinite price/i.test(s.error), s.error);

  /* copy the breakdown */
  await page.locator("#pm-mode").selectOption("margin");
  await page.locator("#pm-cost").fill("60");
  await page.locator("#pm-price").fill("100");
  await page.waitForTimeout(260);
  await page.locator("#pm-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy includes the margin", /Margin: 40%/.test(clip), clip);
};
