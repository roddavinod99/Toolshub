/* Spec: electricity — kilowatt-hours and the cost of an appliance */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      yearCost: document.getElementById("elec-year-cost").textContent.trim(),
      dayKwh: document.getElementById("elec-day-kwh").textContent.trim(),
      yearKwh: document.getElementById("elec-year-kwh").textContent.trim(),
      dayCost: document.getElementById("elec-day-cost").textContent.trim(),
      monthCost: document.getElementById("elec-month-cost").textContent.trim(),
      detail: document.getElementById("elec-detail").textContent,
      rows: document.getElementById("elec-rows").querySelectorAll("tr").length,
      error: document.getElementById("elec-error").hidden
        ? ""
        : document.getElementById("elec-error-text").textContent.trim()
    }));

  let s = await read();
  check("default annual cost is $174.72", s.yearCost === "$174.72", s.yearCost);
  check("default daily energy is 3 kWh", s.dayKwh === "3", s.dayKwh);
  check("default annual energy is 1092 kWh", s.yearKwh === "1092", s.yearKwh);
  check("default daily cost is $0.48", s.dayCost === "$0.48", s.dayCost);
  check("default monthly cost is $14.56", s.monthCost === "$14.56", s.monthCost);
  check("the bill has four periods", s.rows === 4, s.rows);
  check("working shows the kW conversion", /1\.5 kW x 2 h/.test(s.detail), s.detail);

  /* kilowatts, a five-day week and a 48-week year */
  await page.locator("#elec-unit").selectOption("kw");
  await page.locator("#elec-watts").fill("2.4");
  await page.locator("#elec-hours").fill("3");
  await page.locator("#elec-days").fill("5");
  await page.locator("#elec-weeks").fill("48");
  await page.waitForTimeout(260);
  s = await read();
  check("2.4 kW for 3 hours is 7.2 kWh a day", s.dayKwh === "7.2", s.dayKwh);
  check("7.2 kWh for 5 x 48 days is 1728 kWh", s.yearKwh === "1728", s.yearKwh);
  check("1728 kWh at 0.16 is $276.48", s.yearCost === "$276.48", s.yearCost);
  check("the monthly average is $23.04", s.monthCost === "$23.04", s.monthCost);

  /* duty cycle halves a cycling appliance */
  await page.locator("#elec-duty").fill("50");
  await page.waitForTimeout(260);
  s = await read();
  check("a 50% duty cycle halves daily energy", s.dayKwh === "3.6", s.dayKwh);
  check("a 50% duty cycle halves annual energy", s.yearKwh === "864", s.yearKwh);
  check("a 50% duty cycle halves annual cost", s.yearCost === "$138.24", s.yearCost);

  /* quantity multiplies the load */
  await page.locator("#elec-duty").fill("100");
  await page.locator("#elec-qty").fill("2");
  await page.waitForTimeout(260);
  s = await read();
  check("two appliances double daily energy", s.dayKwh === "14.4", s.dayKwh);
  check("two appliances double annual cost", s.yearCost === "$552.96", s.yearCost);

  /* days per week cannot exceed seven */
  await page.locator("#elec-qty").fill("1");
  await page.locator("#elec-days").fill("8");
  await page.waitForTimeout(260);
  s = await read();
  check("eight days a week is refused", /seven/i.test(s.error), s.error);
  check("a bad week shows no annual cost", s.yearCost === "—", s.yearCost);

  /* duty cycle cannot exceed 100% */
  await page.locator("#elec-days").fill("7");
  await page.locator("#elec-duty").fill("101");
  await page.waitForTimeout(260);
  s = await read();
  check("a duty cycle over 100% is refused", /between 0 and 100/i.test(s.error), s.error);

  /* negative power is refused */
  await page.locator("#elec-duty").fill("100");
  await page.locator("#elec-watts").fill("-1");
  await page.waitForTimeout(260);
  s = await read();
  check("negative power is refused", /cannot be negative/i.test(s.error), s.error);

  /* currency changes the prefix, not the maths */
  await page.locator("#elec-watts").fill("1500");
  await page.locator("#elec-unit").selectOption("w");
  await page.locator("#elec-hours").fill("2");
  await page.locator("#elec-days").fill("7");
  await page.locator("#elec-weeks").fill("52");
  await page.locator("#elec-currency").selectOption("₹");
  await page.waitForTimeout(260);
  s = await read();
  check("the rupee prefix is applied", s.yearCost === "₹174.72", s.yearCost);

  /* copy the estimate */
  await page.locator("#elec-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy includes daily energy", /Energy: 3 kWh\/day, 1092 kWh\/year/.test(clip), clip);
};
