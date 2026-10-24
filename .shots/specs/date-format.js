/* Spec: date-format — one date read as many formats */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      iso: document.getElementById("date-format-iso").textContent.trim(),
      utc: document.getElementById("date-format-utc").textContent.trim(),
      rfc: document.getElementById("date-format-rfc").textContent.trim(),
      us: document.getElementById("date-format-us").textContent.trim(),
      long: document.getElementById("date-format-long").textContent.trim(),
      medium: document.getElementById("date-format-medium").textContent.trim(),
      short: document.getElementById("date-format-short").textContent.trim(),
      time24: document.getElementById("date-format-time24").textContent.trim(),
      time12: document.getElementById("date-format-time12").textContent.trim(),
      epoch: document.getElementById("date-format-epoch").textContent.trim(),
      millis: document.getElementById("date-format-millis").textContent.trim(),
      week: document.getElementById("date-format-week").textContent.trim(),
      doy: document.getElementById("date-format-doy").textContent.trim(),
      relative: document.getElementById("date-format-relative").textContent.trim(),
      custom: document.getElementById("date-format-custom-out").textContent.trim(),
      offset: document.getElementById("date-format-offset").textContent.trim(),
      weekday: document.getElementById("date-format-weekday").textContent.trim(),
      error: document.getElementById("date-format-error-text").textContent.trim(),
      errorShown: !document.getElementById("date-format-error").hidden,
      value: document.getElementById("date-format-value").value
    }));

  await page.locator("#date-format-value").fill("2024-03-15T13:45:30");
  await page.waitForTimeout(320);
  let s = await read();

  check("ISO keeps the wall time and adds an offset", /^2024-03-15T13:45:30[+-]\d{2}:\d{2}$/.test(s.iso), s.iso);
  check("US format is month first", s.us === "03/15/2024", s.us);
  check("long format names the weekday", s.long === "Friday, March 15, 2024", s.long);
  check("medium format drops the weekday", s.medium === "March 15, 2024", s.medium);
  check("short format abbreviates the month", s.short === "Mar 15, 2024", s.short);
  check("24 hour time is zero padded", s.time24 === "13:45:30", s.time24);
  check("12 hour time uses PM", s.time12 === "1:45 PM", s.time12);
  check("the weekday stat is Friday", s.weekday === "Friday", s.weekday);
  check("the offset stat is signed", /^[+-]\d{2}:\d{2}$/.test(s.offset), s.offset);
  check("ISO week is 11", s.week === "2024-W11", s.week);
  check("day of year is 75", s.doy === "75", s.doy);
  check("custom pattern matches the input", s.custom === "2024-03-15 13:45:30", s.custom);

  const fixedValue = s.value;
  await page.waitForTimeout(1400);
  s = await read();
  check("a typed date stays fixed", s.value === fixedValue, fixedValue + " / " + s.value);

  const expectedUtc = await page.evaluate(() =>
    new Date("2024-03-15T13:45:30").toISOString()
  );
  check("the UTC row is the same instant", s.utc === expectedUtc, s.utc + " vs " + expectedUtc);

  const expectedEpoch = await page.evaluate(() =>
    String(Math.floor(new Date("2024-03-15T13:45:30").getTime() / 1000))
  );
  check("Unix seconds match the browser", s.epoch === expectedEpoch, s.epoch + " vs " + expectedEpoch);
  check("Unix milliseconds are seconds times 1000", s.millis === String(Number(s.epoch) * 1000), s.millis);

  await page.locator("#date-format-custom").fill("dddd, Do MMMM YYYY 'at' HH:mm");
  await page.waitForTimeout(320);
  s = await read();
  check("the custom token pattern expands", s.custom === "Friday, 15th March 2024 at 13:45", s.custom);

  await page.locator("#date-format-custom").fill("X");
  await page.waitForTimeout(320);
  s = await read();
  check("the X token gives Unix seconds", s.custom === expectedEpoch, s.custom);

  await page.locator("#date-format-custom").fill("YYYY-MM-DD HH:mm:ss");
  await page.locator("#date-format-value").fill("2024-02-30");
  await page.waitForTimeout(320);
  s = await read();
  check("an impossible calendar date is rejected", s.errorShown && /does not exist/.test(s.error), s.error);
  check("the rejected date clears the ISO row", s.iso === "—", s.iso);

  await page.locator("#date-format-value").fill("2024-03-15");
  await page.waitForTimeout(320);
  s = await read();
  check("a date without a time starts at midnight", s.time24 === "00:00:00", s.time24);

  await page.locator("#date-format-value").fill("2024-03-15T13:45:30");
  await page.waitForTimeout(320);
  await page.locator("#date-format-copy-all").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy all includes the ISO row", /ISO 8601: 2024-03-15T13:45:30/.test(clip), clip);

  await page.locator("#date-format-now").click();
  await page.waitForTimeout(320);
  s = await read();
  check("use now fills the input", /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(s.value), s.value);
  check("use now gives a relative row", /second|minute/.test(s.relative), s.relative);

  const firstNow = s.value;
  await page.waitForTimeout(1400);
  s = await read();
  check("the clock ticks while it follows now", s.value !== firstNow, firstNow + " / " + s.value);

  await page.locator("#date-format-clear").click();
  await page.waitForTimeout(320);
  s = await read();
  check("clear asks for a date", /Enter a date/.test(s.error), s.error);
};
