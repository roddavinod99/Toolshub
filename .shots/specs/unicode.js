/* Spec: unicode — Unicode Inspector */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      cp: document.getElementById("uni-s-cp").textContent,
      dec: document.getElementById("uni-s-dec").textContent,
      u16: document.getElementById("uni-s-u16").textContent,
      rows: Array.from(document.querySelectorAll("#uni-rows .out-line")).map((n) => ({
        label: n.querySelector("span").textContent,
        value: n.querySelector("b").textContent
      })),
      count: document.getElementById("uni-count").textContent
    }));

  const row = (data, label) => {
    const hit = data.rows.find((r) => r.label === label);
    return hit ? hit.value : "";
  };

  /* empty input */
  await page.locator("#uni-in").fill("");
  await page.waitForTimeout(220);
  let d = await read();
  check("empty input shows nothing selected", d.cp === "—", d.cp);

  /* plain ASCII */
  await page.locator("#uni-in").fill("A");
  await page.waitForTimeout(220);
  d = await read();
  check("code point U+0041", d.cp === "U+0041", d.cp);
  check("decimal 65", d.dec === "65", d.dec);
  check("block is Basic Latin", /^Basic Latin/.test(row(d, "Block")), row(d, "Block"));
  check("category Lu uppercase", row(d, "General category").indexOf("Lu") === 0, row(d, "General category"));
  check("position in block counted", /of 128/.test(row(d, "Position in block")), row(d, "Position in block"));
  check("css escape is four hex digits", row(d, "CSS escape") === "\\0041 ", JSON.stringify(row(d, "CSS escape")));
  check("js escape is \\u form", row(d, "JavaScript escape").indexOf("\\u0041") === 0, row(d, "JavaScript escape"));

  await page.locator("#uni-in").fill("&");
  await page.waitForTimeout(220);
  d = await read();
  check("named html entity for ampersand", row(d, "HTML entity") === "&amp;", row(d, "HTML entity"));

  /* astral character: surrogate pair and four utf-8 bytes */
  await page.locator("#uni-in").fill("\u{1F600}");
  await page.waitForTimeout(220);
  d = await read();
  check("astral code point U+1F600", d.cp === "U+1F600", d.cp);
  check("astral uses two utf-16 units", d.u16 === "D83D DE00", d.u16);
  check("astral utf-8 bytes listed", row(d, "UTF-8 bytes").indexOf("F0 9F 98 80") === 0, row(d, "UTF-8 bytes"));
  check("surrogate pair explained", /surrogate pair: high D83D, low DE00/.test(row(d, "UTF-16 code units")), row(d, "UTF-16 code units"));

  /* normalisation */
  await page.locator("#uni-in").fill("\u00e9");
  await page.waitForTimeout(220);
  d = await read();
  check("precomposed e-acute NFD splits", /NFD decomposes it into 2 characters/.test(row(d, "Normalisation")), row(d, "Normalisation"));

  await page.locator("#uni-in").fill("e\u0301");
  await page.waitForTimeout(220);
  d = await read();
  check("decomposed e-acute text is not in NFC form", /NFC differs \(not in NFC form\)/.test(row(d, "Pasted text")), row(d, "Pasted text"));

  /* code point field */
  await page.locator("#uni-in").fill("");
  await page.locator("#uni-cp-in").fill("U+2764");
  await page.waitForTimeout(220);
  d = await read();
  check("code point field selects the character", d.cp === "U+2764", d.cp);

  await page.locator("#uni-cp-in").fill("zzz");
  await page.waitForTimeout(220);
  const bad = await page.locator("#uni-cp-state").innerText();
  check("bad code point flagged", bad.indexOf("not a code point") > -1, bad);

  /* the table lists every character, and a row can be picked */
  await page.locator("#uni-cp-in").fill("");
  await page.locator("#uni-in").fill("Hi\u{1F600}");
  await page.waitForTimeout(220);
  d = await read();
  check("table has one row per character", (await page.locator("#uni-table tr").count()) === 3, await page.locator("#uni-table tr").count());

  await page.locator('#uni-table button[data-pick]').nth(2).click();
  await page.waitForTimeout(200);
  d = await read();
  check("picking a row selects it", d.cp === "U+1F600", d.cp);

  /* copy the value */
  await page.locator("#uni-in").fill("A");
  await page.waitForTimeout(220);
  await page.locator("#uni-rows .copy").first().click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy puts the value on the clipboard", clip.length > 0, clip);
};
