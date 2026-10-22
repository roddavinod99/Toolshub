/* Spec: word-count — Word Counter */
module.exports = async function (page, check) {
  await page.locator("#wc-text").fill("The quick brown fox jumps over the lazy dog.");
  await page.waitForTimeout(250);

  let s = await page.evaluate(() => ({
    words: document.getElementById("wc-words").textContent,
    chars: document.getElementById("wc-chars").textContent,
    ns: document.getElementById("wc-chars-ns").textContent,
    sentences: document.getElementById("wc-sentences").textContent,
    paragraphs: document.getElementById("wc-paragraphs").textContent,
    lines: document.getElementById("wc-lines").textContent,
    unique: document.getElementById("wc-unique").textContent,
    read: document.getElementById("wc-read").textContent,
    speak: document.getElementById("wc-speak").textContent,
    live: document.getElementById("wc-live").textContent
  }));

  check("counts 9 words", s.words === "9", s.words);
  check("counts 44 characters", s.chars === "44", s.chars);
  check("counts 36 characters without spaces", s.ns === "36", s.ns);
  check("counts 1 sentence", s.sentences === "1", s.sentences);
  check("counts 1 paragraph", s.paragraphs === "1", s.paragraphs);
  check("counts 1 line", s.lines === "1", s.lines);
  check("counts 8 unique words", s.unique === "8", s.unique);
  check("live label shows the word count", s.live === "9 words", s.live);
  check("reading time at 200 wpm", /3 sec at 200 wpm/.test(s.read), s.read);
  check("speaking time at 130 wpm", /4 sec at 130 wpm/.test(s.speak), s.speak);

  /* paragraphs, sentences and lines */
  await page.locator("#wc-text").fill(
    "One. Two! Three?\n\nSecond paragraph here.\nStill second."
  );
  await page.waitForTimeout(250);
  s = await page.evaluate(() => ({
    sentences: document.getElementById("wc-sentences").textContent,
    paragraphs: document.getElementById("wc-paragraphs").textContent,
    lines: document.getElementById("wc-lines").textContent
  }));
  check("counts 5 sentences", s.sentences === "5", s.sentences);
  check("counts 2 paragraphs", s.paragraphs === "2", s.paragraphs);
  check("counts 4 lines", s.lines === "4", s.lines);

  /* the reading pace is live */
  await page.locator("#wc-text").fill("one two three four five");
  await page.locator("#wc-wpm").fill("300");
  await page.waitForTimeout(250);
  s = await page.evaluate(() => document.getElementById("wc-read").textContent);
  check("reading time follows the pace", /1 sec at 300 wpm/.test(s), s);

  /* the deadline verdict */
  await page.locator("#wc-deadline").fill("23:59");
  await page.waitForTimeout(200);
  const verdict = await page.locator("#wc-verdict").innerText();
  check("deadline produces a verdict", /Fits|Over/.test(verdict), verdict);
  const until = await page.locator("#wc-until").innerText();
  check("time to deadline is shown", /\d/.test(until), until);

  /* the frequent word chips */
  await page.locator("#wc-text").fill("apple banana apple cherry banana apple");
  await page.waitForTimeout(250);
  const chips = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#wc-top .chip")).map((c) => ({
      word: c.getAttribute("data-copy"),
      text: c.textContent.trim()
    }))
  );
  check("top chip is the commonest word", chips[0] && chips[0].word === "apple",
    JSON.stringify(chips[0]));
  check("top chip shows the count", chips[0] && /3/.test(chips[0].text),
    chips[0] && chips[0].text);

  /* skipping common words changes the ranking */
  await page.locator("#wc-text").fill("the the cat");
  await page.waitForTimeout(250);
  let top = await page.locator("#wc-top .chip").first().getAttribute("data-copy");
  check("common words are counted by default", top === "the", top);
  await page.locator("#wc-stopwords").check();
  await page.waitForTimeout(250);
  top = await page.locator("#wc-top .chip").first().getAttribute("data-copy");
  check("stop words can be skipped", top === "cat", top);

  /* empty input must not produce NaN */
  await page.locator("#wc-text").fill("");
  await page.waitForTimeout(250);
  s = await page.evaluate(() => ({
    words: document.getElementById("wc-words").textContent,
    read: document.getElementById("wc-read").textContent
  }));
  check("empty input gives zero words", s.words === "0", s.words);
  check("empty input has no NaN", !/NaN|Infinity/.test(s.read), s.read);

  /* the copy button copies the stats */
  await page.locator("#wc-text").fill("hello world");
  await page.waitForTimeout(250);
  await page.locator("#wc-copy-stats").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copies the stats", /words: 2/.test(clip), clip.slice(0, 60));
};
