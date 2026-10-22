/* Spec: bmi — BMI calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      value: document.getElementById("bmi-value").textContent.trim(),
      category: document.getElementById("bmi-category").textContent.trim(),
      range: document.getElementById("bmi-range").textContent.trim(),
      scale: document.getElementById("bmi-scale-label").textContent.trim(),
      detail: document.getElementById("bmi-detail").textContent,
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
  check("default category is healthy", s.category === "Healthy weight", s.category);
  check(
    "healthy range for 1.75 m is 56.7 to 76.3 kg",
    s.range === "56.7 to 76.3 kg",
    s.range
  );
  check("six WHO bands listed", (await page.locator("#bmi-bands tr").count()) === 6);
  check("matching band highlighted", s.marked === 1, String(s.marked));
  check("scale label reports the index", /22\.9/.test(s.scale), s.scale);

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
  check("zero height explains itself", /greater than zero/i.test(s.error), s.error);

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

  /* swap back to metric converts the figures */
  await page.locator("#bmi-swap").click();
  await page.waitForTimeout(220);
  const swapped = await page.evaluate(() => ({
    kg: document.getElementById("bmi-weight").value,
    cm: document.getElementById("bmi-height").value
  }));
  check("swap converts weight to kg", Math.abs(parseFloat(swapped.kg) - 69.85) < 0.1, swapped.kg);
  check("swap converts height to cm", Math.abs(parseFloat(swapped.cm) - 175.26) < 0.2, swapped.cm);

  /* copy the summary */
  await page.locator("#bmi-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives a BMI summary", /BMI 22\./.test(clip) && /Category/.test(clip), clip);
};
