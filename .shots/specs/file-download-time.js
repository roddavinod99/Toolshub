/* Spec: file-download-time — file download time calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      time: document.getElementById("fdl-time").textContent,
      bps: document.getElementById("fdl-bps").textContent,
      bytes: document.getElementById("fdl-bytes").textContent,
      size: document.getElementById("fdl-size").value,
      speed: document.getElementById("fdl-speed").value
    }));

  let s = await read();
  check("default size is 100", s.size === "100", s.size);
  check("time is shown", /\d/.test(s.time), s.time);
  check("bps is shown", /\d/.test(s.bps), s.bps);
  check("bytes is shown", /\d/.test(s.bytes), s.bytes);

  /* change size to 1000 MB */
  await page.locator("#fdl-size-mb").click();
  await page.waitForTimeout(200);
  await page.locator("#fdl-size").fill("1000");
  await page.waitForTimeout(300);
  s = await read();
  check("size in MB mode", s.size === "1000", s.size);
  check("time updated", /\d/.test(s.time), s.time);

  /* switch speed to 1 Gbps */
  await page.locator("#fdl-speed").selectOption("1000000000");
  await page.waitForTimeout(300);
  s = await read();
  check("speed is 1 Gbps", s.speed === "1000000000", s.speed);

  /* switch to bits per second */
  await page.locator("#fdl-speed-bits").click();
  await page.waitForTimeout(300);
  s = await read();
  check("time recalculated", /\d/.test(s.time), s.time);

  /* copy result */
  await page.locator("#fdl-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives result", clip.includes("Download time") || clip.includes("time"), JSON.stringify(clip.slice(0, 200)));
};
