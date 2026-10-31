/* Spec: cron — Cron Expression Parser */
module.exports = async function (page, check) {
  const state = () =>
    page.evaluate(() => ({
      kind: document.getElementById("cron-kind").textContent,
      summary: document.getElementById("cron-summary").textContent,
      error: document.getElementById("cron-error").innerText,
      alias: document.getElementById("cron-alias").innerText,
      warn: document.getElementById("cron-warn").innerText,
      fields: Array.from(document.querySelectorAll("#cron-fields tr")).map((r) =>
        Array.from(r.querySelectorAll("td")).map((c) => c.textContent)
      ),
      from: document.getElementById("cron-from").textContent,
      runs: Array.from(document.querySelectorAll("#cron-runs tr")).map((r) =>
        Array.from(r.querySelectorAll("td")).map((c) => c.textContent)
      )
    }));

  /* the local column is index 2, the utc iso is index 4 */
  const local = (r) => r[2];
  const utc = (r) => r[4];

  await page.waitForTimeout(300);
  let v = await state();
  check("five fields are read", v.kind === "five fields", v.kind);
  check("five rows are explained", v.fields.length === 5, v.fields.length);
  check("the minute field is explained", /every 15|at 0, 15/.test(v.fields[0][2]), v.fields[0][2]);
  check("the hour field is a range", /9, 10, 11, 12, 13, 14, 15, 16, 17/.test(v.fields[1][2]),
    v.fields[1][2]);
  check("the day of week field is explained", /Mon, Tue, Wed, Thu, Fri/.test(v.fields[4][2]),
    v.fields[4][2]);
  check("ten runs are listed", v.runs.length === 10, v.runs.length);
  check("the first run is in the future",
    v.runs.length > 0 && new Date(utc(v.runs[0])).getTime() > Date.now() - 1000, utc(v.runs[0]));
  check("the runs are in order",
    v.runs.length > 1 && new Date(utc(v.runs[0])).getTime() < new Date(utc(v.runs[1])).getTime(),
    utc(v.runs[0]) + " " + utc(v.runs[1]));
  check("every run falls on a weekday", v.runs.every(function (r) {
    var d = new Date(local(r));
    var day = d.getDay();
    return day >= 1 && day <= 5;
  }), JSON.stringify(v.runs.map(local)));
  check("every run is inside working hours", v.runs.every(function (r) {
    var h = new Date(local(r)).getHours();
    return h >= 9 && h <= 17;
  }), JSON.stringify(v.runs.map(local)));
  check("every run is on a quarter hour", v.runs.every(function (r) {
    var m = new Date(local(r)).getMinutes();
    return m % 15 === 0;
  }), JSON.stringify(v.runs.map(local)));

  const firstFrom = v.from;
  await page.waitForTimeout(1400);
  v = await state();
  check("the from clock ticks", v.from !== firstFrom, firstFrom + " / " + v.from);
  check("the from clock includes seconds", /\d{2}:\d{2}:\d{2}$/.test(v.from), v.from);

  /* six fields with seconds */
  await page.locator("#cron-expr").fill("*/15 * * * * *");
  await page.waitForTimeout(300);
  v = await state();
  check("six fields are read", v.kind === "six fields", v.kind);
  check("the seconds field is explained", v.fields[0][1] === "*/15", v.fields[0][1]);
  check("ten runs are still listed", v.runs.length === 10, v.runs.length);
  check("the seconds field drives the run time", v.runs.every(function (r) {
    return new Date(local(r)).getSeconds() % 15 === 0;
  }), JSON.stringify(v.runs.map(local)));

  /* the alias */
  await page.locator("#cron-expr").fill("@daily");
  await page.waitForTimeout(300);
  v = await state();
  check("the alias is explained", /once a day/.test(v.alias), v.alias);
  check("the alias is expanded", /0 0 \* \* \*/.test(v.alias), v.alias);
  check("the alias runs at midnight", v.runs.length > 0 && /T00:00:00/.test(local(v.runs[0])),
    local(v.runs[0]));

  /* midnight every day */
  await page.locator("#cron-expr").fill("0 0 * * *");
  await page.waitForTimeout(300);
  v = await state();
  check("a daily job runs at midnight", v.runs.every(function (r) {
    return /T00:00:00/.test(local(r));
  }), JSON.stringify(v.runs.map(local)));

  /* the last day of the month */
  await page.locator("#cron-expr").fill("0 0 L * *");
  await page.waitForTimeout(300);
  v = await state();
  check("the last day field is explained", /last day of the month/.test(v.fields[2][2]), v.fields[2][2]);
  check("the last day run is the month end", v.runs.length > 0 && (function () {
    var d = new Date(local(v.runs[0]));
    var next = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return d.getDate() === next.getDate();
  })(), local(v.runs[0]));

  /* the third friday */
  await page.locator("#cron-expr").fill("0 0 * * 5#3");
  await page.waitForTimeout(300);
  v = await state();
  check("the nth weekday is explained", /third Friday/.test(v.fields[4][2]), v.fields[4][2]);
  check("the third friday run lands on a friday", v.runs.every(function (r) {
    var d = new Date(local(r));
    return d.getDay() === 5 && Math.ceil(d.getDate() / 7) === 3;
  }), JSON.stringify(v.runs.map(local)));

  /* the weekday nearest the fifteenth */
  await page.locator("#cron-expr").fill("0 0 15W * *");
  await page.waitForTimeout(300);
  v = await state();
  check("the nearest weekday field is explained", /weekday nearest to day 15/.test(v.fields[2][2]),
    v.fields[2][2]);
  check("the nearest weekday run avoids the weekend", v.runs.every(function (r) {
    var d = new Date(local(r));
    var wd = d.getDay();
    return wd >= 1 && wd <= 5;
  }), JSON.stringify(v.runs.map(local)));

  /* the day of month and day of week trap */
  await page.locator("#cron-expr").fill("0 0 13 * 5");
  await page.waitForTimeout(300);
  v = await state();
  check("the or trap is warned about", /either/i.test(v.warn), v.warn);
  check("the trap warning explains both fields", /day of month/i.test(v.warn) && /day of week/i.test(v.warn),
    v.warn);
  check("the trap really does run on both", v.runs.every(function (r) {
    var d = new Date(local(r));
    return d.getDate() === 13 || d.getDay() === 5;
  }), JSON.stringify(v.runs.map(local)));
  check("the trap runs more often than the 13th alone", v.runs.filter(function (r) {
    return new Date(local(r)).getDate() !== 13;
  }).length > 0, JSON.stringify(v.runs.map(local)));

  /* no warning when only one day field is set */
  await page.locator("#cron-expr").fill("0 0 13 * *");
  await page.waitForTimeout(300);
  v = await state();
  check("one day field needs no warning", v.warn === "", v.warn);

  /* a broken expression */
  await page.locator("#cron-expr").fill("99 * * * *");
  await page.waitForTimeout(300);
  v = await state();
  check("an out of range minute is rejected", /between 0 and 59/.test(v.error), v.error);
  check("the run list is cleared", v.runs.length === 0, v.runs.length);

  await page.locator("#cron-expr").fill("* * *");
  await page.waitForTimeout(300);
  v = await state();
  check("the wrong number of fields is rejected", /five fields|six/.test(v.error), v.error);

  /* the samples work */
  await page.locator('#cron-samples button[data-cron="@hourly"]').click();
  await page.waitForTimeout(300);
  v = await state();
  check("the hourly alias is on the hour", v.runs.length > 0 && /T\d\d:00:00/.test(local(v.runs[0])),
    local(v.runs[0]));
  check("the sample filled the expression",
    (await page.locator("#cron-expr").inputValue()) === "@hourly",
    await page.locator("#cron-expr").inputValue());
};
