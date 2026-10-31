/* Spec: fuel — fuel cost calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      tripOut: document.getElementById("fuel-trip-out").textContent.trim(),
      tripCost: document.getElementById("fuel-tripcost").textContent.trim(),
      tripFuel: document.getElementById("fuel-tripfuel").textContent.trim(),
      hundredLabel: document.getElementById("fuel-hundreds-label").textContent.trim(),
      hundred: document.getElementById("fuel-hundred").textContent.trim(),
      perMile: document.getElementById("fuel-permile").textContent.trim(),
      week: document.getElementById("fuel-week").textContent.trim(),
      hour: document.getElementById("fuel-hour").textContent.trim(),
      year: document.getElementById("fuel-year").textContent.trim(),
      yearFuel: document.getElementById("fuel-yearfuel").textContent.trim(),
      error: document.getElementById("fuel-error").hidden
        ? ""
        : document.getElementById("fuel-error-text").textContent.trim(),
      vehicles: document.querySelectorAll("#fuel-vehicles tr").length,
      detail: document.getElementById("fuel-detail").textContent
    }));

  /* 25 km at 7.5 L/100km on a 1.75 per litre fuel */
  let s = await read();
  check("the cost per trip is 3.28", s.tripCost === "3.28", s.tripCost);
  check("the fuel per trip is 1.88 L", s.tripFuel === "1.88 L", s.tripFuel);
  check("the cost per 100 km is 13.13", s.hundred === "13.13", s.hundred);
  check("the label says per 100 km", s.hundredLabel === "cost per 100 km", s.hundredLabel);
  check("the cost per mile is 0.211", s.perMile === "0.211", s.perMile);
  check("the cost per week is 16.41", s.week === "16.41", s.week);
  check("the cost per hour is 7.88", s.hour === "7.88", s.hour);
  check("the yearly cost is 1,968.75", s.year === "1,968.75", s.year);
  check("the yearly fuel is 1,125 L", s.yearFuel === "1,125 L", s.yearFuel);
  check("six other vehicles are compared", s.vehicles === 6, String(s.vehicles));

  /* a zero consumption is refused rather than divided by */
  await page.locator("#fuel-consumption").fill("0");
  await page.waitForTimeout(250);
  s = await read();
  check("zero consumption is refused", /more than zero/i.test(s.error), s.error);
  check("zero consumption shows no cost", s.tripCost === "—", s.tripCost);

  /* a zero distance is refused */
  await page.locator("#fuel-consumption").fill("7.5");
  await page.locator("#fuel-distance").fill("0");
  await page.waitForTimeout(250);
  s = await read();
  check("zero distance is refused", /more than zero/i.test(s.error), s.error);

  /* without a speed the hourly cost is not offered */
  await page.locator("#fuel-distance").fill("25");
  await page.locator("#fuel-speed").fill("0");
  await page.waitForTimeout(250);
  s = await read();
  check("no speed means no hourly cost", /no speed given/.test(s.hour), s.hour);

  /* imperial: 15.53 miles at 31.36 mpg on 6.62 a gallon */
  await page.locator("#fuel-speed").fill("60");
  await page.locator("#fuel-units button[data-unit='imperial']").click();
  await page.waitForTimeout(300);
  s = await read();
  check("the label switches to per 100 miles", s.hundredLabel === "cost per 100 miles", s.hundredLabel);
  check("the cost per trip is still 3.28", s.tripCost === "3.28", s.tripCost);
  check("the cost per 100 miles is 21.12", s.hundred === "21.12", s.hundred);
  /* The converted inputs are shown to two or three decimals, so the yearly
     figure can move by a couple of cents against the metric figure. */
  const yearImperial = parseFloat(s.year.replace(/[^0-9.]/g, ""));
  check("the yearly cost is about 1,968.75", Math.abs(yearImperial - 1968.75) < 0.05, s.year);

  /* back to metric */
  await page.locator("#fuel-units button[data-unit='metric']").click();
  await page.waitForTimeout(300);
  s = await read();
  check("the cost per trip survives the round trip", s.tripCost === "3.28", s.tripCost);
  check("the label is back to per 100 km", s.hundredLabel === "cost per 100 km", s.hundredLabel);

  /* copy the summary */
  await page.locator("#fuel-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the trip cost", /Cost per trip: 3\.28/.test(clip), clip);
  check("copy gives the yearly cost", /Yearly cost: 1,968\.75/.test(clip), clip);
};
