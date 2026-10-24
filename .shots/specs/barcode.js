/* Spec: barcode — format validation, check digits and the drawn symbol */
const fs = require("fs");

module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => {
      const svg = document.getElementById("barcode-svg");
      return {
        error: document.getElementById("barcode-error").hidden
          ? ""
          : document.getElementById("barcode-error-text").textContent,
        format: document.getElementById("barcode-stat-format").textContent,
        chars: document.getElementById("barcode-stat-chars").textContent,
        bars: document.getElementById("barcode-stat-bars").textContent,
        size: document.getElementById("barcode-stat-size").textContent,
        note: document.getElementById("barcode-note").textContent,
        width: parseFloat(svg.getAttribute("width")) || 0,
        height: parseFloat(svg.getAttribute("height")) || 0,
        rects: svg.querySelectorAll("rect").length,
        texts: svg.querySelectorAll("text").length,
        text: svg.textContent,
        html: svg.outerHTML,
        kind: document.getElementById("barcode-kind").textContent,
        hint: document.getElementById("barcode-format-hint").textContent
      };
    });

  async function value(text) {
    await page.locator("#barcode-value").fill(text);
    await page.waitForTimeout(220);
  }

  async function format(id) {
    await page.locator("#barcode-format").selectOption(id);
    await page.waitForTimeout(180);
  }

  /* --------------------------------------------------------------- EAN-13 */

  let s = await read();
  check("the default format is EAN-13", s.format === "EAN-13", s.format);
  check("the default value has thirteen characters", s.chars === "13", s.chars);
  check("thirty bars are drawn", s.bars === "30", s.bars);
  check("the symbol is 234 by 130", s.size === "234 × 130", s.size);
  check("the svg agrees on the width", s.width === 234, s.width);
  check("the svg agrees on the height", s.height === 130, s.height);
  check("one background rect plus thirty bars", s.rects === 31, s.rects);
  check("the caption is drawn as text", s.texts === 6, s.texts);
  check("the check digit is accepted", /check digit is correct/i.test(s.note), s.note);
  check("the svg is labelled for a screen reader",
    s.html.indexOf('aria-label="Barcode preview"') > -1, s.html.slice(0, 120));

  /* a 12 digit value gains its check digit */
  await value("400638133393");
  s = await read();
  check("a 12 digit EAN gains a check digit", s.error === "", s.error);
  check("the added check digit is reported",
    /Check digit 1 will be added, giving 4006381333931/.test(s.note), s.note);
  check("the encoded length is thirteen", s.chars === "13", s.chars);

  /* a wrong check digit is named, not silently accepted */
  await value("4006381333932");
  s = await read();
  check("a wrong check digit is refused", /expects 1/.test(s.error), s.error);
  check("the correct value is offered", /Use 4006381333931/.test(s.error), s.error);
  check("an error removes the symbol", s.width === 0 && s.rects === 0, s.width + "/" + s.rects);
  check("an error clears the stats", s.chars === "—" && s.bars === "—", s.chars + "/" + s.bars);

  await value("40063813339X");
  s = await read();
  check("a non-digit EAN is refused", /digits only/.test(s.error), s.error);

  await value("123");
  s = await read();
  check("a short EAN says the expected length",
    /needs 12 digits, or 13 with the check digit. You entered 3/.test(s.error), s.error);

  /* ----------------------------------------------------------------- EAN-8 */

  await format("EAN8");
  await value("9638507");
  s = await read();
  check("EAN-8 is selected", s.format === "EAN-8", s.format);
  check("a 7 digit EAN-8 gains 4",
    /Check digit 4 will be added, giving 96385074/.test(s.note), s.note);
  check("EAN-8 is eight characters", s.chars === "8", s.chars);

  /* ------------------------------------------------------------------- UPC */

  await format("UPC");
  await value("12345678901");
  s = await read();
  check("UPC-A is selected", s.format === "UPC-A", s.format);
  check("an 11 digit UPC gains 2",
    /Check digit 2 will be added, giving 123456789012/.test(s.note), s.note);
  check("UPC-A is twelve characters", s.chars === "12", s.chars);

  /* ----------------------------------------------------------------- ITF-14 */

  await format("ITF14");
  await value("1001234500001");
  s = await read();
  check("ITF-14 is selected", s.format === "ITF-14", s.format);
  check("a 13 digit ITF-14 gains 7",
    /Check digit 7 will be added, giving 10012345000017/.test(s.note), s.note);
  check("ITF-14 is fourteen characters", s.chars === "14", s.chars);

  /* ----------------------------------------------------------------- Code 39 */

  await format("CODE39");
  await value("hello-123");
  s = await read();
  check("Code 39 is selected", s.format === "Code 39", s.format);
  check("lowercase is converted to uppercase", /converted to uppercase/.test(s.note), s.note);
  check("the caption is uppercase", s.text === "HELLO-123", s.text);

  await value("HELLO_123");
  s = await read();
  check("Code 39 refuses an unsupported character", /accepts digits, A to Z/.test(s.error), s.error);

  /* ---------------------------------------------------------------- Code 128 */

  await format("CODE128");
  await value("TOOLBENCH-2026");
  s = await read();
  check("Code 128 is selected", s.format === "Code 128", s.format);
  check("Code 128 draws the value", s.error === "" && s.rects > 5, s.error + " rects " + s.rects);
  check("Code 128 counts fourteen characters", s.chars === "14", s.chars);

  await value("café");
  s = await read();
  check("Code 128 refuses a non-ASCII character", /printable ASCII/.test(s.error), s.error);

  /* -------------------------------------------------------------------- MSI */

  await format("MSI");
  await value("1234567");
  s = await read();
  check("MSI is selected", s.format === "MSI", s.format);
  check("MSI draws seven digits", s.chars === "7" && s.error === "", s.error);
  await value("12a");
  s = await read();
  check("MSI refuses a letter", /digits only/.test(s.error), s.error);

  /* -------------------------------------------------------------- Pharmacode */

  await format("pharmacode");
  await value("2");
  s = await read();
  check("Pharmacode refuses 2", /runs from 3 to 131070/.test(s.error), s.error);
  await value("3");
  s = await read();
  check("Pharmacode accepts 3", s.error === "", s.error);
  await value("131070");
  s = await read();
  check("Pharmacode accepts 131070", s.error === "", s.error);
  await value("131071");
  s = await read();
  check("Pharmacode refuses 131071", /runs from 3 to 131070/.test(s.error), s.error);

  /* ------------------------------------------------------------ back to EAN */

  await format("EAN13");
  await value("4006381333931");
  s = await read();
  check("EAN-13 returns to the default", s.format === "EAN-13" && s.width === 234, s.size);

  /* --------------------------------------------------------------- geometry */

  await page.evaluate(() => {
    const r = document.getElementById("barcode-width");
    r.value = "4";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);
  s = await read();
  check("a wider module makes a wider symbol", s.width > 234, s.width);
  await page.evaluate(() => {
    const r = document.getElementById("barcode-width");
    r.value = "2";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);

  await page.evaluate(() => {
    const r = document.getElementById("barcode-height");
    r.value = "120";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);
  s = await read();
  check("a taller setting makes a taller symbol", s.height > 130, s.height);
  await page.evaluate(() => {
    const r = document.getElementById("barcode-height");
    r.value = "90";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);

  await page.evaluate(() => {
    const r = document.getElementById("barcode-margin");
    r.value = "0";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);
  s = await read();
  check("removing the margin removes 20 px", s.width === 214, s.width);
  await page.evaluate(() => {
    const r = document.getElementById("barcode-margin");
    r.value = "10";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);

  await page.locator("#barcode-display").uncheck();
  await page.waitForTimeout(200);
  s = await read();
  check("the caption can be turned off", s.texts === 0, s.texts);
  check("the symbol gets shorter without a caption", s.height < 130, s.height);
  await page.locator("#barcode-display").check();
  await page.waitForTimeout(200);

  await page.evaluate(() => {
    const c = document.getElementById("barcode-fg");
    c.value = "#ff0000";
    c.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);
  s = await read();
  check("the bar colour reaches the svg", s.html.indexOf("#ff0000") > -1, s.html.slice(0, 160));

  await page.evaluate(() => {
    const c = document.getElementById("barcode-bg");
    c.value = "#ffff00";
    c.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);
  s = await read();
  check("the background colour reaches the svg", s.html.indexOf("#ffff00") > -1,
    s.html.slice(0, 160));

  await page.evaluate(() => {
    const fg = document.getElementById("barcode-fg");
    fg.value = "#111111";
    fg.dispatchEvent(new Event("input", { bubbles: true }));
    const bg = document.getElementById("barcode-bg");
    bg.value = "#ffffff";
    bg.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);

  /* ------------------------------------------------------------ copy and save */

  await page.locator("#barcode-copy-svg").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the svg", clip.indexOf("<svg") === 0 && clip.indexOf("<rect") > -1,
    clip.slice(0, 60));

  const svgDownload = page.waitForEvent("download");
  await page.locator("#barcode-download-svg").click();
  const svgFile = await svgDownload;
  check("the svg is named for its format", svgFile.suggestedFilename() === "barcode-ean13.svg",
    svgFile.suggestedFilename());
  const svgText = fs.readFileSync(await svgFile.path(), "utf8");
  check("the saved svg is a complete document", svgText.indexOf("<svg") === 0 &&
    svgText.indexOf("</svg>") > -1, svgText.slice(0, 50));

  const pngDownload = page.waitForEvent("download");
  await page.locator("#barcode-download-png").click();
  const pngFile = await pngDownload;
  check("the png is named barcode.png", pngFile.suggestedFilename() === "barcode.png",
    pngFile.suggestedFilename());
  const png = fs.readFileSync(await pngFile.path());
  check("the png has a real signature",
    png.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    png.slice(0, 8).toString("hex"));

  /* ------------------------------------------------------------- samples and hint */

  await page.locator('[data-barcode-sample="CODE128"]').click();
  await page.waitForTimeout(220);
  s = await read();
  check("the sample chip switches format and value",
    (await page.locator("#barcode-format").inputValue()) === "CODE128" &&
    (await page.locator("#barcode-value").inputValue()) === "TOOLBENCH-2026",
    s.kind);
  check("the format hint follows the format", /printable ASCII/.test(s.hint), s.hint);

  await format("EAN13");
  await page.waitForTimeout(180);
  s = await read();
  check("the EAN hint explains the check digit", /12 digits/.test(s.hint), s.hint);
};
