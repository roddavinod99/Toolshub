/* Spec: convert — Image Format Converter */

/* a 64x64 PNG with four flat quadrants: red, green, blue, yellow */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAVElEQVR42u3PsQkAMADDsPz/dHpDhwwtAu9GaTItfTwAAAAAAAAAAAAAAAAAAAAAAAAAAACADwHrQ5tpAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADXHfsF7R5fMRs4AAAAAElFTkSuQmCC",
  "base64"
);

module.exports = async function (page, check) {
  /* what this browser can actually encode, worked out in the page */
  const support = await page.evaluate(() => {
    const out = {};
    ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"].forEach((m) => {
      const c = document.createElement("canvas");
      c.width = 2;
      c.height = 2;
      c.getContext("2d").fillRect(0, 0, 2, 2);
      out[m] = c.toDataURL(m).slice(0, m.length + 5) === "data:" + m;
    });
    return out;
  });

  await page.setInputFiles("#convert-file", {
    name: "quad.png",
    mimeType: "image/png",
    buffer: PNG
  });
  await page.waitForTimeout(1500);

  const rows = await page.locator("#convert-rows tr").count();
  check("five formats are listed", rows === 5, String(rows));

  const supportRows = await page.locator("#convert-support tr").count();
  check("the support table lists five formats", supportRows === 5, String(supportRows));

  const canEncode = await page.locator("#convert-support td.ok").count();
  const expected = Object.keys(support).filter((k) => support[k]).length;
  check("the support table matches the browser", canEncode === expected,
    canEncode + " of " + expected);

  check("png is always available", support["image/png"] === true);
  check("jpeg is always available", support["image/jpeg"] === true);

  /* the disabled formats are named in the notes */
  const notes = await page.locator("#convert-notes").innerText();
  const missing = Object.keys(support).filter((k) => !support[k]);
  check(
    "unsupported formats are explained",
    missing.length === 0 || missing.every((m) => notes.indexOf(m.replace("image/", "").toUpperCase()) > -1),
    notes
  );

  /* the size column carries a real byte count for every supported format */
  const table = await page.$$eval("#convert-rows tr", (trs) =>
    trs.map((tr) => [tr.children[0].textContent.trim(), tr.children[1].textContent.trim(), tr.children[2].textContent.trim()])
  );
  const png = table.find((r) => r[0] === "PNG");
  const jpg = table.find((r) => r[0] === "JPEG");
  check("png has a size", png && /\d/.test(png[1]), JSON.stringify(png));
  check("jpeg has a size", jpg && /\d/.test(jpg[1]), JSON.stringify(jpg));

  const bytesOf = (label) => {
    const row = table.find((r) => r[0] === label);
    if (!row) return null;
    const m = row[1].match(/([\d.]+)\s*(B|KB|MB)/);
    if (!m) return null;
    const n = parseFloat(m[1]);
    return m[2] === "KB" ? n * 1024 : m[2] === "MB" ? n * 1048576 : n;
  };
  const pngBytes = bytesOf("PNG");
  const jpgBytes = bytesOf("JPEG");
  check("a flat png beats a jpeg", pngBytes !== null && jpgBytes !== null && pngBytes < jpgBytes,
    pngBytes + " vs " + jpgBytes);

  if (support["image/webp"]) {
    const webpBytes = bytesOf("WebP");
    check("webp beats jpeg on a flat picture", webpBytes !== null && webpBytes < jpgBytes,
      webpBytes + " vs " + jpgBytes);
  } else {
    check("webp is marked as unavailable", /no encoder/.test(table.find((r) => r[0] === "WebP")[2]),
      JSON.stringify(table.find((r) => r[0] === "WebP")));
  }

  /* the preview shows the source dimensions */
  const dims = await page.locator("#convert-dims").innerText();
  check("the source size is shown", dims.indexOf("64 × 64") === 0, dims);

  /* download the png */
  const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await page.locator('#convert-rows button[data-fmt="image/png"]').click();
  const file = await dl;
  check("download fires", !!file, file ? file.suggestedFilename() : "no download");
  if (file) {
    check("download keeps the name", file.suggestedFilename() === "quad.png", file.suggestedFilename());
  }

  /* the toolbar download works too */
  await page.selectOption("#convert-format", "image/jpeg");
  const dl2 = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await page.locator("#convert-download").click();
  const file2 = await dl2;
  check("the format button downloads too", !!file2, file2 ? file2.suggestedFilename() : "no download");
  if (file2) {
    check("the jpeg download is named .jpg", file2.suggestedFilename() === "quad.jpg",
      file2.suggestedFilename());
  }
};
