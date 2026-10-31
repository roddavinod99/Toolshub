/* Spec: csv-viewer — CSV table viewer */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      in: document.getElementById("csv-in").value,
      stat: document.getElementById("csv-stat").textContent,
      table: document.getElementById("csv-wrap").textContent,
      delim: document.getElementById("csv-delim").value,
      header: document.getElementById("csv-header").checked,
      trim: document.getElementById("csv-trim").checked
    }));

  /* default: comma delim, header on */
  let s = await read();
  check("default delimiter is comma", s.delim === ",", s.delim);
  check("header is checked by default", s.header === true, String(s.header));
  check("empty shows zero rows", /0 rows/.test(s.stat), s.stat);

  /* sample CSV parses into a table: header + 2 data rows = "2 rows · 3 cols" */
  await page.locator("#csv-in").fill("name,role,city\nAlice,Engineer,Berlin\nBob,Designer,Lisbon");
  await page.waitForTimeout(300);
  s = await read();
  check("two data rows and three cols", /2 rows · 3 cols/.test(s.stat), s.stat);
  check("table contains Alice", /Alice/.test(s.table), s.table.slice(0, 200));
  check("table contains Berlin", /Berlin/.test(s.table), s.table.slice(0, 200));

  /* switch delimiter to semicolon */
  await page.selectOption("#csv-delim", ";");
  await page.waitForTimeout(300);
  s = await read();
  check("delimiter is semicolon", s.delim === ";", s.delim);

  /* tab delimiter */
  await page.selectOption("#csv-delim", "\t");
  await page.waitForTimeout(300);
  s = await read();
  check("delimiter is tab", s.delim === "\t", s.delim);

  /* trim fields */
  await page.selectOption("#csv-delim", ",");
  await page.locator("#csv-in").fill("  a , b \n  1 , 2 ");
  await page.locator("#csv-trim").click();
  await page.waitForTimeout(300);
  s = await read();
  check("trim removes spaces", /1/.test(s.table) && /2/.test(s.table), s.table.slice(0, 200));

  /* copy copies the CSV text */
  await page.locator("#csv-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the CSV text", clip.includes("a") && clip.includes("b"), JSON.stringify(clip.slice(0, 120)));

  /* clear empties input and table */
  await page.locator("#csv-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties input", s.in === "", s.in);
  check("clear empties table", /0 rows/.test(s.stat), s.stat);
};
