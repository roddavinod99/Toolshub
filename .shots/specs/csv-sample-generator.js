/* Spec: csv-sample-generator — CSV sample data generator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      out: document.getElementById("csv-out").value,
      rowCount: document.getElementById("csv-row-count").textContent,
      colCount: document.getElementById("csv-col-count").textContent
    }));

  let s = await read();
  check("output is generated", s.out.length > 0, s.out.slice(0, 100));
  check("output has header row", s.out.split("\n")[0].length > 0, s.out.split("\n")[0]);
  check("row count shown", /\d/.test(s.rowCount), s.rowCount);
  check("col count shown", /\d/.test(s.colCount), s.colCount);

  /* change row count */
  await page.locator("#csv-rows").fill("3");
  await page.locator("#csv-generate").click();
  await page.waitForTimeout(300);
  s = await read();
  check("row count is 3", s.rowCount === "3", s.rowCount);
  const lines = s.out.split("\n");
  check("3 data rows + header = 4 lines", lines.length === 4, "found " + lines.length + " lines");

  /* copy */
  await page.locator("#csv-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives CSV", clip.length > 0, JSON.stringify(clip.slice(0, 200)));
};
