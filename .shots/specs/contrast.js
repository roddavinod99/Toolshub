/* Dev only: assertions for the WCAG Contrast Checker tool. */

module.exports = async function (page, check) {
  const setColours = async (fg, bg) => {
    await page.locator("#contrast-fg-text").fill(fg);
    await page.locator("#contrast-bg-text").fill(bg);
    await page.waitForTimeout(260);
  };

  const text = async (sel) => (await page.locator(sel).innerText()).trim();

  /* --- the two reference ratios -------------------------------------- */

  await setColours("#000000", "#ffffff");
  check(
    "black on white is exactly 21:1",
    (await text("#contrast-ratio")) === "21.00:1",
    await text("#contrast-ratio")
  );

  await setColours("#767676", "#ffffff");
  check(
    "#767676 on white is 4.54:1",
    (await text("#contrast-ratio")) === "4.54:1",
    await text("#contrast-ratio")
  );

  /* --- grades --------------------------------------------------------- */

  await setColours("#767676", "#ffffff");
  const gradeRows = await page.locator("#contrast-grades tr").allInnerTexts();
  check("five WCAG grade rows", gradeRows.length === 5, String(gradeRows.length));
  check(
    "#767676 on white passes AA normal text",
    gradeRows[0].indexOf("PASS") > -1,
    gradeRows[0]
  );
  check(
    "#767676 on white fails AAA normal text",
    gradeRows[1].indexOf("FAIL") > -1,
    gradeRows[1]
  );
  check(
    "#767676 on white passes large text",
    gradeRows[2].indexOf("PASS") > -1,
    gradeRows[2]
  );
  check(
    "interface part row is 3:1",
    gradeRows[4].indexOf("3.0:1") > -1,
    gradeRows[4]
  );

  await setColours("#000000", "#ffffff");
  const allRows = await page.locator("#contrast-grades tr").allInnerTexts();
  check(
    "black on white passes every grade",
    allRows.every((r) => r.indexOf("PASS") > -1),
    allRows.join(" | ")
  );

  /* --- luminance ------------------------------------------------------ */

  const fgLum = await text("#contrast-fg-lum");
  const bgLum = await text("#contrast-bg-lum");
  check("black foreground luminance is 0.0000", fgLum === "0.0000", fgLum);
  check("white background luminance is 1.0000", bgLum === "1.0000", bgLum);

  await setColours("#767676", "#ffffff");
  const lum = parseFloat(await text("#contrast-fg-lum"));
  check(
    "#767676 luminance is about 0.1812",
    Math.abs(lum - 0.1812) < 0.0005,
    String(lum)
  );

  /* --- APCA ----------------------------------------------------------- */

  await setColours("#000000", "#ffffff");
  const apca = await text("#contrast-apca");
  check(
    "APCA Lc for black on white is -107.9",
    apca === "-107.9",
    apca
  );

  await setColours("#ffffff", "#000000");
  const apcaRev = await text("#contrast-apca");
  check(
    "APCA Lc flips sign for white on black",
    apcaRev === "106.0",
    apcaRev
  );

  /* --- preview -------------------------------------------------------- */

  await setColours("#1a1a1a", "#ffffff");
  const preview = await page.evaluate(() => {
    const p = document.getElementById("contrast-preview");
    const s = getComputedStyle(p);
    return {
      bg: s.backgroundColor,
      fg: s.color,
      size: getComputedStyle(document.getElementById("contrast-p-large")).fontSize
    };
  });
  check(
    "preview paints the background colour",
    preview.bg === "rgb(255, 255, 255)",
    preview.bg
  );
  check(
    "preview paints the foreground colour",
    preview.fg === "rgb(26, 26, 26)",
    preview.fg
  );
  check("large preview is 24px", preview.size === "24px", preview.size);

  /* --- nearest passing colour ----------------------------------------- */

  await setColours("#949494", "#ffffff");
  await page.selectOption("#contrast-target", "4.5");
  await page.waitForTimeout(200);
  const fixRatio = parseFloat(await text("#contrast-fix-ratio"));
  const fixHex = await text("#contrast-fix-hex");
  check(
    "suggested colour reaches 4.5:1 on #949494",
    fixRatio >= 4.5,
    fixRatio + " " + fixHex
  );
  check(
    "suggested colour is a hex value",
    /^#[0-9A-F]{6}$/.test(fixHex),
    fixHex
  );

  const fixDe = await text("#contrast-fix-de");
  check(
    "perceptual shift is reported as delta E",
    /ΔE00/.test(fixDe),
    fixDe
  );

  /* Applying the suggestion must change the foreground. */
  await page.locator("#contrast-fix-use").click();
  await page.waitForTimeout(220);
  const applied = await page.locator("#contrast-fg-text").inputValue();
  check(
    "using the suggestion rewrites the foreground field",
    applied.toUpperCase() === fixHex.toUpperCase(),
    applied + " vs " + fixHex
  );
  const appliedRatio = parseFloat(await text("#contrast-ratio"));
  check(
    "applied foreground now passes 4.5:1",
    appliedRatio >= 4.5,
    String(appliedRatio)
  );

  /* Copy the suggestion. */
  await setColours("#949494", "#ffffff");
  await page.waitForTimeout(200);
  await page.locator("#contrast-fix-copy").click();
  await page.waitForTimeout(160);
  const clip = await page
    .evaluate(() => navigator.clipboard.readText())
    .catch(() => "");
  check(
    "copy button copies the suggested hex",
    /^#[0-9a-f]{6}$/.test(clip),
    clip
  );

  /* --- swapping ------------------------------------------------------- */

  await setColours("#123456", "#abcdef");
  await page.locator("#contrast-swap").click();
  await page.waitForTimeout(220);
  check(
    "swap exchanges foreground and background",
    (await page.locator("#contrast-fg-text").inputValue()) === "#abcdef" &&
      (await page.locator("#contrast-bg-text").inputValue()) === "#123456",
    (await page.locator("#contrast-fg-text").inputValue()) +
      " / " +
      (await page.locator("#contrast-bg-text").inputValue())
  );

  /* --- a target nothing can reach ---------------------------------------- */

  await setColours("#000000", "#767676");
  await page.selectOption("#contrast-target", "7");
  await page.waitForTimeout(240);
  const fixLabel = await text("#contrast-fix-label");
  const fixNote = await text("#contrast-fix-note");
  check(
    "a target nothing can reach is reported plainly",
    /no colour on this hue/i.test(fixLabel),
    fixLabel
  );
  check(
    "the note says the background has to change",
    /background/i.test(fixNote),
    fixNote.slice(0, 120)
  );

  /* --- adjusting the background instead ---------------------------------- */

  await setColours("#949494", "#ffffff");
  await page.selectOption("#contrast-target", "4.5");
  await page.selectOption("#contrast-adjust", "background");
  await page.waitForTimeout(260);
  check(
    "the suggestion can be aimed at the background",
    /new background/i.test(await text("#contrast-fix-label")),
    await text("#contrast-fix-label")
  );

  await page.selectOption("#contrast-adjust", "foreground");
  await page.waitForTimeout(220);

  /* --- bad input ------------------------------------------------------ */

  await setColours("not-a-colour", "#ffffff");
  check(
    "a broken foreground blanks the ratio",
    (await text("#contrast-ratio")) === "—",
    await text("#contrast-ratio")
  );
  const msg = await text("#contrast-messages");
  check(
    "a broken foreground explains itself",
    /not a colour/i.test(msg),
    msg
  );
};
