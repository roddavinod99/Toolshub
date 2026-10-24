/* Spec: break-even — units, revenue and profit at volume */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      units: document.getElementById("be-units-out").textContent.trim(),
      contribution: document.getElementById("be-contrib-out").textContent.trim(),
      margin: document.getElementById("be-margin-out").textContent.trim(),
      revenue: document.getElementById("be-revenue-out").textContent.trim(),
      profit: document.getElementById("be-profit-out").textContent.trim(),
      detail: document.getElementById("be-detail").textContent,
      rows: document.getElementById("be-rows").querySelectorAll("tr").length,
      error: document.getElementById("be-error").hidden
        ? ""
        : document.getElementById("be-error-text").textContent.trim()
    }));

  let s = await read();
  check("default break-even is 334 units", s.units === "334", s.units);
  check("default contribution is 30.00", s.contribution === "30.00", s.contribution);
  check("default margin is 60%", s.margin === "60%", s.margin);
  check("default revenue at break-even is 16,700", s.revenue === "16,700.00", s.revenue);
  check("default profit at 500 units is 5,000", s.profit === "5,000.00", s.profit);
  check("the path has three points", s.rows === 3, s.rows);
  check("working rounds 333.33 up to 334", /333\.3333/.test(s.detail) && /334/.test(s.detail), s.detail);

  /* a target profit raises the unit count */
  await page.locator("#be-fixed").fill("2500");
  await page.locator("#be-var").fill("8");
  await page.locator("#be-price").fill("20");
  await page.locator("#be-target").fill("1500");
  await page.locator("#be-volume").fill("400");
  await page.waitForTimeout(260);
  s = await read();
  check("2,500 fixed at 12 contribution breaks even at 209", s.units === "209", s.units);
  check("the target profit is 2,300 at 400 units", s.profit === "2,300.00", s.profit);
  check("the target unit count is 334", /units for 1,500\.00 profit: 334/.test(s.detail), s.detail);
  check("the target revenue is 6,680", /6,680\.00 revenue/.test(s.detail), s.detail);

  /* zero fixed costs still has a valid break-even */
  await page.locator("#be-fixed").fill("0");
  await page.locator("#be-var").fill("5");
  await page.locator("#be-price").fill("12");
  await page.locator("#be-target").fill("0");
  await page.locator("#be-volume").fill("100");
  await page.waitForTimeout(260);
  s = await read();
  check("no fixed costs breaks even at zero", s.units === "0", s.units);
  check("no fixed costs means zero break-even revenue", s.revenue === "0.00", s.revenue);
  check("profit at 100 units is 700", s.profit === "700.00", s.profit);
  check("no fixed costs has no error", s.error === "", s.error);

  /* price at or below variable cost is refused */
  await page.locator("#be-var").fill("30");
  await page.locator("#be-price").fill("25");
  await page.waitForTimeout(260);
  s = await read();
  check("selling below variable cost is refused", /greater than the variable cost/i.test(s.error), s.error);
  check("a loss-making price shows no unit count", s.units === "—", s.units);

  /* negative inputs are refused */
  await page.locator("#be-price").fill("50");
  await page.locator("#be-fixed").fill("-1");
  await page.waitForTimeout(260);
  s = await read();
  check("negative fixed costs are refused", /cannot be negative/i.test(s.error), s.error);

  /* copy the breakdown */
  await page.locator("#be-fixed").fill("10000");
  await page.locator("#be-var").fill("20");
  await page.locator("#be-price").fill("50");
  await page.locator("#be-target").fill("0");
  await page.locator("#be-volume").fill("500");
  await page.waitForTimeout(260);
  await page.locator("#be-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy includes the break-even units", /Break-even units: 334/.test(clip), clip);
};
