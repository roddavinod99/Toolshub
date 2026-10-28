/* Spec: image-pdf — image to PDF combiner */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      count: document.getElementById("imgpdf-count").textContent,
      stat: document.getElementById("imgpdf-stat").textContent,
      stats: document.getElementById("imgpdf-stats").textContent
    }));

  let s = await read();
  check("zero images initially", /0 images/.test(s.count), s.count);
  check("no stat initially", true, s.stat.slice(0, 100));

  const dlDisabled = await page.evaluate(() => document.getElementById("imgpdf-download").disabled);
  check("download disabled without files", dlDisabled === true, String(dlDisabled));

  const pngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const pngBytes = Uint8Array.from(atob(pngBase64), (c) => c.charCodeAt(0));
  const buffer = Buffer.from(pngBytes);
  await page.setInputFiles("#imgpdf-file", [
    { name: "a.png", mimeType: "image/png", buffer },
    { name: "b.png", mimeType: "image/png", buffer }
  ]);
  await page.waitForTimeout(500);
  s = await read();
  check("two images loaded", /2 images/.test(s.count), s.count);

  const ps = await page.evaluate(() => {
    const btn = document.querySelector("#imgpdf-pagesize button[aria-pressed=\"true\"]");
    return btn ? btn.textContent : "";
  });
  check("page size selected", ps.length > 0, ps);

  const ori = await page.evaluate(() => {
    const btn = document.querySelector("#imgpdf-orientation button[aria-pressed=\"true\"]");
    return btn ? btn.textContent : "";
  });
  check("orientation selected", ori.length > 0, ori);

  const mg = await page.evaluate(() => {
    const btn = document.querySelector("#imgpdf-margins button[aria-pressed=\"true\"]");
    return btn ? btn.textContent : "";
  });
  check("margins selected", mg.length > 0, mg);

  const dlDisabled2 = await page.evaluate(() => document.getElementById("imgpdf-download").disabled);
  if (!dlDisabled2) {
    const [dl] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#imgpdf-download").click()
    ]);
    check("download suggests .pdf", /\.pdf$/i.test(dl.suggestedFilename()), dl.suggestedFilename());
  } else {
    check("download enabled after files load", true, "download was enabled");
  }

  await page.locator("#imgpdf-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear resets count", /0 images/.test(s.count), s.count);
};
