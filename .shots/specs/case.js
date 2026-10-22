/* Spec: case — Case Converter */
module.exports = async function (page, check) {
  const out = () => page.locator("#cs-out").innerText();

  await page.locator("#cs-in").fill("hello world");
  await page.waitForTimeout(200);

  await page.locator("#cs-mode-title").click();
  await page.waitForTimeout(150);
  check("title case capitalises each word", (await out()) === "Hello World", await out());

  await page.locator("#cs-mode-upper").click();
  await page.waitForTimeout(150);
  check("upper case", (await out()) === "HELLO WORLD", await out());

  await page.locator("#cs-mode-lower").click();
  await page.waitForTimeout(150);
  check("lower case", (await out()) === "hello world", await out());

  await page.locator("#cs-mode-sentence").click();
  await page.waitForTimeout(150);
  check("sentence case", (await out()) === "Hello world", await out());

  await page.locator("#cs-mode-inverse").click();
  await page.waitForTimeout(150);
  check("inverse case flips the letters", (await out()) === "HELLO WORLD", await out());

  await page.locator("#cs-mode-alternating").click();
  await page.waitForTimeout(150);
  check("alternating case", (await out()) === "HeLlO wOrLd", await out());

  await page.locator("#cs-mode-nocase").click();
  await page.waitForTimeout(150);
  check("no case strips spaces and punctuation", (await out()) === "helloworld", await out());

  /* identifier modes split on case boundaries */
  await page.locator("#cs-in").fill("userProfileSettingsURL");
  await page.waitForTimeout(200);
  await page.locator("#cs-mode-snake").click();
  await page.waitForTimeout(150);
  check("snake case splits camel humps",
    (await out()) === "user_profile_settings_url", await out());

  await page.locator("#cs-mode-kebab").click();
  await page.waitForTimeout(150);
  check("kebab case", (await out()) === "user-profile-settings-url", await out());

  await page.locator("#cs-mode-camel").click();
  await page.waitForTimeout(150);
  check("camel case", (await out()) === "userProfileSettingsUrl", await out());

  await page.locator("#cs-mode-pascal").click();
  await page.waitForTimeout(150);
  check("pascal case", (await out()) === "UserProfileSettingsUrl", await out());

  await page.locator("#cs-mode-constant").click();
  await page.waitForTimeout(150);
  check("constant case", (await out()) === "USER_PROFILE_SETTINGS_URL", await out());

  /* title case rules */
  await page.locator("#cs-in").fill("the lord of the rings");
  await page.locator("#cs-mode-title").click();
  await page.waitForTimeout(200);
  check("small words stay lower case inside a title",
    (await out()) === "The Lord of the Rings", await out());

  await page.locator("#cs-in").fill("a well-known fact");
  await page.waitForTimeout(200);
  check("hyphenated words are capitalised on both sides",
    (await out()) === "A Well-Known Fact", await out());

  await page.locator("#cs-in").fill("don't panic");
  await page.waitForTimeout(200);
  check("apostrophes do not split words",
    (await out()) === "Don't Panic", await out());

  /* the acronym toggle */
  await page.locator("#cs-in").fill("the NASA report");
  await page.waitForTimeout(200);
  check("acronyms are folded by default",
    (await out()) === "The Nasa Report", await out());
  await page.locator("#cs-acronyms").check();
  await page.waitForTimeout(200);
  check("acronyms can be kept uppercase",
    (await out()) === "The NASA Report", await out());

  await page.locator("#cs-in").fill("the NASA and HTML5 report");
  await page.waitForTimeout(200);
  check("several acronyms survive",
    (await out()) === "The NASA and HTML5 Report", await out());

  /* sentence case honours the acronym toggle too */
  await page.locator("#cs-mode-sentence").click();
  await page.waitForTimeout(200);
  check("sentence case keeps acronyms",
    (await out()) === "The NASA and HTML5 report", await out());

  /* use as source replaces the input */
  await page.locator("#cs-mode-upper").click();
  await page.waitForTimeout(150);
  await page.locator("#cs-apply").click();
  await page.waitForTimeout(200);
  const src = await page.locator("#cs-in").inputValue();
  check("apply replaces the source", src === "THE NASA AND HTML5 REPORT", src);

  /* copy the result */
  await page.locator("#cs-in").fill("copy me");
  await page.waitForTimeout(200);
  await page.locator("#cs-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copies the result", clip.length > 0 && /copy/i.test(clip), clip.slice(0, 40));
};
