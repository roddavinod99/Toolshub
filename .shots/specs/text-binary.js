/* Spec: text-binary — text to/from binary encodings */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      in: document.getElementById("tb-text").value,
      out: document.getElementById("tb-out").textContent,
      mode: document.querySelector("#tb-modes button[aria-pressed=\"true\"]")?.getAttribute("data-mode") || "hex"
    }));

  /* default: hex mode */
  let s = await read();
  check("hex mode is default", s.mode === "hex", s.mode);
  check("empty input gives empty output", s.out === "", JSON.stringify(s.out));

  /* hex: "Hi" -> 4869 */
  await page.locator("#tb-text").fill("Hi");
  await page.waitForTimeout(300);
  s = await read();
  check("H is 48", /48/.test(s.out), s.out);
  check("i is 69", /69/.test(s.out), s.out);

  /* switch to base64 */
  await page.locator("#tb-mode-b64").click();
  await page.waitForTimeout(300);
  s = await read();
  check("base64 mode is active", s.mode === "b64", s.mode);
  check("Hi is SGk=", /SGk=/.test(s.out), s.out);

  /* switch to base64url */
  await page.locator("#tb-mode-b64url").click();
  await page.waitForTimeout(300);
  s = await read();
  check("base64url mode is active", s.mode === "b64url", s.mode);

  /* switch to bits */
  await page.locator("#tb-mode-bits").click();
  await page.waitForTimeout(300);
  s = await read();
  check("bits mode is active", s.mode === "bits", s.mode);
  check("bits are 0 and 1", /^[01]+$/.test(s.out.replace(/\s/g, "")), s.out.slice(0, 80));

  /* clear empties input and output */
  await page.locator("#tb-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties input", s.in === "", s.in);
  check("clear empties output", s.out === "", s.out);

  /* copy copies the result */
  await page.locator("#tb-text").fill("test");
  await page.waitForTimeout(300);
  await page.locator("#tb-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives encoded output", clip.length > 0, JSON.stringify(clip.slice(0, 120)));
};
