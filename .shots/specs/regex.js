/* Spec: regex — Regex Tester */
module.exports = async function (page, check) {
  const state = () =>
    page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll("#rx-rows tr")).map((r) =>
        Array.from(r.querySelectorAll("td")).map((c) => c.textContent)
      );
      const groupRows = Array.from(
        document.querySelectorAll("#rx-groups-pane tbody tr")
      ).map((r) => Array.from(r.querySelectorAll("td")).map((c) => c.textContent));
      return {
        count: document.getElementById("rx-count").textContent,
        error: document.getElementById("rx-error").innerText,
        rows: rows,
        groupRows: groupRows,
        out: document.getElementById("rx-out").textContent,
        parts: Array.from(document.querySelectorAll("#rx-parts li")).map((li) => li.innerText),
        state: document.getElementById("rx-state").textContent
      };
    });

  await page.waitForTimeout(250);
  let v = await state();
  check("two matches in the sample subject", v.count === "2 matches", v.count);
  check("the first match starts at 11", v.rows[0] && v.rows[0][1] === "11", JSON.stringify(v.rows[0]));
  check("the first match is the whole address", v.rows[0] && v.rows[0][3] === "ada@example.com",
    JSON.stringify(v.rows[0]));
  check("the second match is the other address", v.rows[1] && v.rows[1][3] === "grace@example.org",
    JSON.stringify(v.rows[1]));
  check("the groups are listed", v.groupRows.length === 2, JSON.stringify(v.groupRows));
  check("group one is the local part", v.groupRows[0] && v.groupRows[0][1] === "ada",
    JSON.stringify(v.groupRows[0]));
  check("group three is the domain suffix", v.groupRows[0] && v.groupRows[0][3] === "com",
    JSON.stringify(v.groupRows[0]));
  check("the replacement is applied", v.out.indexOf("ada at example.com") >= 0, v.out);
  check("the pattern is echoed with its flags", /\(\\w\+\)@/.test(v.state), v.state);
  check("the breakdown lists the parts", v.parts.length >= 8, v.parts.length);  check("the breakdown explains a quantifier", /zero or more|one or more/.test(v.parts.join(" | ")),
    v.parts.join(" | "));
  check("the breakdown explains the groups", /captured as group 1/.test(v.parts.join(" | ")),
    v.parts.join(" | "));

  /* the global flag off finds only the first match */
  await page.locator("#rx-flag-g").uncheck();
  await page.waitForTimeout(250);
  v = await state();
  check("without the g flag only one match is found", v.count === "1 match", v.count);

  /* case insensitive */
  await page.locator("#rx-pattern").fill("HELLO");
  await page.locator("#rx-flag-i").check();
  await page.locator("#rx-flag-g").check();
  await page.locator("#rx-subject").fill("say hello to HELLO");
  await page.waitForTimeout(250);
  v = await state();
  check("the i flag ignores case", v.count === "2 matches", v.count);

  /* named groups */
  await page.locator("#rx-flag-i").uncheck();
  await page.locator("#rx-pattern").fill("(?<user>\\w+)@(?<host>\\w+)");
  await page.locator("#rx-subject").fill("ada@example");
  await page.waitForTimeout(250);
  v = await state();
  check("named groups are captured", v.groupRows.length === 1, JSON.stringify(v.groupRows));
  check("the named group value is shown", v.groupRows[0] && v.groupRows[0][1] === "ada",
    JSON.stringify(v.groupRows[0]));
  check("the named group is named in the header", /user/.test(v.parts.join(" | ")) ||
    (await page.locator("#rx-groups-pane thead").innerText()).indexOf("user") >= 0,
    await page.locator("#rx-groups-pane thead").innerText());

  /* the replacement template with $& */
  await page.locator("#rx-pattern").fill("world");
  await page.locator("#rx-subject").fill("hello world");
  await page.locator("#rx-replace").fill("[$&]");
  await page.waitForTimeout(250);
  v = await state();
  check("the whole match can be replaced", v.out === "hello [world]", v.out);

  /* $1 in the template */
  await page.locator("#rx-pattern").fill("(a)(b)");
  await page.locator("#rx-subject").fill("ab");
  await page.locator("#rx-replace").fill("$2$1");
  await page.waitForTimeout(250);
  v = await state();
  check("groups can be reordered in the replacement", v.out === "ba", v.out);

  /* a syntax error is reported with a position */
  await page.locator("#rx-pattern").fill("(\\w+");
  await page.waitForTimeout(250);
  v = await state();
  check("a broken pattern is reported", v.error.length > 10, v.error);
  check("the error names the problem", /group|parenthes|escape|bracket/i.test(v.error), v.error);
  check("the error gives a position", /character \d+/.test(v.error), v.error);
  check("the match count is cleared", /error/.test(v.count), v.count);

  /* an empty subject is handled */
  await page.locator("#rx-pattern").fill("abc");
  await page.locator("#rx-subject").fill("");
  await page.waitForTimeout(250);
  v = await state();
  check("an empty subject gives no matches", v.count === "0 matches", v.count);
  check("an empty subject is not an error", v.error === "", v.error);

  /* a pattern that matches an empty string does not hang */
  await page.locator("#rx-pattern").fill("a*");
  await page.locator("#rx-subject").fill("aaa");
  await page.locator("#rx-flag-g").check();
  await page.waitForTimeout(250);
  v = await state();
  check("an empty match is handled", v.count === "2 matches", v.count);

  /* the sticky flag pins the match to the last position */
  await page.locator("#rx-pattern").fill("a");
  await page.locator("#rx-subject").fill("aaa");
  await page.locator("#rx-flag-y").check();
  await page.locator("#rx-flag-g").check();
  await page.waitForTimeout(250);
  v = await state();
  check("the sticky flag finds the three a", v.count === "3 matches", v.count);
};
