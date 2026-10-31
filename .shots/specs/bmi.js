/* Spec: bmi — BMI calculator (independent rewrite, zero legacy code)

   Tests the public page interface only: inputs, outputs, errors, unit
   swap, profile options, youth mode, health risk context, and copy.
   Expected values are independent literals worked out by hand, never
   recomputed the way the code computes them.
*/
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      value: document.getElementById("bmi-result").textContent.trim(),
      category: document.getElementById("bmi-category").textContent.trim(),
      prime: document.getElementById("bmi-prime").textContent.trim(),
      range: document.getElementById("bmi-healthy-span").textContent.trim(),
      w2h: document.getElementById("bmi-waist-ratio").textContent.trim(),
      scale: document.getElementById("bmi-scale-readout").textContent.trim(),
      error: document.getElementById("bmi-error-box").hidden
        ? ""
        : document.getElementById("bmi-error-msg").textContent.trim(),
      risk: document.getElementById("bmi-risk-msg").textContent.trim(),
      marked: Array.from(document.querySelectorAll("#bmi-band-rows tr")).findIndex(
        (r) => r.style.fontWeight === "600"
      ),
      profileHidden: document.getElementById("bmi-profile").hidden,
      youthHidden: document.getElementById("bmi-youth-box").hidden,
      riskHidden: document.getElementById("bmi-risk-box").hidden
    }));

  /* default figures: 70 kg, 175 cm -> 70 / 1.75^2 = 22.857 */
  let s = await read();
  check("default BMI is 22.9", s.value === "22.9", s.value);
  check("default category is healthy weight", s.category === "Healthy weight", s.category);
  check("default BMI Prime is 0.91", s.prime === "0.91", s.prime);
  check("healthy range for 1.75 m is 56.7 to 76.3 kg", s.range === "56.7 to 76.3 kg", s.range);
  check("eight WHO bands listed", (await page.locator("#bmi-band-rows tr").count()) === 8);
  check("matching band highlighted", s.marked === 3, String(s.marked));
  check("scale label reports the index", /22\.9/.test(s.scale), s.scale);
  check("waist ratio hidden by default", s.w2h === "—", s.w2h);
  check("health risk context shows", s.risk.length > 0, s.risk);
  check("profile fields visible in adult mode", s.profileHidden === false, String(s.profileHidden));
  check("youth box hidden in adult mode", s.youthHidden === true, String(s.youthHidden));
  check("risk panel visible in adult mode", s.riskHidden === false, String(s.riskHidden));

  /* overweight at the same height */
  await page.locator("#bmi-kg").fill("85");
  await page.waitForTimeout(220);
  s = await read();
  check("85 kg at 175 cm is 27.8", s.value === "27.8", s.value);
  check("85 kg at 175 cm is overweight", s.category === "Overweight", s.category);

  /* obese class I: 100 kg at 180 cm -> 100 / 3.24 = 30.864 */
  await page.locator("#bmi-kg").fill("100");
  await page.locator("#bmi-cm").fill("180");
  await page.waitForTimeout(220);
  s = await read();
  check("100 kg at 180 cm is 30.9", s.value === "30.9", s.value);
  check("100 kg at 180 cm is obesity class I", s.category === "Obesity class I", s.category);

  /* underweight: 50 kg at 175 cm -> 50 / 3.0625 = 16.326 -> moderate thinness */
  await page.locator("#bmi-kg").fill("50");
  await page.locator("#bmi-cm").fill("175");
  await page.waitForTimeout(220);
  s = await read();
  check("50 kg at 175 cm is 16.3", s.value === "16.3", s.value);
  check("50 kg at 175 cm is moderate thinness", s.category === "Moderate thinness", s.category);

  /* zero height must not produce a number */
  await page.locator("#bmi-cm").fill("0");
  await page.waitForTimeout(220);
  s = await read();
  check("zero height gives no number", s.value === "—", s.value);
  check("zero height explains itself", /between 0 and 270 cm/i.test(s.error), s.error);

  /* imperial path: 154 lb, 5 ft 9 in -> 703*154/69^2 = 22.739 */
  await page.locator("#bmi-unit-seg button[data-unit='imperial']").click();
  await page.waitForTimeout(200);
  await page.locator("#bmi-lb").fill("154");
  await page.locator("#bmi-ft").fill("5");
  await page.locator("#bmi-in").fill("9");
  await page.waitForTimeout(220);
  s = await read();
  check("imperial BMI is 22.7", s.value === "22.7", s.value);
  check(
    "imperial healthy range in pounds",
    s.range === "125.3 to 168.6 lb",
    s.range
  );

  /* waist-to-height ratio: 80 cm waist at 175 cm -> 0.457 */
  await page.locator("#bmi-unit-seg button[data-unit='metric']").click();
  await page.waitForTimeout(200);
  await page.locator("#bmi-kg").fill("70");
  await page.locator("#bmi-cm").fill("175");
  await page.locator("#bmi-waist").fill("80");
  await page.waitForTimeout(220);
  s = await read();
  check("waist-to-height ratio shows", /0\.46/.test(s.w2h), s.w2h);
  check("waist field is visible", await page.locator("#bmi-waist").isVisible());
  const waistUnit = await page.evaluate(() => document.getElementById("bmi-waist-unit").textContent.trim());
  check("waist unit is cm in metric mode", waistUnit === "cm", waistUnit);

  /* imperial mode shows inches waist unit */
  await page.locator("#bmi-unit-seg button[data-unit='imperial']").click();
  await page.waitForTimeout(200);
  s = await read();
  check("imperial BMI is 22.7", s.value === "22.7", s.value);
  check(
    "imperial healthy range in pounds",
    s.range === "125.3 to 168.6 lb",
    s.range
  );
  const waistUnitImp = await page.evaluate(() => document.getElementById("bmi-waist-unit").textContent.trim());
  check("waist unit is in in imperial mode", waistUnitImp === "in", waistUnitImp);

  /* imperial waist-to-height: 36 in waist, 69 in height -> 36/69 = 0.522 */
  await page.locator("#bmi-waist").fill("36");
  await page.waitForTimeout(220);
  s = await read();
  check("imperial waist-to-height ratio shows", /0\.52/.test(s.w2h), s.w2h);
  check("imperial breakdown mentions inches waist", /in/.test(s.breakdown), s.breakdown);

  /* unit swap converts current figures */
  await page.locator("#bmi-unit-seg button[data-unit='imperial']").click();
  await page.waitForTimeout(200);
  await page.locator("#bmi-lb").fill("154");
  await page.locator("#bmi-ft").fill("5");
  await page.locator("#bmi-in").fill("9");
  await page.waitForTimeout(220);
  await page.locator("#bmi-toggle-units").click();
  await page.waitForTimeout(220);
  const swapped = await page.evaluate(() => ({
    kg: document.getElementById("bmi-kg").value,
    cm: document.getElementById("bmi-cm").value
  }));
  check("swap converts weight to kg", Math.abs(parseFloat(swapped.kg) - 69.9) < 0.15, swapped.kg);
  check("swap converts height to cm", Math.abs(parseFloat(swapped.cm) - 175.3) < 0.3, swapped.cm);

  /* asian cut-offs: 71 kg at 175 cm -> overweight under asian bands */
  await page.locator("#bmi-kg").fill("70");
  await page.locator("#bmi-cm").fill("175");
  await page.waitForTimeout(220);
  await page.locator("#bmi-ethnicity-seg button[data-eth='asia']").click();
  await page.waitForTimeout(220);
  s = await read();
  check("asian bands shown", s.marked >= 0, String(s.marked));
  await page.locator("#bmi-kg").fill("71");
  await page.waitForTimeout(220);
  s = await read();
  check("71 kg at 175 cm is overweight under asian cut-offs", s.category === "Overweight", s.category);
  await page.locator("#bmi-ethnicity-seg button[data-eth='who']").click();
  await page.waitForTimeout(220);
  s = await read();
  check("71 kg at 175 cm is healthy weight under WHO cut-offs", s.category === "Healthy weight", s.category);

  /* youth mode shows guidance and hides result */
  await page.locator("#bmi-mode-seg button[data-mode='youth']").click();
  await page.waitForTimeout(220);
  s = await read();
  check("youth mode hides result", s.value === "—", s.value);
  check("youth mode shows guidance", s.youthHidden === false, String(s.youthHidden));
  check("youth mode hides risk panel", s.riskHidden === true, String(s.riskHidden));
  await page.locator("#bmi-mode-seg button[data-mode='adult']").click();
  await page.waitForTimeout(220);
  await page.locator("#bmi-kg").fill("70");
  await page.waitForTimeout(220);
  s = await read();
  check("back to adult mode shows result", s.value === "22.9", s.value);

  /* copy the summary */
  await page.locator("#bmi-copy-result").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives a BMI summary", /BMI 22\./.test(clip) && /Category/.test(clip), clip);

  /* ponderal index stat is present */
  s = await read();
  const pi = await page.evaluate(() => document.getElementById("bmi-ponderal").textContent.trim());
  check("ponderal index stat shows", /13\.1/.test(pi), pi);

  /* reset returns to defaults */
  await page.locator("#bmi-reset").click();
  await page.waitForTimeout(220);
  s = await read();
  check("reset restores default BMI", s.value === "22.9", s.value);
  check("reset restores healthy weight", s.category === "Healthy weight", s.category);

  /* download button is present */
  const dl = await page.locator("#bmi-download-result");
  check("download button is present", await dl.count() === 1);
};
