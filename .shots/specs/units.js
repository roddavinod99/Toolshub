/* Spec: units — unit converter */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      result: document.getElementById("units-result").textContent.trim(),
      oneline: document.getElementById("units-oneline").textContent.trim(),
      rows: document.querySelectorAll("#units-table tr").length,
      table: document.getElementById("units-table").textContent,
      from: document.getElementById("units-from").value,
      to: document.getElementById("units-to").value
    }));

  /* default: length, metre to foot */
  let s = await read();
  check("default is metre to foot", s.from === "m" && s.to === "ft", s.from + "->" + s.to);
  check("one metre is 3.2808399 feet", /1 metre \(m\) = 3\.2808399 foot \(ft\)/.test(s.result), s.result);
  check("one metre line matches", s.oneline === "1 metre (m) = 3.2808399 foot (ft)", s.oneline);
  check("nine length units listed", s.rows === 9, String(s.rows));

  /* switch the category */
  await page.selectOption("#units-category", "temperature");
  await page.waitForTimeout(220);
  await page.locator("#units-value").fill("0");
  await page.waitForTimeout(220);
  s = await read();
  check("zero Celsius is 32 Fahrenheit", /0 Celsius \(°C\) = 32 Fahrenheit \(°F\)/.test(s.result), s.result);
  check("three temperature units listed", s.rows === 3, String(s.rows));

  await page.selectOption("#units-category", "mass");
  await page.waitForTimeout(220);
  await page.locator("#units-value").fill("1");
  await page.waitForTimeout(220);
  s = await read();
  check("one kilo is 2.2046226 pounds", /2\.2046226 pound \(lb\)/.test(s.result), s.result);

  /* a length conversion the other way round */
  await page.selectOption("#units-category", "length");
  await page.waitForTimeout(220);
  await page.selectOption("#units-from", "cm");
  await page.selectOption("#units-to", "m");
  await page.locator("#units-value").fill("100");
  await page.waitForTimeout(220);
  s = await read();
  check("100 centimetres is 1 metre", /100 centimetre \(cm\) = 1 metre \(m\)/.test(s.result), s.result);

  /* speed */
  await page.selectOption("#units-category", "speed");
  await page.waitForTimeout(220);
  await page.locator("#units-value").fill("100");
  await page.waitForTimeout(220);
  s = await read();
  check("100 km/h is 62.137119 mph", /62\.137119 mile per hour/.test(s.result), s.result);
  check("six speed units listed", s.rows === 6, String(s.rows));

  /* data size keeps decimal and binary apart */
  await page.selectOption("#units-category", "data");
  await page.waitForTimeout(220);
  await page.locator("#units-value").fill("1000");
  await page.waitForTimeout(220);
  s = await read();
  check("1000 MB is 0.93132257 GiB", /0\.93132257 gibibyte/.test(s.result), s.result);
  check("the table keeps both kilo and kibi", /kilobyte/.test(s.table) && /kibibyte/.test(s.table), s.table.slice(0, 120));

  /* swap flips the units */
  await page.selectOption("#units-category", "length");
  await page.waitForTimeout(220);
  await page.locator("#units-swap").click();
  await page.waitForTimeout(220);
  s = await read();
  check("swap flips from and to", s.from === "ft" && s.to === "m", s.from + "->" + s.to);

  /* an empty value gives no number */
  await page.locator("#units-value").fill("");
  await page.waitForTimeout(220);
  s = await read();
  check("an empty value shows a dash", s.result === "—", s.result);
  check("an empty value empties the table", s.rows === 0, String(s.rows));

  /* copy the conversion */
  await page.locator("#units-value").fill("1");
  await page.waitForTimeout(220);
  await page.locator("#units-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the conversion", /1 foot \(ft\) = 0\.3048 metre \(m\)/.test(clip), clip);
};
