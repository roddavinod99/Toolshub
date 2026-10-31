/* Spec: entropy — entropy and randomness meter */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      bpc: document.getElementById("ent-bpc").textContent.trim(),
      bits: document.getElementById("ent-bits").textContent.trim(),
      charset: document.getElementById("ent-charset").textContent.trim(),
      pool: document.getElementById("ent-pool").textContent.trim(),
      chi: document.getElementById("ent-chi").textContent.trim(),
      df: document.getElementById("ent-df").textContent.trim(),
      p: document.getElementById("ent-p").textContent.trim(),
      verdict: document.getElementById("ent-verdict").textContent.trim(),
      patterns: document.getElementById("ent-patterns").textContent.trim(),
      space: document.getElementById("ent-space").textContent.trim(),
      spaceAdj: document.getElementById("ent-space-adj").textContent.trim(),
      len: document.getElementById("ent-len").textContent.trim(),
      distinct: document.getElementById("ent-distinct").textContent.trim(),
      classRows: document.querySelectorAll("#ent-classes tr").length,
      crackRows: document.querySelectorAll("#ent-crack tr").length,
      firstCrack: document.getElementById("ent-rate-0").textContent.trim()
    }));

  const set = async (value) => {
    await page.locator("#ent-in").fill(value);
    await page.waitForTimeout(300);
  };

  /* one character repeated is entropy free */
  await set("aaaaaaaa");
  let s = await read();
  check("a repeated character has no entropy", s.bpc === "0.00", s.bpc);
  check("the estimated bits are zero", s.bits === "0.0", s.bits);
  check("the charset size is one", s.charset === "1", s.charset);
  check("the string is 8 characters", s.len === "8", s.len);
  check("the verdict is one character", s.verdict === "one character", s.verdict);
  check(
    "the repeated character is reported",
    /Repeated character/i.test(s.patterns),
    s.patterns.slice(0, 80)
  );

  /* four characters, each once: 2 bits a character */
  await set("abcd");
  s = await read();
  check("abcd has two bits a character", s.bpc === "2.00", s.bpc);
  check("abcd holds eight bits", s.bits === "8.0", s.bits);
  check("the charset size is four", s.charset === "4", s.charset);
  check("the pool is 26 lower-case letters", s.pool === "26", s.pool);

  await set("abcdefgh");
  s = await read();
  check("abcdefgh has three bits a character", s.bpc === "3.00", s.bpc);
  check("abcdefgh holds 24 bits", s.bits === "24.0", s.bits);
  check("a uniform string looks random", s.verdict === "looks random", s.verdict);
  check("the degrees of freedom are counted", s.df === "7", s.df);

  /* a keyboard walk is a pattern */
  await set("qwertyuiop");
  s = await read();
  check(
    "a keyboard walk is spotted",
    /Keyboard walk/i.test(s.patterns),
    s.patterns.slice(0, 90)
  );
  check(
    "the walk shrinks the search space",
    s.spaceAdj !== s.space,
    s.space + " -> " + s.spaceAdj
  );

  /* a repeated block */
  await set("abcabcabcabcabc");
  s = await read();
  check(
    "a repeated block is spotted",
    /Repeated block/i.test(s.patterns),
    s.patterns.slice(0, 90)
  );

  /* the class coverage table */
  await set("aA1!");
  s = await read();
  check("five character classes are listed", s.classRows === 5, String(s.classRows));
  check("four crack time rows", s.crackRows === 4, String(s.crackRows));
  check("a crack time is worked out", s.firstCrack !== "—", s.firstCrack);
  check(
    "four distinct characters",
    s.distinct === "4",
    s.distinct
  );

  /* a longer random string */
  await set("f3Kq9zT1pLmXb7wR2vYc");
  s = await read();
  check("20 characters", s.len === "20", s.len);
  check("the charset covers the whole string", s.charset === "20", s.charset);
  check(
    "the pool counts the upper case letters",
    s.pool === "62",
    s.pool
  );

  /* copy the report */
  await page.locator("#ent-copy").click();
  await page.waitForTimeout(350);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the report copies out", /Entropy report/.test(clip), clip.slice(0, 60));
  check("the report carries the bits", /Estimated entropy/.test(clip), clip.slice(0, 120));
};
