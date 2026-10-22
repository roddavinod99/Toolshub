/* Spec: timestamp — Timestamp Converter */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => {
      const get = (id) => (document.getElementById(id) || {}).textContent;
      return {
        headline: get("ts-headline"),
        seconds: get("ts-seconds"),
        millis: get("ts-millis"),
        iso: get("ts-iso"),
        isoLocal: get("ts-isolocal"),
        rfc: get("ts-rfc"),
        local: get("ts-local"),
        dow: get("ts-dow"),
        week: get("ts-week"),
        doy: get("ts-doy"),
        offset: get("ts-offset"),
        leap: get("ts-leap"),
        dim: get("ts-dim"),
        unit: get("ts-unit-out")
      };
    });

  /* the default value is 1710000000 seconds */
  await page.waitForTimeout(250);
  let v = await read();
  check("epoch seconds are read back", v.seconds === "1710000000", v.seconds);
  check("epoch millis are derived", v.millis === "1710000000000", v.millis);
  check("iso 8601 is in utc", v.iso === "2024-03-09T16:00:00.000Z", v.iso);
  check("rfc 1123 matches the utc date", /09 Mar 2024 16:00:00 GMT/.test(v.rfc), v.rfc);
  check("day of week is computed", v.dow === "Saturday", v.dow);
  check("iso week number is computed", /^10 of 2024$/.test(v.week), v.week);
  check("day of year is computed", /^69 of 366$/.test(v.doy), v.doy);
  check("leap year flag is right for 2024", v.leap === "yes", v.leap);
  check("days in month is right for March", v.dim === "31", v.dim);
  check("the unit is reported", /read as s/.test(v.unit), v.unit);

  /* milliseconds in, same instant out */
  await page.locator("#ts-input").fill("1710000000000");
  await page.waitForTimeout(250);
  v = await read();
  check("milliseconds give the same instant", v.iso === "2024-03-09T16:00:00.000Z", v.iso);
  check("milliseconds collapse to the same seconds", v.seconds === "1710000000", v.seconds);

  /* a date string in */
  await page.locator("#ts-input").fill("2024-03-09T16:00:00Z");
  await page.waitForTimeout(250);
  v = await read();
  check("a date string is read", v.seconds === "1710000000", v.seconds);
  check("a date string is reported as a date", /read as a date/.test(v.unit), v.unit);

  /* before the epoch */
  await page.locator("#ts-input").fill("-86400");
  await page.waitForTimeout(250);
  v = await read();
  check("a negative timestamp is handled", v.seconds === "-86400", v.seconds);
  check("a negative timestamp lands in 1969", /1969/.test(v.iso), v.iso);
  check("a negative timestamp keeps its weekday", v.dow === "Wednesday", v.dow);

  /* past 2038, the old 32 bit wall */
  await page.locator("#ts-input").fill("2147483647");
  await page.waitForTimeout(250);
  v = await read();
  check("the 32 bit limit converts", v.iso === "2038-01-19T03:14:07.000Z", v.iso);
  await page.locator("#ts-input").fill("2147483648");
  await page.waitForTimeout(250);
  v = await read();
  check("one second past the 32 bit limit works", v.iso === "2038-01-19T03:14:08.000Z", v.iso);

  /* well past 2038 */
  await page.locator("#ts-input").fill("4102444800");
  await page.waitForTimeout(250);
  v = await read();
  check("the year 2100 converts", v.iso === "2100-01-01T00:00:00.000Z", v.iso);
  check("2100 is not a leap year", v.leap === "no", v.leap);

  /* the unit switch */
  await page.locator("#ts-input").fill("1710000000");
  await page.locator("#ts-unit").selectOption("ms");
  await page.waitForTimeout(250);
  v = await read();
  check("forcing milliseconds changes the result", v.iso === "1970-01-20T19:00:00.000Z", v.iso);

  /* rubbish in, a clear message out */
  await page.locator("#ts-input").fill("not a date at all");
  await page.waitForTimeout(250);
  const bad = await page.evaluate(() => document.getElementById("ts-headline").textContent);
  check("rubbish is reported plainly", /neither a timestamp nor a date/i.test(bad), bad);
  check("no NaN is shown", bad.indexOf("NaN") < 0, bad);

  /* the epoch millis box drives the main input */
  await page.locator("#ts-epoch").fill("1710000000000");
  await page.waitForTimeout(300);
  check("the millis box updates the input",
    (await page.locator("#ts-input").inputValue()) === "1710000000000",
    await page.locator("#ts-input").inputValue());

  /* now */
  await page.locator("#ts-now").click();
  await page.waitForTimeout(250);
  const now = await page.evaluate(() => ({
    seconds: document.getElementById("ts-seconds").textContent,
    live: document.getElementById("ts-live-seconds").textContent
  }));
  check("use now fills in the current epoch", Math.abs(Number(now.seconds) - Date.now() / 1000) < 120,
    now.seconds);
  check("the live clock agrees with now", Math.abs(Number(now.live) - Number(now.seconds)) < 120,
    now.live + " vs " + now.seconds);

  /* the live clock ticks */
  const first = await page.evaluate(() => document.getElementById("ts-live").textContent);
  await page.waitForTimeout(1400);
  const second = await page.evaluate(() => document.getElementById("ts-live").textContent);
  check("the live clock ticks", first !== second, first + " / " + second);
};
