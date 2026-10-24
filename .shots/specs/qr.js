/* Spec: qr — QR Code Generator & Reader */
const zlib = require("zlib");

/* A solid PNG, built here so the logo tests do not depend on a fixture. */
const CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function solidPng(w, h, r, g, b) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const o = y * (w * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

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

  /* ------------------------------------------------------------ centre logo */

  /* back to the default code so the pixel maths is predictable */
  await page.locator("#qr-text").fill("https://example.com");
  await page.locator("#qr-ecl").selectOption("M");
  await page.evaluate(() => {
    const m = document.getElementById("qr-module");
    m.value = "8";
    m.dispatchEvent(new Event("input", { bubbles: true }));
    const q = document.getElementById("qr-quiet");
    q.value = "4";
    q.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(350);

  const noLogo = await page.evaluate(() => ({
    badge: document.getElementById("qr-logo-v").textContent,
    controls: document.getElementById("qr-logo-controls").hidden,
    warn: document.getElementById("qr-logo-warn").hidden,
    image: document.getElementById("qr-svg-out").textContent.indexOf("<image"),
    rects: (document.getElementById("qr-svg-out").textContent.match(/<rect/g) || []).length
  }));
  check("no logo is shown by default", noLogo.badge === "none", noLogo.badge);
  check("the logo controls stay hidden", noLogo.controls === true, noLogo.controls);
  check("there is no logo warning without a logo", noLogo.warn === true, noLogo.warn);
  check("the plain svg has no image element", noLogo.image === -1, noLogo.image);
  check("the plain svg has one background rect", noLogo.rects === 1, noLogo.rects);

  await page.setInputFiles("#qr-logo-file", {
    name: "logo.png",
    mimeType: "image/png",
    buffer: solidPng(64, 64, 220, 30, 40)
  });
  await page.waitForTimeout(700);

  const logo = await page.evaluate(() => {
    const c = document.getElementById("qr-canvas");
    const ctx = c.getContext("2d");
    const n = Number(document.getElementById("qr-modules").textContent);
    const quiet = Number(document.getElementById("qr-quiet").value);
    const size = Number(document.getElementById("qr-module").value);
    const area = n * size;
    const side = area * 0.2;
    const x = quiet * size + (area - side) / 2;
    const pad = Math.max(1, side * 0.12);
    const svg = document.getElementById("qr-svg-out").textContent;
    return {
      badge: document.getElementById("qr-logo-v").textContent,
      controls: document.getElementById("qr-logo-controls").hidden,
      warn: document.getElementById("qr-logo-warn").hidden,
      warnText: document.getElementById("qr-logo-warn-text").textContent,
      error: document.getElementById("qr-logo-error").hidden,
      centre: Array.from(ctx.getImageData(Math.round(c.width / 2), Math.round(c.height / 2), 1, 1).data),
      plate: Array.from(ctx.getImageData(Math.round(x - pad / 2), Math.round(c.height / 2), 1, 1).data),
      imageWidth: (svg.match(/<image[^>]*width="([^"]+)"/) || [])[1],
      imageHref: (svg.match(/<image[^>]*href="([^"]+)"/) || [])[1],
      imageCount: (svg.match(/<image/g) || []).length,
      rects: (svg.match(/<rect/g) || []).length,
      startsSvg: svg.indexOf("<svg") === 0
    };
  });
  check("the logo badge reads 20%", logo.badge === "20%", logo.badge);
  check("the logo controls are shown", logo.controls === false, logo.controls);
  check("a logo raises the H warning", logo.warn === false, logo.warn);
  check("the warning names level H", /Level H/.test(logo.warnText), logo.warnText);
  check("no logo error is shown", logo.error === true, logo.error);
  check("the canvas centre is the logo", logo.centre.join(",") === "220,30,40,255",
    logo.centre.join(","));
  check("the plate paints the background behind the logo", logo.plate.join(",") === "255,255,255,255",
    logo.plate.join(","));
  check("the svg carries one image", logo.imageCount === 1, logo.imageCount);
  check("a 20% logo is five modules wide", logo.imageWidth === "5", logo.imageWidth);
  check("the image is an embedded png", /^data:image\/png;base64,/.test(logo.imageHref),
    String(logo.imageHref).slice(0, 40));
  check("the svg gains a plate rect", logo.rects === 2, logo.rects);
  check("the svg is still a document", logo.startsSvg === true, logo.startsSvg);

  /* the size slider is a percentage of the code width */
  await page.evaluate(() => {
    const r = document.getElementById("qr-logo-size");
    r.value = "30";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(300);
  const biggerLogo = await page.evaluate(() => {
    const c = document.getElementById("qr-canvas");
    const svg = document.getElementById("qr-svg-out").textContent;
    return {
      badge: document.getElementById("qr-logo-v").textContent,
      width: (svg.match(/<image[^>]*width="([^"]+)"/) || [])[1],
      centre: Array.from(c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1).data)
    };
  });
  check("the logo badge follows the slider", biggerLogo.badge === "30%", biggerLogo.badge);
  check("a 30% logo is seven and a half modules wide", biggerLogo.width === "7.5",
    biggerLogo.width);
  check("the bigger logo still covers the centre", biggerLogo.centre.join(",") === "220,30,40,255",
    biggerLogo.centre.join(","));

  /* the H button switches the level and clears the warning */
  await page.locator("#qr-logo-h").click();
  await page.waitForTimeout(350);
  const afterH = await page.evaluate(() => ({
    level: document.getElementById("qr-ecl").value,
    levelStat: document.getElementById("qr-level").textContent,
    warn: document.getElementById("qr-logo-warn").hidden,
    centre: (() => {
      const c = document.getElementById("qr-canvas");
      return Array.from(c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1).data);
    })()
  }));
  check("the H button selects level H", afterH.level === "H", afterH.level);
  check("the level stat follows", /^H\s+30%$/.test(afterH.levelStat), afterH.levelStat);
  check("the H warning goes away at level H", afterH.warn === true, afterH.warn);
  check("the logo survives the level change", afterH.centre.join(",") === "220,30,40,255",
    afterH.centre.join(","));

  /* the plate is optional */
  await page.locator("#qr-logo-plate").uncheck();
  await page.waitForTimeout(300);
  const noPlate = await page.evaluate(() => {
    const svg = document.getElementById("qr-svg-out").textContent;
    return {
      rects: (svg.match(/<rect/g) || []).length,
      images: (svg.match(/<image/g) || []).length,
      centre: (() => {
        const c = document.getElementById("qr-canvas");
        return Array.from(c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1).data);
      })()
    };
  });
  check("turning the plate off leaves only the background rect", noPlate.rects === 1, noPlate.rects);
  check("turning the plate off keeps the image", noPlate.images === 1, noPlate.images);
  check("the logo still draws without a plate", noPlate.centre.join(",") === "220,30,40,255",
    noPlate.centre.join(","));

  await page.locator("#qr-logo-plate").check();
  await page.waitForTimeout(300);
  const withPlate = await page.evaluate(() =>
    (document.getElementById("qr-svg-out").textContent.match(/<rect/g) || []).length);
  check("the plate can be turned back on", withPlate === 2, withPlate);

  /* the logo follows a content change */
  await page.locator("#qr-text").fill("https://example.com/with-a-logo");
  await page.waitForTimeout(350);
  const afterText = await page.evaluate(() => ({
    images: (document.getElementById("qr-svg-out").textContent.match(/<image/g) || []).length,
    href: (document.getElementById("qr-svg-out").textContent.match(/<image[^>]*href="([^"]+)"/) || [])[1]
  }));
  check("the logo survives a content change", afterText.images === 1, afterText.images);
  check("the embedded image is unchanged", /^data:image\/png;base64,/.test(afterText.href),
    String(afterText.href).slice(0, 40));

  /* the copied SVG carries the logo */
  await page.locator("#qr-svg").click();
  await page.waitForTimeout(350);
  const logoSvg = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the copied svg carries the image", logoSvg.indexOf("<image") > -1,
    logoSvg.slice(0, 80));
  check("the copied svg embeds the png", logoSvg.indexOf("data:image/png;base64,") > -1,
    logoSvg.slice(0, 120));

  /* removing the logo restores the plain code */
  await page.locator("#qr-logo-remove").click();
  await page.waitForTimeout(350);
  const removed = await page.evaluate(() => {
    const c = document.getElementById("qr-canvas");
    const centre = Array.from(c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1).data);
    const svg = document.getElementById("qr-svg-out").textContent;
    return {
      badge: document.getElementById("qr-logo-v").textContent,
      controls: document.getElementById("qr-logo-controls").hidden,
      warn: document.getElementById("qr-logo-warn").hidden,
      images: (svg.match(/<image/g) || []).length,
      rects: (svg.match(/<rect/g) || []).length,
      file: document.getElementById("qr-logo-file").value,
      centre
    };
  });
  check("removing the logo clears the badge", removed.badge === "none", removed.badge);
  check("removing the logo hides the controls", removed.controls === true, removed.controls);
  check("removing the logo hides the warning", removed.warn === true, removed.warn);
  check("removing the logo removes the image", removed.images === 0, removed.images);
  check("removing the logo leaves the background rect", removed.rects === 1, removed.rects);
  check("removing the logo clears the file input", removed.file === "", removed.file);
  check("removing the logo restores the plain modules",
    removed.centre.join(",") !== "220,30,40,255", removed.centre.join(","));

  /* a file that is not an image is refused */
  await page.setInputFiles("#qr-logo-file", {
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not an image")
  });
  await page.waitForTimeout(250);
  const badLogo = await page.evaluate(() => ({
    hidden: document.getElementById("qr-logo-error").hidden,
    text: document.getElementById("qr-logo-error-text").textContent
  }));
  check("a text file is refused as a logo", badLogo.hidden === false, badLogo.hidden);
  check("the refusal explains itself", /not an image/.test(badLogo.text), badLogo.text);

  /* a file over the size limit is refused before it is read */
  await page.setInputFiles("#qr-logo-file", {
    name: "huge.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(2 * 1024 * 1024 + 1)
  });
  await page.waitForTimeout(250);
  const hugeLogo = await page.evaluate(() => ({
    hidden: document.getElementById("qr-logo-error").hidden,
    text: document.getElementById("qr-logo-error-text").textContent
  }));
  check("a logo over 2 MB is refused", hugeLogo.hidden === false, hugeLogo.hidden);
  check("the size limit is named", /under 2 MB/.test(hugeLogo.text), hugeLogo.text);

  /* an SVG logo stays vector */
  await page.setInputFiles("#qr-logo-file", {
    name: "logo.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">' +
      '<rect width="64" height="64" fill="#00c853"/></svg>'
    )
  });
  await page.waitForTimeout(700);
  const svgLogo = await page.evaluate(() => {
    const c = document.getElementById("qr-canvas");
    const svg = document.getElementById("qr-svg-out").textContent;
    return {
      error: document.getElementById("qr-logo-error").hidden,
      href: (svg.match(/<image[^>]*href="([^"]+)"/) || [])[1],
      centre: Array.from(c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1).data)
    };
  });
  check("a valid logo clears the error", svgLogo.error === true, svgLogo.error);
  check("an svg logo stays an svg data url", /^data:image\/svg\+xml;base64,/.test(svgLogo.href),
    String(svgLogo.href).slice(0, 40));
  check("the svg logo reaches the canvas", svgLogo.centre.join(",") === "0,200,83,255",
    svgLogo.centre.join(","));

  await page.locator("#qr-logo-remove").click();
  await page.waitForTimeout(250);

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
