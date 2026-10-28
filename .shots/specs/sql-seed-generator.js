/* Spec: sql-seed-generator — SQL seed data generator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      out: document.getElementById("sql-out").value,
      rowCount: document.getElementById("sql-row-count").textContent,
      colCount: document.getElementById("sql-col-count").textContent,
      size: document.getElementById("sql-size").textContent,
      table: document.getElementById("sql-table").value,
      rows: document.getElementById("sql-rows").value
    }));

  let s = await read();
  check("output is generated", s.out.length > 0, s.out.slice(0, 100));
  check("output starts with INSERT", /^INSERT INTO/i.test(s.out), s.out.slice(0, 80));
  check("row count shown", /\d/.test(s.rowCount), s.rowCount);
  check("col count shown", /\d/.test(s.colCount), s.colCount);

  /* change row count */
  await page.locator("#sql-rows").fill("5");
  await page.locator("#sql-generate").click();
  await page.waitForTimeout(300);
  s = await read();
  check("row count is 5", s.rowCount === "5", s.rowCount);
  check("5 value rows", (s.out.match(/^\s*\(/gm) || []).length === 5, "found " + (s.out.match(/^\s*\(/gm) || []).length + " rows");

  /* change table name */
  await page.locator("#sql-table").fill("products");
  await page.locator("#sql-generate").click();
  await page.waitForTimeout(300);
  s = await read();
  check("table name is products", /INSERT INTO products/i.test(s.out), s.out.slice(0, 80));

  /* copy */
  await page.locator("#sql-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives SQL", clip.includes("INSERT"), JSON.stringify(clip.slice(0, 200)));
};
