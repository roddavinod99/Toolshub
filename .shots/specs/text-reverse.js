/* Spec: text-reverse — grapheme-aware text reversal */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      input: document.getElementById("tr-in").value,
      out: document.getElementById("tr-out").textContent,
      count: document.getElementById("tr-count").textContent,
      graphemes: document.getElementById("tr-graphemes").textContent,
      modeName: document.getElementById("tr-mode-name").textContent,
      activeMode: document.querySelector("#tr-modes button[aria-pressed='true']") ?
        document.querySelector("#tr-modes button[aria-pressed='true']").getAttribute("data-mode") : ""
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("starts empty", s.input === "", s.input);
  check("result starts empty", s.out === "", s.out);
  check("count shows zero characters", /0 characters/.test(s.count), s.count);
  check("graphemes shows zero", /0 graphemes/.test(s.graphemes), s.graphemes);
  check("default mode is whole text", s.activeMode === "whole", s.activeMode);
  check("mode name shows Whole text", s.modeName === "Whole text", s.modeName);

  /* --------------------------------------------------------------- whole */

  await page.locator("#tr-in").fill("abcdef");
  await page.waitForTimeout(300);
  s = await read();
  check("reverses whole text", s.out === "fedcba", s.out);

  /* --------------------------------------------------------------- emoji / graphemes */

  /* A single-emoji code point must survive reversal whole. */
  await page.locator("#tr-in").fill("a😀b");
  await page.waitForTimeout(300);
  s = await read();
  check("emoji stays intact in reversal", s.out === "b😀a", s.out);

  /* Regional indicator pair (flag) must stay intact. */
  await page.locator("#tr-in").fill("a🇫🇷b");
  await page.waitForTimeout(300);
  s = await read();
  check("regional indicator pair stays intact", s.out === "b🇫🇷a", s.out);

  /* Grapheme count must not exceed raw character count (proves surrogate
     pairs are not split into separate code units). */
  await page.locator("#tr-in").fill("ab😀cd");
  await page.waitForTimeout(300);
  s = await read();
  check("grapheme count is at most character count",
    parseInt(s.graphemes, 10) <= parseInt(s.count, 10),
    s.graphemes + " vs " + s.count);

  /* --------------------------------------------------------------- word order */

  await page.locator("#tr-mode-words").click();
  await page.waitForTimeout(300);
  s = await read();
  check("active mode is words", s.activeMode === "words", s.activeMode);
  check("mode name shows Word order", s.modeName === "Word order", s.modeName);

  await page.locator("#tr-in").fill("one two three");
  await page.waitForTimeout(300);
  s = await read();
  check("reverses word order", s.out === "three two one", s.out);

  /* preserve multiple spaces between words */
  await page.locator("#tr-in").fill("one   two");
  await page.waitForTimeout(300);
  s = await read();
  check("preserves multiple spaces", s.out === "two   one", JSON.stringify(s.out));

  /* --------------------------------------------------------------- line order */

  await page.locator("#tr-mode-lines").click();
  await page.waitForTimeout(300);
  s = await read();
  check("active mode is lines", s.activeMode === "lines", s.activeMode);

  await page.locator("#tr-in").fill("first line\nsecond line\nthird line");
  await page.waitForTimeout(300);
  s = await read();
  check("reverses line order", s.out === "third line\nsecond line\nfirst line", JSON.stringify(s.out));

  /* --------------------------------------------------------------- per word */

  await page.locator("#tr-mode-per-word").click();
  await page.waitForTimeout(300);
  s = await read();
  check("active mode is per-word", s.activeMode === "per-word", s.activeMode);

  await page.locator("#tr-in").fill("hello world");
  await page.waitForTimeout(300);
  s = await read();
  check("reverses characters inside each word", s.out === "olleh dlrow", s.out);

  /* per-word with emoji inside a word */
  await page.locator("#tr-in").fill("hi👋 bye");
  await page.waitForTimeout(300);
  s = await read();
  check("per-word keeps emoji intact", s.out === "👋ih eyb", s.out);

  /* --------------------------------------------------------------- samples */

  await page.locator("#tr-samples button").first().click();
  await page.waitForTimeout(300);
  s = await read();
  check("sample loads text", s.input.indexOf("quick brown fox") > -1, s.input.slice(0, 60));
  check("sample produces output", s.out.length > 0, s.out.slice(0, 60));

  /* --------------------------------------------------------------- clear */

  await page.locator("#tr-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties input", s.input === "", s.input);
  check("clear empties output", s.out === "", s.out);

  /* --------------------------------------------------------------- apply as source */

  await page.locator("#tr-in").fill("abc");
  await page.waitForTimeout(300);
  await page.locator("#tr-apply").click();
  await page.waitForTimeout(300);
  s = await read();
  check("apply copies result into input", s.input === "cba", s.input);

  /* --------------------------------------------------------------- copy */

  await page.locator("#tr-in").fill("xyz");
  await page.waitForTimeout(300);
  await page.locator("#tr-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives reversed text", clip === "zyx", clip);

  /* --------------------------------------------------------------- download */

  /* Make sure we're in whole-text mode so the filename is whole.txt. */
  await page.locator("#tr-mode-whole").click();
  await page.waitForTimeout(300);
  const download = page.waitForEvent("download");
  await page.locator("#tr-download").click();
  const file = await download;
  check("download is named whole.txt", file.suggestedFilename() === "whole.txt", file.suggestedFilename());
};
