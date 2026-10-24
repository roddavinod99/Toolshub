/* Spec: simple-interest — simple interest calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      total: document.getElementById("si-total-out").textContent.trim(),
      interest: document.getElementById("si-interest").textContent.trim(),
      perYear: document.getElementById("si-peryear").textContent.trim(),
      years: document.getElementById("si-years").textContent.trim(),
      stat: document.getElementById("si-total-stat").textContent.trim(),
      rows: document.getElementById("si-rows").querySelectorAll("tr").length,
      rowText: document.getElementById("si-rows").innerText,
      detail: document.getElementById("si-detail").textContent,
      error: document.getElementById("si-error").hidden
        ? ""
        : document.getElementById("si-error-text").textContent.trim()
    }));

  let s = await read();
  check("default total is 12,250.00", s.total === "12,250.00", s.total);
  check("default interest is 2,250.00", s.interest === "2,250.00", s.interest);
  check("annual interest is 750.00", s.perYear === "750.00", s.perYear);
  check("three years is three", s.years === "3", s.years);
  check("the total stat matches the headline", s.stat === s.total, s.stat + " / " + s.total);
  check("three yearly rows are shown", s.rows === 3, s.rows);
  check("working uses I = P x r x t", /10,000\.00 x 7\.5% x 3/.test(s.detail), s.detail);
  check("default has no error", s.error === "", s.error);

  /* months are twelfths of a year */
  await page.locator("#si-time").fill("18");
  await page.locator("#si-unit").selectOption("months");
  await page.waitForTimeout(260);
  s = await read();
  check("18 months is 1.5 years", s.years === "1.5", s.years);
  check("18 months earns 1,125.00", s.interest === "1,125.00", s.interest);
  check("18 month total is 11,125.00", s.total === "11,125.00", s.total);
  check("a part year gets a final row", s.rows === 2, s.rows);

  /* days use a 365-day year */
  await page.locator("#si-time").fill("365");
  await page.locator("#si-unit").selectOption("days");
  await page.waitForTimeout(260);
  s = await read();
  check("365 days is one year", s.years === "1", s.years);
  check("365 days earns one year of interest", s.interest === "750.00", s.interest);
  check("365 day total is 10,750.00", s.total === "10,750.00", s.total);

  /* zero principal is allowed and earns nothing */
  await page.locator("#si-principal").fill("0");
  await page.waitForTimeout(260);
  s = await read();
  check("zero principal earns zero", s.interest === "0.00", s.interest);
  check("zero principal total is zero", s.total === "0.00", s.total);
  check("zero principal has no error", s.error === "", s.error);

  /* negative principal is refused */
  await page.locator("#si-principal").fill("-1");
  await page.waitForTimeout(260);
  s = await read();
  check("negative principal is refused", /cannot be negative/i.test(s.error), s.error);
  check("negative principal shows no total", s.total === "—", s.total);

  /* zero time is a valid no-interest case */
  await page.locator("#si-principal").fill("10000");
  await page.locator("#si-time").fill("0");
  await page.locator("#si-unit").selectOption("years");
  await page.waitForTimeout(260);
  s = await read();
  check("zero time leaves the principal alone", s.total === "10,000.00", s.total);
  check("zero time earns no interest", s.interest === "0.00", s.interest);
  check("zero time is shown as a no-time row", /no time/.test(s.rowText), s.rowText);

  /* copy the answer */
  await page.locator("#si-time").fill("3");
  await page.waitForTimeout(260);
  await page.locator("#si-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy includes the interest line", /Simple interest: 2,250\.00/.test(clip), clip);
};
