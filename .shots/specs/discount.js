/* Spec: discount — discount and tax */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      total: document.getElementById("dc-total-out").textContent.trim(),
      savedPct: document.getElementById("dc-saved-pct").textContent.trim(),
      saved: document.getElementById("dc-saved").textContent.trim(),
      taxAmount: document.getElementById("dc-taxamount").textContent.trim(),
      subtotal: document.getElementById("dc-subtotal").textContent.trim(),
      error: document.getElementById("dc-error").hidden
        ? ""
        : document.getElementById("dc-error-text").textContent.trim(),
      rows: document.querySelectorAll("#dc-rows tr").length,
      rowText: document.getElementById("dc-rows").textContent,
      detail: document.getElementById("dc-detail").textContent
    }));

  const set = async (p, pc, f, t) => {
    await page.locator("#dc-price").fill(String(p));
    await page.locator("#dc-percent").fill(String(pc));
    await page.locator("#dc-fixed").fill(String(f));
    await page.locator("#dc-tax").fill(String(t));
    await page.waitForTimeout(250);
  };

  /* 100 less 20% is 80, less 5 is 75, plus 8% tax is 81 */
  let s = await read();
  check("the total is 81.00", s.total === "81.00", s.total);
  check("the saving is 25.00", s.saved === "25.00", s.saved);
  check("the effective saving is 25%", s.savedPct === "25%", s.savedPct);
  check("the tax is 6.00", s.taxAmount === "6.00", s.taxAmount);
  check("the price before tax is 75.00", s.subtotal === "75.00", s.subtotal);
  check("the breakdown has seven lines", s.rows === 7, String(s.rows));
  check("the breakdown shows the original price", /100\.00/.test(s.rowText), s.rowText);
  check("the detail shows the saving against full price", /108\.00/.test(s.detail), s.detail);

  /* a fixed discount then tax, no percentage off */
  await set(59.99, 0, 10, 20);
  s = await read();
  check("59.99 less 10 is 49.99", s.subtotal === "49.99", s.subtotal);
  check("20% tax on 49.99 is 10.00", s.taxAmount === "10.00", s.taxAmount);
  check("the total is 59.99", s.total === "59.99", s.total);

  /* half price, no tax */
  await set(250, 50, 0, 0);
  s = await read();
  check("half of 250 is 125", s.subtotal === "125.00", s.subtotal);
  check("no tax means no tax", s.taxAmount === "0.00", s.taxAmount);
  check("the total is 125", s.total === "125.00", s.total);

  /* a small discount and a small tax */
  await set(80, 10, 0, 5);
  s = await read();
  check("10% off 80 leaves 72", s.subtotal === "72.00", s.subtotal);
  check("5% tax on 72 is 3.60", s.taxAmount === "3.60", s.taxAmount);
  check("the total is 75.60", s.total === "75.60", s.total);

  /* a fixed discount larger than the price left over is refused */
  await set(100, 20, 90, 8);
  s = await read();
  check("an oversized fixed discount is refused", /larger than the price/i.test(s.error), s.error);
  check("an oversized fixed discount shows no total", s.total === "—", s.total);

  /* an impossible percentage */
  await set(100, 150, 0, 8);
  s = await read();
  check("a discount over 100% is refused", /between 0 and 100/i.test(s.error), s.error);

  /* a price of zero */
  await set(0, 10, 0, 8);
  s = await read();
  check("a zero price is refused", /more than zero/i.test(s.error), s.error);

  /* copy the breakdown */
  await set(100, 20, 5, 8);
  await page.locator("#dc-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the total", /Total: 81\.00/.test(clip), clip);
  check("copy gives the saving", /Saved: 25\.00 \(25%\)/.test(clip), clip);
};
