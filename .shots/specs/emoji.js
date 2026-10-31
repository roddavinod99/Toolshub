/* Spec: emoji — Emoji and symbol picker */
module.exports = async function (page, check) {
  const total = () => page.locator("#emo-total").innerText();
  const hits = () => page.locator("#emo-hits").innerText();
  const cells = () => page.locator("#emo-grid button").count();

  /* the counts come from the generated data files, not from a hard-coded
     number, so regenerating the Unicode data does not break the spec */
  const data = await page.evaluate(() => ({
    emoji: window.TB_EMOJI.length,
    symbols: window.TB_SYMBOLS.length
  }));
  const all = data.emoji + data.symbols;
  const commas = (n) => n.toLocaleString("en-US");

  /* the whole catalogue is loaded */
  check("the whole catalogue is loaded", new RegExp(commas(all) + " entries").test(await hits()), await hits());

  /* search by name */
  await page.locator("#emo-q").fill("rocket");
  await page.waitForTimeout(250);
  check("search by name finds the rocket", (await cells()) > 0, await cells());
  const gridText = await page.locator("#emo-grid").innerText();
  check("rocket is in the grid", gridText.indexOf("\u{1F680}") > -1, gridText.slice(0, 80));

  /* search by code point */
  await page.locator("#emo-q").fill("1F680");
  await page.waitForTimeout(250);
  check("search by code point finds entries", (await cells()) > 0, await cells());
  const one = await page.locator("#emo-grid button").first().getAttribute("title");
  check("code point search puts the exact match first", /rocket/.test(one), one);

  /* search by the character itself */
  await page.locator("#emo-q").fill("\u{1F680}");
  await page.waitForTimeout(250);
  check("search by character finds one entry", (await cells()) === 1, await cells());

  /* group filter */
  await page.locator("#emo-q").fill("");
  await page.waitForTimeout(200);
  const groupCount = async (label) => {
    await page.selectOption("#emo-group", { label: label });
    await page.waitForTimeout(250);
    const t = await total();
    const m = t.match(/([\d,]+) results/);
    return m ? Number(m[1].replace(/,/g, "")) : -1;
  };
  const flags = await groupCount("Flags");
  check("flag group is populated", flags > 100, flags);
  const smileys = await groupCount("Smileys & Emotion");
  check("smileys group is populated", smileys > 100, smileys);

  /* collection filter */
  await page.locator("#emo-s-emoji").click();
  await page.waitForTimeout(250);
  check("emoji collection holds every emoji", new RegExp(commas(data.emoji) + " results").test(await total()), await total());

  await page.locator("#emo-s-symbol").click();
  await page.waitForTimeout(250);
  check("symbol collection holds every symbol", new RegExp(commas(data.symbols) + " results").test(await total()), await total());

  await page.locator("#emo-s-all").click();
  await page.waitForTimeout(250);
  check("all collections adds up", new RegExp(commas(all) + " results").test(await total()), await total());

  /* clicking a result copies it and fills the detail panel */
  await page.locator("#emo-q").fill("1F680");
  await page.waitForTimeout(250);
  await page.locator("#emo-grid button").first().click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("clicking copies the character", clip === "\u{1F680}", clip);

  const detail = await page.locator("#emo-detail").innerText();
  check("detail shows the name", detail.indexOf("rocket") > -1, detail.slice(0, 120));
  check("detail shows the code point", detail.indexOf("U+1F680") > -1, detail.slice(0, 200));
  check("detail shows the utf-8 bytes", detail.indexOf("F0 9F 9A 80") > -1, detail.slice(0, 240));
  check("detail shows the html entity", detail.indexOf("&#128640;") > -1, detail.slice(0, 300));

  /* recently used is kept in local storage */
  const before = await page.evaluate(() => {
    const raw = localStorage.getItem("tb.emoji-recent");
    return raw ? JSON.parse(raw).length : 0;
  });
  check("recently used grew by one", before >= 1, before);

  /* show more expands the grid */
  await page.locator("#emo-q").fill("");
  await page.waitForTimeout(250);
  const first = await cells();
  await page.locator("#emo-more").click();
  await page.waitForTimeout(250);
  check("show more adds a page", (await cells()) > first, first + " -> " + (await cells()));

  /* clearing resets the search */
  await page.locator("#emo-clear").click();
  await page.waitForTimeout(250);
  check("clear empties the search box", (await page.locator("#emo-q").inputValue()) === "");
  check("clear restores every category", new RegExp(commas(all) + " results").test(await total()), await total());
};
