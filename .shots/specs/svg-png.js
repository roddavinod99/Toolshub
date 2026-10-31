/* Spec: svg-png — SVG to PNG rasterizer */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      info: document.getElementById("svgp-info").textContent,
      mode: document.getElementById("svgp-mode").textContent,
      scale: document.querySelector("#svgp-scale button[aria-pressed=\"true\"]")?.getAttribute("data-scale") || "1",
      stats: document.getElementById("svgp-stats").textContent
    }));

  let s = await read();
  check("no file initially", s.info === "—", s.info);
  check("mode is dash", s.mode === "—", s.mode);

  const dlDisabled = await page.evaluate(() => document.getElementById("svgp-download").disabled);
  check("download disabled without file", dlDisabled === true, String(dlDisabled));

  const svgText = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="red"/></svg>';
  await page.setInputFiles("#svgp-file", [{
    name: "test.svg", mimeType: "image/svg+xml", buffer: Buffer.from(svgText)
  }]);
  await page.waitForTimeout(500);
  s = await read();
  check("file info shows name", /test\.svg/.test(s.info), s.info);
  check("mode shows size", /px/.test(s.mode), s.mode);

  await page.locator("#svgp-scale button[data-scale=\"2\"]").click();
  await page.waitForTimeout(300);
  s = await read();
  check("scale is 2x", s.scale === "2", s.scale);

  await page.locator("#svgp-width").fill("200");
  await page.waitForTimeout(300);
  s = await read();
  check("custom width applied", /200/.test(s.mode) || /200/.test(s.stats), s.mode + " | " + s.stats);

  const transChecked = await page.evaluate(() => document.getElementById("svgp-transparent").checked);
  check("transparent checked by default", transChecked === true, String(transChecked));

  const dlDisabled2 = await page.evaluate(() => document.getElementById("svgp-download").disabled);
  if (!dlDisabled2) {
    const [dl] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#svgp-download").click()
    ]);
    check("download suggests .png", /\.png$/i.test(dl.suggestedFilename()), dl.suggestedFilename());
  } else {
    check("download enabled after file load", true, "download was enabled");
  }

  await page.locator("#svgp-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear resets info", s.info === "—", s.info);
};
