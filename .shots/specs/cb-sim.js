/* Dev only: assertions for the Colour Blindness Simulator tool. */

module.exports = async function (page, check) {
  const text = async (sel) => (await page.locator(sel).innerText()).trim();
  const count = async (sel) => page.locator(sel).count();

  /* --- the panels ------------------------------------------------------ */

  const labels = await page.locator("#cb-sim-panels > div").allInnerTexts();
  check("five vision panels are shown", labels.length === 5, String(labels.length));
  check(
    "the panels are named for the four dichromacies",
    /Protanopia/.test(labels.join("|")) &&
      /Deuteranopia/.test(labels.join("|")) &&
      /Tritanopia/.test(labels.join("|")) &&
      /Achromatopsia/.test(labels.join("|")) &&
      /Normal vision/.test(labels.join("|")),
    labels.join(" | ")
  );

  /* --- the matrices really change the colours -------------------------- */

  const normalHtml = await page.locator("#cb-sim-panel-normal").innerHTML();
  const protanHtml = await page.locator("#cb-sim-panel-protanopia").innerHTML();
  const achromaHtml = await page.locator("#cb-sim-panel-achromatopsia").innerHTML();
  check(
    "the normal panel keeps the seed colour",
    normalHtml.indexOf("#f77f00") > -1,
    normalHtml.slice(0, 120)
  );
  check(
    "protanopia changes the seed colour",
    protanHtml.indexOf("#f77f00") === -1,
    protanHtml.slice(0, 120)
  );
  check(
    "achromatopsia makes the bars grey",
    achromaHtml.indexOf("#f77f00") === -1,
    achromaHtml.slice(0, 120)
  );

  /* The engine's own numbers, read back from the page. */
  const engine = await page.evaluate(() => {
    const red = { r: 255, g: 0, b: 0, a: 1 };
    const green = { r: 0, g: 255, b: 0, a: 1 };
    return {
      protanRed: window.TCL.hex(window.TCL.cvd(red, "protanopia")),
      deutGreen: window.TCL.hex(window.TCL.cvd(green, "deuteranopia")),
      deutRed: window.TCL.hex(window.TCL.cvd(red, "deuteranopia")),
      protanGreen: window.TCL.hex(window.TCL.cvd(green, "protanopia"))
    };
  });
  check(
    "protanopia turns red into a dark yellow",
    engine.protanRed === "#2b2b00",
    engine.protanRed
  );
  check(
    "deuteranopia turns green into a dull yellow",
    engine.deutGreen === "#abab07",
    engine.deutGreen
  );
  const collapse = await page.evaluate(() => {
    const red = { r: 255, g: 0, b: 0, a: 1 };
    const green = { r: 0, g: 255, b: 0, a: 1 };
    return {
      normal: window.TCL.deltaE(red, green),
      protan: window.TCL.deltaE(
        window.TCL.cvd(red, "protanopia"),
        window.TCL.cvd(green, "protanopia")
      )
    };
  });
  check(
    "red and green collapse under protanopia",
    collapse.normal > 60 && collapse.protan < collapse.normal * 0.9,
    collapse.normal.toFixed(1) + " -> " + collapse.protan.toFixed(1)
  );

  /* --- the tables ------------------------------------------------------ */

  check(
    "the colour table lists every palette colour",
    (await count("#cb-sim-colors tr")) === 6,
    String(await count("#cb-sim-colors tr"))
  );
  check(
    "the pair table lists every combination of six colours",
    (await count("#cb-sim-pairs tr")) === 15,
    String(await count("#cb-sim-pairs tr"))
  );

  /* --- editing the palette --------------------------------------------- */

  /* A yellow and a green that are 31 apart to normal vision but land on
     top of each other under protanopia. */
  await page.locator("#cb-sim-c0").fill("#e6c319");
  await page.waitForTimeout(180);
  await page.locator("#cb-sim-c1").fill("#3ce619");
  await page.waitForTimeout(240);

  const pairRow = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("#cb-sim-pairs tr"));
    const row = rows.find((r) => /E6C319/i.test(r.children[0].textContent));
    return row
      ? {
          text: row.textContent,
          normal: parseFloat(row.children[1].textContent),
          protan: parseFloat(row.children[2].textContent),
          verdict: row.children[6].textContent.trim()
        }
      : null;
  });
  check("the confusable pair is in the table", pairRow !== null, "no row found");
  check(
    "the pair is well apart to normal vision",
    pairRow && pairRow.normal > 25,
    pairRow ? String(pairRow.normal) : "none"
  );
  check(
    "the pair collapses under protanopia",
    pairRow && pairRow.protan < 2,
    pairRow ? String(pairRow.protan) : "none"
  );
  check(
    "the collapsing pair is flagged",
    pairRow && /same under/i.test(pairRow.verdict) && /protan/.test(pairRow.verdict),
    pairRow ? pairRow.verdict : "none"
  );

  /* --- the threshold changes what is flagged ---------------------------- */

  await page.locator("#cb-sim-threshold").fill("60");
  await page.waitForTimeout(260);
  const loose = await page.evaluate(
    () => document.querySelectorAll("#cb-sim-pairs tr .bad").length
  );
  await page.locator("#cb-sim-threshold").fill("0.5");
  await page.waitForTimeout(260);
  const tight = await page.evaluate(
    () => document.querySelectorAll("#cb-sim-pairs tr .bad").length
  );
  check(
    "a wider threshold flags more pairs",
    loose > tight,
    loose + " vs " + tight
  );

  /* --- reset ------------------------------------------------------------ */

  await page.locator("#cb-sim-reset").click();
  await page.waitForTimeout(220);
  const afterReset = await page.evaluate(
    () => document.querySelector("#cb-sim-c0").value
  );
  check(
    "reset puts the sample palette back",
    afterReset === "#f77f00",
    afterReset
  );

  /* --- copy -------------------------------------------------------------- */

  await page.locator("#cb-sim-copy-palette").click();
  await page.waitForTimeout(180);
  const clip = await page
    .evaluate(() => navigator.clipboard.readText())
    .catch(() => "");
  check(
    "the palette copies as a list of hex values",
    /^#[0-9a-f]{6}(, #[0-9a-f]{6})+$/.test(clip),
    clip
  );

  await page.locator("#cb-sim-copy-report").click();
  await page.waitForTimeout(180);
  const report = await page
    .evaluate(() => navigator.clipboard.readText())
    .catch(() => "");
  check(
    "the report copies as a tab separated table",
    report.indexOf("pair\tnormal") === 0 && report.split("\n").length === 16,
    report.slice(0, 120)
  );

  /* --- the image path ---------------------------------------------------- */

  await page.locator('#cb-sim-source [data-source="image"]').click();
  await page.waitForTimeout(200);

  /* Build a two colour PNG in the page, then hand it to the file input. */
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 8;
    c.height = 8;
    const x = c.getContext("2d");
    x.fillStyle = "#ff0000";
    x.fillRect(0, 0, 4, 8);
    x.fillStyle = "#00ff00";
    x.fillRect(4, 0, 4, 8);
    return c.toDataURL("image/png");
  });
  const buf = Buffer.from(dataUrl.split(",")[1], "base64");
  await page.locator("#cb-sim-file").setInputFiles({
    name: "blocks.png",
    mimeType: "image/png",
    buffer: buf
  });
  await page.waitForTimeout(900);

  check(
    "the file name is shown once the image loads",
    (await text("#cb-sim-filename")) === "blocks.png",
    await text("#cb-sim-filename")
  );
  check(
    "each panel draws the image on a canvas",
    (await count("#cb-sim-panel-normal canvas")) === 1 &&
      (await count("#cb-sim-panel-protanopia canvas")) === 1,
    String(await count("#cb-sim-panel-normal canvas"))
  );
  check(
    "the dominant colours are pulled out of the image",
    (await count("#cb-sim-colors tr")) === 2,
    String(await count("#cb-sim-colors tr"))
  );
  check(
    "the image colours are tested against each other",
    (await count("#cb-sim-pairs tr")) === 1,
    String(await count("#cb-sim-pairs tr"))
  );

  await page.locator('#cb-sim-source [data-source="card"]').click();
  await page.waitForTimeout(220);

  /* --- the honest note --------------------------------------------------- */

  const msg = await text("#cb-sim-messages");
  check(
    "the page says the matrices are an approximation",
    /approximation/i.test(msg),
    msg.slice(0, 160)
  );
};
