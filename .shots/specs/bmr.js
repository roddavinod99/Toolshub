/* Spec: bmr — BMR and macro calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      tdeeOut: document.getElementById("bmr-tdee-out").textContent.trim(),
      tdee: document.getElementById("bmr-tdee").textContent.trim(),
      bmr: document.getElementById("bmr-bmr").textContent.trim(),
      bmi: document.getElementById("bmr-bmi").textContent.trim(),
      fatPct: document.getElementById("bmr-fatpct").textContent.trim(),
      macroSum: document.getElementById("bmr-macro-sum").textContent.trim(),
      macros: document.getElementById("bmr-macros").textContent,
      range: document.getElementById("bmr-range").textContent,
      detail: document.getElementById("bmr-detail").textContent,
      error: document.getElementById("bmr-error").hidden
        ? ""
        : document.getElementById("bmr-error-text").textContent.trim()
    }));

  /* 80 kg, 180 cm, 30 years, male, moderate (1.55)
     BMR = 800 + 1125 - 150 + 5 = 1780, TDEE = 1780 x 1.55 = 2759 */
  let s = await read();
  check("the BMR is 1,780", s.bmr === "1,780", s.bmr);
  check("the daily energy is 2,759", s.tdee === "2,759", s.tdee);
  check("the BMI is 24.7", s.bmi === "24.7", s.bmi);
  check("the body fat estimate is 20.3%", s.fatPct === "20.3%", s.fatPct);
  check("the macro split adds to 100%", s.macroSum === "100%", s.macroSum);
  check("protein is 172.4 g", /172\.4 g/.test(s.macros), s.macros);
  check("carbohydrate is 344.9 g", /344\.9 g/.test(s.macros), s.macros);
  check("fat is 76.6 g", /76\.6 g/.test(s.macros), s.macros);
  check("the healthy range is 59.9 to 80.7 kg", /59\.9 to 80\.7 kg/.test(s.range), s.range);
  check("the formula is shown", /Mifflin-St Jeor/.test(s.detail), s.detail);

  /* female */
  await page.selectOption("#bmr-sex", "female");
  await page.waitForTimeout(220);
  s = await read();
  check("the female BMR is 1,614", s.bmr === "1,614", s.bmr);
  check("the female daily energy is 2,502", s.tdee === "2,502", s.tdee);

  /* sedentary */
  await page.selectOption("#bmr-sex", "male");
  await page.selectOption("#bmr-activity", "sedentary");
  await page.waitForTimeout(220);
  s = await read();
  check("sedentary daily energy is 2,136", s.tdee === "2,136", s.tdee);

  await page.selectOption("#bmr-activity", "moderate");
  await page.waitForTimeout(220);

  /* imperial: 180 lb, 6 ft -> 81.6466 kg, 182.88 cm */
  await page.locator("#bmr-units button[data-unit='imperial']").click();
  await page.waitForTimeout(220);
  await page.locator("#bmr-weight-lb").fill("180");
  await page.locator("#bmr-height-ft").fill("6");
  await page.locator("#bmr-height-in").fill("0");
  await page.waitForTimeout(250);
  s = await read();
  check("the imperial BMR is 1,814", s.bmr === "1,814", s.bmr);
  check("the imperial BMI is 24.4", s.bmi === "24.4", s.bmi);

  /* a macro split that does not add up is flagged */
  await page.locator("#bmr-units button[data-unit='metric']").click();
  await page.waitForTimeout(200);
  await page.locator("#bmr-protein").fill("30");
  await page.locator("#bmr-carbs").fill("30");
  await page.locator("#bmr-fat").fill("30");
  await page.waitForTimeout(250);
  s = await read();
  check("the macro sum shows 90%", s.macroSum === "90%", s.macroSum);
  check("the split mismatch is explained", /does not add to 100/.test(s.detail), s.detail);

  /* an impossible age */
  await page.locator("#bmr-age").fill("0");
  await page.waitForTimeout(250);
  s = await read();
  check("an age of zero is refused", /between 2 and 120/i.test(s.error), s.error);

  /* copy the summary */
  await page.locator("#bmr-age").fill("30");
  await page.locator("#bmr-protein").fill("25");
  await page.locator("#bmr-carbs").fill("50");
  await page.locator("#bmr-fat").fill("25");
  await page.waitForTimeout(250);
  await page.locator("#bmr-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the TDEE", /Daily energy \(TDEE\): 2,759/.test(clip), clip);
  check("copy gives the macros", /Protein 172\.4 g/.test(clip), clip);
};
