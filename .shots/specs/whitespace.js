/* Spec: whitespace — ordered whitespace and invisible-mark cleanup */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      out: document.getElementById("ws-out").value,
      removed: document.getElementById("ws-removed-out").textContent.trim(),
      after: document.getElementById("ws-after-stat").textContent.trim(),
      lines: document.getElementById("ws-lines-stat").textContent.trim(),
      invisible: document.getElementById("ws-invisible-stat").textContent.trim(),
      blank: document.getElementById("ws-blank-stat").textContent.trim(),
      rows: document.getElementById("ws-rows").innerText,
      detail: document.getElementById("ws-detail").textContent,
      error: document.getElementById("ws-error").hidden
        ? ""
        : document.getElementById("ws-error-text").textContent.trim()
    }));

  let s = await read();
  check(
    "default cleanup removes padding, tabs, runs and blank lines",
    s.out === "The quick brown fox\njumps over the lazy dog.\nA tabbed line with extra spaces.",
    s.out
  );
  check("default leaves 77 characters", s.after === "77", s.after);
  check("default leaves three lines", s.lines === "3", s.lines);
  check("default removes one invisible mark", s.invisible === "1", s.invisible);
  check("default removes three blank lines", s.blank === "3", s.blank);
  check("default reports 20 characters removed", s.removed === "20 characters removed", s.removed);
  check("the table records the before and after", /characters\t97\t77/.test(s.rows), s.rows);
  check("working explains the joiner default", /joiners are kept/.test(s.detail), s.detail);

  /* trim lines but keep deliberate inner spacing */
  await page.locator("#ws-input").fill("  a   b  ");
  await page.locator("#ws-collapse").uncheck();
  await page.waitForTimeout(260);
  s = await read();
  check("trim removes the ends only", s.out === "a   b", JSON.stringify(s.out));
  check("trimmed text has no error", s.error === "", s.error);

  /* tab width is applied before collapse is considered */
  await page.locator("#ws-input").fill("a\tb");
  await page.locator("#ws-tabwidth").fill("4");
  await page.waitForTimeout(260);
  s = await read();
  check("a tab becomes four spaces", s.out === "a    b", JSON.stringify(s.out));

  /* joiners are meaningful and kept unless explicitly removed */
  await page.locator("#ws-tabwidth").fill("2");
  await page.locator("#ws-input").fill("a\u200Db");
  await page.locator("#ws-joiners").uncheck();
  await page.waitForTimeout(260);
  s = await read();
  check("a zero-width joiner is kept by default", s.out === "a\u200Db", JSON.stringify(s.out));
  check("a kept joiner is not counted as removed", s.invisible === "0", s.invisible);
  await page.locator("#ws-joiners").check();
  await page.waitForTimeout(260);
  s = await read();
  check("opting in removes the joiner", s.out === "ab", JSON.stringify(s.out));
  check("the removed joiner is counted", s.invisible === "1", s.invisible);

  /* malformed tab width is refused, not ignored */
  await page.locator("#ws-input").fill("a\tb");
  await page.locator("#ws-tabwidth").fill("17");
  await page.waitForTimeout(260);
  s = await read();
  check("a tab width over 16 is refused", /whole number from 0 to 16/i.test(s.error), s.error);
  check("a bad tab width clears the result", s.out === "", JSON.stringify(s.out));

  /* CRLF is normalised only when the box is on */
  await page.locator("#ws-tabwidth").fill("2");
  await page.locator("#ws-input").fill("a\r\nb");
  await page.waitForTimeout(260);
  s = await read();
  check("CRLF becomes LF", s.out === "a\nb", JSON.stringify(s.out));
  check("the result contains no carriage return", s.out.indexOf("\r") < 0, s.out);

  /* copy the clean text */
  await page.locator("#ws-input").fill("a   b");
  await page.locator("#ws-collapse").check();
  await page.waitForTimeout(260);
  await page.locator("#ws-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the clean text", clip === "a b", clip);
};
