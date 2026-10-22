/* Spec: bandwidth — Data transfer calculator */
module.exports = async function (page, check) {
  const read = async (id) => (await page.locator(id).innerText()).trim();
  const set = async (id, value) => {
    await page.locator(id).fill(value);
    await page.waitForTimeout(220);
  };

  /* ---- default: 4.7 GB over 100 Mbps at 85% ---- */
  check("volume stat", (await read("#bw-s-size")) === "4.70 GB", await read("#bw-s-size"));
  check("effective speed stat", (await read("#bw-s-rate")) === "85.00 Mbps", await read("#bw-s-rate"));
  check("time stat", (await read("#bw-s-time")) === "7 m 22 s", await read("#bw-s-time"));
  check("per second stat", /^10\.6 MB$/.test(await read("#bw-s-bps")), await read("#bw-s-bps"));
  const headline = await read("#bw-time");
  check("headline reads the time", /Moves 4\.70 GB in 7\.4 minutes/.test(headline), headline);

  const rows = await page.evaluate(() => ({
    size: document.getElementById("bw-size-out").textContent.trim(),
    line: document.getElementById("bw-line").textContent.trim(),
    eff: document.getElementById("bw-effective").textContent.trim(),
    secs: document.getElementById("bw-seconds").textContent.trim()
  }));
  check("line rate shown", rows.line === "100.00 Mbps", rows.line);
  check("effective line shown", /85\.00 Mbps at 85%/.test(rows.eff), rows.eff);
  check("seconds shown", rows.secs === "442.4", rows.secs);
  check("bytes shown", /4,700,000,000 bytes/.test(rows.size), rows.size);

  /* ---- what fits in an hour ---- */
  const cap = await page.evaluate(() => ({
    ideal: document.getElementById("bw-cap-ideal").textContent.trim(),
    real: document.getElementById("bw-cap-real").textContent.trim(),
    share: document.getElementById("bw-cap-share").textContent.trim()
  }));
  check("hour at the line rate", /^45\.0 GB$/.test(cap.ideal), cap.ideal);
  check("hour after efficiency", /^38\.\d GB$/.test(cap.real), cap.real);
  check("volume share of the hour", /^12\.29% of the period$/.test(cap.share), cap.share);

  /* ---- a faster link ---- */
  await set("#bw-speed", "1000");
  check("1 Gbps link", (await read("#bw-s-time")) === "44 s", await read("#bw-s-time"));
  check("effective speed follows", (await read("#bw-s-rate")) === "850.00 Mbps", await read("#bw-s-rate"));

  /* ---- a different unit ---- */
  await set("#bw-speed", "100");
  await page.locator("#bw-unit").selectOption("MB");
  await page.waitForTimeout(220);
  await set("#bw-size", "1000");
  check("1000 MB is 1 GB of time", (await read("#bw-s-time")) === "1 m 34 s", await read("#bw-s-time"));
  check("volume stat in MB", (await read("#bw-s-size")) === "1.00 GB", await read("#bw-s-size"));

  /* ---- the efficiency factor ---- */
  await page.locator("#bw-unit").selectOption("GB");
  await set("#bw-size", "4.7");
  await page.evaluate(() => {
    const e = document.getElementById("bw-eff");
    e.value = "50";
    e.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(220);
  check("efficiency changes the time", (await read("#bw-s-time")) === "12 m 32 s", await read("#bw-s-time"));
  check("efficiency shown", (await read("#bw-eff-state")) === "50%", await read("#bw-eff-state"));

  /* ---- streaming hours ---- */
  await page.evaluate(() => {
    const e = document.getElementById("bw-eff");
    e.value = "85";
    e.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator("#bw-mode-stream").click();
  await page.waitForTimeout(220);
  await page.locator("#bw-rate").selectOption("8 Mbps, 1080p");
  await page.waitForTimeout(220);
  check("two hours at 8 Mbps is 7.20 GB", (await read("#bw-s-size")) === "7.20 GB", await read("#bw-s-size"));
  check("streaming time", (await read("#bw-s-time")) === "11 m 18 s", await read("#bw-s-time"));

  /* ---- empty input ---- */
  await page.locator("#bw-mode-size").click();
  await page.waitForTimeout(200);
  await set("#bw-size", "0");
  check("zero volume says so", /nothing to move/i.test(await read("#bw-time")), await read("#bw-time"));
  check("zero volume has no stats", (await read("#bw-s-time")) === "—", await read("#bw-s-time"));

  /* ---- the links table ---- */
  await set("#bw-size", "4.7");
  const linkRows = await page.locator("#bw-links tr").count();
  check("links table has rows", linkRows === 13, linkRows);
  const links = await page.locator("#bw-links").innerText();
  check("links table has DSL", /DSL/.test(links));
  check("links table has fibre", /Fibre/.test(links));
  check("links table has 4G", /4G/.test(links));
  check("links table has 5G", /5G/.test(links));
  check("links table has gigabit", /Gigabit/.test(links));
  check("links table shows a time per row", /Mbps/.test(links), links.slice(0, 120));
};
