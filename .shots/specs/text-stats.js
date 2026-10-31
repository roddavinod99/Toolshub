/* Spec: text-stats — Reading & Write Stats */
module.exports = async function (page, check) {
  const txt = (id) => page.locator("#" + id).innerText();

  await page.locator("#ts-in").fill("Reading is easy. Writing is hard.");
  await page.waitForTimeout(300);

  let s = await page.evaluate(() => ({
    lines: document.getElementById("ts-lines").textContent,
    words: document.getElementById("ts-words").textContent,
    chars: document.getElementById("ts-chars").textContent,
    sentences: document.getElementById("ts-sentences").textContent,
    avgWord: document.getElementById("ts-avg-word").textContent,
    syll: document.getElementById("ts-syllables").textContent,
    flesch: document.getElementById("ts-flesch").textContent,
    fk: document.getElementById("ts-fk").textContent,
    longestWord: document.getElementById("ts-longest-word").textContent,
    longestSentence: document.getElementById("ts-longest-sentence").textContent
  }));
  check("counts the words", s.words === "6", s.words);
  check("counts the characters", s.chars === "33", s.chars);
  check("counts the sentences", s.sentences === "2", s.sentences);
  check("counts the lines", s.lines === "1", s.lines);
  check("averages the word length", s.avgWord === "4.3", s.avgWord);
  check("counts the syllables", s.syll === "9", s.syll);

  /* Flesch reading ease and the Flesch-Kincaid grade */
  check("computes the Flesch reading ease", s.flesch === "76.9", s.flesch);
  check("computes the Flesch-Kincaid grade", s.fk === "3.3", s.fk);
  const easeLabel = await txt("ts-flesch-label");
  check("explains the reading ease", /7th grade/.test(easeLabel), easeLabel);
  const gradeLabel = await txt("ts-fk-label");
  check("explains the grade level", /elementary school/.test(gradeLabel),
    gradeLabel);

  /* longest word and longest sentence */
  check("finds the longest word", s.longestWord === "Reading", s.longestWord);
  check("finds the longest sentence",
    s.longestSentence === "Reading is easy.", s.longestSentence);

  /* lines */
  await page.locator("#ts-in").fill("short\nthe longest line in the file\na");
  await page.waitForTimeout(300);
  s = await page.evaluate(() => ({
    longest: document.getElementById("ts-longest-line").textContent,
    longestNo: document.getElementById("ts-longest-line-n").textContent,
    shortest: document.getElementById("ts-shortest-line").textContent,
    shortestNo: document.getElementById("ts-shortest-line-n").textContent,
    avg: document.getElementById("ts-avg-line").textContent,
    bars: document.querySelectorAll("#ts-chart .ts-col").length
  }));
  check("finds the longest line",
    s.longest === "the longest line in the file", s.longest);
  check("says which line is the longest", /line 2/.test(s.longestNo), s.longestNo);
  check("finds the shortest line", s.shortest === "a", s.shortest);
  check("says which line is the shortest", /line 3/.test(s.shortestNo),
    s.shortestNo);
  check("averages the line length", s.avg === "11.3", s.avg);
  check("draws a bar for every bucket", s.bars === 9, s.bars);

  /* repeated phrases */
  await page.locator("#ts-in").fill("a b a b a b a");
  await page.waitForTimeout(300);
  const grams = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#ts-ngrams tr")).map((tr) => ({
      text: tr.children[0].textContent,
      count: tr.children[1].textContent
    }))
  );
  check("lists the repeated phrases", grams.length > 0, grams.length);
  const bigram = grams.filter((g) => g.text === "a b")[0];
  check("counts the bigram", bigram && bigram.count === "3",
    JSON.stringify(bigram));

  /* case sensitivity */
  await page.locator("#ts-in").fill("Cat cat CAT");
  await page.waitForTimeout(300);
  let top = await page.evaluate(() => {
    const rows = document.querySelectorAll("#ts-ngrams tr");
    return rows.length ? rows[0].children[0].textContent : "";
  });
  check("phrases ignore case by default", top === "cat cat", top);
  await page.locator("#ts-ci").uncheck();
  await page.waitForTimeout(300);
  top = await page.evaluate(() => {
    const rows = document.querySelectorAll("#ts-ngrams tr");
    return rows.length ? rows[0].children[0].textContent : "";
  });
  check("phrases can keep the case", top !== "cat cat", top);

  /* not enough text */
  await page.locator("#ts-in").fill("");
  await page.waitForTimeout(300);
  s = await page.evaluate(() => ({
    flesch: document.getElementById("ts-flesch").textContent,
    words: document.getElementById("ts-words").textContent,
    note: document.getElementById("ts-chart-note").textContent
  }));
  check("empty text has no reading score", s.flesch === "—", s.flesch);
  check("empty text has no words", s.words === "0", s.words);
  check("empty text says so", /No lines yet/.test(s.note), s.note);

  /* copy the stats */
  await page.locator("#ts-in").fill("one two three");
  await page.waitForTimeout(300);
  await page.locator("#ts-copy-stats").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copies the stats", /words: 3/.test(clip), clip.slice(0, 60));
};
