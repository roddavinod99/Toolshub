/* Spec: slug — Slug & Title Generator */
module.exports = async function (page, check) {
  const state = () =>
    page.evaluate(() => ({
      slug: document.getElementById("sl-slug").textContent,
      encoded: document.getElementById("sl-encoded").textContent,
      url: document.getElementById("sl-url").textContent,
      limit: document.getElementById("sl-limit").textContent,
      tone: document.getElementById("sl-meter").getAttribute("data-tone"),
      words: document.getElementById("sl-words").textContent,
      cases: Array.from(document.querySelectorAll("#sl-cases tr")).map((r) =>
        Array.from(r.querySelectorAll("td")).map((c) => c.textContent)
      )
    }));

  await page.waitForTimeout(300);
  let v = await state();
  check("accents are removed", v.slug === "the-cafe-at-beaulieu-5-tasty-creme-brulee-recipes", v.slug);
  check("the words are counted", v.words === "9 words", v.words);
  check("the slug is lowercase", v.slug === v.slug.toLowerCase(), v.slug);
  check("the slug has no spaces", v.slug.indexOf(" ") < 0, v.slug);
  check("the percent encoded form is plain here", v.encoded === v.slug, v.encoded);
  check("the url is built from the base", v.url === "https://example.com/blog/" + v.slug, v.url);
  check("the 32 character limit is reported", /fits|too long/.test(v.limit), v.limit);

  /* the cases table */
  check("seven cases are listed", v.cases.length === 7, v.cases.length);
  check("sentence case is there", /sentence case/.test(v.cases[0][0]), v.cases[0][0]);
  check("sentence case lowercases the rest", /^The café at beaulieu: 5 tasty/.test(v.cases[0][1]),
    v.cases[0][1]);
  check("title case capitalises the words", /^The Café at Beaulieu 5 Tasty Crème Brûlée Recipes$/.test(v.cases[1][1]),
    v.cases[1][1]);
  check("camel case has no separator", /^[a-z]/.test(v.cases[2][1]) && v.cases[2][1].indexOf(" ") < 0,
    v.cases[2][1]);
  check("pascal case starts with a capital", /^[A-Z]/.test(v.cases[3][1]), v.cases[3][1]);
  check("kebab case uses hyphens", v.cases[4][1].indexOf("-") > 0 && v.cases[4][1].indexOf(" ") < 0,
    v.cases[4][1]);
  check("snake case uses underscores", v.cases[5][1].indexOf("_") > 0 && v.cases[5][1].indexOf(" ") < 0,
    v.cases[5][1]);
  check("constant case is upper case", v.cases[6][1] === v.cases[6][1].toUpperCase(), v.cases[6][1]);
  check("the character count is right", Number(v.cases[6][2]) === v.cases[6][1].length, v.cases[6][2]);

  /* the separator */
  await page.locator("#sl-sep").selectOption("_");
  await page.waitForTimeout(300);
  v = await state();
  check("the separator can be changed", v.slug.indexOf("_") > 0 && v.slug.indexOf("-") < 0, v.slug);

  await page.locator("#sl-sep").selectOption("-");
  await page.waitForTimeout(300);

  /* accents left in */
  await page.locator("#sl-diacritics").uncheck();
  await page.waitForTimeout(300);
  v = await state();
  check("accents can be kept", /café|creme|brûlée/.test(v.slug), v.slug);
  await page.locator("#sl-diacritics").check();
  await page.waitForTimeout(300);

  /* uppercase kept */
  await page.locator("#sl-lower").uncheck();
  await page.waitForTimeout(300);
  v = await state();
  check("the case can be kept", /The/.test(v.slug), v.slug);
  await page.locator("#sl-lower").check();
  await page.waitForTimeout(300);

  /* the maximum length */
  await page.locator("#sl-max").fill("20");
  await page.evaluate(() => {
    const r = document.getElementById("sl-max");
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(300);
  v = await state();
  check("the slug is cut to the limit", v.slug.length <= 20, v.slug + " is " + v.slug.length);
  check("the cut lands on a word boundary", !/[^a-z]$/.test(v.slug), v.slug);

  /* the minimum word count overrides the limit */
  await page.locator("#sl-min").fill("4");
  await page.evaluate(() => {
    const r = document.getElementById("sl-min");
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(300);
  v = await state();
  check("the minimum word count is kept", v.slug.split("-").length >= 4, v.slug);

  /* a suffix */
  await page.locator("#sl-max").fill("60");
  await page.locator("#sl-min").fill("2");
  await page.locator("#sl-suffix").fill("html");
  await page.waitForTimeout(350);
  v = await state();
  check("the suffix is added", /-html$/.test(v.slug), v.slug);

  /* a long slug breaks the 32 character rule */
  await page.locator("#sl-title").fill(
    "A very long headline that goes on and on and really should not fit inside thirty two characters"
  );
  await page.locator("#sl-suffix").fill("");
  await page.locator("#sl-max").fill("120");
  await page.waitForTimeout(350);
  v = await state();
  check("a long slug is flagged", /too long by/.test(v.limit), v.limit);
  check("the meter turns red", v.tone === "bad", v.tone);

  /* symbols get words */
  await page.locator("#sl-title").fill("Salt & Pepper");
  await page.locator("#sl-max").fill("60");
  await page.waitForTimeout(350);
  v = await state();
  check("an ampersand becomes and", v.slug === "salt-and-pepper", v.slug);

  /* an empty title */
  await page.locator("#sl-title").fill("");
  await page.waitForTimeout(300);
  v = await state();
  check("an empty title is handled", v.slug === "(empty)", v.slug);
  check("no NaN is shown", v.limit.indexOf("NaN") < 0, v.limit);
};
