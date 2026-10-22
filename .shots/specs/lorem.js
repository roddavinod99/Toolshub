/* Spec: lorem — Lorem Ipsum Generator */
module.exports = async function (page, check) {
  const out = () => page.locator("#lm-out").inputValue();

  /* paragraphs by default */
  let text = await out();
  let s = await page.evaluate(() => ({
    paras: document.getElementById("lm-paras-out").textContent,
    words: document.getElementById("lm-words").textContent,
    pool: document.getElementById("lm-pool").textContent
  }));
  check("makes the requested paragraphs", s.paras === "3", s.paras);
  check("separates paragraphs with a blank line", text.split("\n\n").length === 3,
    text.split("\n\n").length);
  check("the paragraphs have real words in them", s.words !== "0", s.words);
  check("reports the size of the word pool", /classic pool/.test(s.pool), s.pool);

  /* the classic opening */
  check("starts with the classic opening",
    /^Lorem ipsum dolor sit amet/.test(text), text.slice(0, 60));

  /* words */
  await page.locator("#lm-unit").selectOption("words");
  await page.locator("#lm-count").fill("10");
  await page.locator("#lm-paras").fill("1");
  await page.waitForTimeout(300);
  s = await page.evaluate(() => ({
    words: document.getElementById("lm-words").textContent,
    paras: document.getElementById("lm-paras-out").textContent
  }));
  check("makes the requested number of words", s.words === "10", s.words);
  check("spreads the words over the paragraphs", s.paras === "1", s.paras);
  text = await out();
  check("the word run opens with lorem ipsum",
    /^Lorem ipsum dolor sit amet/.test(text), text.slice(0, 60));

  /* without the classic opening */
  await page.locator("#lm-lorem").uncheck();
  await page.waitForTimeout(300);
  text = await out();
  check("the classic opening can be turned off",
    !/^Lorem ipsum dolor sit amet/.test(text), text.slice(0, 60));

  /* sentences */
  await page.locator("#lm-unit").selectOption("sentences");
  await page.locator("#lm-count").fill("5");
  await page.locator("#lm-paras").fill("2");
  await page.waitForTimeout(300);
  s = await page.evaluate(() => ({
    sentences: document.getElementById("lm-sentences").textContent,
    paras: document.getElementById("lm-paras-out").textContent
  }));
  check("makes the requested number of sentences", s.sentences === "5", s.sentences);
  check("spreads the sentences over the paragraphs", s.paras === "2", s.paras);

  /* the extended vocabulary */
  await page.locator("#lm-unit").selectOption("paragraphs");
  await page.locator("#lm-count").fill("1");
  await page.waitForTimeout(250);
  const classicPool = await page.locator("#lm-pool").innerText();
  await page.locator("#lm-extended").check();
  await page.waitForTimeout(250);
  const extendedPool = await page.locator("#lm-pool").innerText();
  const classicSize = parseInt(classicPool, 10);
  const extendedSize = parseInt(extendedPool, 10);
  check("the extended pool is bigger", extendedSize > classicSize,
    classicSize + " -> " + extendedSize);
  check("the extended pool is reported",
    /extended pool/.test(extendedPool), extendedPool);

  /* the text is real words, not placeholders */
  text = await out();
  check("the filler ends a paragraph with a full stop", /[a-z]\.$/.test(text),
    text.slice(-40));
  check("the filler has no odd characters", /^[A-Za-z ,\.]+$/.test(text),
    text.slice(0, 60));

  /* copy */
  await page.locator("#lm-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copies the generated text", clip.length > 20, clip.slice(0, 40));
};
