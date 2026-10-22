/* Spec: placeholder — Placeholder Image Generator */

module.exports = async function (page, check) {
  const svg = () => page.locator("#placeholder-svg").innerText();

  const start = await svg();
  check("the svg is built", start.indexOf("<svg") === 0, start.slice(0, 80));
  check("the svg has the right size", /width="300"/.test(start) && /height="200"/.test(start), start);
  check("the svg carries the namespace",
    start.indexOf('xmlns="http://www.w3.org/2000/svg"') > -1, start);
  check("the svg has the background", /<rect[^>]*fill="#e9edf2"/.test(start), start);
  check("the svg has the text", /<text[^>]*>300 × 200<\/text>/.test(start), start);

  const sizeLabel = await page.locator("#placeholder-size-label").innerText();
  check("the size label matches", sizeLabel === "300 × 200", sizeLabel);

  /* the data uri */
  const uri = await page.locator("#placeholder-uri").innerText();
  check("the data uri is base64 svg", uri.indexOf("data:image/svg+xml;base64,") === 0, uri.slice(0, 60));
  const decoded = await page.evaluate((u) => {
    const b = u.split(",")[1];
    const bin = atob(b);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }, uri);
  check("the data uri decodes to the svg", decoded.replace(/\r\n/g, "\n") === start.replace(/\r\n/g, "\n"),
    decoded.slice(0, 80));

  /* the css rule */
  const css = await page.locator("#placeholder-css").innerText();
  check("the css rule sets the size", /width: 300px/.test(css) && /height: 200px/.test(css), css);
  check("the css rule uses the data uri", css.indexOf('url("' + uri + '")') > -1, css.slice(0, 160));

  /* the preview really shows the picture */
  const preview = await page.evaluate(() => {
    const img = document.getElementById("placeholder-preview");
    return { w: img.naturalWidth, h: img.naturalHeight, src: img.getAttribute("src").slice(0, 30) };
  });
  check("the preview is the right size", preview.w === 300 && preview.h === 200, JSON.stringify(preview));
  check("the preview uses the data uri", preview.src.indexOf("data:image/svg+xml;base64,") === 0, preview.src);

  /* the dimensions change the output */
  await page.locator("#placeholder-w").fill("640");
  await page.locator("#placeholder-w").dispatchEvent("input");
  await page.locator("#placeholder-h").fill("480");
  await page.locator("#placeholder-h").dispatchEvent("input");
  await page.waitForTimeout(250);
  const resized = await svg();
  check("the width follows the field", /width="640"/.test(resized), resized.slice(0, 120));
  check("the height follows the field", /height="480"/.test(resized), resized.slice(0, 120));

  /* the text */
  await page.locator("#placeholder-text").fill("Hello");
  await page.locator("#placeholder-text").dispatchEvent("input");
  await page.waitForTimeout(200);
  const withText = await svg();
  check("the text is in the svg", />Hello<\/text>/.test(withText), withText);

  /* the alignment moves the anchor */
  await page.locator("#placeholder-align").selectOption("right");
  await page.waitForTimeout(200);
  const right = await svg();
  check("right alignment uses the end anchor", /text-anchor="end"/.test(right), right);
  await page.locator("#placeholder-align").selectOption("center");
  await page.waitForTimeout(200);
  const centre = await svg();
  check("centre alignment uses the middle anchor", /text-anchor="middle"/.test(centre), centre);

  /* the automatic font size is fitted to the box */
  await page.locator("#placeholder-text").fill("A very long piece of placeholder text indeed");
  await page.locator("#placeholder-text").dispatchEvent("input");
  await page.waitForTimeout(250);
  const fontSize = await page.locator("#placeholder-font-size").innerText();
  const sizeNum = parseFloat(fontSize);
  check("the font size is fitted", sizeNum > 0 && sizeNum <= 110, fontSize);
  const auto = await svg();
  const fs = auto.match(/font-size="(\d+)"/);
  check("the fitted size is in the svg", fs && parseInt(fs[1], 10) === sizeNum, auto.slice(0, 200));

  /* a fixed font size wins */
  await page.locator("#placeholder-size").fill("40");
  await page.locator("#placeholder-size").dispatchEvent("input");
  await page.waitForTimeout(250);
  const fixed = await svg();
  check("a fixed font size is used", /font-size="40"/.test(fixed), fixed.slice(0, 200));

  /* the corner radius */
  await page.locator("#placeholder-radius").fill("24");
  await page.locator("#placeholder-radius").dispatchEvent("input");
  await page.waitForTimeout(200);
  const rounded = await svg();
  check("the radius is applied", /rx="24"/.test(rounded), rounded.slice(0, 160));

  /* the border */
  await page.locator("#placeholder-border").check();
  await page.waitForTimeout(250);
  const bordered = await svg();
  check("the border is drawn", /stroke="#c3ccd6"/.test(bordered), bordered.slice(0, 200));

  /* picture mode drops the text */
  await page.locator('#placeholder-mode button[data-mode="picture"]').click();
  await page.waitForTimeout(250);
  const picture = await svg();
  check("picture mode has no text", picture.indexOf("<text") === -1, picture.slice(0, 160));
  check("picture mode draws the sun", /<circle/.test(picture), picture.slice(0, 200));
  check("picture mode draws the peaks", (picture.match(/<path/g) || []).length >= 2, picture.slice(0, 240));
  const picSize = await page.locator("#placeholder-font-size").innerText();
  check("picture mode has no font size", picSize === "—", picSize);

  /* the percent encoding */
  await page.locator('#placeholder-mode button[data-mode="text"]').click();
  await page.waitForTimeout(200);
  await page.selectOption("#placeholder-encoding", "percent");
  await page.waitForTimeout(250);
  const pctUri = await page.locator("#placeholder-uri").innerText();
  check("the percent uri is not base64", pctUri.indexOf("data:image/svg+xml,") === 0, pctUri.slice(0, 60));
  check("the percent uri is escaped", pctUri.indexOf("%3Csvg") > -1, pctUri.slice(0, 60));
  const pctCss = await page.locator("#placeholder-css").innerText();
  check("the css rule follows the encoding", pctCss.indexOf(pctUri) > -1, pctCss.slice(0, 120));

  /* the copy buttons */
  const flat = (s) => s.replace(/\r\n/g, "\n");
  await page.locator("#placeholder-copy-svg").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the svg copies", flat(clip) === flat(await svg()), clip.slice(0, 80));

  await page.locator("#placeholder-copy-uri").click();
  await page.waitForTimeout(300);
  const clip2 = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the data uri copies", clip2 === pctUri, clip2.slice(0, 80));

  await page.locator("#placeholder-copy-css").click();
  await page.waitForTimeout(300);
  const clip3 = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the css rule copies", flat(clip3) === flat(await page.locator("#placeholder-css").innerText()),
    clip3.slice(0, 80));

  /* the download */
  const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await page.locator("#placeholder-download").click();
  const file = await dl;
  check("the svg downloads", !!file, file ? file.suggestedFilename() : "no download");
  if (file) {
    check("the download is an svg", file.suggestedFilename() === "placeholder.svg",
      file.suggestedFilename());
    const bytes = require("fs").readFileSync(await file.path());
    check("the downloaded file starts with the svg tag",
      bytes.slice(0, 4).toString() === "<svg", bytes.slice(0, 20).toString());
  }
};
