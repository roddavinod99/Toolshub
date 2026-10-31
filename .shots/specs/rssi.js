/* Spec: rssi — Signal strength guide */
module.exports = async function (page, check) {
  const read = async (id) => (await page.locator(id).innerText()).trim();
  const set = async (value) => {
    await page.locator("#rssi-dbm").fill(String(value));
    await page.waitForTimeout(200);
  };

  /* ---- the five thresholds ---- */
  const cases = [
    { dbm: -30, score: "100 / 100", bars: "▮▮▮▮▮", label: "excellent" },
    { dbm: -50, score: "85 / 100", bars: "▮▮▮▮▯", label: "good" },
    { dbm: -70, score: "60 / 100", bars: "▮▮▮▯▯", label: "usable" },
    { dbm: -80, score: "40 / 100", bars: "▮▮▯▯▯", label: "weak" },
    { dbm: -90, score: "20 / 100", bars: "▮▯▯▯▯", label: "very weak" }
  ];
  for (const c of cases) {
    await set(c.dbm);
    check(c.dbm + " dBm quality", (await read("#rssi-s-quality")) === c.score, await read("#rssi-s-quality"));
    check(c.dbm + " dBm bars", (await read("#rssi-s-bars")) === c.bars, await read("#rssi-s-bars"));
    check(c.dbm + " dBm label", (await read("#rssi-band")) === c.label, await read("#rssi-band"));
  }

  await set(-100);
  check("no signal scores zero", (await read("#rssi-s-quality")) === "0 / 100", await read("#rssi-s-quality"));
  check("no signal has no bars", (await read("#rssi-s-bars")) === "▯▯▯▯▯", await read("#rssi-s-bars"));

  /* ---- rssi for the two families ---- */
  await set(-50);
  check("rssi for 802.11a", (await read("#rssi-a")) === "100", await read("#rssi-a"));
  check("rssi for 802.11b and g", (await read("#rssi-bg")) === "50", await read("#rssi-bg"));
  await set(-70);
  check("rssi for 802.11a at -70", (await read("#rssi-a")) === "60", await read("#rssi-a"));
  check("rssi for 802.11b and g at -70", (await read("#rssi-bg")) === "30", await read("#rssi-bg"));

  /* ---- signal to noise and throughput ---- */
  await set(-50);
  check("snr against a -95 floor", (await read("#rssi-s-snr")) === "45 dB", await read("#rssi-s-snr"));
  check("throughput at 72 Mbps", (await read("#rssi-s-speed")) === "43.2 Mbps", await read("#rssi-s-speed"));
  const tput = await read("#rssi-throughput");
  check("throughput row has mbps and mb per second", /43\.2 Mbps, 5\.40 MB\/s/.test(tput), tput);
  check("usable share of the link", (await read("#rssi-factor")) === "100%", await read("#rssi-factor"));

  /* a weak signal cuts the throughput */
  await set(-80);
  check("weak signal lowers the throughput", /^24\.7 Mbps/.test(await read("#rssi-s-speed")), await read("#rssi-s-speed"));
  check("weak signal lowers the share", (await read("#rssi-factor")) === "57%", await read("#rssi-factor"));

  /* the noise floor moves the snr */
  await set(-50);
  await page.locator("#rssi-noise").fill("-85");
  await page.waitForTimeout(220);
  check("a noisier floor lowers the snr", (await read("#rssi-s-snr")) === "35 dB", await read("#rssi-s-snr"));

  /* ---- the meter ---- */
  await set(-70);
  const meter = await page.evaluate(() => ({
    width: document.querySelector("#rssi-meter i").style.width,
    tone: document.getElementById("rssi-meter").getAttribute("data-tone"),
    value: document.getElementById("rssi-quality-value").textContent.trim()
  }));
  check("meter fills to the quality", meter.width === "60%", meter.width);
  check("meter value shown", meter.value === "60 / 100", meter.value);
  check("meter tone set", meter.tone === "warn", meter.tone);

  /* ---- the slider drives the field ---- */
  await page.evaluate(() => {
    const s = document.getElementById("rssi-slider");
    s.value = "-40";
    s.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);
  check("slider sets the reading", (await page.locator("#rssi-dbm").inputValue()) === "-40",
    await page.locator("#rssi-dbm").inputValue());

  /* ---- reference tables ---- */
  const bandRows = await page.locator("#rssi-bands tr").count();
  check("threshold table has the five bands plus no signal", bandRows === 6, bandRows);
  const bandText = await page.locator("#rssi-bands").innerText();
  check("threshold table names the bands",
    /excellent/.test(bandText) && /good/.test(bandText) && /usable/.test(bandText) &&
    /weak/.test(bandText) && /very weak/.test(bandText), bandText.slice(0, 160));

  const distRows = await page.locator("#rssi-distance tr").count();
  check("distance table has rows", distRows === 10, distRows);
  await page.locator("#rssi-noise").fill("-95");
  await page.waitForTimeout(220);
  const last = await page.locator("#rssi-distance tr").last().innerText();
  check("2.4 GHz at 100 m", /-60\.2 dBm/.test(last), last);
  check("5 GHz at 100 m", /-66\.8 dBm/.test(last), last);
  check("snr column at 100 m", /34\.8 dB/.test(last), last);

  /* ---- empty input ---- */
  await page.locator("#rssi-dbm").fill("");
  await page.waitForTimeout(220);
  check("empty reading shows nothing", (await read("#rssi-s-quality")) === "—", await read("#rssi-s-quality"));
  check("empty reading has a callout", (await page.locator("#rssi-rows .callout").count()) === 1);
};
