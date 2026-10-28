/* Spec: timezone — wall time across zones and clock changes */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      summary: document.getElementById("timezone-source-summary").textContent.trim(),
      error: document.getElementById("timezone-error-text").textContent.trim(),
      errorShown: !document.getElementById("timezone-error").hidden,
      value: document.getElementById("timezone-value").value,
      zones: Array.from({ length: 8 }, (_, i) =>
        document.getElementById("timezone-zone-" + i).textContent.trim()
      ),
      times: Array.from({ length: 8 }, (_, i) =>
        document.getElementById("timezone-time-" + i).textContent.trim()
      ),
      metas: Array.from({ length: 8 }, (_, i) =>
        document.getElementById("timezone-meta-" + i).textContent.trim()
      )
    }));

  await page.selectOption("#timezone-source", "UTC");
  await page.locator("#timezone-value").fill("2024-03-15T13:45:30");
  await page.waitForTimeout(500);
  let s = await read();

  const zoneOpts = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#timezone-source option")).map((o) => o.value));
  check("the zone list is the full IANA set, not a stub",
    zoneOpts.length > 300, zoneOpts.length);
  check("the zone list carries the canonical modern names",
    zoneOpts.includes("Asia/Kolkata") && zoneOpts.includes("Europe/Kyiv") &&
    zoneOpts.includes("America/Argentina/Buenos_Aires") && zoneOpts.includes("UTC"),
    zoneOpts.length + " zones");

  check("the source summary names UTC and the offset", /2024-03-15T13:45:30 UTC \(\+00:00\)/.test(s.summary), s.summary);
  check("UTC shows the same wall time", s.times[0] === "2024-03-15 13:45:30", s.times[0]);
  check("UTC is marked as the same day", /same day/.test(s.metas[0]), s.metas[0]);
  check("Los Angeles is seven hours behind", s.times[1] === "2024-03-15 06:45:30", s.times[1]);
  check("Los Angeles is on PDT", /-07:00/.test(s.metas[1]) && /PDT/.test(s.metas[1]), s.metas[1]);
  check("New York is on EDT", s.times[2] === "2024-03-15 09:45:30" && /-04:00/.test(s.metas[2]) && /EDT/.test(s.metas[2]), s.times[2] + " " + s.metas[2]);
  check("Kolkata is five and a half hours ahead", s.times[5] === "2024-03-15 19:15:30" && /\+05:30/.test(s.metas[5]), s.times[5] + " " + s.metas[5]);
  check("Tokyo is nine hours ahead", s.times[6] === "2024-03-15 22:45:30" && /\+09:00/.test(s.metas[6]), s.times[6] + " " + s.metas[6]);
  check("Sydney has crossed into the next day", s.times[7] === "2024-03-16 00:45:30" && /\+11:00/.test(s.metas[7]) && /next day/.test(s.metas[7]), s.times[7] + " " + s.metas[7]);

  const fixedValue = s.value;
  await page.waitForTimeout(1400);
  s = await read();
  check("a typed date stays fixed", s.value === fixedValue, fixedValue + " / " + s.value);

  await page.selectOption("#timezone-source", "America/New_York");
  await page.locator("#timezone-value").fill("2024-03-10T02:30:00");
  await page.waitForTimeout(500);
  s = await read();
  check("a spring forward gap is named", s.errorShown && /does not exist/.test(s.error) && /jumps forward/.test(s.error), s.error);
  check("a gap leaves no result", s.times[0] === "—", s.times[0]);

  await page.locator("#timezone-value").fill("2024-11-03T01:30:00");
  await page.waitForTimeout(500);
  s = await read();
  check("a fall back hour is labelled ambiguous", /ambiguous/.test(s.summary), s.summary);
  check("the earlier instant is chosen", /earlier instant is used/.test(s.summary), s.summary);

  await page.locator("#timezone-value").fill("2024-02-30T10:00:00");
  await page.waitForTimeout(500);
  s = await read();
  check("an impossible date is rejected", s.errorShown && /calendar date does not exist/.test(s.error), s.error);

  await page.locator("#timezone-value").fill("2024-03-15T25:00:00");
  await page.waitForTimeout(500);
  s = await read();
  check("an impossible time is rejected", s.errorShown && /between 00:00:00 and 23:59:59/.test(s.error), s.error);

  await page.selectOption("#timezone-source", "UTC");
  await page.locator("#timezone-value").fill("2024-03-15T13:45:30");
  await page.selectOption("#timezone-target-0", "Asia/Tokyo");
  await page.waitForTimeout(500);
  s = await read();
  check("a target zone can be changed", s.zones[0] === "Asia/Tokyo", s.zones[0]);
  check("the changed target shows Tokyo time", s.times[0] === "2024-03-15 22:45:30", s.times[0]);

  await page.locator("#timezone-now").click();
  await page.waitForTimeout(500);
  s = await read();
  check("use now fills a wall time", /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(s.value), s.value);
  check("use now leaves no error", !s.errorShown, s.error);

  const firstNow = s.value;
  await page.waitForTimeout(1400);
  s = await read();
  check("the clock ticks while it follows now", s.value !== firstNow, firstNow + " / " + s.value);

  await page.locator("#timezone-copy").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check(
    "copy all includes every target",
    /Asia\/Tokyo:/.test(clip) && /America\/Los_Angeles:/.test(clip) && /Australia\/Sydney:/.test(clip),
    clip.slice(0, 200)
  );
};
