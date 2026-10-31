/* Spec: find-replace — literal and regular-expression replacement */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      out: document.getElementById("fr-out").value,
      count: document.getElementById("fr-count-out").textContent.trim(),
      matches: document.getElementById("fr-match-stat").textContent.trim(),
      mode: document.getElementById("fr-mode-stat").textContent.trim(),
      before: document.getElementById("fr-before").textContent.trim(),
      after: document.getElementById("fr-after").textContent.trim(),
      table: document.getElementById("fr-rows").innerText,
      detail: document.getElementById("fr-detail").textContent,
      error: document.getElementById("fr-error").hidden
        ? ""
        : document.getElementById("fr-error-text").textContent.trim()
    }));

  let s = await read();
  check("default finds four lower-case colour matches", s.matches === "4", s.matches);
  check("default count line says four matches", s.count === "4 matches", s.count);
  check("default mode is literal", s.mode === "literal", s.mode);
  check("default replaces all four", /colour-coded/.test(s.out) && /says colour/.test(s.out), s.out);
  check("default leaves capitalised Color alone", /Color theory/.test(s.out), s.out);
  check("the detail explains literal dollars", /literal, \$ has no special meaning/.test(s.detail), s.detail);

  /* regular expressions and capture groups */
  await page.locator("#fr-text").fill("2026-10-23\n1999-12-31");
  await page.locator("#fr-find").fill("(\\d{4})-(\\d{2})-(\\d{2})");
  await page.locator("#fr-replace").fill("$3/$2/$1");
  await page.locator("#fr-mode").selectOption("regex");
  await page.waitForTimeout(280);
  s = await read();
  check("the date regex finds two matches", s.matches === "2", s.matches);
  check("the capture groups reorder the date", s.out === "23/10/2026\n31/12/1999", s.out);
  check("regex mode is reported", s.mode === "regex", s.mode);

  /* whole words only */
  await page.locator("#fr-text").fill("cat category cat.");
  await page.locator("#fr-find").fill("cat");
  await page.locator("#fr-replace").fill("dog");
  await page.locator("#fr-mode").selectOption("literal");
  await page.locator("#fr-word").check();
  await page.waitForTimeout(280);
  s = await read();
  check("whole words finds two cats", s.matches === "2", s.matches);
  check("whole words leaves category alone", s.out === "dog category dog.", s.out);
  await page.locator("#fr-word").uncheck();

  /* case-insensitive, first only */
  await page.locator("#fr-text").fill("Color color");
  await page.locator("#fr-find").fill("color");
  await page.locator("#fr-replace").fill("X");
  await page.locator("#fr-case").uncheck();
  await page.locator("#fr-all").uncheck();
  await page.waitForTimeout(280);
  s = await read();
  check("first-only finds one match", s.matches === "1", s.matches);
  check("the first match is replaced and the second is kept", s.out === "X color", s.out);

  /* zero-length matches still get every line */
  await page.locator("#fr-text").fill("a\nb");
  await page.locator("#fr-find").fill("^");
  await page.locator("#fr-replace").fill("> ");
  await page.locator("#fr-mode").selectOption("regex");
  await page.locator("#fr-multi").check();
  await page.locator("#fr-all").check();
  await page.waitForTimeout(280);
  s = await read();
  check("the start-of-line regex finds two lines", s.matches === "2", s.matches);
  check("both lines get the prefix", s.out === "> a\n> b", s.out);
  check("the empty match is explained in the table", /empty match/.test(s.table), s.table);

  /* invalid regex is an error, not a crash */
  await page.locator("#fr-find").fill("[");
  await page.waitForTimeout(280);
  s = await read();
  check("an invalid regex is refused", /Invalid regular expression/i.test(s.error), s.error);
  check("an invalid regex clears the count", s.count === "—", s.count);

  /* an empty find is refused */
  await page.locator("#fr-find").fill("");
  await page.waitForTimeout(280);
  s = await read();
  check("an empty find is refused", /Enter something to find/i.test(s.error), s.error);

  /* copy the replaced text */
  await page.locator("#fr-text").fill("a");
  await page.locator("#fr-find").fill("a");
  await page.locator("#fr-replace").fill("A");
  await page.locator("#fr-mode").selectOption("literal");
  await page.waitForTimeout(280);
  await page.locator("#fr-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the replaced text", clip === "A", clip);
};
