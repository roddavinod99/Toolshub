/* Spec: typing-speed — Typing Speed Test */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      inputDisabled: document.getElementById("ts-input").disabled,
      startDisabled: document.getElementById("ts-start").disabled,
      resetDisabled: document.getElementById("ts-reset").disabled,
      passageDisabled: document.getElementById("ts-passage").disabled,
      wpm: document.getElementById("ts-stat-wpm").textContent,
      cpm: document.getElementById("ts-stat-cpm").textContent,
      accuracy: document.getElementById("ts-stat-accuracy").textContent,
      time: document.getElementById("ts-stat-time").textContent,
      inputValue: document.getElementById("ts-input").value
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("starts with input disabled", s.inputDisabled === true, s.inputDisabled);
  check("starts with start enabled", s.startDisabled === false, s.startDisabled);
  check("starts with reset disabled", s.resetDisabled === true, s.resetDisabled);
  check("starts with passage selectable", s.passageDisabled === false, s.passageDisabled);
  check("starts with zero WPM", s.wpm === "0", s.wpm);
  check("starts with zero CPM", s.cpm === "0", s.cpm);
  check("starts with zero accuracy", s.accuracy === "0%", s.accuracy);
  check("starts with zero time", s.time === "0s", s.time);

  /* --------------------------------------------------------------- start test */

  await page.locator("#ts-start").click();
  await page.waitForTimeout(300);
  s = await read();
  check("input enabled after start", s.inputDisabled === false, s.inputDisabled);
  check("start disabled after start", s.startDisabled === true, s.startDisabled);
  check("reset enabled after start", s.resetDisabled === false, s.resetDisabled);
  check("passage disabled after start", s.passageDisabled === true, s.passageDisabled);

  /* --------------------------------------------------------------- typing */

  await page.locator("#ts-input").focus();
  await page.locator("#ts-input").type("The quick brown fox jumps over the lazy dog");
  await page.waitForTimeout(500);
  s = await read();
  check("input shows typed text",
    s.inputValue === "The quick brown fox jumps over the lazy dog", s.inputValue);
  check("WPM is greater than zero", Number(s.wpm) > 0, s.wpm);
  check("CPM is greater than zero", Number(s.cpm) > 0, s.cpm);

  /* --------------------------------------------------------------- reset */

  await page.locator("#ts-reset").click();
  await page.waitForTimeout(300);
  s = await read();
  check("reset returns input disabled", s.inputDisabled === true, s.inputDisabled);
  check("reset returns start enabled", s.startDisabled === false, s.startDisabled);
  check("reset returns reset disabled", s.resetDisabled === true, s.resetDisabled);
  check("reset clears WPM", s.wpm === "0", s.wpm);
  check("reset clears CPM", s.cpm === "0", s.cpm);
};
