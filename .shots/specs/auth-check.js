/* Spec: auth-check — password policy builder */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => {
      const text = document.getElementById("ac-text").textContent.trim();
      const json = document.getElementById("ac-json").textContent.trim();
      const regex = document.getElementById("ac-regex").textContent.trim();
      let policy = null;
      try {
        policy = JSON.parse(json);
      } catch (e) {
        policy = null;
      }
      return {
        text: text,
        json: json,
        regex: regex,
        policy: policy,
        items: document.querySelectorAll("#ac-check li").length,
        tones: Array.from(document.querySelectorAll("#ac-check li")).map((li) =>
          li.getAttribute("data-tone")
        ),
        score: document.getElementById("ac-score").textContent.trim()
      };
    });

  /* the default policy */
  let s = await read();
  check("the json policy parses", s.policy !== null, s.json.slice(0, 80));
  check("the minimum length is 12", s.policy.minLength === 12, String(s.policy.minLength));
  check("the maximum length is 128", s.policy.maxLength === 128, String(s.policy.maxLength));
  check(
    "four character classes are required",
    s.policy.requiredCharacterClasses.length === 4,
    s.policy.requiredCharacterClasses.join(",")
  );
  check(
    "the common password check is on",
    s.policy.rejectCommonPasswords === true,
    String(s.policy.rejectCommonPasswords)
  );
  check(
    "the repeat check is on",
    s.policy.rejectRepeatedCharacters === true,
    String(s.policy.rejectRepeatedCharacters)
  );
  check(
    "the sequence check is on",
    s.policy.rejectSequences === true,
    String(s.policy.rejectSequences)
  );
  check("the policy does not expire", s.policy.expires === false, String(s.policy.expires));
  check(
    "the breach screen has a rank",
    s.policy.rejectBelowBreachRank === 10000,
    String(s.policy.rejectBelowBreachRank)
  );

  /* the user facing copy */
  check(
    "the copy states the length",
    /at least 12 characters/.test(s.text),
    s.text.slice(0, 90)
  );
  check(
    "the copy names the character classes",
    /lower-case/.test(s.text) && /upper-case/.test(s.text) && /digits/.test(s.text),
    s.text.slice(0, 160)
  );
  check(
    "the copy mentions the breached list",
    /breached/i.test(s.text),
    s.text.slice(0, 200)
  );

  /* the regex enforces the rules */
  const probe = await page.evaluate(() => {
    const r = new RegExp(document.getElementById("ac-regex").textContent.trim());
    return {
      good: r.test("Tr0ub4dor&3x"),
      short: r.test("Ab1!xyz"),
      plain: r.test("password"),
      repeat: r.test("aaaaaaaaaaaaaaaa"),
      sequence: r.test("abcd1234efgh")
    };
  });
  check("a good password matches", probe.good === true, JSON.stringify(probe));
  check("a short password is rejected", probe.short === false, JSON.stringify(probe));
  check("a lower case password is rejected", probe.plain === false, JSON.stringify(probe));
  check("a repeated run is rejected", probe.repeat === false, JSON.stringify(probe));
  check("a sequence is rejected", probe.sequence === false, JSON.stringify(probe));

  /* the checklist */
  check("four checklist items", s.items === 4, String(s.items));
  check("the length passes", s.tones[0] === "ok", s.tones.join(","));
  check("storage guidance passes", s.tones[3] === "ok", s.tones.join(","));
  check("the score is reported", /4 pass/.test(s.score), s.score);

  /* a weaker policy */
  await page.locator("#ac-min").fill("6");
  await page.waitForTimeout(350);
  s = await read();
  check("the minimum length follows the input", s.policy.minLength === 6, String(s.policy.minLength));
  check(
    "the copy follows the input",
    /at least 6 characters/.test(s.text),
    s.text.slice(0, 60)
  );
  check("the length now fails", s.tones[0] === "bad", s.tones.join(","));

  /* fewer classes */
  await page.locator("#ac-min").fill("12");
  await page.locator("#ac-cls-symbol").uncheck();
  await page.waitForTimeout(350);
  s = await read();
  check(
    "an unchecked class drops out",
    s.policy.requiredCharacterClasses.length === 3,
    s.policy.requiredCharacterClasses.join(",")
  );
  const probe2 = await page.evaluate(() => {
    const r = new RegExp(document.getElementById("ac-regex").textContent.trim());
    return r.test("Tr0ub4dor&3x");
  });
  check("a password without a symbol now passes", probe2 === true, String(probe2));
  await page.locator("#ac-cls-symbol").check();

  /* expiry */
  await page.locator("#ac-expiry").check();
  await page.locator("#ac-expiry-days").fill("30");
  await page.waitForTimeout(350);
  s = await read();
  check("the policy expires", s.policy.expires === true, String(s.policy.expires));
  check("the expiry is 30 days", s.policy.expiryDays === 30, String(s.policy.expiryDays));
  check(
    "the copy mentions the expiry",
    /expires after 30 days/.test(s.text),
    s.text.slice(-140)
  );
  check("expiry warns on storage", s.tones[3] === "warn", s.tones.join(","));
  await page.locator("#ac-expiry").uncheck();

  /* the minimum class rule */
  await page.locator("#ac-mincls").fill("2");
  await page.waitForTimeout(350);
  s = await read();
  check(
    "the minimum class count is kept",
    s.policy.minimumCharacterClasses === 2,
    String(s.policy.minimumCharacterClasses)
  );
  const probe3 = await page.evaluate(() => {
    const r = new RegExp(document.getElementById("ac-regex").textContent.trim());
    return { two: r.test("Bbnmvqxzjkpwm"), one: r.test("bnmvqxzjkpwm") };
  });
  check("two classes are enough", probe3.two === true, JSON.stringify(probe3));
  check("one class is not enough", probe3.one === false, JSON.stringify(probe3));
  await page.locator("#ac-mincls").fill("0");

  /* copy the policy out */
  await page.locator("#ac-copy-json").click();
  await page.waitForTimeout(350);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  let copied = null;
  try {
    copied = JSON.parse(clip);
  } catch (e) {
    copied = null;
  }
  check("the json policy copies out", copied !== null, clip.slice(0, 60));
  check(
    "the copied policy is the same",
    copied && copied.minLength === 12 && copied.maxLength === 128,
    clip.slice(0, 80)
  );
};
