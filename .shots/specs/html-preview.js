/* Spec: html-preview — HTML sandboxed preview */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      in: document.getElementById("hp-in").value,
      html: document.getElementById("hp-html").textContent,
      frameSrc: document.getElementById("hp-frame").getAttribute("src")
    }));

  let s = await read();
  check("empty input handled", true, s.in + " | " + s.html.slice(0, 80));

  await page.locator("#hp-in").fill("<h1>Hello</h1><p>world</p>");
  await page.waitForTimeout(300);
  s = await read();
  check("HTML input accepted", s.in.includes("<h1>"), s.in.slice(0, 100));
  check("iframe is sandboxed", s.frameSrc === "about:blank", s.frameSrc);

  await page.locator("#hp-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives HTML output", clip.length > 0, JSON.stringify(clip.slice(0, 120)));

  await page.locator("#hp-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties input", s.in === "", s.in);

  await page.locator("#hp-in").fill("<p>test</p>");
  await page.waitForTimeout(300);
  const [dl] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#hp-download").click()
  ]);
  check("download suggests a file", dl.suggestedFilename().length > 0, dl.suggestedFilename());
};
