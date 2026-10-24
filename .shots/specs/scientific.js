/* Spec: scientific — notation and significant figures */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      result: document.getElementById("scientific-result").textContent.trim(),
      sci: document.getElementById("scientific-sci").textContent.trim(),
      e: document.getElementById("scientific-e").textContent.trim(),
      eng: document.getElementById("scientific-eng").textContent.trim(),
      plain: document.getElementById("scientific-plain").textContent.trim(),
      si: document.getElementById("scientific-si").textContent.trim(),
      coefficient: document.getElementById("scientific-coefficient").textContent.trim(),
      exponent: document.getElementById("scientific-exponent").textContent.trim(),
      order: document.getElementById("scientific-order").textContent.trim(),
      used: document.getElementById("scientific-used").textContent.trim(),
      shift: document.getElementById("scientific-shift").textContent.trim(),
      error: document.getElementById("scientific-error-text").textContent.trim(),
      errorShown: !document.getElementById("scientific-error").hidden
    }));

  let s = await read();
  check("12345 is 1.23450 × 10^4 at six figures", s.result === "1.23450 × 10^4", s.result);
  check("e notation keeps the trailing zero", s.e === "1.23450e+4", s.e);
  check("engineering uses a multiple of three", s.eng === "12.3450 × 10^3", s.eng);
  check("plain decimal is unchanged", s.plain === "12345", s.plain);
  check("SI prefix is kilo", s.si === "12.3450 k (kilo)", s.si);
  check("the coefficient and exponent are split", s.coefficient === "1.23450" && s.exponent === "4", s.coefficient + "/" + s.exponent);
  check("the order of magnitude is four", s.order === "4", s.order);
  check("six significant figures are used", s.used === "6", s.used);

  await page.locator("#scientific-value").fill("0.00042");
  await page.waitForTimeout(220);
  s = await read();
  check("0.00042 is 4.20000 × 10^-4", s.result === "4.20000 × 10^-4", s.result);
  check("the SI prefix is micro", s.si === "420.000 µ (micro)", s.si);
  check("plain decimal stays plain", s.plain === "0.00042", s.plain);

  await page.locator("#scientific-value").fill("6.022e23");
  await page.waitForTimeout(220);
  s = await read();
  check("Avogadro's number keeps its exponent", s.result === "6.02200 × 10^23", s.result);
  check("the plain form is fully expanded", s.plain === "602200000000000000000000", s.plain);

  await page.locator("#scientific-value").fill("-3.5e-9");
  await page.waitForTimeout(220);
  s = await read();
  check("a negative value keeps its sign", s.result === "-3.50000 × 10^-9", s.result);
  check("the SI prefix is nano", s.si === "-3.50000 n (nano)", s.si);

  await page.locator("#scientific-value").fill("0");
  await page.waitForTimeout(220);
  s = await read();
  check("zero is written as zero", s.result === "0", s.result);
  check("zero has no order of magnitude", s.order === "—", s.order);

  await page.locator("#scientific-value").fill("9.99");
  await page.locator("#scientific-sig").fill("2");
  await page.waitForTimeout(220);
  s = await read();
  check("rounding carries into the next exponent", s.result === "1.0 × 10^1", s.result);
  check("the carried zero is kept as a significant figure", s.used === "2", s.used);

  await page.locator("#scientific-value").fill("12345");
  await page.locator("#scientific-sig").fill("3");
  await page.waitForTimeout(220);
  s = await read();
  check("three significant figures round 12345", s.result === "1.23 × 10^4", s.result);

  await page.locator("#scientific-value").fill("999.9");
  await page.locator("#scientific-sig").fill("3");
  await page.waitForTimeout(220);
  s = await read();
  check("a carry at the prefix boundary moves to kilo", s.si === "1.00 k (kilo)", s.si);

  await page.locator("#scientific-sig").fill("6");
  await page.locator("#scientific-value").fill("6.022 x 10^23");
  await page.waitForTimeout(220);
  s = await read();
  check("the x 10^ form is accepted", s.result === "6.02200 × 10^23", s.result);

  await page.locator("#scientific-value").fill("abc");
  await page.waitForTimeout(220);
  s = await read();
  check("a malformed number is rejected", s.errorShown && /Use a number/.test(s.error), s.error);

  await page.locator("#scientific-value").fill("1e400");
  await page.waitForTimeout(220);
  s = await read();
  check("an overflow is rejected", s.errorShown && /outside the range/.test(s.error), s.error);

  await page.locator("#scientific-value").fill("12345");
  await page.waitForTimeout(220);
  await page.locator("#scientific-copy-all").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy all includes engineering notation", /Engineering:/.test(clip), clip);

  await page.locator("#scientific-clear").click();
  await page.waitForTimeout(220);
  s = await read();
  check("clear empties the result", s.result === "—", s.result);
};
