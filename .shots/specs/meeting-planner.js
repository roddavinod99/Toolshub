/* Spec: meeting-planner — Meeting Time Planner */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      count: document.getElementById("mp-count").textContent.trim(),
      best: document.getElementById("mp-best").textContent.trim(),
      bestTone: document.getElementById("mp-best").getAttribute("data-tone"),
      bestChip: document.getElementById("mp-best-chip").textContent.trim(),
      heat: document.querySelectorAll("#mp-heat button").length,
      rows: document.querySelectorAll("#mp-table table tbody tr").length,
      firstTime: document.querySelector("#mp-table table tbody tr td:nth-child(2)")
        ? document.querySelector("#mp-table table tbody tr td:nth-child(2)").textContent.trim()
        : "",
      base: document.getElementById("mp-base").value
    }));

  const zoneCount = (a) => Number((a.match(/(\d+)/) || [0, 0])[1]);

  /* ------------------------------------------------------ list coverage */

  const coverage = await page.evaluate(() => ({
    zones: Array.from(document.querySelectorAll("#mp-base option")).map((o) => o.value),
    countries: Array.from(document.querySelectorAll("#mp-country option")).map((o) => o.value).filter(Boolean)
  }));
  check("the zone list is the full IANA set, not a stub",
    coverage.zones.length > 300, coverage.zones.length);
  check("the zone list carries the canonical modern names",
    coverage.zones.includes("Asia/Kolkata") && coverage.zones.includes("Europe/Kyiv") &&
    coverage.zones.includes("America/Argentina/Buenos_Aires") && coverage.zones.includes("UTC"),
    coverage.zones.length + " zones");
  check("the country list covers the whole table",
    coverage.countries.length > 200, coverage.countries.length);
  check("a country the old stub never had is present",
    coverage.countries.includes("Portugal"), "");

  /* ------------------------------------------------------ default state */

  let s = await read();
  const n = zoneCount(s.count);
  check("zones are chosen by default", n >= 3, s.count);
  check("24 hour cells are drawn", s.heat === 24, s.heat);
  check("the table has one row per chosen zone", s.rows === n, s.rows + " vs " + n);
  check("a best hour is reported", /\d+ of \d+/.test(s.best), s.best);
  check("the best hour count never exceeds the zones", zoneCount(s.bestChip) <= n, s.bestChip);

  /* -------------------------------------------- the working window drives it */

  await page.locator("#mp-start").fill("0");
  await page.locator("#mp-end").fill("24");
  await page.waitForTimeout(300);
  s = await read();
  check("a 24-hour window makes everyone free at the best hour",
    s.bestChip === n + " of " + n, s.bestChip + " (want " + n + " of " + n + ")");
  check("a full-window day is not flagged as no overlap",
    s.bestTone === "ok", s.bestTone);

  await page.locator("#mp-start").fill("9");
  await page.locator("#mp-end").fill("17");
  await page.waitForTimeout(300);

  /* ------------------------------------------------------ hour selection */

  await page.locator("#mp-hour-9").click();
  await page.waitForTimeout(200);
  const t9 = (await read()).firstTime;
  await page.locator("#mp-hour-21").click();
  await page.waitForTimeout(200);
  const t21 = (await read()).firstTime;
  check("tapping another hour changes the local times",
    t9 !== "" && t9 !== t21, t9 + " / " + t21);

  /* ------------------------------------------- adding a country from the table */

  const before = zoneCount((await read()).count);
  await page.locator("#mp-country").selectOption("Portugal");
  await page.waitForTimeout(300);
  s = await read();
  const after = zoneCount(s.count);
  check("adding Portugal adds its zones", after > before, before + " -> " + after);
  const tableText = await page.locator("#mp-table").innerText();
  check("a zone of the added country appears in the table",
    tableText.indexOf("Europe/Lisbon") > -1, tableText.slice(0, 60));

  /* ------------------------------------------------------ clear and reset */

  await page.locator("#mp-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clearing removes every zone", zoneCount(s.count) === 0 && s.rows === 0, s.count);

  await page.locator("#mp-defaults").click();
  await page.waitForTimeout(300);
  check("defaults bring the zones back", zoneCount((await read()).count) >= 3, "");

  /* ------------------------------------------------------ copy + download */

  await page.locator("#mp-copy").click();
  await page.waitForTimeout(200);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy includes the planner header and tab-separated rows",
    clip.indexOf("Meeting Time Planner") > -1 && clip.indexOf("\t") > -1, clip.slice(0, 80));

  const download = page.waitForEvent("download");
  await page.locator("#mp-download").click();
  const file = await download;
  check("download is named meeting-times.csv",
    file.suggestedFilename() === "meeting-times.csv", file.suggestedFilename());
};
