/* Spec: fonts — Font and glyph tester */
module.exports = async function (page, check) {
  const rows = () => page.locator("#fnt-list .out-line").count();
  const found = () => page.locator("#fnt-found").innerText();

  /* the list is built and the count is reported */
  const first = await page.evaluate(() => ({
    rows: document.querySelectorAll("#fnt-list .out-line").length,
    found: document.getElementById("fnt-found").textContent,
    stack: document.getElementById("fnt-stack").value
  }));
  check("font rows are rendered", first.rows > 5, first.rows);
  check("found count is reported", /\d+ of \d+ installed/.test(first.found), first.found);
  check("a css stack is offered", first.stack.length > 5, first.stack);

  const installed = parseInt(first.found, 10);
  check("several fonts were found", installed > 3, installed);

  /* the list separates found from missing fonts */
  const badges = await page.evaluate(() => ({
    yes: document.querySelectorAll("#fnt-list .chip:not(.chip--dead)").length,
    no: document.querySelectorAll("#fnt-list .chip--dead").length
  }));
  check("some fonts are installed", badges.yes > 0, JSON.stringify(badges));
  check("some fonts in the list are missing", badges.no > 0, JSON.stringify(badges));

  /* each row renders the sample in its own family */
  const fam = await page.evaluate(() => {
    const div = document.querySelector("#fnt-list .out-line > div:nth-of-type(2)");
    return div ? div.getAttribute("style") : "";
  });
  check("rows set a font family", /font-family:\s*'/.test(fam), fam);
  check("rows use the chosen size", /font-size:24px/.test(fam), fam);

  /* the size control */
  await page.locator("#fnt-size").fill("40");
  await page.waitForTimeout(250);
  const big = await page.evaluate(() => {
    const div = document.querySelector("#fnt-list .out-line > div:nth-of-type(2)");
    return {
      style: div ? div.getAttribute("style") : "",
      label: document.getElementById("fnt-size-val").textContent
    };
  });
  check("size control changes the preview", /font-size:40px/.test(big.style), big.style);
  check("size label follows the slider", big.label === "40 px", big.label);

  /* the style control */
  await page.locator("#fnt-style").selectOption("italic");
  await page.waitForTimeout(250);
  const italic = await page.evaluate(() => {
    const div = document.querySelector("#fnt-list .out-line > div:nth-of-type(2)");
    return div ? div.getAttribute("style") : "";
  });
  check("style control changes the preview", /font-style:italic/.test(italic), italic);
  await page.locator("#fnt-style").selectOption("normal");
  await page.waitForTimeout(200);

  /* the sample text is used */
  await page.locator("#fnt-in").fill("Hamburgefonstiv");
  await page.waitForTimeout(250);
  const sample = await page.locator("#fnt-list .out-line > div:nth-of-type(2)").first().innerText();
  check("sample text is rendered in every font", sample.indexOf("Hamburgefonstiv") > -1, sample);

  /* the glyph coverage check */
  const coverage = await page.locator("#fnt-list .out-line .hint").first().innerText();
  check("coverage is counted", /of 62 characters come from this font/.test(coverage), coverage);

  await page.locator("#fnt-chars").selectOption("cyrillic");
  await page.waitForTimeout(400);
  const cyr = await page.locator("#fnt-list .out-line .hint").first().innerText();
  check("the chosen character set changes the count", /of 64 characters come from this font/.test(cyr), cyr);

  await page.locator("#fnt-chars").selectOption("latin");
  await page.waitForTimeout(250);

  /* the meter is drawn for each font */
  const meters = await page.locator("#fnt-list .meter").count();
  check("coverage meters are drawn", meters > 0, meters);

  /* showing every font adds the missing ones */
  await page.locator("#fnt-only").uncheck();
  await page.waitForTimeout(300);
  const all = await rows();
  await page.locator("#fnt-only").check();
  await page.waitForTimeout(300);
  const installedOnly = await rows();
  check("the filter hides the missing fonts", all > installedOnly, all + " vs " + installedOnly);

  /* copy the css stack */
  const stack = await page.locator("#fnt-stack").inputValue();
  await page.locator("#fnt-copy-stack").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the css stack reaches the clipboard", clip === stack, clip);
};
