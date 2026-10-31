/* Spec: emi — loan & EMI calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      payment: document.getElementById("emi-payment").textContent.trim(),
      interest: document.getElementById("emi-interest").textContent.trim(),
      total: document.getElementById("emi-total").textContent.trim(),
      share: document.getElementById("emi-share").textContent.trim(),
      detail: document.getElementById("emi-detail").textContent,
      error: document.getElementById("emi-error").hidden
        ? ""
        : document.getElementById("emi-error-text").textContent.trim(),
      rows: document.querySelectorAll("#emi-schedule tr").length,
      first: (() => {
        const r = document.querySelector("#emi-schedule tr");
        if (!r) return "";
        return Array.from(r.children).map((c) => c.textContent.trim());
      })(),
      note: document.getElementById("emi-sched-note").textContent.trim()
    }));

  /* 200000 at 6% over 30 years: payment = 200000 * .005 * 1.005^360 / (1.005^360 - 1) */
  let s = await read();
  check("monthly payment is $1,199.10", s.payment === "$1,199.10", s.payment);
  check("total interest about $231,676", /^\$231,676\./.test(s.interest), s.interest);
  check("total payable about $431,676", /^\$431,676\./.test(s.total), s.total);
  check("payment count is 360 months", s.note === "360 payments", s.note);
  check("twelve rows shown", s.rows === 12, String(s.rows));
  check(
    "first row interest is $1,000.00",
    s.first && s.first[2] === "$1,000.00",
    JSON.stringify(s.first)
  );
  check(
    "first row principal is $199.10",
    s.first && s.first[3] === "$199.10",
    JSON.stringify(s.first)
  );
  check(
    "first row balance is $199,800.90",
    s.first && s.first[4] === "$199,800.90",
    JSON.stringify(s.first)
  );
  check(
    "interest share is 53.7 percent",
    s.share === "53.7%",
    s.share
  );

  /* zero interest: payment is the principal spread over the term */
  await page.locator("#emi-principal").fill("12000");
  await page.locator("#emi-rate").fill("0");
  await page.locator("#emi-years").fill("1");
  await page.waitForTimeout(250);
  s = await read();
  check("zero interest payment is $1,000.00", s.payment === "$1,000.00", s.payment);
  check("zero interest costs nothing", s.interest === "$0.00", s.interest);
  check("zero interest total is $12,000.00", s.total === "$12,000.00", s.total);

  /* a different loan to prove the formula is not hard coded */
  await page.locator("#emi-principal").fill("100000");
  await page.locator("#emi-rate").fill("5");
  await page.locator("#emi-years").fill("10");
  await page.waitForTimeout(250);
  s = await read();
  /* 100000 * .0041666667 * 1.0041666667^120 / (1.0041666667^120 - 1) = 1060.6552 */
  const pay = parseFloat(s.payment.replace(/[^0-9.]/g, ""));
  check("10 year loan at 5% is $1,060.66", Math.abs(pay - 1060.655) < 0.01, s.payment);
  const tot = parseFloat(s.total.replace(/[^0-9.]/g, ""));
  check("10 year loan total about $127,278.62", Math.abs(tot - 127278.62) < 0.05, s.total);

  /* a term of zero is refused, not divided by */
  await page.locator("#emi-years").fill("0");
  await page.waitForTimeout(250);
  s = await read();
  check("zero term is refused", /at least one month/i.test(s.error), s.error);
  check("zero term shows no payment", s.payment === "—", s.payment);

  /* negative principal is refused */
  await page.locator("#emi-years").fill("30");
  await page.locator("#emi-principal").fill("-5000");
  await page.waitForTimeout(250);
  s = await read();
  check("negative principal is refused", /more than zero/i.test(s.error), s.error);

  /* the full schedule copies 360 rows and lands on zero */
  await page.locator("#emi-principal").fill("200000");
  await page.locator("#emi-rate").fill("6");
  await page.waitForTimeout(250);
  await page.locator("#emi-copy-sched").click();
  await page.waitForTimeout(350);
  const clip = (await page.evaluate(() => navigator.clipboard.readText().catch(() => ""))).replace(
    /\r\n/g,
    "\n"
  );
  const lines = clip.split("\n");
  check("schedule copy has a header", /^Month\tPayment/.test(lines[0]), lines[0]);
  check("schedule copy has 360 rows", lines.length === 361, String(lines.length));
  check("schedule balance ends at zero", /0\.00$/.test(lines[lines.length - 1]), lines[lines.length - 1]);
  check(
    "schedule first row is right",
    lines[1] === "1\t1199.10\t1000.00\t199.10\t199800.90",
    lines[1]
  );
};
