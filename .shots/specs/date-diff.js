/* Spec: date-diff — date difference */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      headline: document.getElementById("dd-headline").textContent.trim(),
      days: document.getElementById("dd-days").textContent.trim(),
      weeks: document.getElementById("dd-weeks").textContent.trim(),
      months: document.getElementById("dd-months").textContent.trim(),
      biz: document.getElementById("dd-biz").textContent.trim(),
      work: document.getElementById("dd-work").textContent.trim(),
      weekend: document.getElementById("dd-weekend").textContent.trim(),
      note: document.getElementById("dd-list-note").textContent.trim(),
      rows: document.querySelectorAll("#dd-list tr").length,
      firstRow: (() => {
        const r = document.querySelector("#dd-list tr");
        return r ? Array.from(r.children).map((c) => c.textContent.trim()).join("|") : "";
      })(),
      lastRow: (() => {
        const rs = document.querySelectorAll("#dd-list tr");
        const r = rs[rs.length - 1];
        return r ? Array.from(r.children).map((c) => c.textContent.trim()).join("|") : "";
      })(),
      calendars: document.querySelectorAll("#dd-calendars table").length,
      detail: document.getElementById("dd-detail").textContent
    }));

  const setDates = async (f, t) => {
    await page.locator("#dd-from").fill(f);
    await page.locator("#dd-to").fill(t);
    await page.waitForTimeout(220);
  };

  /* 2026 is not a leap year. 1 January 2026 was a Thursday. */
  await setDates("2026-01-01", "2026-12-31");
  let s = await read();
  check("total days is 364", s.days === "364", s.days);
  check("weeks and days is 52 w 0 d", s.weeks === "52 w 0 d", s.weeks);
  check("calendar months is 11 mo 30 d", s.months === "11 mo 30 d", s.months);
  check("business days is 261", s.biz === "261", s.biz);
  check("working weeks is 52 w 1 d", s.work === "52 w 1 d", s.work);
  check("weekend days is 104", s.weekend === "104", s.weekend);
  check("the list holds every date", s.rows === 365, String(s.rows));
  check("the list starts on the first date", s.firstRow === "2026-01-01|Thursday|1|yes", s.firstRow);
  check("the list ends on the last date", s.lastRow === "2026-12-31|Thursday|365|yes", s.lastRow);
  check("two calendars are drawn", s.calendars === 2, String(s.calendars));

  /* two months across a short February */
  await setDates("2026-03-01", "2026-04-30");
  s = await read();
  check("two months is 60 days", s.days === "60", s.days);
  check("calendar months is 1 mo 29 d", s.months === "1 mo 29 d", s.months);
  check("business days is 44", s.biz === "44", s.biz);

  /* the same day twice */
  await setDates("2026-06-01", "2026-06-01");
  s = await read();
  check("the same day is 0 days", s.days === "0", s.days);
  check("the same day is 0 months 0 days", s.months === "0 mo 0 d", s.months);
  check("a Monday counts as one business day", s.biz === "1", s.biz);
  check("one calendar is drawn", s.calendars === 1, String(s.calendars));

  /* a reversed range keeps the count positive */
  await setDates("2026-12-31", "2026-01-01");
  s = await read();
  check("a reversed range still counts 364 days", s.days === "364", s.days);
  check("a reversed range is flagged", /reversed/.test(s.headline), s.headline);

  /* copy the summary */
  await setDates("2026-01-01", "2026-12-31");
  await page.locator("#dd-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the summary", /Total days: 364/.test(clip), clip);
  check("copy gives the business days", /Business days: 261/.test(clip), clip);
};
