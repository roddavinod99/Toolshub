/* Spec: fraction — exact decimal and fraction conversion */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      result: document.getElementById("fraction-result").textContent.trim(),
      simplified: document.getElementById("fraction-simplified").textContent.trim(),
      mixed: document.getElementById("fraction-mixed").textContent.trim(),
      decimal: document.getElementById("fraction-decimal").textContent.trim(),
      percent: document.getElementById("fraction-percent").textContent.trim(),
      approx: document.getElementById("fraction-approx").textContent.trim(),
      steps: document.getElementById("fraction-steps").textContent,
      error: document.getElementById("fraction-error-text").textContent.trim(),
      errorShown: !document.getElementById("fraction-error").hidden,
      maxDen: document.getElementById("fraction-max-den-value").textContent.trim()
    }));

  let s = await read();
  check("0.75 is 3/4", s.result === "3/4", s.result);
  check("0.75 reads as 75%", s.percent === "75%", s.percent);
  check("0.75 has no whole part", s.mixed === "3/4", s.mixed);
  check("the approximation is exact", /3\/4 \(error exact\)/.test(s.approx), s.approx);

  await page.locator("#fraction-value").fill("0.1");
  await page.waitForTimeout(220);
  s = await read();
  check("0.1 is 1/10", s.result === "1/10", s.result);

  await page.locator("#fraction-value").fill("0.333...");
  await page.waitForTimeout(220);
  s = await read();
  check("0.333... is 1/3", s.result === "1/3", s.result);
  check("1/3 repeats as 0.(3)", s.decimal === "0.(3)", s.decimal);

  await page.locator("#fraction-value").fill("0.1(6)");
  await page.waitForTimeout(220);
  s = await read();
  check("0.1(6) is 1/6", s.result === "1/6", s.result);

  await page.locator("#fraction-value").fill("1.5");
  await page.waitForTimeout(220);
  s = await read();
  check("1.5 is 3/2", s.result === "3/2", s.result);
  check("3/2 is 1 1/2 as a mixed number", s.mixed === "1 1/2", s.mixed);

  await page.locator("#fraction-value").fill("-2.25");
  await page.waitForTimeout(220);
  s = await read();
  check("-2.25 is -9/4", s.result === "-9/4", s.result);
  check("the mixed number keeps the sign", s.mixed === "-2 1/4", s.mixed);

  await page.locator("#fraction-value").fill("1.234567890123456789");
  await page.waitForTimeout(220);
  s = await read();
  check("a long decimal keeps every digit", s.result === "1234567890123456789/1000000000000000000", s.result);

  await page.locator("#fraction-mode-fraction").click();
  await page.waitForTimeout(150);
  await page.locator("#fraction-value").fill("22/7");
  await page.waitForTimeout(220);
  s = await read();
  check("22/7 repeats as 3.(142857)", s.decimal === "3.(142857)", s.decimal);
  check("22/7 is 3 1/7", s.mixed === "3 1/7", s.mixed);
  check("22/7 is above 314%", /^314\./.test(s.percent), s.percent);

  await page.locator("#fraction-value").fill("1 1/2");
  await page.waitForTimeout(220);
  s = await read();
  check("a mixed number reads as 1.5", s.decimal === "1.5", s.decimal);

  await page.locator("#fraction-value").fill("3/0");
  await page.waitForTimeout(220);
  s = await read();
  check("a zero denominator is rejected", s.errorShown && /cannot be zero/.test(s.error), s.error);

  await page.locator("#fraction-value").fill("abc");
  await page.waitForTimeout(220);
  s = await read();
  check("a malformed fraction is rejected", s.errorShown && /Use a\/b/.test(s.error), s.error);

  await page.locator("#fraction-mode-decimal").click();
  await page.waitForTimeout(150);
  await page.locator("#fraction-value").fill("0.3333");
  await page.locator("#fraction-max-den").fill("10");
  await page.waitForTimeout(220);
  s = await read();
  check("the approximation slider updates its label", s.maxDen === "10", s.maxDen);
  check("0.3333 approximates to 1/3 at denominator 10", /1\/3 \(error /.test(s.approx), s.approx);

  await page.locator("#fraction-max-den").fill("10000");
  await page.waitForTimeout(220);
  s = await read();
  check("a larger bound finds the exact value", /3333\/10000 \(error exact\)/.test(s.approx), s.approx);

  await page.locator("#fraction-copy-all").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy all includes the simplified fraction", /Simplified: 3333\/10000/.test(clip), clip);

  await page.locator("#fraction-clear").click();
  await page.waitForTimeout(220);
  s = await read();
  check("clear empties the result", s.result === "—", s.result);
};
