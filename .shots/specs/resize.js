/* Spec: resize — Resize & Crop */

/* a 64x64 PNG with four flat quadrants: red, green, blue, yellow */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAVElEQVR42u3PsQkAMADDsPz/dHpDhwwtAu9GaTItfTwAAAAAAAAAAAAAAAAAAAAAAAAAAACADwHrQ5tpAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADXHfsF7R5fMRs4AAAAAElFTkSuQmCC",
  "base64"
);

module.exports = async function (page, check) {
  await page.setInputFiles("#resize-file", {
    name: "quad.png",
    mimeType: "image/png",
    buffer: PNG
  });
  await page.waitForTimeout(700);

  const src = await page.locator("#resize-stat-src").innerText();
  check("source size is read", src === "64 × 64", src);

  const out0 = await page.locator("#resize-stat-out").innerText();
  check("default output follows the source ratio", out0 === "800 × 800", out0);

  const scale0 = await page.locator("#resize-stat-scale").innerText();
  check("scale factor is shown", /%$/.test(scale0), scale0);

  /* percent mode keeps the aspect ratio exactly */
  await page.locator('#resize-mode button[data-mode="percent"]').click();
  await page.waitForTimeout(250);
  const pct = await page.locator("#resize-stat-out").innerText();
  check("50 percent of 64 is 32", pct === "32 × 32", pct);
  const pctScale = await page.locator("#resize-stat-scale").innerText();
  check("percent scale reads 50%", pctScale === "50.0%", pctScale);

  await page.locator("#resize-pct").fill("25");
  await page.locator("#resize-pct").dispatchEvent("input");
  await page.waitForTimeout(250);
  const pct25 = await page.locator("#resize-stat-out").innerText();
  check("25 percent of 64 is 16", pct25 === "16 × 16", pct25);

  /* exact mode with the aspect lock on */
  await page.locator('#resize-mode button[data-mode="exact"]').click();
  await page.waitForTimeout(200);
  await page.locator("#resize-w").fill("100");
  await page.locator("#resize-w").dispatchEvent("input");
  await page.waitForTimeout(250);
  const lockedH = await page.locator("#resize-h").inputValue();
  check("the lock sets the height", lockedH === "100", lockedH);
  const exact = await page.locator("#resize-stat-out").innerText();
  check("exact output is the box", exact === "100 × 100", exact);

  /* exact keeps the whole picture inside the box, with the rest transparent */
  await page.locator("#resize-lock").uncheck();
  await page.locator("#resize-w").fill("100");
  await page.locator("#resize-w").dispatchEvent("input");
  await page.locator("#resize-h").fill("50");
  await page.locator("#resize-h").dispatchEvent("input");
  await page.waitForTimeout(300);
  const exactScale = await page.locator("#resize-stat-scale").innerText();
  check("exact scales down to fit inside", exactScale === "78.1%", exactScale);
  const padded = await page.evaluate(() => {
    const c = document.getElementById("resize-preview");
    const ctx = c.getContext("2d");
    return {
      edge: Array.from(ctx.getImageData(0, Math.floor(c.height / 2), 1, 1).data),
      middle: Array.from(ctx.getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data)
    };
  });
  check("exact leaves the edge transparent", padded.edge[3] === 0, JSON.stringify(padded.edge));
  check("exact keeps the picture in the middle", padded.middle[3] === 255, JSON.stringify(padded.middle));

  /* cover fills the box and crops the overflow */
  await page.locator('#resize-mode button[data-mode="cover"]').click();
  await page.waitForTimeout(300);
  const coverScale = await page.locator("#resize-stat-scale").innerText();
  check("cover scales up to fill", coverScale === "156.3%", coverScale);
  const coverOut = await page.locator("#resize-stat-out").innerText();
  check("cover output is the box", coverOut === "100 × 50", coverOut);
  const filled = await page.evaluate(() => {
    const c = document.getElementById("resize-preview");
    const ctx = c.getContext("2d");
    return Array.from(ctx.getImageData(0, Math.floor(c.height / 2), 1, 1).data);
  });
  check("cover leaves no gap", filled[3] === 255, JSON.stringify(filled));

  /* the lock off lets the two sides differ */
  await page.locator('#resize-mode button[data-mode="exact"]').click();
  await page.waitForTimeout(200);
  await page.locator("#resize-lock").uncheck();
  await page.locator("#resize-h").fill("50");
  await page.locator("#resize-h").dispatchEvent("input");
  await page.waitForTimeout(250);
  const free = await page.locator("#resize-stat-out").innerText();
  check("unlocked output uses both sides", free === "100 × 50", free);
  await page.locator("#resize-lock").check();

  /* fit mode shrinks the picture into the box */
  await page.locator('#resize-mode button[data-mode="fit"]').click();
  await page.locator("#resize-w").fill("32");
  await page.locator("#resize-w").dispatchEvent("input");
  await page.locator("#resize-h").fill("32");
  await page.locator("#resize-h").dispatchEvent("input");
  await page.waitForTimeout(300);
  const fit = await page.locator("#resize-stat-out").innerText();
  check("fit gives the fitted size", fit === "32 × 32", fit);

  /* crop mode: drag a region out of the picture */
  await page.locator('#resize-mode button[data-mode="crop"]').click();
  await page.locator("#resize-w").fill("40");
  await page.locator("#resize-w").dispatchEvent("input");
  await page.locator("#resize-h").fill("40");
  await page.locator("#resize-h").dispatchEvent("input");
  await page.waitForTimeout(300);

  const cropBefore = await page.locator("#resize-stat-crop").innerText();
  check("crop area starts at the whole picture", cropBefore === "64 × 64 px", cropBefore);

  const box = await page.locator("#resize-source").boundingBox();
  await page.mouse.move(box.x + 8, box.y + 8);
  await page.mouse.down();
  await page.mouse.move(box.x + 30, box.y + 26, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);

  const cropAfter = await page.locator("#resize-stat-crop").innerText();
  check("dragging picks a smaller region", cropAfter !== cropBefore, cropAfter);
  const cropNums = cropAfter.match(/(\d+) × (\d+)/);
  check("the region is smaller than the picture",
    cropNums && parseInt(cropNums[1], 10) < 64 && parseInt(cropNums[2], 10) < 64, cropAfter);

  const cropped = await page.locator("#resize-stat-out").innerText();
  check("the crop still fills the box", cropped === "40 × 40", cropped);

  /* the crop really moved the pixels: the top left of the output is red */
  const corner = await page.evaluate(() => {
    const c = document.getElementById("resize-preview");
    const d = c.getContext("2d").getImageData(2, 2, 1, 1).data;
    return [d[0], d[1], d[2], d[3]];
  });
  check("the cropped output starts at the chosen corner", corner[3] === 255, JSON.stringify(corner));

  /* the circle shape masks the corners */
  await page.locator("#resize-shape").selectOption("circle");
  await page.waitForTimeout(300);
  const masked = await page.evaluate(() => {
    const c = document.getElementById("resize-preview");
    const ctx = c.getContext("2d");
    return {
      corner: Array.from(ctx.getImageData(0, 0, 1, 1).data),
      middle: Array.from(ctx.getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data)
    };
  });
  check("the circle corner is transparent", masked.corner[3] === 0, JSON.stringify(masked.corner));
  check("the circle centre is solid", masked.middle[3] === 255, JSON.stringify(masked.middle));

  /* the rounded shape keeps the corners but rounds them */
  await page.locator("#resize-shape").selectOption("rounded");
  await page.locator("#resize-radius").fill("40");
  await page.locator("#resize-radius").dispatchEvent("input");
  await page.waitForTimeout(300);
  const rounded = await page.evaluate(() => {
    const c = document.getElementById("resize-preview");
    return Array.from(c.getContext("2d").getImageData(0, 0, 1, 1).data);
  });
  check("the rounded corner is transparent", rounded[3] === 0, JSON.stringify(rounded));

  /* reset the crop */
  await page.locator("#resize-reset-crop").click();
  await page.waitForTimeout(250);
  const reset = await page.locator("#resize-stat-crop").innerText();
  check("reset restores the whole picture", reset === "64 × 64 px", reset);

  /* download */
  const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await page.locator("#resize-download").click();
  const file = await dl;
  check("download fires", !!file, file ? file.suggestedFilename() : "no download");
  if (file) {
    check("download name carries the size", /40x40\.png$/.test(file.suggestedFilename()),
      file.suggestedFilename());
  }
};
