/* Spec: time-duration — hours and minutes between two clock times */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      net: document.getElementById("td-net-out").textContent.trim(),
      decimal: document.getElementById("td-decimal-out").textContent.trim(),
      gross: document.getElementById("td-gross-out").textContent.trim(),
      breakOut: document.getElementById("td-break-out").textContent.trim(),
      end: document.getElementById("td-end-out").textContent.trim(),
      detail: document.getElementById("td-detail").textContent,
      rows: document.getElementById("td-rows").querySelectorAll("tr").length,
      error: document.getElementById("td-error").hidden
        ? ""
        : document.getElementById("td-error-text").textContent.trim()
    }));

  let s = await read();
  check("default net is 8 h 00 min", s.net === "8 h 00 min", s.net);
  check("default gross is 8 h 30 min", s.gross === "8 h 30 min", s.gross);
  check("default break is 0 h 30 min", s.breakOut === "0 h 30 min", s.breakOut);
  check("default decimal hours is 8", s.decimal === "8", s.decimal);
  check("default end is 17:30", s.end === "17:30", s.end);
  check("the arithmetic has six rows", s.rows === 6, s.rows);
  check("working shows the subtraction", /8 h 30 min - 0 h 30 min = 8 h 00 min/.test(s.detail), s.detail);

  /* overnight shifts */
  await page.locator("#td-start").fill("22:00");
  await page.locator("#td-end").fill("06:00");
  await page.locator("#td-break").fill("0");
  await page.waitForTimeout(260);
  s = await read();
  check("22:00 to 06:00 is eight hours", s.net === "8 h 00 min", s.net);
  check("the end clock is marked as next day", s.end === "06:00 (+1 day)", s.end);

  /* a break larger than the shift is refused */
  await page.locator("#td-start").fill("09:00");
  await page.locator("#td-end").fill("10:00");
  await page.locator("#td-break").fill("90");
  await page.waitForTimeout(260);
  s = await read();
  check("a break longer than the shift is refused", /longer than the time/i.test(s.error), s.error);
  check("a bad break shows no net", s.net === "—", s.net);

  /* an earlier end is refused unless the overnight box is on */
  await page.locator("#td-break").fill("0");
  await page.locator("#td-overnight").uncheck();
  await page.locator("#td-start").fill("17:00");
  await page.locator("#td-end").fill("09:00");
  await page.waitForTimeout(260);
  s = await read();
  check("an earlier end is refused without overnight", /earlier than the start/i.test(s.error), s.error);

  /* same time with overnight is a full day */
  await page.locator("#td-overnight").check();
  await page.locator("#td-start").fill("12:00");
  await page.locator("#td-end").fill("12:00");
  await page.waitForTimeout(260);
  s = await read();
  check("same clock times with overnight is 24 hours", s.net === "24 h 00 min", s.net);
  check("24 hours is 24 decimal hours", s.decimal === "24", s.decimal);

  /* half an hour is 0.5 decimal hours */
  await page.locator("#td-start").fill("09:00");
  await page.locator("#td-end").fill("09:30");
  await page.locator("#td-break").fill("0");
  await page.waitForTimeout(260);
  s = await read();
  check("half an hour is 0.5 decimal hours", s.decimal === "0.5", s.decimal);

  /* copy the result */
  await page.locator("#td-start").fill("09:00");
  await page.locator("#td-end").fill("17:30");
  await page.locator("#td-break").fill("30");
  await page.waitForTimeout(260);
  await page.locator("#td-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy includes the net duration", /Net: 8 h 00 min/.test(clip), clip);
};
