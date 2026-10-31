/* Spec: bmi — BMI calculator (rebuilt from scratch, TDD)

   Tests the public page interface only: inputs, outputs, errors, unit
   swap and copy. Expected values are independent literals worked out by
   hand, never recomputed the way the code computes them.
*/
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      value: document.getElementById("bmi-value").textContent.trim(),
      category: document.getElementById("bmi-category").textContent.trim(),
      prime: document.getElementById("bmi-prime").textContent.trim(),
      range: document.getElementById("bmi-range").textContent.trim(),
      w2h: document.getElementById("bmi-w2h").textContent.trim(),
      scale: document.getElementById("bmi-scale-label").textContent.trim(),
      error: document.getElementById("bmi-error").hidden
        ? ""
        : document.getElementById("bmi-error-text").textContent.trim(),
      marked: Array.from(document.querySelectorAll("#bmi-bands tr")).findIndex(
        (r) => r.style.fontWeight === "600"
      )
    }));

  /* default figures: 70 kg, 175 cm -> 70 / 1.75^2 = 22.857 */
  let s = await read();
  check("default BMI is 22.9", s.value === "22.9", s.value);
  check("default category is healthy weight", s.category === "Healthy weight", s.category);
  check("default BMI Prime is 0.91", s.prime === "0.91", s.prime);
  check("healthy range for 1.75 m is 56.7 to 76.3 kg", s.range === "56.7 to 76.3 kg", s.range);
  check("six WHO bands listed", (await page.locator("#bmi-bands tr").count()) === 6);
  check("matching band highlighted", s.marked === 1, String(s.marked));
  check("scale label reports the index", /22\.9/.test(s.scale), s.scale);
  check("waist ratio hidden by default", s.w2h === "—", s.w2h);

  /* overweight at the same height */
  await page.locator("#bmi-weight").fill("85");
  await page.waitForTimeout(220);
  s = await read();
  check("85 kg at 175 cm is 27.8", s.value === "27.8", s.value);
  check("85 kg at 175 cm is overweight", s.category === "Overweight", s.category);

  /* obese class I: 100 kg at 180 cm -> 100 / 3.24 = 30.864 */
  await page.locator("#bmi-weight").fill("100");
  await page.locator("#bmi-height").fill("180");
  await page.waitForTimeout(220);
  s = await read();
  check("100 kg at 180 cm is 30.9", s.value === "30.9", s.value);
  check("100 kg at 180 cm is obesity class I", s.category === "Obesity class I", s.category);

  /* underweight */
  await page.locator("#bmi-weight").fill("50");
  await page.locator("#bmi-height").fill("175");
  await page.waitForTimeout(220);
  s = await read();
  check("50 kg at 175 cm is 16.3", s.value === "16.3", s.value);
  check("50 kg at 175 cm is underweight", s.category === "Underweight", s.category);

  /* zero height must not produce a number */
  await page.locator("#bmi-height").fill("0");
  await page.waitForTimeout(220);
  s = await read();
  check("zero height gives no number", s.value === "—", s.value);
  check("zero height explains itself", /between 0 and 270 cm/i.test(s.error), s.error);

  /* imperial path: 154 lb, 5 ft 9 in -> 703*154/69^2 = 22.739 */
  await page.locator("#bmi-units button[data-unit='imperial']").click();
  await page.waitForTimeout(200);
  await page.locator("#bmi-weight-lb").fill("154");
  await page.locator("#bmi-height-ft").fill("5");
  await page.locator("#bmi-height-in").fill("9");
  await page.waitForTimeout(220);
  s = await read();
  check("imperial BMI is 22.7", s.value === "22.7", s.value);
  check(
    "imperial healthy range in pounds",
    s.range === "125.3 to 168.6 lb",
    s.range
  );

  /* waist-to-height ratio: 80 cm waist at 175 cm -> 0.457 */
  await page.locator("#bmi-units button[data-unit='metric']").click();
  await page.waitForTimeout(200);
  await page.locator("#bmi-weight").fill("70");
  await page.locator("#bmi-height").fill("175");
  await page.locator("#bmi-waist").click();
  await page.waitForTimeout(200);
  await page.locator("#bmi-waist-cm").fill("80");
  await page.waitForTimeout(220);
  s = await read();
  check("waist-to-height ratio shows", /0\.46/.test(s.w2h), s.w2h);
  check("waist fields are visible", await page.locator("#bmi-waist-cm").isVisible());
  const waistHidden = await page.evaluate(() => ({
    cmHidden: document.getElementById("bmi-waist-cm").hidden,
    inHidden: document.getElementById("bmi-waist-in").hidden
  }));
  check("only cm waist input shows in metric", waistHidden.cmHidden === false && waistHidden.inHidden === true, JSON.stringify(waistHidden));

  /* imperial mode shows only the inches waist input */
  await page.locator("#bmi-units button[data-unit='imperial']").click();
  await page.waitForTimeout(200);
  s = await read();
  check("imperial BMI is 22.7", s.value === "22.7", s.value);
  check(
    "imperial healthy range in pounds",
    s.range === "125.3 to 168.6 lb",
    s.range
  );
  const waistHiddenImp = await page.evaluate(() => ({
    cmHidden: document.getElementById("bmi-waist-cm").hidden,
    inHidden: document.getElementById("bmi-waist-in").hidden
  }));
  check("only in waist input shows in imperial", waistHiddenImp.cmHidden === true && waistHiddenImp.inHidden === false, JSON.stringify(waistHiddenImp));

  /* imperial waist-to-height: 36 in waist, 69 in height -> 36/69 = 0.522 */
  await page.locator("#bmi-waist-in").fill("36");
  await page.waitForTimeout(220);
  s = await read();
  check("imperial waist-to-height ratio shows", /0\.52/.test(s.w2h), s.w2h);
  check("imperial detail mentions inches waist", /in/.test(s.detail), s.detail);
  await page.locator("#bmi-units button[data-unit='imperial']").click();
  await page.waitForTimeout(200);
  await page.locator("#bmi-weight-lb").fill("154");
  await page.locator("#bmi-height-ft").fill("5");
  await page.locator("#bmi-height-in").fill("9");
  await page.waitForTimeout(220);
  await page.locator("#bmi-swap").click();
  await page.waitForTimeout(220);
  const swapped = await page.evaluate(() => ({
    kg: document.getElementById("bmi-weight").value,
    cm: document.getElementById("bmi-height").value
  }));
  check("swap converts weight to kg", Math.abs(parseFloat(swapped.kg) - 69.9) < 0.15, swapped.kg);
  check("swap converts height to cm", Math.abs(parseFloat(swapped.cm) - 175.3) < 0.3, swapped.cm);

  /* copy the summary */
  await page.locator("#bmi-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives a BMI summary", /BMI 22\./.test(clip) && /Category/.test(clip), clip);
};
