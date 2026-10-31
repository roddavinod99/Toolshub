/* Spec: compound — compound interest */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      fv: document.getElementById("ci-fv").textContent.trim(),
      fvOut: document.getElementById("ci-fv-out").textContent.trim(),
      interest: document.getElementById("ci-interest").textContent.trim(),
      contributed: document.getElementById("ci-contributed").textContent.trim(),
      simple: document.getElementById("ci-simple").textContent.trim(),
      diff: document.getElementById("ci-diff-label").textContent.trim(),
      error: document.getElementById("ci-error").hidden
        ? ""
        : document.getElementById("ci-error-text").textContent.trim(),
      rows: document.querySelectorAll("#ci-rows tr").length,
      lastRow: (() => {
        const rs = document.querySelectorAll("#ci-rows tr");
        const r = rs[rs.length - 1];
        return r ? Array.from(r.children).map((c) => c.textContent.trim()).join("|") : "";
      })(),
      detail: document.getElementById("ci-detail").textContent
    }));

  const set = async (p, c, r, y, f) => {
    await page.locator("#ci-principal").fill(String(p));
    await page.locator("#ci-contrib").fill(String(c));
    await page.locator("#ci-rate").fill(String(r));
    await page.locator("#ci-years").fill(String(y));
    if (f) await page.selectOption("#ci-period", f);
    await page.waitForTimeout(250);
  };

  /* 10000 at 7% with 200 a month for 10 years, compounded monthly.
     The loop is verified against the same formula in Node. */
  let s = await read();
  check("future value is 54,713.58", s.fv === "54,713.58", s.fv);
  check("total interest is 20,713.58", s.interest === "20,713.58", s.interest);
  check("total paid in is 24,000.00", s.contributed === "24,000.00", s.contributed);
  check("simple interest would give 49,330.00", s.simple === "49,330.00", s.simple);
  check("compounding is worth 5,383.58", s.diff === "+5,383.58", s.diff);
  check("ten rows in the year table", s.rows === 10, String(s.rows));
  check(
    "the last year closes at the future value",
    s.lastRow.split("|")[4] === "54,713.58",
    s.lastRow
  );

  /* a lump sum, no monthly payment */
  await set(10000, 0, 7, 10, "monthly");
  s = await read();
  check("a lump sum at 7% for 10 years is 20,096.61", s.fv === "20,096.61", s.fv);
  check("lump sum interest is 10,096.61", s.interest === "10,096.61", s.interest);

  /* no interest at all */
  await set(10000, 0, 0, 10, "annual");
  s = await read();
  check("no rate leaves the money alone", s.fv === "10,000.00", s.fv);
  check("no rate earns no interest", s.interest === "0.00", s.interest);

  /* compounding frequency changes the answer */
  await set(10000, 0, 7, 10, "continuous");
  s = await read();
  check("continuous compounding gives 20,137.53", s.fv === "20,137.53", s.fv);

  await set(10000, 0, 7, 10, "annual");
  s = await read();
  check("annual compounding gives 19,671.51", s.fv === "19,671.51", s.fv);

  await set(10000, 0, 7, 10, "quarterly");
  s = await read();
  check("quarterly compounding gives 20,015.97", s.fv === "20,015.97", s.fv);

  /* payments only, no starting balance */
  await set(0, 500, 5, 20, "monthly");
  s = await read();
  check("500 a month at 5% for 20 years is 205,516.83", s.fv === "205,516.83", s.fv);
  check("the payments total 120,000.00", s.contributed === "120,000.00", s.contributed);

  /* bad input is refused */
  await set(10000, 200, -1, 10, "monthly");
  s = await read();
  check("a negative rate is refused", /rate cannot be negative/i.test(s.error), s.error);

  await set(10000, 200, 7, 0, "monthly");
  s = await read();
  check("a zero term is refused", /at least one month/i.test(s.error), s.error);

  /* copy the summary */
  await set(10000, 200, 7, 10, "monthly");
  await page.locator("#ci-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the future value", /Future value: 54,713\.58/.test(clip), clip);
  check("copy gives the interest", /Total interest: 20,713\.58/.test(clip), clip);
};
