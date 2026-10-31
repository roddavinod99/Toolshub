/* Spec: number-base — arbitrary precision base converter */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      result: document.getElementById("number-base-result").textContent.trim(),
      grouped: document.getElementById("number-base-grouped").textContent.trim(),
      error: document.getElementById("number-base-error-text").textContent.trim(),
      errorShown: !document.getElementById("number-base-error").hidden,
      bits: document.getElementById("number-base-bits").textContent.trim(),
      bytes: document.getElementById("number-base-bytes").textContent.trim(),
      power: document.getElementById("number-base-power").textContent.trim(),
      rows: document.querySelectorAll("#number-base-table tr").length,
      table: document.getElementById("number-base-table").textContent,
      from: document.getElementById("number-base-from").value,
      to: document.getElementById("number-base-to").value
    }));

  let s = await read();
  check("defaults to decimal to hex", s.from === "10" && s.to === "16", s.from + "->" + s.to);
  check("255 is ff", s.result === "ff", s.result);
  check("255 is 8 bits in one byte", s.bits === "8" && s.bytes === "1", s.bits + "/" + s.bytes);
  check("255 is not a power of two", s.power === "no", s.power);
  check("five bases are listed", s.rows === 5, String(s.rows));

  await page.locator("#number-base-value").fill("256");
  await page.waitForTimeout(220);
  s = await read();
  check("256 is a power of two", s.power === "yes", s.power);
  check("256 is 100 in hex", s.result === "100", s.result);

  await page.locator("#number-base-value").fill("0xdeadbeef");
  await page.waitForTimeout(220);
  s = await read();
  check("0x prefix overrides the from base", s.result === "deadbeef", s.result);

  await page.locator("#number-base-from").selectOption("10");
  await page.locator("#number-base-to").selectOption("2");
  await page.locator("#number-base-value").fill("10");
  await page.waitForTimeout(220);
  s = await read();
  check("ten is 1010 in binary", s.result === "1010", s.result);

  await page.locator("#number-base-value").fill("0.1");
  await page.waitForTimeout(220);
  s = await read();
  check("0.1 repeats as 0.0(0011) in binary", s.result === "0.0(0011)", s.result);

  await page.locator("#number-base-value").fill("2");
  await page.locator("#number-base-from").selectOption("2");
  await page.waitForTimeout(220);
  s = await read();
  check("a digit outside the base is rejected", s.errorShown && /not a digit in base 2/.test(s.error), s.error);
  check("the rejected value leaves no result", s.result === "—", s.result);

  await page.locator("#number-base-value").fill("1010");
  await page.locator("#number-base-from").selectOption("2");
  await page.locator("#number-base-to").selectOption("10");
  await page.waitForTimeout(220);
  s = await read();
  check("binary 1010 is ten", s.result === "10", s.result);
  await page.locator("#number-base-swap").click();
  await page.waitForTimeout(220);
  s = await read();
  check("swap flips the bases", s.from === "10" && s.to === "2", s.from + "->" + s.to);
  check("swap keeps the value", s.result === "1111110010", s.result);

  await page.locator("#number-base-value").fill("-42");
  await page.locator("#number-base-to").selectOption("16");
  await page.waitForTimeout(220);
  s = await read();
  check("a negative number keeps its sign", s.result === "-2a", s.result);

  await page.locator("#number-base-value").fill("255");
  await page.waitForTimeout(220);
  await page.locator("#number-base-copy").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the result", clip === "ff", clip);

  await page.locator("#number-base-clear").click();
  await page.waitForTimeout(220);
  s = await read();
  check("clear empties the result", s.result === "—", s.result);
  check("clear explains what is missing", /Enter a value/.test(s.error), s.error);
};
