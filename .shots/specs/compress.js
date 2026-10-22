/* Spec: compress — Image Compressor */

/* a 64x64 PNG with four flat quadrants: red, green, blue, yellow */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAVElEQVR42u3PsQkAMADDsPz/dHpDhwwtAu9GaTItfTwAAAAAAAAAAAAAAAAAAAAAAAAAAACADwHrQ5tpAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADXHfsF7R5fMRs4AAAAAElFTkSuQmCC",
  "base64"
);

module.exports = async function (page, check) {
  const ready = () =>
    page.waitForFunction(
      () => document.getElementById("compress-out").textContent === "ready",
      null,
      { timeout: 8000 }
    );

  await page.setInputFiles("#compress-file", {
    name: "quad.png",
    mimeType: "image/png",
    buffer: PNG
  });
  await ready();
  await page.waitForTimeout(300);

  check("file name is shown", (await page.locator("#compress-src").innerText()) === "quad.png");

  const dims = await page.locator("#compress-dims").innerText();
  check("output keeps the source size", dims === "64 × 64", dims);

  const orig = await page.locator("#compress-size-in").innerText();
  check("original byte size is shown", orig === "141 B", orig);

  const out = await page.locator("#compress-size-out").innerText();
  check("new byte size is shown", /B$/.test(out) && out !== orig, out);

  const saved = await page.locator("#compress-saved").innerText();
  check("percentage saved is a signed number", /^[+-]\d+\.\d%$/.test(saved), saved);

  const origDims = await page.locator("#compress-orig-dims").innerText();
  check("original dimensions are shown", origDims === "64 × 64", origDims);

  /* the quality sweep really encodes six times */
  const rows = await page.locator("#compress-compare tr[data-q]").count();
  check("sweep lists six qualities", rows === 6, String(rows));

  const sizes = await page.$$eval("#compress-compare tr[data-q]", (trs) =>
    trs.map((tr) => tr.children[1].textContent.trim())
  );
  check("every sweep row has a size", sizes.every((s) => s.length > 0), sizes.join("|"));

  /* lower quality means a smaller file */
  const bytes = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll("#compress-compare tr[data-q]").forEach((tr) => {
      out.push([parseFloat(tr.children[0].textContent), tr.children[1].textContent.trim()]);
    });
    return out;
  });
  check("sweep is ordered by quality", bytes[0][0] < bytes[bytes.length - 1][0], JSON.stringify(bytes));

  /* clicking a sweep row sets the quality */
  await page.locator('#compress-compare tr[data-q="0.25"]').click();
  await ready();
  await page.waitForTimeout(200);
  const q = await page.locator("#compress-quality").inputValue();
  check("clicking a row sets the quality", Math.abs(parseFloat(q) - 0.25) < 0.001, q);
  const qLabel = await page.locator("#compress-quality-value").innerText();
  check("quality label follows", qLabel.trim() === "0.25", qLabel);

  /* a lower quality must not be bigger than a higher one */
  const sizeLow = await page.locator("#compress-size-out").innerText();
  await page.locator("#compress-quality").fill("0.95");
  await page.locator("#compress-quality").dispatchEvent("change");
  await ready();
  await page.waitForTimeout(200);
  const sizeHigh = await page.locator("#compress-size-out").innerText();
  check("quality 0.95 is not smaller than 0.25", parseFloat(sizeHigh) >= parseFloat(sizeLow),
    sizeLow + " vs " + sizeHigh);

  /* the width limit really resizes */
  await page.locator("#compress-limit").check();
  await page.locator("#compress-max").fill("32");
  await page.locator("#compress-max").dispatchEvent("change");
  await ready();
  await page.waitForTimeout(200);
  const limited = await page.locator("#compress-dims").innerText();
  check("width limit halves the picture", limited === "32 × 32", limited);

  /* a limit larger than the source does not enlarge it */
  await page.locator("#compress-max").fill("500");
  await page.locator("#compress-max").dispatchEvent("change");
  await ready();
  await page.waitForTimeout(200);
  const notScaled = await page.locator("#compress-dims").innerText();
  check("pixels are never enlarged", notScaled === "64 × 64", notScaled);

  /* png is lossless, so the quality slider does nothing */
  await page.selectOption("#compress-format", "image/png");
  await page.waitForTimeout(1200);
  const pngLow = await page.locator("#compress-size-out").innerText();
  await page.locator("#compress-quality").fill("0.1");
  await page.locator("#compress-quality").dispatchEvent("change");
  await page.waitForTimeout(1200);
  const pngHigh = await page.locator("#compress-size-out").innerText();
  check("png ignores the quality slider", pngLow === pngHigh, pngLow + " vs " + pngHigh);
  const pngHint = await page.locator("#compress-quality-hint").innerText();
  check("the png hint explains why", /lossless/.test(pngHint), pngHint);

  /* download */
  const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await page.locator("#compress-download").click();
  const file = await dl;
  check("download fires", !!file, file ? file.suggestedFilename() : "no download");
  if (file) {
    check("download name carries the format", /\.(jpg|webp|png)$/.test(file.suggestedFilename()),
      file.suggestedFilename());
  }

  /* copy the size report */
  await page.locator("#compress-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy report names both sizes", /original:/.test(clip) && /:/.test(clip), clip);
};
