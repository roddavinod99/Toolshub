/* Spec: fees — payment fee and gross-up calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      main: document.getElementById("fee-main-out").textContent.trim(),
      fee: document.getElementById("fee-fee-out").textContent.trim(),
      effective: document.getElementById("fee-effective-out").textContent.trim(),
      gross: document.getElementById("fee-gross-out").textContent.trim(),
      net: document.getElementById("fee-net-out").textContent.trim(),
      headline: document.getElementById("fee-headline").textContent.trim(),
      warning: document.getElementById("fee-warning").hidden
        ? ""
        : document.getElementById("fee-warning-text").textContent.trim(),
      rows: document.getElementById("fee-rows").querySelectorAll("tr").length,
      detail: document.getElementById("fee-detail").textContent,
      error: document.getElementById("fee-error").hidden
        ? ""
        : document.getElementById("fee-error-text").textContent.trim()
    }));

  let s = await read();
  check("default payout is 96.80", s.main === "96.80", s.main);
  check("default fee is 3.20", s.fee === "3.20", s.fee);
  check("default effective rate is 3.2%", s.effective === "3.2%", s.effective);
  check("default customer pays 100.00", s.gross === "100.00", s.gross);
  check("default net is 96.80", s.net === "96.80", s.net);
  check("default headline is what you receive", s.headline === "You receive", s.headline);
  check("the breakdown has six lines", s.rows === 6, s.rows);
  check("working shows the percentage then the fixed fee", /2\.90 \+ 0\.30 = 3\.20/.test(s.detail), s.detail);

  /* gross-up to receive 100 */
  await page.locator("#fee-mode").selectOption("receive");
  await page.locator("#fee-amount").fill("100");
  await page.waitForTimeout(260);
  s = await read();
  check("to receive 100 the customer pays 103.30", s.main === "103.30", s.main);
  check("the gross-up fee is 3.30", s.fee === "3.30", s.fee);
  check("the gross-up nets 100.00", s.net === "100.00", s.net);
  check("gross-up headline is what the customer pays", s.headline === "Customer pays", s.headline);
  check("the gross-up formula is shown", /gross-up/.test(s.detail), s.detail);

  /* an extra percentage stacks on the base */
  await page.locator("#fee-mode").selectOption("charge");
  await page.locator("#fee-amount").fill("100");
  await page.locator("#fee-pct").fill("2.9");
  await page.locator("#fee-fixed").fill("0.30");
  await page.locator("#fee-extra").fill("1.5");
  await page.waitForTimeout(260);
  s = await read();
  check("2.9% plus 1.5% is a 4.4% fee plus the fixed charge", s.effective === "4.7%", s.effective);
  check("100 with 4.4% and 0.30 leaves 95.30", s.main === "95.30", s.main);

  /* a fee of 100% is refused */
  await page.locator("#fee-extra").fill("0");
  await page.locator("#fee-pct").fill("100");
  await page.waitForTimeout(260);
  s = await read();
  check("100% fee is refused", /100% or more/i.test(s.error), s.error);
  check("100% fee shows no payout", s.main === "—", s.main);

  /* negative amounts are refused */
  await page.locator("#fee-pct").fill("2.9");
  await page.locator("#fee-amount").fill("-1");
  await page.waitForTimeout(260);
  s = await read();
  check("negative amount is refused", /cannot be negative/i.test(s.error), s.error);

  /* a charge smaller than the fixed fee warns instead of crashing */
  await page.locator("#fee-amount").fill("0");
  await page.waitForTimeout(260);
  s = await read();
  check("a zero charge shows a negative payout", s.main === "-0.30", s.main);
  check("a zero charge explains the fixed fee warning", /fixed fee is larger/i.test(s.warning), s.warning);

  /* provider presets update the rates */
  await page.locator("#fee-amount").fill("100");
  await page.locator("#fee-preset").selectOption("paypal");
  await page.waitForTimeout(260);
  const preset = await page.evaluate(() => ({
    pct: document.getElementById("fee-pct").value,
    fixed: document.getElementById("fee-fixed").value
  }));
  check("PayPal preset sets 3.49%", preset.pct === "3.49", preset.pct);
  check("PayPal preset sets 0.49", preset.fixed === "0.49", preset.fixed);

  /* copy the breakdown */
  await page.locator("#fee-preset").selectOption("stripe");
  await page.locator("#fee-amount").fill("100");
  await page.waitForTimeout(260);
  await page.locator("#fee-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy includes the fee line", /Fee: 3\.20/.test(clip), clip);
};
