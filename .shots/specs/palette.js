/* Spec: palette — Palette Extractor */

/* a 64x64 vertical gradient */
const GRAD = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAABWUlEQVR42tXCsUoCAABF0UtISEhICBUZGRkZISEhISEhISEhISEhISEhIVRUZFRkhINDQ4ODg4ODQ4ODg4ODg4NDg4ODi4ODg0ODg4ODg4N9xzscYKrdMDORjtEwlo5pdiQds3EoHcvcQDpLpj/pWOf70rGZe9KxL3Sl47B0pONcbEvHtdySjnulKR3P6q90vGsN6fjW69Lxb9SkE9isSie4VZFOaLssnfBOSToR5490ortF6cRcBenE9/LSSbhz0rndz0rnwfMtneTBl3RevRnppA7T0kn7UtLJHL1K58uflM738YN0soFb6eROEtLJB+PSKZzGpFMMRaXzcxaRTikclk75PCSdSiQonepFQDq1qF869UufdBoxr3R+rzzSacbd0mldu6TTTjil07lxSKd7Z5dO794mnf6jVTp/T0vSGTxbpDN8MUtn9GaSzvjdKJ3Jh0E600/t/+4P8R41K8ZEAAAAAElFTkSuQmCC",
  "base64"
);

/* a 64x64 picture that is black on the left and white on the right */
const BW = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAS0lEQVR42u3PMQEAAAwCIPuX3iJ4+UEDkrEbi4CAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIBA8zoN6VphhhbcAAAAAElFTkSuQmCC",
  "base64"
);

module.exports = async function (page, check) {
  await page.setInputFiles("#palette-file", {
    name: "gradient.png",
    mimeType: "image/png",
    buffer: GRAD
  });
  await page.waitForTimeout(900);

  const pixels = await page.locator("#palette-pixels").innerText();
  check("the pixel count is read", pixels === "4,096", pixels);

  const buckets = await page.locator("#palette-buckets").innerText();
  check("the pixels are quantised", parseInt(buckets.replace(/,/g, ""), 10) > 10, buckets);

  const found = await page.locator("#palette-found").innerText();
  check("six swatches were asked for and found", found === "6", found);

  /* the swatch list */
  const swatches = await page.$$eval("#palette-swatches .out-line", (rows) =>
    rows.map((r) => ({
      hex: r.querySelector("b").textContent.trim(),
      text: r.textContent.replace(/\s+/g, " ").trim()
    }))
  );
  check("six swatch rows are drawn", swatches.length === 6, String(swatches.length));
  check("every swatch has a hex", swatches.every((s) => /^#[0-9A-F]{6}$/.test(s.hex)),
    swatches.map((s) => s.hex).join(","));
  check("every swatch has a share", swatches.every((s) => /\d+\.\d%/.test(s.text)),
    swatches.map((s) => s.text).join(" | "));
  check("every swatch has both contrasts", swatches.every((s) => /\d+\.\d:1 \/ \d+\.\d:1/.test(s.text)),
    swatches.map((s) => s.text).join(" | "));

  /* the shares must add up to one */
  const shares = await page.$$eval("#palette-swatches .out-line", (rows) =>
    rows.map((r) => parseFloat(r.getAttribute("data-share")))
  );
  const total = shares.reduce((a, b) => a + b, 0);
  check("the shares add up to 100 percent", Math.abs(total - 100) < 0.5, String(total));

  /* the shares come down in order */
  const sorted = shares.slice().sort((a, b) => b - a);
  check("the swatches are ordered by prominence", JSON.stringify(shares) === JSON.stringify(sorted),
    shares.join(","));

  const top = await page.locator("#palette-top").innerText();
  check("the top share is the largest", Math.abs(parseFloat(top) - shares[0]) < 0.1, top + " vs " + shares[0]);

  /* the exports */
  const css = await page.locator("#palette-css").innerText();
  check("the css names every swatch", (css.match(/--brand-\d+/g) || []).length === 6, css);
  check("the css uses hex values", /--brand-1: #[0-9a-f]{6};/.test(css), css);

  const json = await page.locator("#palette-json").innerText();
  let parsed = null;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    parsed = null;
  }
  check("the json parses", Array.isArray(parsed), json.slice(0, 120));
  check("the json has one entry per swatch", parsed && parsed.length === 6, parsed ? String(parsed.length) : "n/a");
  check("the json carries the share", parsed && parsed[0].share > 0 && parsed[0].share <= 1,
    parsed ? JSON.stringify(parsed[0]) : "n/a");
  check("the json carries the contrasts", parsed && parsed[0].contrastWhite > 1 && parsed[0].contrastBlack > 1,
    parsed ? JSON.stringify(parsed[0]) : "n/a");

  const text = await page.locator("#palette-text").innerText();
  check("the text list is one line per swatch", text.split("\n").length === 6, text);

  /* the copy buttons */
  const flat = (s) => s.replace(/\r\n/g, "\n");
  await page.locator("#palette-copy-css").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the css copies", flat(clip) === flat(css), clip.slice(0, 80));

  await page.locator("#palette-copy-json").click();
  await page.waitForTimeout(300);
  const clip2 = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the json copies", flat(clip2) === flat(json), clip2.slice(0, 80));

  /* the prefix changes the export */
  await page.locator("#palette-prefix").fill("Brand Colour");
  await page.waitForTimeout(250);
  const css2 = await page.locator("#palette-css").innerText();
  check("the prefix is slugged", css2.indexOf("--brand-colour-1:") > -1, css2.slice(0, 120));

  /* more swatches */
  await page.locator("#palette-prefix").fill("brand");
  await page.locator("#palette-count").fill("12");
  await page.locator("#palette-count").dispatchEvent("input");
  await page.waitForTimeout(600);
  const found12 = await page.locator("#palette-found").innerText();
  check("twelve swatches are found", found12 === "12", found12);

  await page.locator("#palette-count").fill("5");
  await page.locator("#palette-count").dispatchEvent("input");
  await page.waitForTimeout(600);
  const found5 = await page.locator("#palette-found").innerText();
  check("five swatches are found", found5 === "5", found5);

  /* a picture with only black and white: the extremes switch empties it */
  await page.setInputFiles("#palette-file", {
    name: "bw.png",
    mimeType: "image/png",
    buffer: BW
  });
  await page.waitForTimeout(800);
  const bwFound = await page.locator("#palette-found").innerText();
  check("black and white give two swatches", bwFound === "2", bwFound);

  await page.locator("#palette-extremes").check();
  await page.waitForTimeout(600);
  const none = await page.locator("#palette-found").innerText();
  check("skipping the extremes empties the palette", none === "0", none);
  const empty = await page.locator("#palette-empty").isVisible();
  check("the empty state is shown", empty);
  const cssEmpty = await page.locator("#palette-css").innerText();
  check("the export is emptied too", cssEmpty.trim() === "—", cssEmpty);

  /* and back again */
  await page.locator("#palette-extremes").uncheck();
  await page.waitForTimeout(600);
  const back = await page.locator("#palette-found").innerText();
  check("the palette comes back", back === "2", back);
};
