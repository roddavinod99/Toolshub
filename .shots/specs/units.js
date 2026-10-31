/* Spec: units — unit converter */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      result: document.getElementById("units-result").textContent.trim(),
      oneline: document.getElementById("units-oneline").textContent.trim(),
      rows: document.querySelectorAll("#units-table tr").length,
      table: document.getElementById("units-table").textContent,
      categories: document.querySelectorAll("#units-category option").length,
      from: document.getElementById("units-from").value,
      to: document.getElementById("units-to").value
    }));

  /* default: length, metre to foot */
  let s = await read();
  check("default is metre to foot", s.from === "m" && s.to === "ft", s.from + "->" + s.to);
  check("one metre is 3.2808399 feet", /1 metre \(m\) = 3\.2808399 foot \(ft\)/.test(s.result), s.result);
  check("one metre line matches", s.oneline === "1 metre (m) = 3.2808399 foot (ft)", s.oneline);
  check("nine length units listed", s.rows === 9, String(s.rows));
  check("fifteen categories are offered", s.categories === 15, String(s.categories));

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

  /* pressure: NIST SP 811 factor for psi, standard atmosphere */
  await page.selectOption("#units-category", "pressure");
  await page.waitForTimeout(220);
  await page.locator("#units-value").fill("1");
  await page.waitForTimeout(220);
  s = await read();
  check("one bar is 14.503774 psi", /1 bar = 14\.503774 pound per square inch \(psi\)/.test(s.result), s.result);
  check("ten pressure units listed", s.rows === 10, String(s.rows));
  await page.selectOption("#units-from", "atm");
  await page.selectOption("#units-to", "hpa");
  await page.waitForTimeout(220);
  s = await read();
  check("one atmosphere is 1013.25 hPa", /1 atmosphere \(atm\) = 1013\.25 hectopascal \(hPa\)/.test(s.result), s.result);
  await page.selectOption("#units-from", "psi");
  await page.selectOption("#units-to", "pa");
  await page.waitForTimeout(220);
  s = await read();
  check("one psi is 6894.7573 pascal", /1 pound per square inch \(psi\) = 6894\.7573 pascal \(Pa\)/.test(s.result), s.result);

  /* energy: kWh is exactly 3.6 MJ, BTU is the IT value */
  await page.selectOption("#units-category", "energy");
  await page.waitForTimeout(220);
  await page.locator("#units-value").fill("1");
  await page.waitForTimeout(220);
  s = await read();
  check("one kWh is 3.6 MJ", /1 kilowatt hour \(kWh\) = 3\.6 megajoule \(MJ\)/.test(s.result), s.result);
  check("ten energy units listed", s.rows === 10, String(s.rows));
  await page.selectOption("#units-from", "btu");
  await page.selectOption("#units-to", "j");
  await page.waitForTimeout(220);
  s = await read();
  check("one BTU is 1055.0559 joule", /1 British thermal unit \(BTU\) = 1055\.0559 joule \(J\)/.test(s.result), s.result);

  /* power: mechanical horsepower against metric horsepower */
  await page.selectOption("#units-category", "power");
  await page.waitForTimeout(220);
  await page.locator("#units-value").fill("1");
  await page.waitForTimeout(220);
  s = await read();
  check("one kilowatt is 1.3410221 horsepower", /1 kilowatt \(kW\) = 1\.3410221 horsepower \(mechanical\)/.test(s.result), s.result);
  check("eight power units listed", s.rows === 8, String(s.rows));
  await page.selectOption("#units-from", "ps");
  await page.selectOption("#units-to", "w");
  await page.waitForTimeout(220);
  s = await read();
  check("one metric horsepower is 735.49875 watt", /1 metric horsepower \(PS\) = 735\.49875 watt \(W\)/.test(s.result), s.result);

  /* frequency, including the rpm reciprocal */
  await page.selectOption("#units-category", "frequency");
  await page.waitForTimeout(220);
  await page.locator("#units-value").fill("1");
  await page.waitForTimeout(220);
  s = await read();
  check("one gigahertz is 1000 megahertz", /1 gigahertz \(GHz\) = 1000 megahertz \(MHz\)/.test(s.result), s.result);
  check("six frequency units listed", s.rows === 6, String(s.rows));
  await page.selectOption("#units-from", "rpm");
  await page.selectOption("#units-to", "hz");
  await page.locator("#units-value").fill("60");
  await page.waitForTimeout(220);
  s = await read();
  check("60 rpm is 1 hertz", /60 revolutions per minute \(rpm\) = 1 hertz \(Hz\)/.test(s.result), s.result);
  await page.locator("#units-swap").click();
  await page.waitForTimeout(220);
  await page.locator("#units-value").fill("1");
  await page.waitForTimeout(220);
  s = await read();
  check("one hertz is 60 rpm", /1 hertz \(Hz\) = 60 revolutions per minute \(rpm\)/.test(s.result), s.result);

  /* angle: a half turn is pi radians, a turn is 360 degrees */
  await page.selectOption("#units-category", "angle");
  await page.waitForTimeout(220);
  await page.locator("#units-value").fill("180");
  await page.waitForTimeout(220);
  s = await read();
  check("180 degrees is 3.1415927 radians", /180 degree \(°\) = 3\.1415927 radian \(rad\)/.test(s.result), s.result);
  check("seven angle units listed", s.rows === 7, String(s.rows));
  await page.selectOption("#units-from", "turn");
  await page.selectOption("#units-to", "deg");
  await page.locator("#units-value").fill("1");
  await page.waitForTimeout(220);
  s = await read();
  check("one turn is 360 degrees", /1 turn = 360 degree \(°\)/.test(s.result), s.result);

  /* fuel economy: the reciprocal, zero as infinity, and singular names */
  await page.selectOption("#units-category", "fuel");
  await page.waitForTimeout(220);
  await page.locator("#units-value").fill("5");
  await page.waitForTimeout(220);
  s = await read();
  check("5 L/100km is 47.042917 mpg", /5 litres per 100 km \(L\/100km\) = 47\.042917 miles per US gallon \(mpg\)/.test(s.result), s.result);
  check("five fuel units listed", s.rows === 5, String(s.rows));
  check("the one-unit line uses the reciprocal", /1 litre per 100 km \(L\/100km\) = 235\.21458 miles per US gallon \(mpg\)/.test(s.oneline), s.oneline);
  await page.locator("#units-value").fill("0");
  await page.waitForTimeout(220);
  s = await read();
  check("zero consumption is infinity", /0 litres per 100 km \(L\/100km\) = ∞/.test(s.result), s.result);
  await page.locator("#units-value").fill("235.214583");
  await page.waitForTimeout(220);
  s = await read();
  check("a count of one singularises the unit", /= 1 mile per US gallon \(mpg\)/.test(s.result), s.result);

  /* data rate: bits against bytes, decimal against binary */
  await page.selectOption("#units-category", "datarate");
  await page.waitForTimeout(220);
  await page.locator("#units-value").fill("100");
  await page.waitForTimeout(220);
  s = await read();
  check("100 Mbit/s is 12.5 MB/s", /100 megabit per second \(Mbit\/s\) = 12\.5 megabyte per second \(MB\/s\)/.test(s.result), s.result);
  check("eleven data rate units listed", s.rows === 11, String(s.rows));
  check("the table keeps Mbit and MiB apart", /megabit per second/.test(s.table) && /mebibyte per second/.test(s.table), s.table.slice(0, 120));
  await page.selectOption("#units-from", "gbps");
  await page.selectOption("#units-to", "mbs");
  await page.locator("#units-value").fill("1");
  await page.waitForTimeout(220);
  s = await read();
  check("one Gbit/s is 125 MB/s", /1 gigabit per second \(Gbit\/s\) = 125 megabyte per second \(MB\/s\)/.test(s.result), s.result);
  await page.locator("#units-swap").click();
  await page.waitForTimeout(220);
  await page.selectOption("#units-to", "mbps");
  await page.locator("#units-value").fill("1");
  await page.waitForTimeout(220);
  s = await read();
  check("one MB/s is 8 Mbit/s", /1 megabyte per second \(MB\/s\) = 8 megabit per second \(Mbit\/s\)/.test(s.result), s.result);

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
