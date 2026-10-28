/* Spec: ascii-art-generator — ASCII art generator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      art: document.getElementById("aa-art").textContent,
      text: document.getElementById("aa-text").value,
      count: document.getElementById("aa-count").textContent
    }));

  let s = await read();
  check("empty shows zero characters", s.count === "0 characters", s.count);

  /* sample text */
  await page.locator("#aa-text").fill("HELLO");
  await page.waitForTimeout(300);
  s = await read();
  check("art is generated", s.art.length > 0, s.art.slice(0, 100));
  check("art has multiple lines", s.art.split("\n").length >= 5, "found " + s.art.split("\n").length + " lines");
  check("art contains # characters", /#/.test(s.art), s.art.slice(0, 100));

  /* switch to outline style */
  await page.locator("#aa-style-outline").click();
  await page.waitForTimeout(300);
  s = await read();
  check("outline art still generated", s.art.length > 0, s.art.slice(0, 100));

  /* copy */
  await page.locator("#aa-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives art", clip.length > 0, JSON.stringify(clip.slice(0, 200)));
};
