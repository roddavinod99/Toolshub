/* Spec: css-radius — uniform, per-corner and elliptical border radii */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => {
      const preview = document.getElementById("radius-preview");
      return {
        value: document.getElementById("radius-value").textContent,
        css: document.getElementById("radius-css").textContent,
        mode: document.getElementById("radius-mode-out").textContent,
        statMode: document.getElementById("radius-stat-mode").textContent,
        unit: document.getElementById("radius-stat-unit").textContent,
        max: document.getElementById("radius-stat-max").textContent,
        chars: document.getElementById("radius-stat-chars").textContent,
        preview: getComputedStyle(preview).borderRadius,
        pressed: ["uniform", "corners", "elliptical"].map((m) =>
          document.getElementById("radius-mode-" + m).getAttribute("aria-pressed")),
        unitValue: document.getElementById("radius-unit").value,
        controls: document.querySelectorAll("#radius-controls input[type=range]").length
      };
    });

  async function range(id, value) {
    await page.evaluate(({ id, value }) => {
      const r = document.getElementById(id);
      if (!r) throw new Error("no slider " + id);
      r.value = value;
      r.dispatchEvent(new Event("input", { bubbles: true }));
    }, { id, value });
    await page.waitForTimeout(120);
  }

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the default value is 24px", s.value === "24px", s.value);
  check("the default rule is exact", s.css === ".shape {\n  border-radius: 24px;\n}", s.css);
  check("the mode is per corner", s.mode === "per corner" && s.statMode === "per corner",
    s.mode + " / " + s.statMode);
  check("per corner is pressed", s.pressed[1] === "true" && s.pressed[0] === "false",
    s.pressed.join(","));
  check("the unit is pixels", s.unit === "pixels" && s.unitValue === "px", s.unit);
  check("the largest radius is 24px", s.max === "24px", s.max);
  check("the character count is the rule length", s.chars === String(s.css.length),
    s.chars + " vs " + s.css.length);
  check("the preview paints 24px", s.preview === "24px", s.preview);
  check("four corner sliders are offered", s.controls === 4, s.controls);

  /* --------------------------------------------------------------- uniform */

  await page.locator("#radius-mode-uniform").click();
  await page.waitForTimeout(150);
  s = await read();
  check("uniform shows one slider", s.controls === 1, s.controls);
  check("uniform carries the first corner", s.value === "24px", s.value);
  check("uniform is pressed", s.pressed[0] === "true" && s.pressed[1] === "false",
    s.pressed.join(","));

  await range("radius-all", "40");
  s = await read();
  check("the uniform slider writes one value", s.value === "40px", s.value);
  check("the uniform preview follows", s.preview === "40px", s.preview);
  check("the uniform stat follows", s.statMode === "uniform" && s.max === "40px",
    s.statMode + " / " + s.max);

  /* ----------------------------------------------------------- per corner */

  await page.locator("#radius-mode-corners").click();
  await page.waitForTimeout(150);
  await range("radius-h-0", "10");
  await range("radius-h-1", "20");
  await range("radius-h-2", "30");
  await range("radius-h-3", "40");
  s = await read();
  check("four different corners are written in order",
    s.value === "10px 20px 30px 40px", s.value);
  check("the largest corner is 40px", s.max === "40px", s.max);
  check("the preview parses four corners", s.preview === "10px 20px 30px 40px", s.preview);

  /* equal corners collapse to the shortest form */
  await range("radius-h-1", "10");
  await range("radius-h-2", "10");
  await range("radius-h-3", "10");
  s = await read();
  check("four equal corners collapse to one value", s.value === "10px", s.value);

  /* ------------------------------------------------------------ elliptical */

  await page.locator("#radius-mode-elliptical").click();
  await page.waitForTimeout(150);
  s = await read();
  check("elliptical shows eight sliders", s.controls === 8, s.controls);
  check("elliptical writes both axes", s.value === "10px / 10px", s.value);

  await range("radius-h-0", "30");
  await range("radius-v-0", "10");
  await range("radius-h-1", "40");
  await range("radius-v-1", "20");
  await range("radius-h-2", "50");
  await range("radius-v-2", "30");
  await range("radius-h-3", "60");
  await range("radius-v-3", "40");
  s = await read();
  check("the horizontal and vertical radii are separated by a slash",
    s.value === "30px 40px 50px 60px / 10px 20px 30px 40px", s.value);
  check("the largest radius spans both axes", s.max === "60px", s.max);
  check("the elliptical preview parses", /30px 40px 50px 60px/.test(s.preview), s.preview);

  /* ------------------------------------------------------------------ units */

  /* px -> % clamps every corner to the new maximum, including the state */
  await page.locator("#radius-mode-uniform").click();
  await page.waitForTimeout(120);
  await range("radius-all", "200");
  s = await read();
  check("a 200px uniform radius is accepted", s.value === "200px", s.value);

  await page.locator("#radius-unit").selectOption("%");
  await page.waitForTimeout(180);
  s = await read();
  check("switching to percent clamps 200 to 100", s.value === "100%", s.value);
  check("the unit stat reads percent", s.unit === "percent", s.unit);
  check("the largest radius is 100%", s.max === "100%", s.max);
  check("the slider maximum is 100", await page.evaluate(() =>
    document.getElementById("radius-all").getAttribute("max")) === "100", "max");
  check("the slider value agrees with the output", await page.evaluate(() =>
    document.getElementById("radius-all").value) === "100", "value");

  await page.locator("#radius-unit").selectOption("px");
  await page.waitForTimeout(180);
  s = await read();
  check("switching back keeps 100", s.value === "100px", s.value);

  /* ---------------------------------------------------------------- presets */

  await page.locator('[data-radius-preset="rounded"]').click();
  await page.waitForTimeout(180);
  s = await read();
  check("rounded is 12px on every corner", s.value === "12px", s.value);
  check("rounded selects per corner", s.mode === "per corner", s.mode);

  await page.locator('[data-radius-preset="pill"]').click();
  await page.waitForTimeout(180);
  s = await read();
  check("pill is a uniform 100px", s.value === "100px" && s.mode === "uniform",
    s.value + " / " + s.mode);

  await page.locator('[data-radius-preset="circle"]').click();
  await page.waitForTimeout(180);
  s = await read();
  check("circle is a uniform 50%", s.value === "50%" && s.unit === "percent",
    s.value + " / " + s.unit);

  await page.locator('[data-radius-preset="leaf"]').click();
  await page.waitForTimeout(180);
  s = await read();
  check("leaf rounds two opposite corners", s.value === "0px 40px 0px 40px", s.value);
  check("leaf selects per corner", s.mode === "per corner", s.mode);

  await page.locator('[data-radius-preset="ticket"]').click();
  await page.waitForTimeout(180);
  s = await read();
  check("ticket is a smaller two-corner cut", s.value === "0px 24px 0px 24px", s.value);

  await page.locator('[data-radius-preset="blob"]').click();
  await page.waitForTimeout(180);
  s = await read();
  check("blob is the full elliptical form",
    s.value === "60% 40% 55% 45% / 45% 55% 40% 60%", s.value);
  check("blob selects elliptical", s.mode === "elliptical", s.mode);
  check("blob shows eight sliders", s.controls === 8, s.controls);
  check("the largest blob radius is 60%", s.max === "60%", s.max);

  /* ------------------------------------------------------------------- copy */

  await page.locator("#radius-copy-value").click();
  await page.waitForTimeout(250);
  const clipValue = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the radius value", clipValue === s.value, clipValue);

  await page.locator("#radius-copy-css").click();
  await page.waitForTimeout(250);
  const clipCss = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the full rule", clipCss.replace(/\r\n/g, "\n") === s.css, clipCss);

  check("the CSS names the shape class", s.css.indexOf(".shape {") === 0, s.css.slice(0, 20));
  check("the character count follows the blob rule", s.chars === String(s.css.length),
    s.chars + " vs " + s.css.length);
};
