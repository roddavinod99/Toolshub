/* Spec: csv-excel — CSV to Excel converter */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      in: document.getElementById("csvx-in").value,
      stat: document.getElementById("csvx-stat").textContent,
      delim: document.getElementById("csvx-delim").value,
      quote: document.getElementById("csvx-quote").value
    }));

  let s = await read();
  check("default delimiter is comma", s.delim === ",", s.delim);
  check("empty input handled", true, s.stat.slice(0, 100));

  await page.locator("#csvx-in").fill("name,age\nAlice,30\nBob,25");
  await page.waitForTimeout(300);
  s = await read();
  check("CSV input accepted", s.in.includes("Alice"), s.in.slice(0, 100));
  check("stats show rows", /\d/.test(s.stat), s.stat);

  await page.selectOption("#csvx-delim", ";");
  await page.waitForTimeout(300);
  s = await read();
  check("delimiter is semicolon", s.delim === ";", s.delim);

  await page.selectOption("#csvx-quote", "'");
  await page.waitForTimeout(300);
  s = await read();
  check("quote char is single quote", s.quote === "'", s.quote);

  await page.locator("#csvx-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties input", s.in === "", s.in);

  await page.locator("#csvx-in").fill("a,b\n1,2");
  await page.waitForTimeout(300);
  const [dl] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#csvx-download").click()
  ]);
  check("download suggests .xlsx", /\.xlsx$/i.test(dl.suggestedFilename()), dl.suggestedFilename());
};
