/* Spec: gst-calculator — GST calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      gst: document.getElementById("gst-gst").textContent,
      net: document.getElementById("gst-net").textContent,
      gross: document.getElementById("gst-gross").textContent,
      amount: document.getElementById("gst-amount").value,
      dirExcl: document.getElementById("gst-dir-excl").checked,
      dirIncl: document.getElementById("gst-dir-incl").checked,
      rate: document.querySelector("#gst-rates input:checked")?.value || "none"
    }));

  let s = await read();
  check("default amount is 100", s.amount === "100", s.amount);
  check("excludes GST default", s.dirExcl === true, String(s.dirExcl));
  check("10% rate default", s.rate === "10", s.rate);
  check("GST amount shown", /\d/.test(s.gst), s.gst);
  check("net amount shown", /\d/.test(s.net), s.net);
  check("gross amount shown", /\d/.test(s.gross), s.gross);

  /* switch to includes GST */
  await page.locator("#gst-dir-incl").click();
  await page.waitForTimeout(300);
  s = await read();
  check("includes GST", s.dirIncl === true, String(s.dirIncl));

  /* change amount */
  await page.locator("#gst-amount").fill("250");
  await page.waitForTimeout(300);
  s = await read();
  check("amount updated", s.amount === "250", s.amount);

  /* switch rate to 18% */
  await page.locator("#gst-rate-18").click();
  await page.waitForTimeout(300);
  s = await read();
  check("rate is 18%", s.rate === "18", s.rate);

  /* copy result */
  await page.locator("#gst-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives result", clip.includes("GST") && clip.includes("amount"), JSON.stringify(clip.slice(0, 200)));
};
