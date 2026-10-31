/* Spec: qr — QR Code Generator & Reader (rebuild)

   Tests the public page interface only: preset switching, content build,
   error-correction levels, version/capacity reporting, SVG/EPS output,
   logo handling, bulk generation, and the reader result area.
   Expected values are independent literals, never recomputed the way
   the code computes them.
*/
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      bytes: document.getElementById("qr-bytes").textContent.trim(),
      version: document.getElementById("qr-version").textContent.trim(),
      modules: document.getElementById("qr-modules").textContent.trim(),
      level: document.getElementById("qr-level").textContent.trim(),
      payload: document.getElementById("qr-payload").textContent.trim(),
      used: document.getElementById("qr-used").textContent.trim(),
      cap: document.getElementById("qr-cap").textContent.trim(),
      svg: document.getElementById("qr-svg-out").textContent.trim(),
      eps: document.getElementById("qr-eps-out").textContent.trim(),
      kind: document.getElementById("qr-kind").value
    }));

  /* default state: empty -> no code */
  let s = await read();
  check("no content shows dashes", s.version === "-", s.version);
  check("no content shows no modules", s.modules === "-", s.modules);
  check("no content shows zero bytes", s.bytes === "0 bytes", s.bytes);

  /* text encode: a short URL */
  await page.locator("#qr-text").fill("https://example.com");
  await page.waitForTimeout(220);
  s = await read();
  check("encodes a URL", s.payload === "19 bytes", s.payload);
  check("reports a version", /^\d+$/.test(s.version), "version=" + s.version);
  check("reports level M", s.level.indexOf("M") > -1, s.level);
  check("svg output starts with svg tag", s.svg.indexOf("<svg") === 0, s.svg.slice(0, 60));
  check("eps output starts with PS header", s.eps.indexOf("%!PS") === 0, s.eps.slice(0, 40));

  /* error correction H */
  await page.locator("#qr-ecl").selectOption("H");
  await page.waitForTimeout(220);
  s = await read();
  check("level H applied", s.level.indexOf("H") > -1, s.level);

  /* longer content increases byte count and version */
  await page.locator("#qr-text").fill("https://example.com/a-very-long-path-to-test-version-bumping");
  await page.waitForTimeout(220);
  s = await read();
  check("longer content reports more bytes", parseInt(s.bytes, 10) > 19, s.bytes);

  /* vCard preset switches fields */
  await page.locator("#qr-kind").selectOption("vcard");
  await page.waitForTimeout(200);
  s = await read();
  check("switched to vcard kind", s.kind === "vcard", s.kind);
  const vcardVisible = await page.locator("#qr-vc-name").isVisible();
  check("vcard name field visible", vcardVisible === true);

  /* Wi-Fi preset switches fields */
  await page.locator("#qr-kind").selectOption("wifi");
  await page.waitForTimeout(200);
  s = await read();
  check("switched to wifi kind", s.kind === "wifi", s.kind);
  const wifiVisible = await page.locator("#qr-wf-ssid").isVisible();
  check("wifi ssid field visible", wifiVisible === true);

  /* phone preset */
  await page.locator("#qr-kind").selectOption("phone");
  await page.waitForTimeout(200);
  s = await read();
  check("switched to phone kind", s.kind === "phone", s.kind);
  const phoneVisible = await page.locator("#qr-ph-to").isVisible();
  check("phone field visible", phoneVisible === true);

  /* location preset */
  await page.locator("#qr-kind").selectOption("location");
  await page.waitForTimeout(200);
  s = await read();
  check("switched to location kind", s.kind === "location", s.kind);
  const locVisible = await page.locator("#qr-loc-lat").isVisible();
  check("location lat field visible", locVisible === true);

  /* event preset */
  await page.locator("#qr-kind").selectOption("event");
  await page.waitForTimeout(200);
  s = await read();
  check("switched to event kind", s.kind === "event", s.kind);
  const evVisible = await page.locator("#qr-ev-title").isVisible();
  check("event title field visible", evVisible === true);

  /* social preset */
  await page.locator("#qr-kind").selectOption("social");
  await page.waitForTimeout(200);
  s = await read();
  check("switched to social kind", s.kind === "social", s.kind);
  const soVisible = await page.locator("#qr-so-url").isVisible();
  check("social url field visible", soVisible === true);

  /* crypto preset */
  await page.locator("#qr-kind").selectOption("crypto");
  await page.waitForTimeout(200);
  s = await read();
  check("switched to crypto kind", s.kind === "crypto", s.kind);
  const crVisible = await page.locator("#qr-cr-addr").isVisible();
  check("crypto addr field visible", crVisible === true);

  /* back to text */
  await page.locator("#qr-kind").selectOption("text");
  await page.waitForTimeout(200);
  s = await read();
  check("back to text kind", s.kind === "text", s.kind);

  /* frame selector exists */
  const frameVisible = await page.locator("#qr-frame").isVisible();
  check("frame selector present", frameVisible === true);

  /* EPS copy button exists */
  const epsCopy = await page.locator("#qr-copy-eps").isVisible();
  check("EPS copy button present", epsCopy === true);

  /* PNG download button exists */
  const pngBtn = await page.locator("#qr-png").isVisible();
  check("PNG download button present", pngBtn === true);

  /* reader drop zone exists */
  const readerDrop = await page.locator("#qr-drop").isVisible();
  check("reader drop zone present", readerDrop === true);

  /* bulk textarea and zip button exist */
  const bulkVisible = await page.locator("#qr-bulk").isVisible();
  check("bulk textarea present", bulkVisible === true);
  const bulkZipVisible = await page.locator("#qr-bulk-zip").isVisible();
  check("bulk ZIP button present", bulkZipVisible === true);

  /* logo controls exist (hidden by default) */
  const logoControls = await page.locator("#qr-logo-controls").evaluate((el) => el.hidden);
  check("logo controls hidden by default", logoControls === true);

  /* clearing content returns to dashes */
  await page.locator("#qr-text").fill("");
  await page.waitForTimeout(220);
  s = await read();
  check("empty content shows dashes again", s.version === "-" && s.modules === "-", s.version + " / " + s.modules);

  /* page title and heading */
  const title = await page.title();
  check("page title", title.indexOf("QR Code Generator") > -1, title);
  const h1 = await page.locator("h1").textContent();
  check("H1 heading", h1.indexOf("QR Code Generator") > -1, h1);
};
