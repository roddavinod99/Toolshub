/* Spec: timestamp — Timestamp Converter */
module.exports = async function (page, check, ctx) {
  const read = () =>
    page.evaluate(() => {
      const get = (id) => (document.getElementById(id) || {}).textContent;
      const ms = Number(get("ts-millis"));
      const at = new Date(ms);
      return {
        input: document.getElementById("ts-input").value,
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
        unit: get("ts-unit-out"),
        mathResult: get("ts-math-result"),
        mathSeconds: get("ts-math-seconds"),
        live: get("ts-live"),
        liveSeconds: get("ts-live-seconds"),
        liveMillis: get("ts-live-millis"),
        liveDate: get("ts-live-date"),
        now: Date.now(),
        expected: isFinite(ms)
          ? {
              seconds: String(Math.floor(ms / 1000)),
              iso: at.toISOString(),
              dow: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
                at.getDay()
              ]
            }
          : null
      };
    });

  /* ---------- Test A: initial load is a live clock ---------- */
  await page.waitForTimeout(300);
  let v = await read();

  check("the input starts empty", v.input === "", JSON.stringify(v.input));
  check("an empty input is live mode", /live clock/.test(v.unit), v.unit);
  check(
    "live mode shows the current epoch",
    Math.abs(Number(v.millis) - v.now) < 5000,
    v.millis + " vs " + v.now
  );
  check("seconds derive from the same snapshot", v.seconds === v.expected.seconds,
    v.seconds + " vs " + v.expected.seconds);
  check("UTC ISO derives from the same snapshot", v.iso === v.expected.iso,
    v.iso + " vs " + v.expected.iso);
  check("day of week derives from the same snapshot", v.dow === v.expected.dow,
    v.dow + " vs " + v.expected.dow);
  check(
    "the reference clock uses the same snapshot",
    v.liveMillis === v.millis && v.liveSeconds === v.seconds,
    v.liveMillis + " / " + v.millis + " / " + v.liveSeconds + " / " + v.seconds
  );
  check(
    "every result row is filled",
    [v.headline, v.seconds, v.millis, v.iso, v.isoLocal, v.rfc, v.local, v.dow,
      v.week, v.doy, v.offset, v.leap, v.dim].every((x) => x && x !== "—"),
    JSON.stringify([v.headline, v.week, v.leap, v.dim])
  );

  const firstMillis = v.millis;
  const firstSeconds = v.seconds;
  const firstLive = v.live;
  await page.waitForTimeout(3200);
  v = await read();
  check("the live clock keeps moving", v.millis !== firstMillis, firstMillis + " / " + v.millis);
  check("the epoch seconds move too", v.seconds !== firstSeconds, firstSeconds + " / " + v.seconds);
  check("the reference clock moves too", v.live !== firstLive, firstLive + " / " + v.live);
  check("the input stays empty while live", v.input === "", JSON.stringify(v.input));

  /* ---------- Test B: a typed timestamp pins every result ---------- */
  await page.locator("#ts-input").fill("1710000000");
  await page.waitForTimeout(250);
  v = await read();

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

  const fixed = {
    headline: v.headline,
    seconds: v.seconds,
    millis: v.millis,
    iso: v.iso,
    week: v.week,
    doy: v.doy,
    offset: v.offset
  };
  await page.waitForTimeout(1600);
  v = await read();
  check(
    "a typed timestamp stops the result clock",
    v.headline === fixed.headline && v.seconds === fixed.seconds &&
      v.millis === fixed.millis && v.iso === fixed.iso &&
      v.week === fixed.week && v.doy === fixed.doy && v.offset === fixed.offset,
    JSON.stringify({ was: fixed, now: v })
  );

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

  /* ---------- Test D: rubbish in, a clear message out ---------- */
  await page.locator("#ts-input").fill("not a date at all");
  await page.waitForTimeout(250);
  v = await read();
  check("rubbish is reported plainly", /neither a timestamp nor a date/i.test(v.headline), v.headline);
  check("no NaN is shown", v.headline.indexOf("NaN") < 0, v.headline);
  check(
    "invalid input does not fall back to the clock",
    v.seconds === "—" && v.millis === "—" && v.iso === "—",
    v.seconds + " / " + v.millis + " / " + v.iso
  );
  const badHeadline = v.headline;
  await page.waitForTimeout(1500);
  v = await read();
  check(
    "invalid input stays invalid while time passes",
    v.headline === badHeadline && v.seconds === "—",
    badHeadline + " / " + v.headline
  );

  /* whitespace is not a timestamp and is not a date either */
  await page.locator("#ts-input").fill("   ");
  await page.waitForTimeout(250);
  v = await read();
  check("whitespace-only input is treated as empty", /live clock/.test(v.unit), v.unit);
  check(
    "whitespace-only input shows the current time",
    Math.abs(Number(v.millis) - v.now) < 5000,
    v.millis + " vs " + v.now
  );

  /* ---------- Test C: clearing the field returns to live mode ---------- */
  await page.locator("#ts-input").fill("");
  await page.waitForTimeout(250);
  v = await read();
  check("clearing the input returns to live mode", /live clock/.test(v.unit) && v.input === "",
    v.unit + " / " + JSON.stringify(v.input));
  check(
    "clearing shows the current time",
    Math.abs(Number(v.millis) - v.now) < 5000,
    v.millis + " vs " + v.now
  );
  const resumed = v.millis;
  await page.waitForTimeout(1600);
  v = await read();
  check("the clock resumes ticking after clearing", v.millis !== resumed, resumed + " / " + v.millis);

  /* the epoch millis box drives the main input */
  await page.locator("#ts-epoch").fill("1710000000000");
  await page.waitForTimeout(300);
  check(
    "the millis box updates the input",
    (await page.locator("#ts-input").inputValue()) === "1710000000000",
    await page.locator("#ts-input").inputValue()
  );
  v = await read();
  check("the millis box pins the result", v.iso === "2024-03-09T16:00:00.000Z", v.iso);

  /* use now clears the manual value and resumes the live clock */
  await page.locator("#ts-now").click();
  await page.waitForTimeout(250);
  v = await read();
  check("use now clears the field", v.input === "", JSON.stringify(v.input));
  check("use now goes live", /live clock/.test(v.unit), v.unit);
  check(
    "use now shows the current epoch",
    Math.abs(Number(v.seconds) - Date.now() / 1000) < 120,
    v.seconds
  );
  check("the reference clock agrees with now", v.liveSeconds === v.seconds,
    v.liveSeconds + " vs " + v.seconds);

  /* epoch now takes a fixed snapshot of the current millis */
  await page.locator("#ts-epoch-now").click();
  await page.waitForTimeout(250);
  v = await read();
  check("epoch now pins the current milliseconds", v.input === v.millis,
    v.input + " vs " + v.millis);
  check("epoch now stops the live mode", !/live clock/.test(v.unit), v.unit);

  /* ---------- Test E: the same instant in two device time zones ---------- */
  await page.locator("#ts-input").fill("1710000000");
  await page.locator("#ts-unit").selectOption("s");
  await page.waitForTimeout(250);
  const url = page.url();
  const browser = ctx.browser();

  async function readZone(zone) {
    const context = await browser.newContext({
      timezoneId: zone,
      viewport: { width: 1200, height: 900 }
    });
    try {
      const zonePage = await context.newPage();
      await zonePage.goto(url.split("?")[0], { waitUntil: "networkidle", timeout: 20000 });
      await zonePage.locator("#ts-input").fill("1710000000");
      await zonePage.waitForTimeout(250);
      return await zonePage.evaluate(() => ({
        iso: document.getElementById("ts-iso").textContent,
        isoLocal: document.getElementById("ts-isolocal").textContent,
        offset: document.getElementById("ts-offset").textContent,
        zone: document.getElementById("ts-zone").textContent
      }));
    } finally {
      await context.close();
    }
  }

  const newYork = await readZone("America/New_York");
  const tokyo = await readZone("Asia/Tokyo");

  check(
    "UTC is the same instant in both zones",
    newYork.iso === "2024-03-09T16:00:00.000Z" && tokyo.iso === newYork.iso,
    newYork.iso + " / " + tokyo.iso
  );
  check(
    "the local offset follows the device zone",
    newYork.offset === "UTC-05:00" && tokyo.offset === "UTC+09:00",
    newYork.offset + " / " + tokyo.offset
  );
  check(
    "local time differs between the two zones",
    newYork.isoLocal !== tokyo.isoLocal,
    newYork.isoLocal + " / " + tokyo.isoLocal
  );
  check(
    "the zone label follows the device zone",
    newYork.zone === newYork.offset && tokyo.zone === tokyo.offset,
    newYork.zone + " / " + tokyo.zone
  );

  /* ---------- Test F: structured date input ---------- */
  await page.locator("#ts-input").fill("");
  await page.locator("#ts-date").fill("2024-03-09");
  await page.locator("#ts-time").fill("16:00:00");
  await page.waitForTimeout(250);
  v = await read();
  check("a picked date is read as a date", /read as a date/.test(v.unit), v.unit);
  check("a picked date yields a finite epoch", v.seconds !== "—" && v.millis !== "—",
    v.seconds + " / " + v.millis);

  /* ---------- Test G: time zones ---------- */
  await page.locator("#ts-input").fill("1710000000");
  await page.locator("#ts-unit").selectOption("s");
  await page.waitForTimeout(250);
  await page.locator("#ts-zone-a").selectOption("America/New_York");
  await page.locator("#ts-zone-b").selectOption("Asia/Tokyo");
  await page.waitForTimeout(250);
  v = await read();
  check("zone a shows its offset", /UTC-05:00/.test(
    await page.locator("#ts-z-a").textContent()), await page.locator("#ts-z-a").textContent());
  check("zone b shows its offset", /UTC\+09:00/.test(
    await page.locator("#ts-z-b").textContent()), await page.locator("#ts-z-b").textContent());

  /* ---------- Test H: timestamp arithmetic ---------- */
  await page.locator("#ts-input").fill("1710000000");
  await page.locator("#ts-unit").selectOption("s");
  await page.locator("#ts-date").fill("");
  await page.locator("#ts-time").fill("");
  await page.locator("#ts-math-amount").fill("90");
  await page.waitForTimeout(250);
  v = await read();
  check("adding 90 seconds shifts the result", v.mathSeconds === "1710000090", v.mathSeconds);
  check("arithmetic result is an ISO instant", /^2024-03-09T16:01:30\.000Z$/.test(
    await page.locator("#ts-math-result").textContent()), await page.locator("#ts-math-result").textContent());

  /* ---------- Test I: shareable URL ---------- */
  var shareUrl = page.url().split("?")[0] + "?ts=1710000000&unit=s";
  await page.goto(shareUrl, { waitUntil: "networkidle", timeout: 20000 });
  await page.waitForTimeout(250);
  v = await read();
  check("the shareable URL pins the input", v.input === "1710000000", v.input);
  check("the shareable URL pins the result", v.seconds === "1710000000", v.seconds);
};
