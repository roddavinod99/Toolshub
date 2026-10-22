/* Spec: invisible — Invisible character detector */
module.exports = async function (page, check) {
  const verdict = () => page.locator("#inv-verdict").innerText();
  const findings = () => page.locator("#inv-table tr").count();
  const clean = () => page.locator("#inv-clean").innerText();
  const map = () => page.locator("#inv-map").innerText();

  /* empty */
  check("nothing to scan yet", /Nothing to scan/.test(await verdict()), await verdict());

  /* clean text */
  await page.locator("#inv-in").fill("paypal");
  await page.waitForTimeout(250);
  check("clean text is safe", /Safe to share/.test(await verdict()), await verdict());

  /* a zero width space */
  await page.locator("#inv-in").fill("pay\u200Bpal");
  await page.waitForTimeout(250);
  check("zero width space is found", (await findings()) === 1, await findings());
  check("verdict turns unsafe", /Not safe to share/.test(await verdict()), await verdict());
  const row = await page.evaluate(() => {
    const tr = document.querySelector("#inv-table tr");
    return Array.from(tr.querySelectorAll("td")).map((td) => td.textContent);
  });
  check("code point is U+200B", row[1] === "U+200B", row[1]);
  check("name is zero width space", row[2] === "Zero width space", row[2]);
  check("position is the utf-16 index", row[3] === "3", row[3]);
  check("context shows the neighbours", row[4].indexOf("pay") > -1, row[4]);
  check("why is explained", /word break/.test(row[5]), row[5]);
  check("visible map marks the hit", (await map()).indexOf("[ZWSP]") > -1, await map());

  /* stripping */
  await page.locator("#inv-strip").click();
  await page.waitForTimeout(250);
  check("strip removes it from the input", (await page.locator("#inv-in").inputValue()) === "paypal", await page.locator("#inv-in").inputValue());

  /* several kinds at once */
  await page.locator("#inv-in").fill("a\u200Bb\uFEFFc\u202Ed\u2060e");
  await page.waitForTimeout(250);
  check("four invisibles found", (await findings()) === 4, await findings());
  const names = (await page.locator("#inv-table tr td:nth-child(3)").allInnerTexts()).join("|");
  check("byte order mark named", names.indexOf("Byte order mark") > -1, names);
  check("bidi override named", names.indexOf("Bidirectional") > -1, names);
  check("word joiner named", names.indexOf("Word joiner") > -1, names);

  /* the variation selector range */
  await page.locator("#inv-in").fill("☺️");
  await page.waitForTimeout(250);
  check("variation selector found", (await findings()) === 1, await findings());

  /* soft hyphen */
  await page.locator("#inv-in").fill("hy\u00ADphen");
  await page.waitForTimeout(250);
  check("soft hyphen found", (await findings()) === 1, await findings());

  /* copy the cleaned text */
  await page.locator("#inv-in").fill("a\u200Bb\u200Bc");
  await page.waitForTimeout(250);
  check("cleaned text drops both hits", (await clean()) === "abc", await clean());
  await page.locator("#inv-copy-clean").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("cleaned text reaches the clipboard", clip === "abc", clip);

  /* the removal count */
  const removed = await page.locator("#inv-removed").innerText();
  check("removal count is right", removed === "2 removed", removed);
};
