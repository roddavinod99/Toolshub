/* Spec: picker — Colour Picker from Image */

/* a 64x64 PNG with four flat quadrants: red, green, blue, yellow */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAVElEQVR42u3PsQkAMADDsPz/dHpDhwwtAu9GaTItfTwAAAAAAAAAAAAAAAAAAAAAAAAAAACADwHrQ5tpAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADXHfsF7R5fMRs4AAAAAElFTkSuQmCC",
  "base64"
);

module.exports = async function (page, check) {
  await page.setInputFiles("#picker-file", {
    name: "quad.png",
    mimeType: "image/png",
    buffer: PNG
  });
  await page.waitForTimeout(700);

  const box = await page.locator("#picker-canvas").boundingBox();
  check("the picture is shown at its natural size", Math.round(box.width) >= 64, JSON.stringify(box));

  /* the canvas has a hairline border outside the pixel grid */
  const pad = await page.evaluate(() => {
    const c = document.getElementById("picker-canvas");
    const cs = getComputedStyle(c);
    return {
      l: parseFloat(cs.borderLeftWidth) || 0,
      t: parseFloat(cs.borderTopWidth) || 0
    };
  });
  const at = (px, py) => [box.x + pad.l + px, box.y + pad.t + py];

  /* the top left quadrant is red */
  await page.mouse.move(at(16, 16)[0], at(16, 16)[1]);
  await page.waitForTimeout(200);

  const hex = await page.locator("#picker-hex").innerText();
  check("the red quadrant reads as red", hex === "#FF0000", hex);

  const rgb = await page.locator("#picker-rgb").innerText();
  check("the rgb components are exact", rgb === "255, 0, 0", rgb);

  const hsl = await page.locator("#picker-hsl").innerText();
  check("the hsl is exact", hsl === "0°, 100%, 50%", hsl);

  const oklch = await page.locator("#picker-oklch").innerText();
  check("the oklch is in range", /^L 0\.62\d C 0\.25\d H 29°$/.test(oklch), oklch);

  const cw = await page.locator("#picker-cw").innerText();
  check("the contrast against white is right", cw === "4.00:1", cw);
  const cb = await page.locator("#picker-cb").innerText();
  check("the contrast against black is right", cb === "5.25:1", cb);
  const best = await page.locator("#picker-best").innerText();
  check("the best text colour is chosen", best === "black", best);

  const xy = await page.locator("#picker-xy").innerText();
  check("the pixel position is shown", xy === "16, 16", xy);

  /* the lens follows the pointer */
  const lens = await page.locator("#picker-lens").evaluate((n) => ({
    display: getComputedStyle(n).display,
    left: n.style.left,
    top: n.style.top
  }));
  check("the lens is visible", lens.display === "block", JSON.stringify(lens));
  check("the lens is placed next to the pointer", lens.left !== "" && lens.top !== "", JSON.stringify(lens));

  /* the lens really magnifies the pixels */
  const lensStats = await page.evaluate(() => {
    const l = document.getElementById("picker-lens");
    const d = l.getContext("2d").getImageData(0, 0, l.width, l.height).data;
    const c = { red: 0, green: 0, blue: 0, yellow: 0, total: 0 };
    for (let i = 0; i < d.length; i += 4) {
      c.total++;
      if (d[i] === 255 && d[i + 1] === 0 && d[i + 2] === 0) c.red++;
      else if (d[i] === 0 && d[i + 1] === 255 && d[i + 2] === 0) c.green++;
      else if (d[i] === 0 && d[i + 1] === 0 && d[i + 2] === 255) c.blue++;
      else if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 0) c.yellow++;
    }
    return c;
  });
  check("the lens magnifies the red quadrant", lensStats.red > lensStats.total * 0.5,
    JSON.stringify(lensStats));

  /* the green quadrant */
  await page.mouse.move(at(48, 16)[0], at(48, 16)[1]);
  await page.waitForTimeout(200);
  const green = await page.locator("#picker-hex").innerText();
  check("the green quadrant reads as green", green === "#00FF00", green);
  const greenCb = await page.locator("#picker-cb").innerText();
  check("green against black is 15.30", greenCb === "15.30:1", greenCb);

  /* the yellow quadrant */
  await page.mouse.move(at(48, 48)[0], at(48, 48)[1]);
  await page.waitForTimeout(200);
  const yellow = await page.locator("#picker-hex").innerText();
  check("the yellow quadrant reads as yellow", yellow === "#FFFF00", yellow);
  const yellowCw = await page.locator("#picker-cw").innerText();
  check("yellow against white is 1.07", yellowCw === "1.07:1", yellowCw);

  /* a new zoom level redraws the lens */
  await page.selectOption("#picker-zoom", "16");
  await page.mouse.move(at(48, 48)[0], at(48, 48)[1]);
  await page.waitForTimeout(250);
  const zoomLens = await page.evaluate(() => {
    const l = document.getElementById("picker-lens");
    const d = l.getContext("2d").getImageData(0, 0, l.width, l.height).data;
    let yellow = 0;
    let total = 0;
    for (let i = 0; i < d.length; i += 4) {
      total++;
      if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 0) yellow++;
    }
    return { yellow, total };
  });
  check("the lens still shows the colour at 16x", zoomLens.yellow > zoomLens.total * 0.5,
    JSON.stringify(zoomLens));

  /* clicking copies the hex */
  await page.mouse.click(at(16, 16)[0], at(16, 16)[1]);
  await page.waitForTimeout(350);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("clicking copies the hex", clip === "#FF0000", clip);

  /* the copy button copies the current colour */
  await page.mouse.move(at(16, 20)[0], at(16, 20)[1]);
  await page.waitForTimeout(150);
  await page.locator("#picker-copy").click();
  await page.waitForTimeout(350);
  const clip2 = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the copy button copies the hex", clip2 === "#FF0000", clip2);
};
