/* Dev only: assertions for the Tints & Shades tool. */

module.exports = async function (page, check) {
  const text = async (sel) => (await page.locator(sel).innerText()).trim();
  const count = async (sel) => page.locator(sel).count();

  /* An independent copy of the WCAG relative luminance formula. */
  const lum = (r, g, b) => {
    const f = (v) => {
      v = v / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };

  /* --- the default ladder ---------------------------------------------- */

  check(
    "seven steps to start",
    (await count("#tints-ladder > div")) === 7,
    String(await count("#tints-ladder > div"))
  );
  check(
    "the table lists every step",
    (await count("#tints-table tr")) === 7,
    String(await count("#tints-table tr"))
  );

  const ladder = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#tints-table tr")).map((r) => ({
      key: r.children[0].textContent.trim(),
      hex: r.children[1].textContent.trim(),
      white: r.children[2].textContent.trim(),
      black: r.children[3].textContent.trim(),
      text: r.children[4].textContent.trim()
    }))
  );
  check(
    "the base colour is numbered 500",
    /500/.test(ladder[3].key),
    ladder.map((r) => r.key).join(",")
  );
  check(
    "the base colour keeps its hex",
    ladder[3].hex === "#2F6F4F",
    ladder[3].hex
  );

  /* Luminance must fall from the lightest step to the darkest. */
  const lums = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#tints-table tr")).map((r) => {
      const c = window.TCL.parse(r.children[1].textContent.trim());
      return window.TCL.luminance(c);
    })
  );
  let monotone = true;
  for (let i = 1; i < lums.length; i++) {
    if (lums[i] > lums[i - 1] + 1e-9) monotone = false;
  }
  check("the ladder runs from light to dark", monotone, lums.join(" "));

  /* --- the contrast columns --------------------------------------------- */

  const first = ladder[0];
  const c = await page.evaluate(() =>
    window.TCL.parse(
      document.querySelectorAll("#tints-table tr")[0].children[1].textContent.trim()
    )
  );
  const lw = lum(c.r, c.g, c.b);
  const cw = (1.05 / (lw + 0.05)).toFixed(2);
  const cb = ((lw + 0.05) / 0.05).toFixed(2);
  check(
    "the lightest step reports the right contrast on white",
    first.white === cw + ":1",
    first.white + " vs " + cw + ":1"
  );
  check(
    "the lightest step reports the right contrast on black",
    first.black === cb + ":1",
    first.black + " vs " + cb + ":1"
  );

  const textOk = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#tints-table tr")).every((r) => {
      const col = window.TCL.parse(r.children[1].textContent.trim());
      const want = window.TCL.bestText(col) === "#ffffff" ? "white" : "black";
      return r.children[4].textContent.trim() === want;
    })
  );
  check("every step names the readable text colour", textOk, "mismatch");

  /* --- direction --------------------------------------------------------- */

  await page.locator('#tints-direction [data-dir="tints"]').click();
  await page.waitForTimeout(220);
  const tintLums = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#tints-table tr")).map((r) => {
      const c = window.TCL.parse(r.children[1].textContent.trim());
      return window.TCL.luminance(c);
    })
  );
  const seedLum = tintLums[6];
  check(
    "tints only produces colours at least as light as the base",
    tintLums.slice(0, 6).every((v) => v >= seedLum - 1e-9),
    tintLums.join(" ")
  );
  check(
    "the base is still numbered 500",
    /500/.test(
      await page.evaluate(
        () => document.querySelectorAll("#tints-table tr")[6].children[0].textContent
      )
    ),
    "not 500"
  );

  await page.locator('#tints-direction [data-dir="shades"]').click();
  await page.waitForTimeout(220);
  const shadeLums = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#tints-table tr")).map((r) => {
      const c = window.TCL.parse(r.children[1].textContent.trim());
      return window.TCL.luminance(c);
    })
  );
  check(
    "shades only produces colours at most as light as the base",
    shadeLums.slice(1).every((v) => v <= shadeLums[0] + 1e-9),
    shadeLums.join(" ")
  );

  await page.locator('#tints-direction [data-dir="both"]').click();
  await page.waitForTimeout(220);

  /* --- step count -------------------------------------------------------- */

  await page.locator("#tints-steps").fill("5");
  await page.waitForTimeout(240);
  check(
    "the step count drives the ladder",
    (await count("#tints-ladder > div")) === 5,
    String(await count("#tints-ladder > div"))
  );

  await page.locator("#tints-steps").fill("99");
  await page.waitForTimeout(240);
  check(
    "an absurd step count is clamped",
    (await count("#tints-ladder > div")) === 15,
    String(await count("#tints-ladder > div"))
  );

  await page.locator("#tints-steps").fill("7");
  await page.waitForTimeout(240);

  /* --- spacing ------------------------------------------------------------ */

  /* In sRGB mode the red channel moves the same distance at every step. */
  await page.locator('#tints-spacing [data-space="srgb"]').click();
  await page.waitForTimeout(240);
  await page.locator('#tints-direction [data-dir="tints"]').click();
  await page.waitForTimeout(240);
  const chan = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#tints-table tr")).map((r) => {
      const c = window.TCL.parse(r.children[1].textContent.trim());
      return c.r;
    })
  );
  const gaps = [];
  for (let i = 1; i < chan.length; i++) gaps.push(Math.abs(chan[i] - chan[i - 1]));
  const spread = Math.max.apply(null, gaps) - Math.min.apply(null, gaps);
  check(
    "sRGB spacing moves the channels by an equal amount",
    spread <= 1.5,
    chan.join(",") + " gaps " + gaps.join(",")
  );

  /* In OKLCH mode the perceptual lightness steps are even. */
  await page.locator('#tints-spacing [data-space="oklch"]').click();
  await page.waitForTimeout(240);
  const oklchL = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#tints-table tr")).map((r) => {
      const c = window.TCL.parse(r.children[1].textContent.trim());
      return window.TCL.rgbToOklch(c.r, c.g, c.b).L;
    })
  );
  const stepGaps = [];
  for (let i = 1; i < oklchL.length; i++) stepGaps.push(oklchL[i - 1] - oklchL[i]);
  const mean = stepGaps.reduce((a, b) => a + b, 0) / stepGaps.length;
  check(
    "OKLCH spacing moves the lightness by an equal amount",
    stepGaps.every((g) => Math.abs(g - mean) < 0.02),
    stepGaps.map((g) => g.toFixed(3)).join(",")
  );

  await page.locator('#tints-direction [data-dir="both"]').click();
  await page.waitForTimeout(240);

  /* --- exports ------------------------------------------------------------- */

  const css = await text("#tints-css");
  check(
    "the CSS export uses the name and the step keys",
    css.indexOf("--brand-500:") > -1 &&
      (css.match(/--brand-/g) || []).length === 7,
    css.slice(0, 140)
  );

  const json = await text("#tints-json");
  let parsed = null;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    parsed = null;
  }
  check("the JSON export parses to an array", Array.isArray(parsed), json.slice(0, 80));
  check(
    "the JSON export holds one hex per step",
    parsed && parsed.length === 7 && /^#[0-9a-f]{6}$/.test(parsed[0]),
    parsed ? parsed.length + " " + parsed[0] : "null"
  );

  const scss = await text("#tints-scss");
  check(
    "the SCSS export is a map",
    scss.indexOf("$brand: (") > -1 && scss.indexOf("500: #") > -1,
    scss.slice(0, 140)
  );

  await page.locator("#tints-name").fill("accent");
  await page.waitForTimeout(260);
  check(
    "the name becomes the token prefix",
    (await text("#tints-css")).indexOf("--accent-500:") > -1,
    (await text("#tints-css")).slice(0, 140)
  );
  check(
    "the name becomes the SCSS variable",
    (await text("#tints-scss")).indexOf("$accent: (") > -1,
    (await text("#tints-scss")).slice(0, 80)
  );

  await page.locator("#tints-copy-css").click();
  await page.waitForTimeout(180);
  const clip = await page
    .evaluate(() => navigator.clipboard.readText())
    .catch(() => "");
  check(
    "the CSS export copies to the clipboard",
    clip.indexOf("--accent-500:") > -1,
    clip.slice(0, 120)
  );

  /* --- bad colour ----------------------------------------------------------- */

  await page.locator("#tints-seed-text").fill("not-a-colour");
  await page.waitForTimeout(260);
  check(
    "a broken colour empties the ladder",
    (await count("#tints-ladder > div")) === 0,
    String(await count("#tints-ladder > div"))
  );
  check(
    "a broken colour explains itself",
    /not one I can read/i.test(await text("#tints-messages")),
    await text("#tints-messages")
  );
};
