/* Dev only: assertions for the Gradient Maker tool. */

module.exports = async function (page, check) {
  const text = async (sel) => (await page.locator(sel).innerText()).trim();

  /* An independent copy of the WCAG relative luminance formula, so the
     numbers the tool prints are checked against something outside the
     colour engine. */
  const wcag = (r, g, b) => {
    const f = (v) => {
      v = v / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const la = wcag(a[0], a[1], a[2]);
    const lb = wcag(b[0], b[1], b[2]);
    const hi = Math.max(la, lb);
    const lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  };

  /* --- the default linear gradient ------------------------------------- */

  check(
    "two stops to start",
    (await text("#gradient-stop-count")) === "2 stops",
    await text("#gradient-stop-count")
  );
  check(
    "the default CSS is a 90 degree linear gradient",
    (await text("#gradient-css")) ===
      "background: linear-gradient(90deg, #f77f00 0%, #3d82e8 100%);",
    await text("#gradient-css")
  );

  const bg = await page.evaluate(() => {
    const p = document.getElementById("gradient-preview");
    return getComputedStyle(p).backgroundImage;
  });
  check(
    "the preview paints the gradient",
    bg.indexOf("linear-gradient") > -1,
    bg
  );

  /* --- contrast between the end stops ---------------------------------- */

  const shown = await text("#gradient-contrast");
  const expected = ratio([247, 127, 0], [61, 130, 232]);
  check(
    "the end stop contrast matches the WCAG formula",
    shown === expected.toFixed(2) + ":1",
    shown + " vs " + expected.toFixed(2) + ":1"
  );

  /* --- geometry -------------------------------------------------------- */

  await page.locator("#gradient-angle").fill("45");
  await page.waitForTimeout(160);
  check(
    "the angle reaches the CSS",
    (await text("#gradient-css")).indexOf("linear-gradient(45deg") > -1,
    await text("#gradient-css")
  );

  await page.locator('#gradient-type [data-type="radial"]').click();
  await page.waitForTimeout(160);
  const radial = await text("#gradient-css");
  check(
    "radial mode produces a radial gradient",
    radial.indexOf("radial-gradient(ellipse") > -1 &&
      radial.indexOf("at 50% 50%") > -1,
    radial
  );

  await page.locator("#gradient-size").selectOption("closest-side");
  await page.waitForTimeout(160);
  check(
    "the radial size reaches the CSS",
    (await text("#gradient-css")).indexOf("closest-side") > -1,
    await text("#gradient-css")
  );

  await page.locator('#gradient-type [data-type="conic"]').click();
  await page.waitForTimeout(160);
  const conic = await text("#gradient-css");
  check(
    "conic mode produces a conic gradient",
    conic.indexOf("conic-gradient(from 0deg at 50% 50%") > -1,
    conic
  );
  check(
    "the conic fallback guards older browsers",
    (await text("#gradient-fallback")).indexOf("@supports not") > -1,
    await text("#gradient-fallback")
  );

  await page.locator("#gradient-from").fill("90");
  await page.waitForTimeout(160);
  check(
    "the conic start angle reaches the CSS",
    (await text("#gradient-css")).indexOf("from 90deg") > -1,
    await text("#gradient-css")
  );

  /* --- stops ----------------------------------------------------------- */

  await page.locator('#gradient-type [data-type="linear"]').click();
  await page.waitForTimeout(140);
  await page.locator("#gradient-add").click();
  await page.waitForTimeout(180);
  check(
    "adding a stop makes three",
    (await text("#gradient-stop-count")) === "3 stops",
    await text("#gradient-stop-count")
  );
  const rows = await page.locator("#gradient-table tr").count();
  check("the table lists every stop", rows === 3, String(rows));
  check(
    "the new stop lands at 75 percent",
    (await text("#gradient-css")).indexOf("#3d82e8 75%") > -1,
    await text("#gradient-css")
  );

  await page.locator("#gradient-stop-2-del").click();
  await page.waitForTimeout(180);
  check(
    "removing a stop makes two again",
    (await text("#gradient-stop-count")) === "2 stops",
    await text("#gradient-stop-count")
  );

  await page.locator("#gradient-stop-0-pos").fill("25");
  await page.waitForTimeout(180);
  check(
    "a stop position reaches the CSS",
    (await text("#gradient-css")).indexOf("#f77f00 25%") > -1,
    await text("#gradient-css")
  );

  await page.locator("#gradient-stop-0-hex").fill("#ff0000");
  await page.waitForTimeout(180);
  check(
    "editing a stop colour reaches the CSS",
    (await text("#gradient-css")).indexOf("#ff0000 25%") > -1,
    await text("#gradient-css")
  );

  await page.locator("#gradient-stop-0-pick").fill("#00ff00");
  await page.waitForTimeout(180);
  check(
    "the colour picker drives the stop",
    (await text("#gradient-css")).indexOf("#00ff00 25%") > -1,
    await text("#gradient-css")
  );

  /* --- repeating form --------------------------------------------------- */

  const rep = await text("#gradient-repeating");
  check(
    "the repeating value uses repeating-linear-gradient",
    rep.indexOf("repeating-linear-gradient(45deg") > -1,
    rep
  );
  check(
    "the repeating value remaps the stops into one period",
    rep.indexOf("#00ff00 0%") > -1 && rep.indexOf("100%") > -1,
    rep
  );

  /* --- copy ------------------------------------------------------------- */

  await page.locator("#gradient-copy-css").click();
  await page.waitForTimeout(180);
  const clip = await page
    .evaluate(() => navigator.clipboard.readText())
    .catch(() => "");
  check(
    "the CSS copies to the clipboard",
    clip.indexOf("linear-gradient(45deg") > -1,
    clip
  );

  /* --- bad colour ------------------------------------------------------- */

  await page.locator("#gradient-stop-0-hex").fill("nonsense");
  await page.waitForTimeout(200);
  check(
    "a broken stop colour is ignored, not written into the CSS",
    (await text("#gradient-css")).indexOf("nonsense") === -1,
    await text("#gradient-css")
  );
};
