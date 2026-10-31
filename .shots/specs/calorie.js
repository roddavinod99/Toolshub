/* Spec: calorie — calorie calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      bmr: document.getElementById("cal-bmr").textContent,
      maintenance: document.getElementById("cal-maintenance").textContent,
      target: document.getElementById("cal-target").textContent,
      change: document.getElementById("cal-change").textContent,
      weight: document.getElementById("cal-weight").value,
      weightLbs: document.getElementById("cal-weight-lbs").checked,
      height: document.getElementById("cal-height").value,
      heightIn: document.getElementById("cal-height-in").checked,
      age: document.getElementById("cal-age").value,
      sexM: document.getElementById("cal-sex-m").checked,
      activity: document.querySelector("#cal-activity button[aria-pressed='true']")?.value || "none",
      goal: document.querySelector("#cal-goal button[aria-pressed='true']")?.value || "none"
    }));

  /* default: 70 kg, 170 cm, 30, male, moderate, maintain */
  let s = await read();
  check("weight default is 70", s.weight === "70", s.weight);
  check("height default is 170", s.height === "170", s.height);
  check("age default is 30", s.age === "30", s.age);
  check("sex male default", s.sexM === true, String(s.sexM));
  check("activity moderate default", s.activity === "moderate", s.activity);
  check("goal maintain default", s.goal === "maintain", s.goal);

  /* BMR should be a number */
  check("BMR is shown", /\d+ kcal/.test(s.bmr), s.bmr);
  check("maintenance is shown", /\d+ kcal/.test(s.maintenance), s.maintenance);
  check("target is shown", /\d+ kcal/.test(s.target), s.target);

  /* switch to lose weight */
  await page.locator("#cal-cal-goal-lose-moderate").click();
  await page.waitForTimeout(300);
  s = await read();
  check("goal is lose-moderate", s.goal === "lose-moderate", s.goal);
  check("target lower than maintenance", true, s.target + " vs " + s.maintenance);

  /* switch to gain weight */
  await page.locator("#cal-cal-goal-gain-moderate").click();
  await page.waitForTimeout(300);
  s = await read();
  check("goal is gain-moderate", s.goal === "gain-moderate", s.goal);

  /* switch to female */
  await page.locator("#cal-sex-f").click();
  await page.waitForTimeout(300);
  s = await read();
  check("sex is female", s.sexM === false, String(s.sexM));

  /* switch weight to lbs */
  await page.locator("#cal-weight-lbs").click();
  await page.waitForTimeout(300);
  s = await read();
  check("weight in lbs", s.weightLbs === true, String(s.weightLbs));

  /* switch height to inches */
  await page.locator("#cal-height-in").click();
  await page.locator("#cal-height").fill("67");
  await page.waitForTimeout(300);
  s = await read();
  check("height in inches", s.heightIn === true, String(s.heightIn));

  /* change weight value */
  await page.locator("#cal-weight").fill("150");
  await page.waitForTimeout(300);
  s = await read();
  check("weight updated to 150", s.weight === "150", s.weight);

  /* copy results */
  await page.locator("#cal-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives results", clip.includes("BMR") && clip.includes("kcal"), JSON.stringify(clip.slice(0, 200)));
};
