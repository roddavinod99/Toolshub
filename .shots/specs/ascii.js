/* Spec: ascii — ASCII table */
module.exports = async function (page, check) {
  const rows = () => page.locator("#asc-table tr").count();
  const count = () => page.locator("#asc-count").innerText();
  const tableText = () => page.locator("#asc-table").innerText();

  /* the default view is the whole ASCII range */
  check("128 rows by default", (await rows()) === 128, await rows());

  /* one row, every base */
  const first = await page.evaluate(() => {
    const tr = document.querySelector('#asc-table tr[data-code="65"]');
    if (!tr) return null;
    return Array.from(tr.querySelectorAll("td")).map((td) => td.textContent);
  });
  check("row for A exists", !!first, "no row");
  if (first) {
    check(
      "row for A shows every base",
      first[0] === "65" &&
        first[1] === "0x41" &&
        first[2] === "101" &&
        first[3] === "01000001",
      first.slice(0, 4).join(" ")
    );
    check("row for A has the entity and description", first[5] === "&#65;" && first[7] === "Capital letter A.", first.slice(5).join(" | "));
  }

  /* the control characters and their C escapes */
  const lf = await page.evaluate(() => {
    const tr = document.querySelector('#asc-table tr[data-code="10"]');
    return tr ? Array.from(tr.querySelectorAll("td")).map((td) => td.textContent) : null;
  });
  check("line feed escape is \\n", !!lf && lf[6] === "\\n", lf ? lf[6] : "no row");

  const nul = await page.evaluate(() => {
    const tr = document.querySelector('#asc-table tr[data-code="0"]');
    return tr ? tr.querySelectorAll("td")[3].textContent : null;
  });
  check("nul binary is eight zeroes", nul === "00000000", nul);

  const amp = await page.evaluate(() => {
    const tr = document.querySelector('#asc-table tr[data-code="38"]');
    return tr ? tr.querySelectorAll("td")[5].textContent : null;
  });
  check("ampersand has a named entity", amp === "&amp;", amp);

  /* filters */
  await page.locator("#asc-f-print").click();
  await page.waitForTimeout(150);
  check("printable filter has 95 rows", (await rows()) === 95, await rows());

  await page.locator("#asc-f-ctrl").click();
  await page.waitForTimeout(150);
  check("control filter has 33 rows", (await rows()) === 33, await rows());

  await page.locator("#asc-f-ext").click();
  await page.waitForTimeout(150);
  check("extended filter has 128 rows", (await rows()) === 128, await rows());

  await page.locator("#asc-f-all").click();
  await page.waitForTimeout(150);

  /* search by description */
  await page.locator("#asc-q").fill("ampersand");
  await page.waitForTimeout(250);
  check("search by description finds one row", (await rows()) === 1, await rows());
  check("search found the ampersand", (await tableText()).indexOf("&amp;") > -1, await tableText());

  /* search by code point */
  await page.locator("#asc-q").fill("0x41");
  await page.waitForTimeout(250);
  check("search by hex finds one row", (await rows()) === 1, await rows());

  /* search by the literal character */
  await page.locator("#asc-q").fill("%");
  await page.waitForTimeout(250);
  check("search by character finds the percent sign", (await rows()) === 1, await rows());

  await page.locator("#asc-clear").click();
  await page.waitForTimeout(200);
  check("clear restores the full table", (await rows()) === 128, await rows());

  /* copy format: hex entity */
  await page.locator("#asc-c-hex").click();
  await page.waitForTimeout(150);
  const hexCopy = await page.locator('#asc-table tr[data-code="65"] .copy').getAttribute("data-copy");
  check("copy as hex entity", hexCopy === "&#x41;", hexCopy);

  /* copy format: literal character */
  await page.locator("#asc-c-lit").click();
  await page.waitForTimeout(150);
  const litCopy = await page.locator('#asc-table tr[data-code="65"] .copy').getAttribute("data-copy");
  check("copy as literal character", litCopy === "A", litCopy);

  /* copy format: decimal entity, and the clipboard really takes it */
  await page.locator("#asc-c-dec").click();
  await page.waitForTimeout(150);
  const decCopy = await page.locator('#asc-table tr[data-code="65"] .copy').getAttribute("data-copy");
  check("copy as decimal entity", decCopy === "&#65;", decCopy);
  await page.locator('#asc-table tr[data-code="65"] .copy').click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("entity reaches the clipboard", clip === "&#65;", clip);

  /* clicking a row shows its detail */
  await page.locator('#asc-table tr[data-code="7"]').click();
  await page.waitForTimeout(200);
  const detail = await page.locator("#asc-detail").innerText();
  check("detail panel names the character and its escape", detail.indexOf("Bell") > -1 && detail.indexOf("\\a") > -1, detail);
};
