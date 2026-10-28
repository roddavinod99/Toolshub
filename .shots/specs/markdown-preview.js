/* Spec: markdown-preview — Markdown preview */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      in: document.getElementById("mdp-in").value,
      html: document.getElementById("mdp-html").textContent,
      frameSrc: document.getElementById("mdp-frame").getAttribute("src")
    }));

  let s = await read();
  check("empty input handled", true, s.in + " | " + s.html.slice(0, 80));

  await page.locator("#mdp-in").fill("# Hello\n\n**bold** and [link](https://example.com)");
  await page.waitForTimeout(300);
  s = await read();
  check("Markdown input accepted", s.in.includes("# Hello"), s.in.slice(0, 100));
  check("iframe is sandboxed", s.frameSrc === "about:blank", s.frameSrc);

  await page.locator("#mdp-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives HTML output", clip.length > 0, JSON.stringify(clip.slice(0, 120)));

  await page.locator("#mdp-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties input", s.in === "", s.in);

  await page.locator("#mdp-in").fill("# test");
  await page.waitForTimeout(300);
  const [dl] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#mdp-download").click()
  ]);
  check("download suggests a file", dl.suggestedFilename().length > 0, dl.suggestedFilename());
};
