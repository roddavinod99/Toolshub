/* Spec: image-base64 — RFC 4648 vectors, data URLs and file statistics */
const SAMPLE_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const SAMPLE_BYTES = Buffer.from(SAMPLE_B64, "base64");

module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      output: document.getElementById("image-base64-output").value,
      outputLabel: document.getElementById("image-base64-output-label").textContent.trim(),
      outputAria: (function () {
        var el = document.getElementById("image-base64-output");
        var ids = (el.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
        return ids.map(function (id) {
          var node = document.getElementById(id);
          return node ? node.textContent.trim() : "(missing " + id + ")";
        }).join(" ");
      })(),
      input: document.getElementById("image-base64-input").value,
      name: document.getElementById("image-base64-name").textContent.trim(),
      type: document.getElementById("image-base64-type").textContent.trim(),
      size: document.getElementById("image-base64-size").textContent.trim(),
      b64size: document.getElementById("image-base64-b64size").textContent.trim(),
      overhead: document.getElementById("image-base64-overhead").textContent.trim(),
      urlsize: document.getElementById("image-base64-urlsize").textContent.trim(),
      dims: document.getElementById("image-base64-dims").textContent.trim(),
      error: document.getElementById("image-base64-error-text").textContent.trim(),
      errorShown: !document.getElementById("image-base64-error").hidden,
      empty: document.getElementById("image-base64-empty").textContent.trim(),
      previewShown: document.getElementById("image-base64-preview-wrap").style.display !== "none",
      downloadDisabled: document.getElementById("image-base64-decode-download").disabled
    }));

  /* ---------- decode: the RFC 4648 section 10 vectors ---------- */
  await page.locator("#image-base64-mode-decode").click();
  await page.waitForTimeout(250);

  const vectors = [
    ["Zg==", 1],
    ["Zm8=", 2],
    ["Zm9v", 3],
    ["Zm9vYg==", 4],
    ["Zm9vYmE=", 5],
    ["Zm9vYmFy", 6]
  ];
  for (const [b64, bytes] of vectors) {
    await page.locator("#image-base64-input").fill(b64);
    await page.waitForTimeout(300);
    let s = await read();
    check(
      "RFC 4648 " + JSON.stringify(b64) + " decodes to " + bytes + " bytes",
      s.size === bytes + " B" && !s.errorShown,
      s.size + " / " + s.error
    );
  }

  /* unpadded input is accepted, as RFC 4648 section 3.2 allows */
  await page.locator("#image-base64-input").fill("Zg");
  await page.waitForTimeout(300);
  let s = await read();
  check("unpadded Base64 decodes to one byte", s.size === "1 B" && !s.errorShown, s.size + " / " + s.error);
  check("the reported payload length includes the padding", s.b64size === "4", s.b64size);

  /* the URL-safe alphabet maps back onto the standard one */
  await page.locator("#image-base64-input").fill("-_-_");
  await page.waitForTimeout(300);
  s = await read();
  check("the URL-safe alphabet is accepted", s.size === "3 B" && !s.errorShown, s.size + " / " + s.error);

  /* whitespace is ignored */
  await page.locator("#image-base64-input").fill("Zm9v YmFy\n");
  await page.waitForTimeout(300);
  s = await read();
  check("whitespace and line breaks are ignored", s.size === "6 B" && !s.errorShown, s.size + " / " + s.error);

  /* ---------- decode: the 1 × 1 PNG sample ---------- */
  await page.locator("#image-base64-sample").click();
  await page.waitForTimeout(600);
  s = await read();
  check("the sample is 68 bytes", s.size === "68 B", s.size);
  check("the sample type comes from its signature", s.type === "image/png", s.type);
  check("the sample has 92 Base64 characters", s.b64size === "92", s.b64size);
  check("the data URL is 114 characters", s.urlsize === "114", s.urlsize);
  check("the sample is one pixel square", s.dims === "1 × 1", s.dims);
  check("the decoded file gets a png name", s.name === "decoded-image.png", s.name);
  check("the sample preview is shown", s.previewShown, String(s.previewShown));
  check("the decoded image can be downloaded", !s.downloadDisabled, String(s.downloadDisabled));

  /* ---------- decode: a data URL with a media-type parameter ---------- */
  const svg =
    "data:image/svg+xml;charset=utf-8;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMCIgaGVpZ2h0PSIxMCI+PHJlY3Qgd2lkdGg9IjEwIiBoZWlnaHQ9IjEwIiBmaWxsPSJyZWQiLz48L3N2Zz4=";
  await page.locator("#image-base64-input").fill(svg);
  await page.waitForTimeout(600);
  s = await read();
  check("a data URL with a charset parameter is parsed", s.type === "image/svg+xml", s.type);
  check("the SVG decodes to 110 bytes", s.size === "110 B", s.size);
  check("the SVG keeps its dimensions", s.dims === "10 × 10", s.dims);
  check("the SVG payload is 148 characters", s.b64size === "148", s.b64size);

  /* ---------- decode: malformed input is reported, not half-decoded ---------- */
  await page.locator("#image-base64-input").fill("!!!!");
  await page.waitForTimeout(350);
  s = await read();
  check("invalid characters are rejected", s.errorShown && /not valid Base64/.test(s.error), s.error);
  check("a failed decode hides the preview", !s.previewShown, String(s.previewShown));
  check("a failed decode disables the download", s.downloadDisabled, String(s.downloadDisabled));
  check("a failed decode says there is no image", /No decoded image/.test(s.empty), s.empty);

  await page.locator("#image-base64-input").fill("Z");
  await page.waitForTimeout(350);
  s = await read();
  check("a single leftover character is rejected", /single leftover character/.test(s.error), s.error);

  await page.locator("#image-base64-input").fill("data:image/png,abc");
  await page.waitForTimeout(350);
  s = await read();
  check("a non-Base64 data URL is rejected", /not Base64 encoded/.test(s.error), s.error);

  await page.locator("#image-base64-decode-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties the decode input", s.input === "", JSON.stringify(s.input));
  check("clear resets the statistics", s.size === "—" && s.type === "—", s.size + "/" + s.type);
  check("clear disables the download", s.downloadDisabled, String(s.downloadDisabled));

  /* ---------- encode: a known 68-byte PNG ---------- */
  await page.locator("#image-base64-mode-encode").click();
  await page.waitForTimeout(250);
  await page.locator("#image-base64-file").setInputFiles({
    name: "dot.png",
    mimeType: "image/png",
    buffer: SAMPLE_BYTES
  });
  await page.waitForTimeout(700);
  s = await read();
  check("the encoded output is a PNG data URL", s.output === "data:image/png;base64," + SAMPLE_B64, s.output.slice(0, 40));
  check("the output label says data URL", s.outputLabel === "data URL", s.outputLabel);
  check("the output textarea is named by its visible label", s.outputAria === "encoded image data URL", s.outputAria);
  check("the file name is shown", s.name === "dot.png", s.name);
  check("the media type is shown", s.type === "image/png", s.type);
  check("the original size is 68 bytes", s.size === "68 B", s.size);
  check("the payload is 92 characters", s.b64size === "92", s.b64size);
  check("the overhead is 35.3%", s.overhead === "35.3%", s.overhead);
  check("the data URL is 114 characters", s.urlsize === "114", s.urlsize);
  check("the encoded image keeps its dimensions", s.dims === "1 × 1", s.dims);

  /* raw payload only */
  await page.locator("#image-base64-prefix").uncheck();
  await page.waitForTimeout(250);
  s = await read();
  check("the prefix can be removed", s.output === SAMPLE_B64, s.output.slice(0, 40));
  check("the output label says base64", s.outputLabel === "base64", s.outputLabel);
  await page.locator("#image-base64-prefix").check();
  await page.waitForTimeout(250);

  /* 76-character wrapping */
  await page.locator("#image-base64-wrap").check();
  await page.waitForTimeout(250);
  s = await read();
  const lines = s.output.split("\n");
  check("wrapping produces two lines", lines.length === 2, String(lines.length));
  check("the first wrapped line is 76 characters", lines[0].length === 76, String(lines[0].length));
  check("the second wrapped line is the remainder", lines[1].length === 38, String(lines[1].length));
  check("wrapping adds no trailing newline", !/\n$/.test(s.output), JSON.stringify(s.output.slice(-4)));

  /* copy the encoded text */
  await page.locator("#image-base64-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check(
    "copy gives the wrapped output",
    clip.replace(/\r\n/g, "\n") === s.output,
    clip.slice(0, 40) + " (" + clip.length + ")"
  );

  /* download the encoded text */
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#image-base64-download").click();
  const download = await downloadPromise;
  check("the download is named after the file", download.suggestedFilename() === "dot.base64.txt", download.suggestedFilename());
  const stream = await download.createReadStream();
  let body = "";
  for await (const chunk of stream) body += chunk.toString("utf8");
  check("the download carries the encoded text", body === s.output, body.slice(0, 40) + " (" + body.length + ")");

  /* a non-image is refused */
  await page.locator("#image-base64-file").setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not an image")
  });
  await page.waitForTimeout(350);
  s = await read();
  check("a non-image file is refused", s.errorShown && /not an image/.test(s.error), s.error);

  /* clear returns the encode side to its empty state */
  await page.locator("#image-base64-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties the encoded output", s.output === "", JSON.stringify(s.output));
  check("clear resets the encode statistics", s.size === "—" && s.b64size === "—" && s.overhead === "—", s.size + "/" + s.b64size + "/" + s.overhead);
  check("clear hides the preview", !s.previewShown, String(s.previewShown));
  check("clear invites another file", /Choose a file/.test(s.empty), s.empty);
};
