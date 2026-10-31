/* Spec: random — cryptographic random numbers, strings and bytes */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      text: document.getElementById("rnd-output").innerText,
      lines: document.getElementById("rnd-output").innerText.split("\n").filter(Boolean),
      count: document.getElementById("rnd-count-out").textContent,
      values: document.getElementById("rnd-stat-values").textContent,
      space: document.getElementById("rnd-stat-space").textContent,
      bits: document.getElementById("rnd-stat-bits").textContent,
      total: document.getElementById("rnd-stat-total").textContent,
      error: document.getElementById("rnd-error").hidden
        ? ""
        : document.getElementById("rnd-error-text").textContent,
      unique: document.getElementById("rnd-unique").checked,
      sort: document.getElementById("rnd-sort").checked
    }));

  async function generate() {
    await page.locator("#rnd-generate").click();
    await page.waitForTimeout(120);
  }

  /* ------------------------------------------------------------- numbers */

  let s = await read();
  let nums = s.lines.map(Number);
  check("ten values are drawn by default", nums.length === 10, s.lines.length);
  check("every value is a whole number", nums.every((n) => Number.isInteger(n)), s.lines.join(","));
  check("every value is inside 1 to 100", nums.every((n) => n >= 1 && n <= 100), s.lines.join(","));
  check("no repeats when the box is checked", new Set(nums).size === nums.length, s.lines.join(","));
  check("the count label says ten values", s.count === "10 values", s.count);
  check("the space is the range width", s.space === "100", s.space);
  check("log2(100) is 6.64 bits", s.bits === "6.64", s.bits);
  check("ten draws carry 66.44 bits", s.total === "66.44", s.total);

  /* the lottery preset is 6 of 49, sorted */
  await page.locator('[data-rnd-preset="lottery"]').click();
  await page.waitForTimeout(120);
  s = await read();
  nums = s.lines.map(Number);
  check("the lottery preset draws six values", nums.length === 6, s.lines.length);
  check("lottery values stay in 1 to 49", nums.every((n) => n >= 1 && n <= 49), s.lines.join(","));
  check("lottery values are unique", new Set(nums).size === 6, s.lines.join(","));
  check("lottery values are sorted", nums.every((n, i) => i === 0 || nums[i - 1] <= n), s.lines.join(","));
  check("the sorted preset checks the sort box", s.sort === true, s.sort);

  /* a dice roll allows repeats */
  await page.locator('[data-rnd-preset="d6"]').click();
  await page.waitForTimeout(120);
  s = await read();
  nums = s.lines.map(Number);
  check("the d6 preset rolls ten dice", nums.length === 10, s.lines.length);
  check("dice values stay on the die", nums.every((n) => n >= 1 && n <= 6), s.lines.join(","));
  check("the dice preset allows repeats", s.unique === false, s.unique);

  /* impossible unique draw */
  await page.locator("#rnd-min").fill("1");
  await page.locator("#rnd-max").fill("1");
  await page.locator("#rnd-count").fill("5");
  await page.locator("#rnd-unique").check();
  await generate();
  s = await read();
  check("an impossible unique draw is explained", /only holds 1 value/.test(s.error), s.error);
  check("an error clears the output", s.text === "—", s.text);

  await page.locator("#rnd-max").fill("10");
  await page.locator("#rnd-count").fill("20");
  await generate();
  s = await read();
  check("a count above the range is refused", /only holds 10 values/.test(s.error), s.error);

  await page.locator("#rnd-count").fill("5");
  await page.locator("#rnd-min").fill("10");
  await page.locator("#rnd-max").fill("1");
  await generate();
  s = await read();
  check("a reversed range is refused", /minimum must be less than or equal/.test(s.error), s.error);

  await page.locator("#rnd-min").fill("");
  await generate();
  s = await read();
  check("an empty minimum is refused", /Enter both a minimum/.test(s.error), s.error);

  await page.locator("#rnd-min").fill("1.5");
  await page.locator("#rnd-max").fill("10");
  await generate();
  s = await read();
  check("a fractional bound is refused", /whole numbers/.test(s.error), s.error);

  /* ------------------------------------------------------------- strings */

  await page.locator("#rnd-min").fill("1");
  await page.locator("#rnd-max").fill("100");
  await page.locator("#rnd-mode-string").click();
  await page.waitForTimeout(120);
  await page.locator("#rnd-length").fill("16");
  await page.locator("#rnd-strings").fill("5");
  await page.locator("#rnd-lower").check();
  await page.locator("#rnd-upper").check();
  await page.locator("#rnd-digits").check();
  await page.locator("#rnd-symbols").uncheck();
  await page.locator("#rnd-ambiguous").uncheck();
  await page.locator("#rnd-custom").fill("");
  await generate();
  s = await read();
  check("five strings are drawn", s.lines.length === 5, s.lines.length);
  check("each string is sixteen characters", s.lines.every((l) => l.length === 16),
    s.lines.map((l) => l.length).join(","));
  check("strings use the chosen alphabet", s.lines.every((l) => /^[A-Za-z0-9]+$/.test(l)),
    s.lines.join(" | "));
  check("look-alikes are removed by default", s.lines.every((l) => !/[0O1lI|`'"]/.test(l)),
    s.lines.join(" | "));

  /* a custom alphabet is the whole alphabet */
  await page.locator("#rnd-lower").uncheck();
  await page.locator("#rnd-upper").uncheck();
  await page.locator("#rnd-digits").uncheck();
  await page.locator("#rnd-custom").fill("xyz");
  await page.locator("#rnd-length").fill("12");
  await page.locator("#rnd-strings").fill("3");
  await generate();
  s = await read();
  check("a custom alphabet is honoured", s.lines.length === 3 && s.lines.every((l) => /^[xyz]{12}$/.test(l)),
    s.lines.join(" | "));
  check("the space is the alphabet size", s.space === "3", s.space);

  await page.locator("#rnd-custom").fill("");
  await generate();
  s = await read();
  check("an empty alphabet is refused", /at least one character set/.test(s.error), s.error);

  /* --------------------------------------------------------------- bytes */

  await page.locator("#rnd-mode-bytes").click();
  await page.waitForTimeout(120);
  await page.locator("#rnd-byte-count").fill("32");
  await page.locator("#rnd-byte-format").selectOption("hex");
  await generate();
  s = await read();
  check("32 bytes are shown as 64 hex digits", /^[0-9a-f]{64}$/.test(s.text), s.text.slice(0, 40));
  check("the byte count is labelled", s.count === "32 bytes", s.count);
  check("the byte total is 256 bits", s.total === "256", s.total);

  await page.locator("#rnd-byte-format").selectOption("base64");
  await generate();
  s = await read();
  check("32 bytes are 44 Base64 characters", /^[A-Za-z0-9+/]{43}=$/.test(s.text), s.text);

  await page.locator("#rnd-byte-format").selectOption("base64url");
  await generate();
  s = await read();
  check("Base64URL carries no plus or slash", !/[+/]/.test(s.text), s.text);

  /* copy and download */
  await page.locator("#rnd-copy").click();
  await page.waitForTimeout(200);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the generated text", clip === s.text && clip.length > 0, clip.slice(0, 40));

  const download = page.waitForEvent("download");
  await page.locator("#rnd-download").click();
  const file = await download;
  check("the download is named for the mode", file.suggestedFilename() === "random-bytes.txt",
    file.suggestedFilename());

  await page.locator("#rnd-clear").click();
  await page.waitForTimeout(120);
  s = await read();
  check("clear empties the output", s.text === "—", s.text);
  check("clear resets the count label", s.count === "0 values", s.count);
};
