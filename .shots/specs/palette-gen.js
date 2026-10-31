/* Dev only: assertions for the Palette Generator tool. */

module.exports = async function (page, check) {
  const text = async (sel) => (await page.locator(sel).innerText()).trim();
  const count = async (sel) => page.locator(sel).count();

  /* --- the seed ------------------------------------------------------- */

  check(
    "the seed is read back as a hex value",
    (await text("#palette-gen-seed-hex")) === "#2F6F4F",
    await text("#palette-gen-seed-hex")
  );

  /* --- harmony sets --------------------------------------------------- */

  const schemeCounts = {
    complementary: 2,
    analogous: 3,
    triadic: 3,
    splitComplementary: 3,
    tetradic: 4,
    monochromatic: 3
  };

  for (const scheme of Object.keys(schemeCounts)) {
    await page.selectOption("#palette-gen-scheme", scheme);
    await page.waitForTimeout(160);
    const swatches = await count("#palette-gen-swatches button");
    const rows = await count("#palette-gen-table tr");
    check(
      scheme + " has " + schemeCounts[scheme] + " swatches",
      swatches === schemeCounts[scheme] && rows === schemeCounts[scheme],
      swatches + " swatches, " + rows + " rows"
    );
  }

  /* Complementary really is the hue 180 degrees away. */
  await page.selectOption("#palette-gen-scheme", "complementary");
  await page.waitForTimeout(160);
  const compHexes = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#palette-gen-table tr")).map(
      (r) => r.children[1].textContent.trim()
    )
  );
  check(
    "the complementary set holds the seed and one other colour",
    compHexes.length === 2 && compHexes[0] === "#2F6F4F",
    compHexes.join(", ")
  );
  const compHue = await page.evaluate(() => {
    const c = window.TCL.parse(document.querySelectorAll("#palette-gen-table tr")[1].children[1].textContent.trim());
    return window.TCL.rgbToHsl(c.r, c.g, c.b).h;
  });
  const seedHue = await page.evaluate(() => {
    const c = window.TCL.parse("#2f6f4f");
    return window.TCL.rgbToHsl(c.r, c.g, c.b).h;
  });
  const hueGap = Math.abs(Math.abs(((compHue - seedHue + 540) % 360) - 180) - 180);
  check(
    "the complementary hue is 180 degrees from the seed",
    hueGap < 2,
    String(hueGap)
  );

  /* --- the tonal scale ------------------------------------------------ */

  await page.locator('#palette-gen-mode [data-mode="scale"]').click();
  await page.waitForTimeout(200);
  const scaleCount = await count("#palette-gen-swatches button");
  check("the scale has ten steps", scaleCount === 10, String(scaleCount));

  const scaleRows = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#palette-gen-table tr")).map((r) => ({
      key: r.children[0].textContent.trim(),
      hex: r.children[1].textContent.trim()
    }))
  );
  check(
    "the scale runs 50 to 900",
    scaleRows.length === 10 &&
      scaleRows[0].key.indexOf("50") > -1 &&
      scaleRows[9].key.indexOf("900") > -1,
    scaleRows.map((r) => r.key).join(",")
  );
  check(
    "step 500 is the seed colour itself",
    scaleRows[5].hex === "#2F6F4F",
    scaleRows[5].hex
  );

  /* Lightness must fall as the steps go darker. */
  const ramp = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#palette-gen-table tr")).map((r) => {
      const c = window.TCL.parse(r.children[1].textContent.trim());
      return window.TCL.luminance(c);
    })
  );
  let monotone = true;
  for (let i = 1; i < ramp.length; i++) {
    if (ramp[i] > ramp[i - 1] + 1e-9) monotone = false;
  }
  check(
    "luminance falls along the ramp",
    monotone,
    ramp.map((n) => n.toFixed(3)).join(" ")
  );

  /* --- contrast columns ------------------------------------------------ */

  const contrastCells = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#palette-gen-table tr")).map((r) => ({
      white: r.children[2].textContent.trim(),
      black: r.children[3].textContent.trim(),
      text: r.children[4].textContent.trim()
    }))
  );
  check(
    "every swatch reports a contrast against white and black",
    contrastCells.every(
      (c) => /\d+\.\d\d:1/.test(c.white) && /\d+\.\d\d:1/.test(c.black)
    ),
    JSON.stringify(contrastCells[0])
  );
  check(
    "every swatch names a readable text colour",
    contrastCells.every((c) => c.text === "white" || c.text === "black"),
    JSON.stringify(contrastCells.map((c) => c.text))
  );
  const bestConsistent = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("#palette-gen-table tr"));
    return rows.every((r) => {
      const c = window.TCL.parse(r.children[1].textContent.trim());
      const want = window.TCL.bestText(c) === "#ffffff" ? "white" : "black";
      return r.children[4].textContent.trim() === want;
    });
  });
  check(
    "the suggested text colour matches the engine",
    bestConsistent,
    "mismatch"
  );

  /* --- exports --------------------------------------------------------- */

  const css = await text("#palette-gen-css");
  check(
    "the CSS export names every step",
    css.indexOf("--palette-50:") > -1 && css.indexOf("--palette-900:") > -1,
    css.slice(0, 120)
  );

  const json = await text("#palette-gen-json");
  let parsed = null;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    parsed = null;
  }
  check("the JSON export parses", parsed !== null, json.slice(0, 120));
  check(
    "the JSON export holds ten steps",
    parsed && Object.keys(parsed).length === 10,
    parsed ? String(Object.keys(parsed).length) : "null"
  );
  check(
    "the JSON export maps 500 to the seed",
    parsed && parsed["500"] === "#2f6f4f",
    parsed ? parsed["500"] : "null"
  );

  const tw = await text("#palette-gen-tailwind");
  check(
    "the Tailwind export is a config snippet",
    tw.indexOf("module.exports") > -1 && tw.indexOf("colors") > -1,
    tw.slice(0, 120)
  );

  /* --- naming ---------------------------------------------------------- */

  await page.locator("#palette-gen-name").fill("brand");
  await page.waitForTimeout(260);
  const css2 = await text("#palette-gen-css");
  check(
    "the name becomes the CSS variable prefix",
    css2.indexOf("--brand-500:") > -1,
    css2.slice(0, 120)
  );

  /* --- copy ------------------------------------------------------------ */

  await page.locator("#palette-gen-copy-css").click();
  await page.waitForTimeout(180);
  const clip = await page
    .evaluate(() => navigator.clipboard.readText())
    .catch(() => "");
  check(
    "the CSS export copies to the clipboard",
    clip.indexOf("--brand-500:") > -1,
    clip.slice(0, 120)
  );

  /* --- bad seed -------------------------------------------------------- */

  await page.locator("#palette-gen-seed-text").fill("not-a-colour");
  await page.waitForTimeout(260);
  const msg = await text("#palette-gen-messages");
  check(
    "a broken seed explains itself",
    /not a colour/i.test(msg),
    msg
  );
  check(
    "a broken seed empties the swatches",
    (await count("#palette-gen-swatches button")) === 0,
    String(await count("#palette-gen-swatches button"))
  );
};
