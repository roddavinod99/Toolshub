/* Spec: percentage — percentage calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      result: document.getElementById("percentage-result").textContent.trim(),
      stat: document.getElementById("percentage-result-stat").textContent.trim(),
      other: document.getElementById("percentage-other").textContent.trim(),
      frac: document.getElementById("percentage-frac").textContent.trim(),
      work: document.getElementById("percentage-work").textContent,
      line: document.getElementById("percentage-line").textContent.trim(),
      error: document.getElementById("percentage-error").hidden
        ? ""
        : document.getElementById("percentage-error-text").textContent.trim(),
      aLabel: document.getElementById("percentage-a-label").textContent.trim(),
      bLabel: document.getElementById("percentage-b-label").textContent.trim()
    }));

  const setMode = async (m) => {
    await page.selectOption("#percentage-mode", m);
    await page.waitForTimeout(180);
  };

  /* default: 15% of 200 */
  let s = await read();
  check("15% of 200 is 30", s.result === "30", s.result);
  check("the remaining 85% is 170", s.other === "170", s.other);
  check("working shows the substitution", /15 \/ 100 x 200/.test(s.work), s.work);
  check("labels are percent and value", s.aLabel === "percent" && s.bLabel === "value", s.aLabel + "/" + s.bLabel);

  /* X is what percent of Y */
  await setMode("is");
  await page.locator("#percentage-a").fill("30");
  await page.locator("#percentage-b").fill("200");
  await page.waitForTimeout(180);
  s = await read();
  check("30 of 200 is 15%", s.result === "15%", s.result);
  check("labels swap to value and total", s.aLabel === "value" && s.bLabel === "total", s.aLabel + "/" + s.bLabel);

  /* a total of zero has no percentage */
  await page.locator("#percentage-b").fill("0");
  await page.waitForTimeout(180);
  s = await read();
  check("share of zero is refused", /no percentage/i.test(s.error), s.error);
  check("share of zero shows no number", s.result === "—", s.result);

  /* percentage change */
  await setMode("change");
  await page.locator("#percentage-a").fill("100");
  await page.locator("#percentage-b").fill("125");
  await page.waitForTimeout(180);
  s = await read();
  check("100 to 125 is 25%", s.result === "25%", s.result);
  check("absolute change is 25", s.other === "25", s.other);

  /* a fall */
  await page.locator("#percentage-b").fill("80");
  await page.waitForTimeout(180);
  s = await read();
  check("100 to 80 is -20%", s.result === "-20%", s.result);
  check("absolute change is -20", s.other === "-20", s.other);

  /* change from zero has no base */
  await page.locator("#percentage-a").fill("0");
  await page.locator("#percentage-b").fill("50");
  await page.waitForTimeout(180);
  s = await read();
  check("change from zero is refused", /not defined/i.test(s.error), s.error);

  /* zero to zero is no change */
  await page.locator("#percentage-b").fill("0");
  await page.waitForTimeout(180);
  s = await read();
  check("zero to zero is no change", s.result === "0%", s.result);

  /* add and subtract */
  await setMode("add");
  await page.locator("#percentage-a").fill("10");
  await page.locator("#percentage-b").fill("200");
  await page.waitForTimeout(180);
  s = await read();
  check("200 plus 10% is 220", s.result === "220", s.result);
  check("the amount added is 20", s.other === "20", s.other);

  await setMode("sub");
  await page.waitForTimeout(180);
  s = await read();
  check("200 minus 10% is 180", s.result === "180", s.result);
  check("the amount removed is 20", s.other === "20", s.other);

  /* copy the answer */
  await page.locator("#percentage-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the answer line", clip === "result: 180", clip);
};
