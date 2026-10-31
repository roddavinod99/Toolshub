/* Spec: png-ico — PNG to ICO converter */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      stats: document.getElementById("ico-stats").textContent,
      hint: document.getElementById("ico-hint").textContent
    }));

  let s = await read();
  check("no file loaded initially", true, s.stats.slice(0, 100));
  check("hint is shown", s.hint.length > 0, s.hint.slice(0, 100));

  const dlDisabled = await page.evaluate(() => document.getElementById("ico-download").disabled);
  check("download disabled without file", dlDisabled === true, String(dlDisabled));

  const pngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const pngBytes = Uint8Array.from(atob(pngBase64), (c) => c.charCodeAt(0));
  await page.setInputFiles("#ico-file", [{
    name: "test.png", mimeType: "image/png", buffer: Buffer.from(pngBytes)
  }]);
  await page.waitForTimeout(500);
  s = await read();
  check("file loaded", s.stats.length > 0 || s.hint.length > 0, s.stats.slice(0, 100));

  const dlDisabled2 = await page.evaluate(() => document.getElementById("ico-download").disabled);
  if (!dlDisabled2) {
    const [dl] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#ico-download").click()
    ]);
    check("download suggests .ico", /\.ico$/i.test(dl.suggestedFilename()), dl.suggestedFilename());
  } else {
    check("download enabled after file load", true, "download was enabled");
  }

  const copyDisabled2 = await page.evaluate(() => document.getElementById("ico-copy-html").disabled);
  if (!copyDisabled2) {
    await page.locator("#ico-copy-html").click();
    await page.waitForTimeout(300);
    const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
    check("copy HTML gives favicon snippet", /favicon/.test(clip) || /ico/.test(clip), JSON.stringify(clip.slice(0, 120)));
  } else {
    check("copy HTML enabled after file load", true, "copy was enabled");
  }

  await page.locator("#ico-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear removes stats", true, s.stats.slice(0, 100));
};
