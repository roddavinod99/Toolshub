/* Dev only: assertions for the Colour Mixer tool. */

module.exports = async function (page, check) {
  const text = async (sel) => (await page.locator(sel).innerText()).trim();
  const count = async (sel) => page.locator(sel).count();

  const setRatio = async (pct) => {
    await page.evaluate((v) => {
      const el = document.getElementById("mix-ratio");
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, pct);
    await page.waitForTimeout(180);
  };

  /* --- the default mix -------------------------------------------------- */

  check(
    "the default mix of the two seeds is the sRGB midpoint",
    (await text("#mix-out-hex")) === "#9A8174",
    await text("#mix-out-hex")
  );
  check(
    "the ratio label reads 50 percent B",
    (await text("#mix-ratio-val")).indexOf("50% B") === 0,
    await text("#mix-ratio-val")
  );

  /* --- the three blend spaces give different answers --------------------- */

  const srgbMix = await text("#mix-out-hex");
  await page.locator('#mix-mode [data-mode="linear"]').click();
  await page.waitForTimeout(220);
  const linearMix = await text("#mix-out-hex");
  check(
    "blending in linear light is not the same as blending in sRGB",
    linearMix !== srgbMix,
    srgbMix + " vs " + linearMix
  );

  await page.locator('#mix-mode [data-mode="oklab"]').click();
  await page.waitForTimeout(220);
  const oklabMix = await text("#mix-out-hex");
  check(
    "blending in OKLab is not the same as blending in sRGB",
    oklabMix !== srgbMix,
    srgbMix + " vs " + oklabMix
  );

  await page.locator('#mix-mode [data-mode="srgb"]').click();
  await page.waitForTimeout(220);

  /* --- the distances ------------------------------------------------------ */

  const dAB = parseFloat(await text("#mix-delta"));
  check(
    "the distance between the two inputs is reported",
    dAB > 20 && dAB < 120,
    String(dAB)
  );

  await setRatio(0);
  check(
    "at 0 percent the mix is colour A",
    (await text("#mix-out-hex")) === "#F77F00",
    await text("#mix-out-hex")
  );
  check(
    "at 0 percent the distance to A is zero",
    parseFloat(await text("#mix-dist-a")) < 0.01,
    await text("#mix-dist-a")
  );
  check(
    "at 0 percent the distance to B is the full distance",
    Math.abs(parseFloat(await text("#mix-dist-b")) - dAB) < 0.05,
    await text("#mix-dist-b") + " vs " + dAB
  );

  await setRatio(100);
  check(
    "at 100 percent the mix is colour B",
    (await text("#mix-out-hex")) === "#3D82E8",
    await text("#mix-out-hex")
  );
  check(
    "at 100 percent the distance to B is zero",
    parseFloat(await text("#mix-dist-b")) < 0.01,
    await text("#mix-dist-b")
  );
  check(
    "at 100 percent the distance to A is the full distance",
    Math.abs(parseFloat(await text("#mix-dist-a")) - dAB) < 0.05,
    await text("#mix-dist-a") + " vs " + dAB
  );

  await setRatio(50);

  /* --- contrast ------------------------------------------------------------ */

  const contrast = await page.evaluate(() => {
    const c = window.TCL.parse(
      document.getElementById("mix-out-hex").textContent.trim()
    );
    return {
      white: window.TCL.contrast(c, { r: 255, g: 255, b: 255, a: 1 }),
      black: window.TCL.contrast(c, { r: 0, g: 0, b: 0, a: 1 })
    };
  });
  check(
    "the contrast on white matches the engine",
    (await text("#mix-white")) === contrast.white.toFixed(2) + ":1",
    (await text("#mix-white")) + " vs " + contrast.white.toFixed(2)
  );
  check(
    "the contrast on black matches the engine",
    (await text("#mix-black")) === contrast.black.toFixed(2) + ":1",
    (await text("#mix-black")) + " vs " + contrast.black.toFixed(2)
  );

  /* --- the ramp ------------------------------------------------------------ */

  check(
    "the ramp has eleven steps",
    (await count("#mix-strip button")) === 11,
    String(await count("#mix-strip button"))
  );
  const ramp = await page.evaluate(() =>
    document
      .getElementById("mix-strip")
      .getAttribute("data-values")
      .split(",")
  );
  check(
    "the ramp starts at colour A",
    ramp[0] === "#f77f00",
    ramp[0]
  );
  check(
    "the ramp ends at colour B",
    ramp[10] === "#3d82e8",
    ramp[10]
  );
  check(
    "the ramp is in the middle at 50 percent",
    ramp[5] === "#9a8174",
    ramp[5]
  );

  /* Clicking a step moves the ratio. */
  await page.locator('#mix-strip button[data-pct="20"]').click();
  await page.waitForTimeout(200);
  check(
    "clicking a ramp step moves the ratio",
    (await text("#mix-ratio-val")).indexOf("20% B") === 0,
    await text("#mix-ratio-val")
  );
  check(
    "the mix follows the ramp step",
    (await text("#mix-out-hex")) === ramp[2].toUpperCase(),
    (await text("#mix-out-hex")) + " vs " + ramp[2]
  );

  /* --- the notations -------------------------------------------------------- */

  check(
    "every notation is listed",
    (await count("#mix-notations .out-line")) === 9,
    String(await count("#mix-notations .out-line"))
  );
  const notationText = await text("#mix-notations");
  check(
    "the notations cover hex, rgb, hsl, oklch and lab",
    /HEX/.test(notationText) &&
      /RGB/.test(notationText) &&
      /HSL/.test(notationText) &&
      /OKLCH/.test(notationText) &&
      /Lab/.test(notationText),
    notationText.slice(0, 160)
  );

  await page.locator("#mix-notations .copy").first().click();
  await page.waitForTimeout(180);
  const clip = await page
    .evaluate(() => navigator.clipboard.readText())
    .catch(() => "");
  check(
    "a notation copies to the clipboard",
    /^#[0-9a-f]{6}$/.test(clip),
    clip
  );

  /* --- swap ------------------------------------------------------------------ */

  await page.locator("#mix-swap").click();
  await page.waitForTimeout(220);
  check(
    "swap exchanges the two colours",
    (await page.locator("#mix-a-text").inputValue()) === "#3d82e8" &&
      (await page.locator("#mix-b-text").inputValue()) === "#f77f00",
    (await page.locator("#mix-a-text").inputValue())
  );

  /* --- bad input --------------------------------------------------------------- */

  await page.locator("#mix-a-text").fill("nonsense");
  await page.waitForTimeout(260);
  check(
    "a broken colour blanks the result",
    (await text("#mix-out-hex")) === "—",
    await text("#mix-out-hex")
  );
  check(
    "a broken colour explains itself",
    /not a colour/i.test(await text("#mix-messages")),
    await text("#mix-messages")
  );
};
