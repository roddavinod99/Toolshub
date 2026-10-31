/* Spec: roman — strict Roman numeral converter */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      result: document.getElementById("roman-result").textContent.trim(),
      error: document.getElementById("roman-error-text").textContent.trim(),
      errorShown: !document.getElementById("roman-error").hidden,
      steps: document.querySelectorAll("#roman-steps tr").length,
      firstStep: document.querySelector("#roman-steps tr")?.textContent.trim() || "",
      chart: document.querySelectorAll("#roman-chart .chip").length,
      note: document.getElementById("roman-note").textContent.trim()
    }));

  let s = await read();
  check("1994 is MCMXCIV", s.result === "MCMXCIV", s.result);
  check("the working has four tokens", s.steps === 4, String(s.steps));
  check("the first token is M", /^M/.test(s.firstStep), s.firstStep);
  check("seven symbols are shown", s.chart === 7, String(s.chart));

  await page.locator("#roman-value").fill("4");
  await page.waitForTimeout(200);
  s = await read();
  check("4 is IV", s.result === "IV", s.result);

  await page.locator("#roman-value").fill("9");
  await page.waitForTimeout(200);
  s = await read();
  check("9 is IX", s.result === "IX", s.result);

  await page.locator("#roman-value").fill("40");
  await page.waitForTimeout(200);
  s = await read();
  check("40 is XL", s.result === "XL", s.result);

  await page.locator("#roman-value").fill("3999");
  await page.waitForTimeout(200);
  s = await read();
  check("3999 is MMMCMXCIX", s.result === "MMMCMXCIX", s.result);

  await page.locator("#roman-value").fill("0");
  await page.waitForTimeout(200);
  s = await read();
  check("zero is nulla", s.result === "nulla", s.result);
  check("nulla is explained", /no zero symbol/.test(s.note), s.note);

  await page.locator("#roman-value").fill("4000");
  await page.waitForTimeout(200);
  s = await read();
  check("4000 is rejected", s.errorShown && /stop at 3999/.test(s.error), s.error);

  await page.locator("#roman-mode-roman").click();
  await page.waitForTimeout(150);
  await page.locator("#roman-value").fill("MCMXCIV");
  await page.waitForTimeout(200);
  s = await read();
  check("MCMXCIV reads as 1994", s.result === "1994", s.result);

  await page.locator("#roman-value").fill("mcmxciv");
  await page.waitForTimeout(200);
  s = await read();
  check("lowercase is accepted", s.result === "1994", s.result);

  await page.locator("#roman-value").fill("IIII");
  await page.waitForTimeout(200);
  s = await read();
  check("additive IIII is rejected", s.errorShown && /standard form of 4 is IV/.test(s.error), s.error);

  await page.locator("#roman-value").fill("ABC");
  await page.waitForTimeout(200);
  s = await read();
  check("non Roman letters are rejected", /Use only I, V, X, L, C, D and M/.test(s.error), s.error);

  await page.locator("#roman-value").fill("nulla");
  await page.waitForTimeout(200);
  s = await read();
  check("nulla reads as zero", s.result === "0", s.result);

  await page.locator("#roman-value").fill("MCMXCIV");
  await page.waitForTimeout(200);
  await page.locator("#roman-copy").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the number", clip === "1994", clip);

  await page.locator("#roman-clear").click();
  await page.waitForTimeout(200);
  s = await read();
  check("clear empties the result", s.result === "—", s.result);
  check("clear asks for a numeral", /Enter a Roman numeral/.test(s.error), s.error);
};
