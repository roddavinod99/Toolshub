/* Spec: markdown-table — Markdown Table Builder */
module.exports = async function (page, check) {
  const state = () =>
    page.evaluate(() => ({
      out: document.getElementById("mt-out").textContent,
      shape: document.getElementById("mt-shape").textContent,
      rows: document.getElementById("mt-rows").textContent,
      cols: document.getElementById("mt-cols").textContent,
      preview: document.getElementById("mt-preview").innerHTML,
      previewText: document.getElementById("mt-preview").innerText,
      aligns: document.querySelectorAll("#mt-aligns select").length
    }));

  await page.waitForTimeout(300);
  let v = await state();
  check("the tab sample makes a table", v.out.indexOf("| Name | Role | Years |") === 0, v.out);
  check("the header row is followed by dashes",
    /\| Name \| Role \| Years \|\n\| --- \| --- \| --- \|/.test(v.out), v.out);
  check("the rows are counted", v.rows === "2 data rows", v.rows);
  check("the columns are counted", v.cols === "3 columns", v.cols);
  check("one alignment control per column", v.aligns === 3, v.aligns);
  check("the preview is a table", /<table>/.test(v.preview), v.preview.slice(0, 120));
  check("the preview has the header", /<th>Name<\/th>/.test(v.preview), v.preview.slice(0, 200));
  check("the preview has the data", /<td>Grace Hopper<\/td>/.test(v.preview), v.preview.slice(0, 400));

  /* csv with a quoted field containing a comma */
  await page.locator('#mt-samples button[data-sample="csv"]').click();
  await page.waitForTimeout(300);
  v = await state();
  check("csv is read", /Lovelace, Ada/.test(v.out), v.out);
  check("the quoted comma does not split the cell", v.out.split("\n")[2].split("|").length === 5,
    v.out.split("\n")[2]);
  check("the row count is right", v.rows === "2 data rows", v.rows);

  /* pipes inside cells */
  await page.locator('#mt-samples button[data-sample="pipes"]').click();
  await page.waitForTimeout(300);
  v = await state();
  check("a pipe inside a cell is escaped", /reads \\| and writes/.test(v.out), v.out);
  check("the escaped pipe stays in one cell", /^\| Ada \| reads \\\| and writes \|$/.test(v.out.split("\n")[2]),
    v.out.split("\n")[2]);
  check("the preview unescapes it", /reads \| and writes/.test(v.previewText), v.previewText);

  /* the escape switch off */
  await page.locator("#mt-escape").uncheck();
  await page.waitForTimeout(300);
  v = await state();
  check("escaping can be turned off", /reads \| and writes/.test(v.out) && v.out.indexOf("\\|") < 0,
    v.out);
  await page.locator("#mt-escape").check();
  await page.waitForTimeout(300);

  /* no header row */
  await page.locator("#mt-header").uncheck();
  await page.waitForTimeout(300);
  v = await state();
  check("without a header there is no dash row", v.out.indexOf("---") < 0, v.out);
  check("without a header the first row is data", v.rows === "3 data rows", v.rows);
  await page.locator("#mt-header").check();
  await page.waitForTimeout(300);

  /* back to the tab sample for the styles */
  await page.locator('#mt-samples button[data-sample="tabs"]').click();
  await page.waitForTimeout(300);

  /* the pipe style */
  await page.locator("#mt-style").selectOption("compact");
  await page.waitForTimeout(300);
  v = await state();
  check("the compact style has no padding", v.out.split("\n")[0] === "|Name|Role|Years|",
    v.out.split("\n")[0]);

  await page.locator("#mt-style").selectOption("edges");
  await page.waitForTimeout(300);
  v = await state();
  check("the style can drop the outer pipes", v.out.split("\n")[0] === "Name | Role | Years",
    v.out.split("\n")[0]);

  await page.locator("#mt-style").selectOption("aligned");
  await page.waitForTimeout(300);
  v = await state();
  check("the aligned style pads the columns", /\| Name\s+\| Role\s+\| Years\s+\|/.test(v.out), v.out);
  check("the aligned style pads the dash row", /\| -{3,}\s+\| -{3,}\s+\| -{3,}\s+\|/.test(v.out), v.out);

  await page.locator("#mt-style").selectOption("padded");
  await page.waitForTimeout(300);

  /* per column alignment */
  await page.locator("#mt-align-1").selectOption("right");
  await page.waitForTimeout(300);
  v = await state();
  check("a column can be right aligned", /\| --- \| ---: \| --- \|/.test(v.out), v.out);
  check("the preview applies the alignment", /text-align:right/.test(v.preview), v.preview.slice(0, 400));

  await page.locator("#mt-align-0").selectOption("center");
  await page.waitForTimeout(300);
  v = await state();
  check("a column can be centred", /\| :---: \| ---: \| --- \|/.test(v.out), v.out);

  /* many columns */
  await page.locator('#mt-samples button[data-sample="wide"]').click();
  await page.waitForTimeout(300);
  v = await state();
  check("five columns are counted", v.cols === "5 columns", v.cols);
  check("five alignment controls appear", v.aligns === 5, v.aligns);
  check("the wide table has five cells in each row", v.out.split("\n")[0].split("|").length === 7,
    v.out.split("\n")[0]);

  /* empty input */
  await page.locator("#mt-input").fill("");
  await page.waitForTimeout(300);
  v = await state();
  check("empty input is handled", v.out === "—" && v.shape === "0 rows", v.out + " / " + v.shape);
  check("the preview asks for data", /Paste some data/.test(v.previewText), v.previewText);

  /* copy */
  await page.locator('#mt-samples button[data-sample="tabs"]').click();
  await page.waitForTimeout(300);
  await page.locator("#mt-copy").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the markdown is copied", clip.indexOf("| Name | Role | Years |") === 0, clip.slice(0, 60));
};
