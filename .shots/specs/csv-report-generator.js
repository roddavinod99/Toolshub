/* Spec: csv-report-generator — CSV report generator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      summary: document.getElementById("cr-summary").textContent,
      rows: document.querySelectorAll("#cr-report-rows tr").length,
      text: document.getElementById("cr-text").value
    }));

  let s = await read();
  check("empty shows callout", /Paste CSV/.test(s.summary), s.summary);

  /* sample sales data */
  await page.locator("#cr-text").fill("product,region,units,price\nWidget,North,10,25.00\nGadget,South,5,50.00\nWidget,East,8,25.00");
  await page.waitForTimeout(300);
  s = await read();
  check("report shows data rows", s.rows >= 4, "found " + s.rows + " rows");
  check("summary mentions rows", /data rows/.test(s.summary), s.summary);

  /* copy */
  await page.locator("#cr-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives CSV text", clip.includes("product") || clip.includes("Widget"), JSON.stringify(clip.slice(0, 200)));
};
