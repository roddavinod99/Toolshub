/* Spec: age — age calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      exact: document.getElementById("age-exact").textContent.trim(),
      days: document.getElementById("age-days").textContent.trim(),
      weeks: document.getElementById("age-weeks").textContent.trim(),
      hours: document.getElementById("age-hours").textContent.trim(),
      weekday: document.getElementById("age-weekday").textContent.trim(),
      next: document.getElementById("age-next").textContent,
      error: document.getElementById("age-error").hidden
        ? ""
        : document.getElementById("age-error-text").textContent.trim(),
      notable: document.getElementById("age-notable").textContent,
      rows: document.querySelectorAll("#age-notable tr").length,
      detail: document.getElementById("age-detail").textContent
    }));

  const setDates = async (dob, ref) => {
    await page.locator("#age-dob").fill(dob);
    await page.locator("#age-ref").fill(ref);
    await page.waitForTimeout(220);
  };

  /* 1 January 2000 was a Saturday. 20 years to 1 January 2020 = 7305 days
     (five leap days: 2000, 2004, 2008, 2012, 2016). */
  await setDates("2000-01-01", "2020-01-01");
  let s = await read();
  check("exact age is 20 years 0 months 0 days", s.exact === "20 years, 0 months, 0 days", s.exact);
  check("days lived is 7305", s.days === "7,305", s.days);
  check("weeks lived is 1043", s.weeks === "1,043", s.weeks);
  check("hours lived is 175320", s.hours === "175,320", s.hours);
  check("1 January 2000 was a Saturday", s.weekday === "Saturday", s.weekday);
  check("seven notable ages listed", s.rows === 7, String(s.rows));
  check("18th birthday is 2018-01-01", /2018-01-01/.test(s.notable), s.notable.slice(0, 120));
  check("18th birthday was a Monday", /2018-01-01Monday/.test(s.notable.replace(/\s+/g, "")), s.notable.slice(0, 160));
  check("next birthday is stated", /you turn 21/.test(s.next), s.next);

  /* a leap day birthday, counted on the day before */
  await setDates("2004-02-29", "2024-02-28");
  s = await read();
  check("leap day age is 19 years 11 months 30 days", s.exact === "19 years, 11 months, 30 days", s.exact);
  check("leap day days lived is 7304", s.days === "7,304", s.days);
  check("next birthday is 29 February 2024", /2024/.test(s.next) && /in 1 day/.test(s.next), s.next);

  /* a birth date after the reference date is refused */
  await setDates("2010-08-20", "2010-08-19");
  s = await read();
  check("a future birth date is refused", /after the reference date/i.test(s.error), s.error);
  check("a future birth date shows no age", s.exact === "—", s.exact);

  /* the countdown to the next birthday */
  await setDates("1990-05-15", "2026-05-14");
  s = await read();
  check("one day before the birthday the countdown is 1", /in 1 day/.test(s.next), s.next);
  check("one day before the birthday you turn 36", /you turn 36/.test(s.next), s.next);

  /* on the birthday itself the next one is a year away */
  await setDates("1990-05-15", "2026-05-15");
  s = await read();
  check("on the birthday the next one is 365 days away", /in 365 day/.test(s.next), s.next);

  /* the reference can be set back to today */
  await page.locator("#age-today").click();
  await page.waitForTimeout(220);
  const today = await page.evaluate(() => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return (
      d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate())
    );
  });
  check("reference = today fills the date", (await page.locator("#age-ref").inputValue()) === today, today);

  /* copy the summary */
  await setDates("2000-01-01", "2020-01-01");
  await page.locator("#age-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the age summary", /20 years, 0 months, 0 days/.test(clip), clip);
  check("copy gives the days lived", /Days lived: 7,305/.test(clip), clip);
};
