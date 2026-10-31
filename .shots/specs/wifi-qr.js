/* Spec: wifi-qr — the WIFI: payload and the QR that carries it */
const fs = require("fs");

module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      payload: document.getElementById("wifi-payload").textContent,
      bytes: document.getElementById("wifi-stat-bytes").textContent,
      version: document.getElementById("wifi-stat-version").textContent,
      modules: document.getElementById("wifi-stat-modules").textContent,
      security: document.getElementById("wifi-stat-security").textContent,
      canvas: document.getElementById("wifi-canvas").width,
      note: document.getElementById("wifi-note").textContent,
      error: document.getElementById("wifi-error").hidden
        ? ""
        : document.getElementById("wifi-error-text").textContent,
      passwordType: document.getElementById("wifi-password").type,
      passwordHidden: document.getElementById("wifi-password-field").style.display === "none"
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the default payload is the WIFI format",
    s.payload === "WIFI:T:WPA;S:Studio Network;P:correct horse battery staple;;", s.payload);
  check("the payload is 60 bytes", s.bytes === "60", s.bytes);
  check("60 bytes at level H needs version 7", s.version === "7", s.version);
  check("version 7 is 45 modules", s.modules === "45", s.modules);
  check("the security is named", s.security === "WPA", s.security);
  check("the canvas is 53 modules at 8 px", s.canvas === 424, s.canvas);

  await page.locator("#wifi-copy-payload").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the exact payload", clip === s.payload, clip);

  /* ------------------------------------------------------------ hidden flag */

  await page.locator("#wifi-hidden").check();
  await page.waitForTimeout(200);
  s = await read();
  check("the hidden flag is written before the terminator",
    s.payload === "WIFI:T:WPA;S:Studio Network;P:correct horse battery staple;H:true;;",
    s.payload);
  check("the note explains the hidden flag", /hidden flag is set/.test(s.note), s.note);
  await page.locator("#wifi-hidden").uncheck();
  await page.waitForTimeout(200);

  /* ------------------------------------------------------------ open network */

  await page.locator("#wifi-security").selectOption("nopass");
  await page.waitForTimeout(200);
  s = await read();
  check("an open network omits the password field",
    s.payload === "WIFI:T:nopass;S:Studio Network;;", s.payload);
  check("the password control is hidden", s.passwordHidden === true, s.passwordHidden);
  check("the security reads open", s.security === "open", s.security);
  check("the note stops talking about a password", /open network with no password/.test(s.note),
    s.note);
  check("the open payload is 32 bytes", s.bytes === "32", s.bytes);

  await page.locator("#wifi-security").selectOption("WPA");
  await page.waitForTimeout(200);

  /* ---------------------------------------------------------------- escaping */

  await page.locator("#wifi-ssid").fill('Cafe; "Guest", 5:00');
  await page.locator("#wifi-password").fill(String.raw`p;w,d:x"y\z`);
  await page.waitForTimeout(250);
  s = await read();
  const escaped = String.raw`WIFI:T:WPA;S:Cafe\; \"Guest\"\, 5\:00;P:p\;w\,d\:x\"y\\z;;`;
  check("reserved characters are escaped", s.payload === escaped, s.payload);

  /* ---------------------------------------------------------------- lengths */

  await page.locator("#wifi-ssid").fill("x".repeat(33));
  await page.waitForTimeout(250);
  s = await read();
  check("a 33 byte SSID is refused", /32 byte limit/.test(s.error), s.error);

  await page.locator("#wifi-ssid").fill("é".repeat(16));
  await page.waitForTimeout(250);
  s = await read();
  check("a 16 character multi-byte SSID is 32 bytes and fits", s.error === "", s.error);

  await page.locator("#wifi-ssid").fill("é".repeat(17));
  await page.waitForTimeout(250);
  s = await read();
  check("the SSID limit counts bytes, not characters", /32 byte limit/.test(s.error), s.error);

  await page.locator("#wifi-ssid").fill("Studio Network");
  await page.locator("#wifi-password").fill("correct horse battery staple");
  await page.waitForTimeout(250);

  await page.locator("#wifi-ssid").fill("");
  await page.waitForTimeout(250);
  s = await read();
  check("an empty SSID is refused", /Enter the network name/.test(s.error), s.error);

  await page.locator("#wifi-ssid").fill("Studio Network");
  await page.locator("#wifi-password").fill("");
  await page.waitForTimeout(250);
  s = await read();
  check("a missing WPA password is refused", /Enter the password/.test(s.error), s.error);

  await page.locator("#wifi-security").selectOption("WEP");
  await page.locator("#wifi-password").fill("x".repeat(33));
  await page.waitForTimeout(250);
  s = await read();
  check("a WEP key over 32 bytes is refused", /at most 32 bytes/.test(s.error), s.error);

  await page.locator("#wifi-security").selectOption("WPA");
  await page.locator("#wifi-password").fill("abc");
  await page.waitForTimeout(250);
  s = await read();
  check("a short WPA passphrase is flagged", /shorter than 8 characters/.test(s.note), s.note);

  await page.locator("#wifi-password").fill("correct horse battery staple");
  await page.waitForTimeout(250);

  /* ------------------------------------------------------------ module size */

  s = await read();
  const modules = Number(s.modules);
  await page.evaluate(() => {
    const r = document.getElementById("wifi-module");
    r.value = "12";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);
  s = await read();
  check("the canvas follows the module size", s.canvas === (modules + 8) * 12,
    s.canvas + " for " + modules + " modules");

  await page.evaluate(() => {
    const r = document.getElementById("wifi-quiet");
    r.value = "2";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);
  s = await read();
  check("the quiet zone is added on both sides", s.canvas === (modules + 4) * 12, s.canvas);

  /* -------------------------------------------------------------- level L */

  await page.locator("#wifi-ecl").selectOption("L");
  await page.waitForTimeout(200);
  s = await read();
  check("level L fits 60 bytes in version 4", s.version === "4", s.version);
  check("level L uses 33 modules", s.modules === "33", s.modules);

  await page.locator("#wifi-ecl").selectOption("H");
  await page.evaluate(() => {
    const m = document.getElementById("wifi-module");
    m.value = "8";
    m.dispatchEvent(new Event("input", { bubbles: true }));
    const q = document.getElementById("wifi-quiet");
    q.value = "4";
    q.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(250);

  /* ------------------------------------------------------------ show password */

  await page.locator("#wifi-show").check();
  await page.waitForTimeout(100);
  s = await read();
  check("show changes the field to text", s.passwordType === "text", s.passwordType);
  await page.locator("#wifi-show").uncheck();
  await page.waitForTimeout(100);
  s = await read();
  check("hide restores the password field", s.passwordType === "password", s.passwordType);

  /* --------------------------------------------------------------- downloads */

  const svgDownload = page.waitForEvent("download");
  await page.locator("#wifi-svg").click();
  const svgFile = await svgDownload;
  check("the SVG is named wifi-qr.svg", svgFile.suggestedFilename() === "wifi-qr.svg",
    svgFile.suggestedFilename());
  const svgText = fs.readFileSync(await svgFile.path(), "utf8");
  check("the SVG starts with an svg element", svgText.indexOf("<svg") === 0, svgText.slice(0, 40));
  check("the SVG names the code for a screen reader",
    svgText.indexOf('aria-label="Wi-Fi QR code"') > -1, svgText.slice(0, 160));

  const pngDownload = page.waitForEvent("download");
  await page.locator("#wifi-png").click();
  const pngFile = await pngDownload;
  check("the PNG is named wifi-qr.png", pngFile.suggestedFilename() === "wifi-qr.png",
    pngFile.suggestedFilename());
  const png = fs.readFileSync(await pngFile.path());
  check("the PNG has a real PNG signature",
    png.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    png.slice(0, 8).toString("hex"));
};
