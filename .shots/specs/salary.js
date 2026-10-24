/* Spec: salary — annual, monthly, weekly, daily and hourly pay */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      year: document.getElementById("sal-year-out").textContent.trim(),
      month: document.getElementById("sal-month-out").textContent.trim(),
      hour: document.getElementById("sal-hour-out").textContent.trim(),
      hoursYear: document.getElementById("sal-hours-year").textContent.trim(),
      weeks: document.getElementById("sal-weeks-out").textContent.trim(),
      rows: document.getElementById("sal-rows").querySelectorAll("tr").length,
      detail: document.getElementById("sal-detail").textContent,
      error: document.getElementById("sal-error").hidden
        ? ""
        : document.getElementById("sal-error-text").textContent.trim()
    }));

  let s = await read();
  check("default annual pay is 60,000", s.year === "60,000.00", s.year);
  check("default monthly pay is 5,000", s.month === "5,000.00", s.month);
  check("default hourly pay is 28.85", s.hour === "28.85", s.hour);
  check("default hours per year is 2080", s.hoursYear === "2080", s.hoursYear);
  check("default paid weeks is 52", s.weeks === "52", s.weeks);
  check("all six pay periods are shown", s.rows === 6, s.rows);
  check("working shows the hourly division", /40 hours x 52 weeks/.test(s.detail), s.detail);

  /* hourly to annual */
  await page.locator("#sal-amount").fill("25");
  await page.locator("#sal-period").selectOption("hour");
  await page.waitForTimeout(260);
  s = await read();
  check("25 an hour is 52,000 a year", s.year === "52,000.00", s.year);
  check("25 an hour is 4,333.33 a month", s.month === "4,333.33", s.month);
  check("25 an hour stays 25 an hour", s.hour === "25.00", s.hour);

  /* monthly to annual */
  await page.locator("#sal-amount").fill("5000");
  await page.locator("#sal-period").selectOption("month");
  await page.waitForTimeout(260);
  s = await read();
  check("5,000 a month is 60,000 a year", s.year === "60,000.00", s.year);

  /* fewer paid weeks raises the hourly rate */
  await page.locator("#sal-amount").fill("60000");
  await page.locator("#sal-period").selectOption("year");
  await page.locator("#sal-weeks").fill("48");
  await page.waitForTimeout(260);
  s = await read();
  check("48 paid weeks gives 31.25 an hour", s.hour === "31.25", s.hour);
  check("48 paid weeks gives 1920 hours", s.hoursYear === "1920", s.hoursYear);
  check("the annual figure is unchanged", s.year === "60,000.00", s.year);

  /* zero hours cannot define an hourly rate */
  await page.locator("#sal-hours").fill("0");
  await page.waitForTimeout(260);
  s = await read();
  check("zero hours is refused", /more than zero/i.test(s.error), s.error);
  check("zero hours shows no hourly pay", s.hour === "—", s.hour);

  /* negative pay is refused */
  await page.locator("#sal-hours").fill("40");
  await page.locator("#sal-amount").fill("-1");
  await page.waitForTimeout(260);
  s = await read();
  check("negative pay is refused", /cannot be negative/i.test(s.error), s.error);

  /* zero pay is a valid edge case */
  await page.locator("#sal-amount").fill("0");
  await page.waitForTimeout(260);
  s = await read();
  check("zero pay is allowed", s.year === "0.00", s.year);
  check("zero pay has no error", s.error === "", s.error);

  /* copy the breakdown */
  await page.locator("#sal-amount").fill("60000");
  await page.locator("#sal-weeks").fill("52");
  await page.waitForTimeout(260);
  await page.locator("#sal-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy includes annual pay", /Annual: 60,000\.00/.test(clip), clip);
};
