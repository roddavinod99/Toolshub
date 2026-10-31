/* Spec: css-shadow — layered box shadows and the CSS they produce */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => {
      const preview = document.getElementById("shadow-preview");
      const value = document.getElementById("shadow-value").textContent;
      return {
        value,
        css: document.getElementById("shadow-css").textContent,
        count: document.getElementById("shadow-stat-count").textContent,
        layers: document.getElementById("shadow-count").textContent,
        blur: document.getElementById("shadow-stat-blur").textContent,
        spread: document.getElementById("shadow-stat-spread").textContent,
        chars: document.getElementById("shadow-stat-chars").textContent,
        previewShadow: getComputedStyle(preview).boxShadow,
        previewRadius: getComputedStyle(preview).borderRadius,
        xLabel: (document.getElementById("shadow-x-0-v") || {}).textContent,
        alphaLabel: (document.getElementById("shadow-alpha-v-0") || {}).textContent
      };
    });

  async function range(id, value) {
    await page.evaluate(({ id, value }) => {
      const r = document.getElementById(id);
      r.value = value;
      r.dispatchEvent(new Event("input", { bubbles: true }));
    }, { id, value });
    await page.waitForTimeout(150);
  }

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the default is one soft layer",
    s.value === "0px 12px 28px -6px rgba(0, 0, 0, 0.4)", s.value);
  check("the full rule wraps the value", s.css ===
    ".card {\n  box-shadow: 0px 12px 28px -6px rgba(0, 0, 0, 0.4);\n}", s.css);
  check("one layer is counted", s.count === "1" && s.layers === "1 layer", s.layers);
  check("the blur total is 28 px", s.blur === "28 px", s.blur);
  check("the spread total is -6 px", s.spread === "-6 px", s.spread);
  check("the character count is the rule length", s.chars === String(s.css.length),
    s.chars + " vs " + s.css.length);
  check("the preview paints a shadow", s.previewShadow !== "none", s.previewShadow);
  check("the preview radius is 24 px", s.previewRadius === "24px", s.previewRadius);

  /* --------------------------------------------------------------- presets */

  await page.locator('[data-shadow-preset="layered"]').click();
  await page.waitForTimeout(200);
  s = await read();
  check("the layered preset has three layers", (s.value.match(/rgba\(/g) || []).length === 3,
    s.value);
  check("the layered blur totals 65 px", s.blur === "65 px", s.blur);
  check("the layered spread totals -16 px", s.spread === "-16 px", s.spread);
  check("the layer header follows", s.layers === "3 layers", s.layers);

  /* ------------------------------------------------------------- reordering */

  await page.locator('[data-shadow-up="1"]').click();
  await page.waitForTimeout(150);
  s = await read();
  check("up moves the second layer to the top",
    s.value.indexOf("0px 8px 16px -4px rgba(0, 0, 0, 0.2)") === 0, s.value.slice(0, 80));

  await page.locator('[data-shadow-down="0"]').click();
  await page.waitForTimeout(150);
  s = await read();
  check("down moves it back", s.value.indexOf("0px 1px 1px 0px rgba(0, 0, 0, 0.12)") === 0,
    s.value.slice(0, 80));

  /* ---------------------------------------------------------------- remove */

  await page.locator('[data-shadow-remove="2"]').click();
  await page.waitForTimeout(150);
  s = await read();
  check("removing a layer drops the count", s.count === "2", s.count);

  await page.locator('[data-shadow-remove="1"]').click();
  await page.waitForTimeout(150);
  s = await read();
  check("removing again leaves one", s.count === "1", s.count);

  await page.locator('[data-shadow-remove="0"]').click();
  await page.waitForTimeout(150);
  s = await read();
  check("the last layer cannot be removed", s.count === "1" && s.value.length > 0,
    s.count + " / " + s.value);

  /* ------------------------------------------------------------------ add */

  for (let i = 0; i < 5; i++) {
    await page.locator("#shadow-add").click();
    await page.waitForTimeout(60);
  }
  s = await read();
  check("five adds reach six layers", s.count === "6", s.count);

  await page.locator("#shadow-add").click();
  await page.waitForTimeout(150);
  s = await read();
  check("a seventh layer is refused", s.count === "6", s.count);

  /* --------------------------------------------------------- edit one layer */

  await page.locator('[data-shadow-preset="soft"]').click();
  await page.waitForTimeout(200);
  s = await read();
  check("the soft preset resets to one layer", s.count === "1", s.count);

  await range("shadow-x-0", "25");
  s = await read();
  check("the x offset reaches the value",
    s.value.indexOf("25px 12px 28px -6px rgba(0, 0, 0, 0.4)") === 0, s.value.slice(0, 80));
  check("the x label follows the slider", s.xLabel === "25 px", s.xLabel);

  await range("shadow-alpha-0", "0.5");
  s = await read();
  check("the alpha is written into the colour", s.value.indexOf("rgba(0, 0, 0, 0.5)") > -1,
    s.value.slice(0, 80));
  check("the alpha label is a percentage", s.alphaLabel === "50%", s.alphaLabel);

  await page.evaluate(() => {
    const c = document.getElementById("shadow-color-0");
    c.value = "#ff0000";
    c.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(150);
  s = await read();
  check("the colour is converted to rgb", s.value.indexOf("rgba(255, 0, 0, 0.5)") > -1,
    s.value.slice(0, 80));

  await page.locator("#shadow-inset-0").check();
  await page.waitForTimeout(150);
  s = await read();
  check("inset is written first", s.value.indexOf("inset 25px") === 0, s.value.slice(0, 80));

  await range("shadow-radius", "40");
  s = await read();
  check("the preview radius follows the slider", s.previewRadius === "40px", s.previewRadius);

  /* ------------------------------------------------------------ hard and glow */

  await page.locator('[data-shadow-preset="hard"]').click();
  await page.waitForTimeout(200);
  s = await read();
  check("the hard preset has no blur",
    s.value === "6px 6px 0px 0px rgba(17, 17, 17, 1)", s.value);
  check("the hard blur total is zero", s.blur === "0 px", s.blur);

  await page.locator('[data-shadow-preset="glow"]').click();
  await page.waitForTimeout(200);
  s = await read();
  check("the glow preset uses the brand orange",
    s.value === "0px 0px 24px 4px rgba(247, 127, 0, 0.55)", s.value);
  check("the browser parses the glow", /247, 127, 0/.test(s.previewShadow), s.previewShadow);

  /* ------------------------------------------------------------ copy and stats */

  await page.locator("#shadow-copy-value").click();
  await page.waitForTimeout(250);
  const clipValue = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the shadow value", clipValue === s.value, clipValue);

  await page.locator("#shadow-copy-css").click();
  await page.waitForTimeout(250);
  const clipCss = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  /* The Windows clipboard stores CRLF; the DOM text uses LF. */
  check("copy gives the full rule",
    clipCss.replace(/\r\n/g, "\n") === s.css.replace(/\r\n/g, "\n"),
    clipCss);

  check("the character count follows the rule", s.chars === String(s.css.length),
    s.chars + " vs " + s.css.length);
};
