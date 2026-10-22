/* Spec: tip — tip calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      eachOut: document.getElementById("tip-each-out").textContent.trim(),
      each: document.getElementById("tip-each").textContent.trim(),
      tip: document.getElementById("tip-tip").textContent.trim(),
      taxAmount: document.getElementById("tip-taxamount").textContent.trim(),
      total: document.getElementById("tip-total").textContent.trim(),
      eachTip: document.getElementById("tip-eachtip").textContent.trim(),
      error: document.getElementById("tip-error").hidden
        ? ""
        : document.getElementById("tip-error-text").textContent.trim(),
      rows: document.querySelectorAll("#tip-suggest tr").length,
      suggest: document.getElementById("tip-suggest").textContent,
      detail: document.getElementById("tip-detail").textContent
    }));

  /* 120 bill, 18% tip on the bill before tax, 8% tax, 4 people */
  let s = await read();
  check("the tax is 9.60", s.taxAmount === "9.60", s.taxAmount);
  check("the tip is 21.60", s.tip === "21.60", s.tip);
  check("the total is 151.20", s.total === "151.20", s.total);
  check("each person pays 37.80", s.each === "37.80", s.each);
  check("the tip per person is 5.40", s.eachTip === "5.40", s.eachTip);
  check("five suggestions listed", s.rows === 5, String(s.rows));
  check("the suggestion table shows 20%", /20%/.test(s.suggest), s.suggest.slice(0, 80));

  /* a preset button sets the percentage */
  await page.locator("#tip-presets button[data-pct='20']").click();
  await page.waitForTimeout(220);
  s = await read();
  check("a 20% preset gives a 24.00 tip", s.tip === "24.00", s.tip);
  check("a 20% preset gives a total of 153.60", s.total === "153.60", s.total);

  /* clicking a suggestion row uses that percentage */
  await page.locator("#tip-suggest tr[data-pct='15']").click();
  await page.waitForTimeout(220);
  s = await read();
  check("the suggestion row sets 15%", (await page.locator("#tip-pct").inputValue()) === "15", s.tip);
  check("a 15% tip is 18.00", s.tip === "18.00", s.tip);

  /* tipping on the amount including tax */
  await page.locator("#tip-pct").fill("18");
  await page.selectOption("#tip-base", "post");
  await page.waitForTimeout(220);
  s = await read();
  check("tipping on the taxed bill gives 23.33", s.tip === "23.33", s.tip);
  check("tipping on the taxed bill gives a total of 152.93", s.total === "152.93", s.total);
  check("the base is named in the working", /with tax/.test(s.detail), s.detail);

  /* one person pays the whole thing */
  await page.selectOption("#tip-base", "pre");
  await page.locator("#tip-people").fill("1");
  await page.waitForTimeout(220);
  s = await read();
  check("one person pays the total", s.each === s.total, s.each + " vs " + s.total);

  /* a head count of zero is refused */
  await page.locator("#tip-people").fill("0");
  await page.waitForTimeout(220);
  s = await read();
  check("no people is refused", /at least one person/i.test(s.error), s.error);

  /* a fractional head count is refused */
  await page.locator("#tip-people").fill("2.5");
  await page.waitForTimeout(220);
  s = await read();
  check("a fractional head count is refused", /whole number/i.test(s.error), s.error);

  /* a negative bill is refused */
  await page.locator("#tip-people").fill("4");
  await page.locator("#tip-bill").fill("-10");
  await page.waitForTimeout(220);
  s = await read();
  check("a negative bill is refused", /cannot be negative/i.test(s.error), s.error);

  /* copy the split */
  await page.locator("#tip-bill").fill("120");
  await page.locator("#tip-pct").fill("18");
  await page.waitForTimeout(220);
  await page.locator("#tip-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the total", /Total: 151\.20/.test(clip), clip);
  check("copy gives the share each", /Each of 4: 37\.80/.test(clip), clip);
};
