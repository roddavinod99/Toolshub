/* Spec: html-table-generator — HTML table generator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      rows: document.getElementById("ht-rows").textContent,
      cols: document.getElementById("ht-cols").textContent,
      html: document.getElementById("ht-html").textContent,
      text: document.getElementById("ht-text").value
    }));

  let s = await read();
  check("empty shows zero rows", s.rows === "0", s.rows);

  /* sample tabular data */
  await page.locator("#ht-text").fill("Name\tRole\tCity\nAlice\tEngineer\tBerlin\nBob\tDesigner\tLisbon");
  await page.waitForTimeout(300);
  s = await read();
  check("2 data rows", s.rows === "2", s.rows);
  check("3 columns", s.cols === "3", s.cols);
  check("HTML output contains table", /<table/.test(s.html), s.html.slice(0, 200));
  check("HTML output contains Alice", /Alice/.test(s.html), s.html.slice(0, 200));

  /* switch delimiter to comma */
  await page.locator("#ht-delim").selectOption(",");
  await page.waitForTimeout(300);
  s = await read();
  check("output still rendered after delimiter change", s.html.length > 0, s.html.slice(0, 100));

  /* copy HTML */
  await page.locator("#ht-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives HTML", clip.includes("<table") || clip.includes("<th"), JSON.stringify(clip.slice(0, 200)));
};
