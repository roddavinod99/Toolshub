/* Spec: qr — QR Code Generator & Reader */
module.exports = async function (page, check) {
  /* ---------------------------------------------------------- the generator */

  const stats = await page.evaluate(() => ({
    modules: document.getElementById("qr-modules").textContent,
    version: document.getElementById("qr-version").textContent,
    level: document.getElementById("qr-level").textContent,
    payload: document.getElementById("qr-payload").textContent,
    used: document.getElementById("qr-used").textContent,
    svg: document.getElementById("qr-svg-out").textContent,
    canvas: [
      document.getElementById("qr-canvas").width,
      document.getElementById("qr-canvas").height
    ]
  }));

  check("version 2 for the default url", stats.version === "2", stats.version);
  check("25 modules for version 2", stats.modules === "25", stats.modules);
  check("level shown with its recovery share", /^M\s+15%$/.test(stats.level), stats.level);
  check("payload counted in bytes", stats.payload === "19 bytes", stats.payload);
  check("capacity shown against the version", /19 of 26 bytes used/.test(stats.used), stats.used);
  check("svg is an svg element", stats.svg.indexOf("<svg") === 0, stats.svg.slice(0, 40));
  check("svg viewBox counts the quiet zone", /viewBox="0 0 33 33"/.test(stats.svg), stats.svg.slice(0, 120));
  check("canvas is 33 modules wide", stats.canvas[0] === 33 * 8 && stats.canvas[1] === 33 * 8,
    stats.canvas.join("x"));

  /* a different error correction level gives a different capacity */
  await page.locator("#qr-ecl").selectOption("H");
  await page.waitForTimeout(200);
  const levelH = await page.evaluate(() => ({
    level: document.getElementById("qr-level").textContent,
    used: document.getElementById("qr-used").textContent,
    version: document.getElementById("qr-version").textContent
  }));
  check("level H is shown", /^H\s+30%$/.test(levelH.level), levelH.level);
  check("level H holds fewer bytes", /19 of 24 bytes used/.test(levelH.used), levelH.used);
  check("level H needs a bigger version", levelH.version === "3", levelH.version);

  /* longer text pushes the code to a bigger version */
  await page.locator("#qr-text").fill("https://example.com/a/rather/longer/path/that/needs/more/room");
  await page.waitForTimeout(250);
  const bigger = await page.evaluate(() => ({
    version: document.getElementById("qr-version").textContent,
    modules: document.getElementById("qr-modules").textContent
  }));
  check("longer text uses a bigger version", Number(bigger.version) > 1, bigger.version);
  check("module count follows the version", Number(bigger.modules) === 17 + 4 * Number(bigger.version),
    bigger.modules + " for version " + bigger.version);

  /* the module size slider changes the canvas */
  await page.evaluate(() => {
    const r = document.getElementById("qr-module");
    r.value = "12";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);
  const resized = await page.evaluate(() => document.getElementById("qr-canvas").width);
  const modulesNow = Number(bigger.modules);
  check("canvas grows with the module size", resized === (modulesNow + 8) * 12, resized);

  /* the quiet zone changes the svg viewBox */
  await page.evaluate(() => {
    const r = document.getElementById("qr-quiet");
    r.value = "0";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);
  const quietSvg = await page.evaluate(() => document.getElementById("qr-svg-out").textContent);
  check("quiet zone can be dropped", new RegExp('viewBox="0 0 ' + modulesNow + " " + modulesNow + '"').test(quietSvg),
    quietSvg.slice(0, 120));

  /* copy the svg */
  await page.locator("#qr-copy-svg").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the svg is copied", clip.indexOf("<svg") === 0 && clip.length > 100, clip.slice(0, 40));

  /* too much data is handled, not NaN */
  await page.locator("#qr-text").fill("x".repeat(3000));
  await page.waitForTimeout(300);
  const overflow = await page.evaluate(() => ({
    used: document.getElementById("qr-used").textContent,
    tone: document.getElementById("qr-meter").getAttribute("data-tone")
  }));
  check("too much data is reported", /too long/i.test(overflow.used), overflow.used);
  check("the meter turns red when it will not fit", overflow.tone === "bad", overflow.tone);

  /* -------------------------------------------------------------- the reader */

  /* build a QR in the page, then drop it back into the reader */
  async function pngFor(version, level, text, scale, quiet, fg, bg) {
    const url = await page.evaluate(
      ({ version, level, text, scale, quiet, fg, bg }) => {
        const qr = qrcode(version, level);
        qr.addData(text);
        qr.make();
        const n = qr.getModuleCount();
        const c = document.createElement("canvas");
        c.width = (n + quiet * 2) * scale;
        c.height = c.width;
        const ctx = c.getContext("2d");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = fg;
        for (let r = 0; r < n; r++)
          for (let col = 0; col < n; col++)
            if (qr.isDark(r, col)) ctx.fillRect((col + quiet) * scale, (r + quiet) * scale, scale, scale);
        return c.toDataURL("image/png");
      },
      { version, level, text, scale, quiet, fg, bg }
    );
    return Buffer.from(url.split(",")[1], "base64");
  }

  async function drop(buf, name) {
    await page.setInputFiles("#qr-file", {
      name: name || "qr.png",
      mimeType: "image/png",
      buffer: buf
    });
    await page.waitForTimeout(200);
  }

  const plain = await pngFor(3, "M", "https://toolbench.test/read-me", 6, 4, "#000000", "#ffffff");
  await drop(plain);
  const read = await page.evaluate(() => ({
    text: (document.getElementById("qr-decoded-text") || {}).textContent,
    panel: document.getElementById("qr-decode").innerText
  }));
  check("the reader decodes the payload", read.text === "https://toolbench.test/read-me", read.text);
  check("the reader reports the version", /\bversion\b[\s\S]*\b3\b/.test(read.panel), read.panel.slice(0, 120));
  check("the reader reports the error correction level", /\blevel\b[\s\S]*\bM\b/.test(read.panel),
    read.panel.slice(0, 160));
  check("the reader reports the format information", /format information/i.test(read.panel),
    read.panel.slice(0, 200));
  check("the reader counts the errors it corrected", /errors corrected/i.test(read.panel),
    read.panel.slice(0, 240));

  /* a level Q code with a bigger version */
  const strong = await pngFor(6, "Q", "level Q, version six", 5, 4, "#000000", "#ffffff");
  await drop(strong);
  const read2 = await page.evaluate(() => ({
    text: (document.getElementById("qr-decoded-text") || {}).textContent,
    panel: document.getElementById("qr-decode").innerText
  }));
  check("a level Q code decodes", read2.text === "level Q, version six", read2.text);
  check("the version is read from the symbol", /\bversion\b[\s\S]*\b6\b/.test(read2.panel),
    read2.panel.slice(0, 120));
  check("the level is read from the format bits", /\blevel\b[\s\S]*\bQ\b/.test(read2.panel),
    read2.panel.slice(0, 160));

  /* a code drawn in reverse, light on dark */
  const inverted = await pngFor(1, "L", "inverted", 6, 4, "#ffffff", "#000000");
  await drop(inverted);
  const read3 = await page.evaluate(() => ({
    text: (document.getElementById("qr-decoded-text") || {}).textContent,
    panel: document.getElementById("qr-decode").innerText
  }));
  check("a light on dark code decodes", read3.text === "inverted", read3.text);

  /* a picture that is not a QR at all */
  const noise = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 120;
    c.height = 120;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(120, 120);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL("image/png");
  });
  await drop(Buffer.from(noise.split(",")[1], "base64"), "noise.png");
  const read4 = await page.evaluate(() => document.getElementById("qr-decode").innerText);
  check("a picture without a code is refused", /could not be read|no finder|cannot|not a/i.test(read4), read4.slice(0, 140));
};
