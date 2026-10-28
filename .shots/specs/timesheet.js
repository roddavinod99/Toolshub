/* Spec: timesheet — Timesheet Calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      regular: document.getElementById("ts-stat-regular").textContent,
      overtime: document.getElementById("ts-stat-overtime").textContent,
      total: document.getElementById("ts-stat-total").textContent,
      earnings: document.getElementById("ts-stat-earnings").textContent,
      hourly: document.getElementById("ts-hourly").value,
      entries: document.querySelectorAll("#ts-entries > .field").length
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("regular hours start at 0:00", s.regular === "0:00", s.regular);
  check("overtime starts at 0:00", s.overtime === "0:00", s.overtime);
  check("total starts at 0:00", s.total === "0:00", s.total);
  check("earnings starts at 0.00", s.earnings === "0.00", s.earnings);
  check("five entry rows by default", s.entries === 5, s.entries);

  /* --------------------------------------------------------------- entering hours */

  await page.locator("#ts-date-0").fill("2026-10-20");
  await page.locator("#ts-timein-0").fill("09:00");
  await page.locator("#ts-timeout-0").fill("17:00");
  await page.locator("#ts-break-0").fill("60");
  await page.waitForTimeout(300);
  s = await read();
  check("8 hours minus 1 hour break = 7 hours", s.total === "7:00", s.total);
  check("regular hours = 7:00", s.regular === "7:00", s.regular);
  check("overtime = 0:00", s.overtime === "0:00", s.overtime);

  /* --------------------------------------------------------------- overtime */

  await page.locator("#ts-date-1").fill("2026-10-21");
  await page.locator("#ts-timein-1").fill("09:00");
  await page.locator("#ts-timeout-1").fill("18:00");
  await page.locator("#ts-break-1").fill("30");
  await page.waitForTimeout(300);
  s = await read();
  /* Day 1: 7h, Day 2: 8.5h, total: 15.5h */
  check("total across two days", s.total === "15:30", s.total);
  check("regular still 40:00 max", s.regular === "15:30", s.regular);
  check("no overtime yet", s.overtime === "0:00", s.overtime);

  /* Add enough hours to exceed 40 */
  await page.locator("#ts-date-2").fill("2026-10-22");
  await page.locator("#ts-timein-2").fill("09:00");
  await page.locator("#ts-timeout-2").fill("17:00");
  await page.locator("#ts-break-2").fill("30");
  await page.locator("#ts-date-3").fill("2026-10-23");
  await page.locator("#ts-timein-3").fill("09:00");
  await page.locator("#ts-timeout-3").fill("17:00");
  await page.locator("#ts-break-3").fill("30");
  await page.locator("#ts-date-4").fill("2026-10-24");
  await page.locator("#ts-timein-4").fill("09:00");
  await page.locator("#ts-timeout-4").fill("17:00");
  await page.locator("#ts-break-4").fill("30");
  await page.waitForTimeout(300);
  s = await read();
  /* Day 0: 7h (60 min break), Days 1-4: 7.5h each (30 min break) = 38:00 */
  check("total across five days", s.total === "38:00", s.total);
  check("regular equals total under 40", s.regular === "38:00", s.regular);
  check("no overtime under 40", s.overtime === "0:00", s.overtime);

  /* Add more hours to exceed 40 */
  await page.locator("#ts-add-row").click();
  await page.waitForTimeout(300);
  await page.locator("#ts-date-5").fill("2026-10-27");
  await page.locator("#ts-timein-5").fill("09:00");
  await page.locator("#ts-timeout-5").fill("17:00");
  await page.locator("#ts-break-5").fill("30");
  await page.waitForTimeout(300);
  s = await read();
  /* 38:00 + 7:30 = 45:30 */
  check("total over 40 hours", s.total === "45:30", s.total);
  check("regular capped at 40:00", s.regular === "40:00", s.regular);
  check("overtime = 5:30", s.overtime === "5:30", s.overtime);

  /* --------------------------------------------------------------- hourly rate */

  await page.locator("#ts-hourly").fill("25.50");
  await page.waitForTimeout(300);
  s = await read();
  /* 45.5 hours * 25.50 = 1160.25 */
  check("earnings calculated", s.earnings === "1160.25", s.earnings);

  /* --------------------------------------------------------------- remove row */

  await page.locator("#ts-remove-5").click();
  await page.waitForTimeout(300);
  s = await read();
  check("removing a row updates totals", s.entries === 5, s.entries);
  check("total drops back to 38:00", s.total === "38:00", s.total);
  check("overtime drops to 0:00", s.overtime === "0:00", s.overtime);

  /* --------------------------------------------------------------- sample */

  await page.locator("[data-ts-sample='week']").click();
  await page.waitForTimeout(300);
  s = await read();
  check("sample week has entries", s.entries === 5, s.entries);
  check("sample has total hours", s.total !== "0:00", s.total);

  /* --------------------------------------------------------------- copy */

  await page.locator("#ts-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives timesheet data",
    clip.indexOf("Timesheet") > -1 && clip.indexOf("Date") > -1,
    clip.slice(0, 80));

  /* --------------------------------------------------------------- download */

  const download = page.waitForEvent("download");
  await page.locator("#ts-download").click();
  const file = await download;
  check("download is named timesheet.html",
    file.suggestedFilename() === "timesheet.html", file.suggestedFilename());
};
