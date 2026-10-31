/* Spec: pct-change — percentage change */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      headline: document.getElementById("pc2-headline").textContent.trim(),
      pct: document.getElementById("pc2-pct").textContent.trim(),
      abs: document.getElementById("pc2-abs").textContent.trim(),
      dir: document.getElementById("pc2-dir").textContent.trim(),
      share: document.getElementById("pc2-share").textContent.trim(),
      work: document.getElementById("pc2-work").textContent,
      notes: document.getElementById("pc2-fb").textContent,
      revOut: document.getElementById("pc2-rev-out").textContent.trim(),
      revCheck: document.getElementById("pc2-rev-check").textContent.trim()
    }));

  const set = async (f, t) => {
    await page.locator("#pc2-from").fill(String(f));
    await page.locator("#pc2-to").fill(String(t));
    await page.waitForTimeout(200);
  };

  /* 100 to 125 */
  let s = await read();
  check("100 to 125 is +25%", s.pct === "+25%", s.pct);
  check("absolute change is +25", s.abs === "+25", s.abs);
  check("direction is an increase", s.dir === "increase", s.dir);
  check("new is 125% of the original", s.share === "125%", s.share);
  check("headline reads 25% increase", s.headline === "25% increase", s.headline);

  /* a fall */
  await set(2500, 1875);
  s = await read();
  check("2500 to 1875 is -25%", s.pct === "-25%", s.pct);
  check("absolute change is -625", s.abs === "-625", s.abs);
  check("direction is a decrease", s.dir === "decrease", s.dir);
  check("new is 75% of the original", s.share === "75%", s.share);

  /* no change at all */
  await set(80, 80);
  s = await read();
  check("equal values are no change", s.pct === "0%", s.pct);
  check("direction says no change", s.dir === "no change", s.dir);
  check("headline says no change", s.headline === "no change", s.headline);

  /* a zero base has no percentage */
  await set(0, 40);
  s = await read();
  check("change from zero has no percentage", s.pct === "not defined", s.pct);
  check("absolute change from zero is +40", s.abs === "+40", s.abs);
  check("the zero base is explained", /undefined/i.test(s.notes), s.notes);

  /* zero to zero */
  await set(0, 0);
  s = await read();
  check("zero to zero is 0%", s.pct === "0%", s.pct);

  /* a negative base inverts the sign */
  await set(-10, -5);
  s = await read();
  check("negative base gives -50%", s.pct === "-50%", s.pct);
  check("negative base share is 50%", s.share === "50%", s.share);
  check("the negative base is explained", /negative/i.test(s.notes), s.notes);

  /* the reverse calculation */
  await page.locator("#pc2-rev-to").fill("80");
  await page.locator("#pc2-rev-pct").fill("-20");
  await page.waitForTimeout(220);
  s = await read();
  check("80 after a 20% fall was 100", s.revOut === "100", s.revOut);
  check("the reverse shows a check", /100 x 0.8 = 80/.test(s.revCheck), s.revCheck);

  await page.locator("#pc2-rev-pct").fill("50");
  await page.waitForTimeout(220);
  s = await read();
  check("80 after a 50% rise was 53.3333", s.revOut === "53.3333", s.revOut);

  /* a change of -100% cannot be reversed */
  await page.locator("#pc2-rev-pct").fill("-100");
  await page.waitForTimeout(220);
  s = await read();
  check("minus 100 percent cannot be reversed", s.revOut === "not defined", s.revOut);

  /* copy the change */
  await set(100, 125);
  await page.locator("#pc2-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the change", /Percentage change: 25%/.test(clip), clip);
};
