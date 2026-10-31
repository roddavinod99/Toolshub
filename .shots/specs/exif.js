/* Spec: exif — EXIF Viewer & Stripper
   Builds a JPEG with a hand written APP1 / EXIF block (big endian TIFF) and
   checks that the tool reads the tags back and strips the block.
*/

const u16 = (v) => {
  const b = Buffer.alloc(2);
  b.writeUInt16BE(v, 0);
  return b;
};
const u32 = (v) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(v, 0);
  return b;
};
const ascii = (s) => Buffer.concat([Buffer.from(s, "latin1"), Buffer.from([0])]);
const rational = (n, d) => Buffer.concat([u32(n), u32(d)]);

function dataLen(entries) {
  let d = 0;
  entries.forEach((e) => {
    if (e.bytes && e.bytes.length > 4) d += e.bytes.length + (e.bytes.length % 2);
  });
  return d;
}

function buildIfd(entries, offset) {
  const n = entries.length;
  const dirSize = 2 + 12 * n + 4;
  const buf = Buffer.alloc(dirSize + dataLen(entries));
  buf.writeUInt16BE(n, 0);
  let d = 0;
  entries.forEach((e, i) => {
    const at = 2 + i * 12;
    buf.writeUInt16BE(e.tag, at);
    buf.writeUInt16BE(e.type, at + 2);
    buf.writeUInt32BE(e.count, at + 4);
    if (e.bytes && e.bytes.length > 4) {
      e.bytes.copy(buf, dirSize + d);
      buf.writeUInt32BE(offset + dirSize + d, at + 8);
      d += e.bytes.length + (e.bytes.length % 2);
    } else if (e.bytes) {
      e.bytes.copy(buf, at + 8);
    }
  });
  buf.writeUInt32BE(0, dirSize - 4); /* no next IFD */
  return buf;
}

/* a TIFF block with IFD0, an Exif IFD and a GPS IFD, byte order MM */
function buildTiff() {
  const ifd0 = [
    { tag: 0x010f, type: 2, count: 10, bytes: ascii("QA Camera") },
    { tag: 0x0110, type: 2, count: 10, bytes: ascii("Model One") },
    { tag: 0x0112, type: 3, count: 1, bytes: u16(1) },
    { tag: 0x0131, type: 2, count: 15, bytes: ascii("Toolbench Spec") },
    { tag: 0x0132, type: 2, count: 20, bytes: ascii("2024:03:15 10:20:30") },
    { tag: 0x8769, type: 4, count: 1, pointer: "exif" },
    { tag: 0x8825, type: 4, count: 1, pointer: "gps" },
    { tag: 0xa002, type: 4, count: 1, bytes: u32(32) },
    { tag: 0xa003, type: 4, count: 1, bytes: u32(16) }
  ];
  const exifIfd = [
    { tag: 0x829a, type: 5, count: 1, bytes: rational(1, 125) },
    { tag: 0x829d, type: 5, count: 1, bytes: rational(28, 10) },
    { tag: 0x8827, type: 3, count: 1, bytes: u16(400) },
    { tag: 0x9003, type: 2, count: 20, bytes: ascii("2024:03:15 10:20:30") },
    { tag: 0x920a, type: 5, count: 1, bytes: rational(50, 1) },
    { tag: 0xa434, type: 2, count: 10, bytes: ascii("Lens 35mm") }
  ];
  const gpsIfd = [
    { tag: 0x0001, type: 2, count: 2, bytes: ascii("N") },
    {
      tag: 0x0002,
      type: 5,
      count: 3,
      bytes: Buffer.concat([rational(51, 1), rational(30, 1), rational(0, 1)])
    },
    { tag: 0x0003, type: 2, count: 2, bytes: ascii("W") },
    {
      tag: 0x0004,
      type: 5,
      count: 3,
      bytes: Buffer.concat([rational(0, 1), rational(7, 1), rational(0, 1)])
    }
  ];

  const ifd0Offset = 8;
  const ifd0Size = 2 + 12 * ifd0.length + 4 + dataLen(ifd0);
  let exifOffset = ifd0Offset + ifd0Size;
  if (exifOffset % 2) exifOffset += 1;
  const exifSize = 2 + 12 * exifIfd.length + 4 + dataLen(exifIfd);
  let gpsOffset = exifOffset + exifSize;
  if (gpsOffset % 2) gpsOffset += 1;
  const gpsSize = 2 + 12 * gpsIfd.length + 4 + dataLen(gpsIfd);

  const b0 = buildIfd(ifd0, ifd0Offset);
  const b1 = buildIfd(exifIfd, exifOffset);
  const b2 = buildIfd(gpsIfd, gpsOffset);

  /* patch the two sub IFD pointers, which sit inline */
  const ptrIndex = (list, tag) => list.findIndex((e) => e.tag === tag);
  b0.writeUInt32BE(exifOffset, 2 + ptrIndex(ifd0, 0x8769) * 12 + 8);
  b0.writeUInt32BE(gpsOffset, 2 + ptrIndex(ifd0, 0x8825) * 12 + 8);

  const head = Buffer.concat([Buffer.from("MM", "latin1"), u16(42), u32(ifd0Offset)]);
  const pad1 = Buffer.alloc(exifOffset - (ifd0Offset + b0.length));
  const pad2 = Buffer.alloc(gpsOffset - (exifOffset + b1.length));
  return Buffer.concat([head, b0, pad1, b1, pad2, b2]);
}

module.exports = async function (page, check) {
  /* a real jpeg from the browser, then an EXIF block spliced into it */
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 16;
    const x = c.getContext("2d");
    x.fillStyle = "#3366cc";
    x.fillRect(0, 0, 32, 16);
    return c.toDataURL("image/jpeg", 0.92);
  });
  const jpeg = Buffer.from(dataUrl.split(",")[1], "base64");
  const payload = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), buildTiff()]);
  const segment = Buffer.concat([
    Buffer.from([0xff, 0xe1]),
    u16(payload.length + 2),
    payload
  ]);
  const file = Buffer.concat([jpeg.slice(0, 2), segment, jpeg.slice(2)]);

  await page.setInputFiles("#exif-file", {
    name: "shot.jpg",
    mimeType: "image/jpeg",
    buffer: file
  });
  await page.waitForTimeout(700);

  const endian = await page.locator("#exif-endian").innerText();
  check("the byte order is read", endian === "big", endian);

  const rows = await page.$$eval("#exif-rows tr", (trs) =>
    trs.map((tr) => [
      tr.children[0].textContent.trim(),
      tr.children[1].textContent.trim(),
      tr.children[2].textContent.trim()
    ])
  );
  const get = (label) => {
    const r = rows.find((x) => x[0] === label);
    return r ? r[1] : null;
  };

  check("make is read", get("Make") === "QA Camera", get("Make"));
  check("model is read", get("Model") === "Model One", get("Model"));
  check("software is read", get("Software") === "Toolbench Spec", get("Software"));
  check("date and time is read", get("Date and time") === "2024:03:15 10:20:30", get("Date and time"));
  check("date taken is read", get("Date taken") === "2024:03:15 10:20:30", get("Date taken"));
  check("orientation is read", get("Orientation") === "1 — normal", get("Orientation"));
  check("exposure time is read", get("Exposure time") === "1/125 s", get("Exposure time"));
  check("aperture is read", get("Aperture") === "f/2.8", get("Aperture"));
  check("iso is read", get("ISO") === "400", get("ISO"));
  check("focal length is read", get("Focal length") === "50 mm", get("Focal length"));
  check("lens model is read", get("Lens model") === "Lens 35mm", get("Lens model"));
  check("pixel width is read", get("Pixel width") === "32 px", get("Pixel width"));
  check("pixel height is read", get("Pixel height") === "16 px", get("Pixel height"));

  const lat = get("GPS latitude");
  check("gps latitude is read", lat === '51° 30\' 0.00" N  (51.500000°)', lat);
  const lon = get("GPS longitude");
  check("gps longitude is read", lon === '0° 7\' 0.00" W  (0.116667°)', lon);

  const where = rows.find((r) => r[0] === "GPS latitude");
  check("the gps tag comes from the gps ifd", where && where[2] === "GPS IFD", JSON.stringify(where));

  /* the gps warning is shown */
  const gpsNote = await page.locator("#exif-gps-note").innerText();
  check("the gps warning is shown", /GPS position/.test(gpsNote), gpsNote);

  /* the segment table lists the exif block */
  const segs = await page.$$eval("#exif-segments tr", (trs) =>
    trs.map((tr) => [tr.children[0].textContent.trim(), tr.children[1].textContent.trim(), tr.children[2].textContent.trim()])
  );
  check("the app1 exif segment is listed", segs.some((s) => s[1] === "APP1 Exif"), JSON.stringify(segs));
  check("the walk stops at the scan", segs.length > 0 && segs[segs.length - 1][1] === "SOS",
    JSON.stringify(segs.slice(-2)));
  check("the soi and eoi are not confused with segments",
    segs.every((s) => s[1] !== "EOI" || s[0] === "0xd9"), JSON.stringify(segs));

  /* the strip report */
  const note = await page.locator("#exif-strip-note").innerText();
  check("the strip report names the block", /metadata block/.test(note), note);
  check("the strip report gives both sizes", /Before/.test(note) && /after/.test(note), note);

  /* download the stripped file and read the bytes */
  const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await page.locator("#exif-download").click();
  const out = await dl;
  check("the stripped file downloads", !!out, out ? out.suggestedFilename() : "no download");
  if (out) {
    const bytes = require("fs").readFileSync(await out.path());
    check("the stripped name is marked", out.suggestedFilename() === "shot-stripped.jpg",
      out.suggestedFilename());
    check("the stripped file keeps the soi", bytes[0] === 0xff && bytes[1] === 0xd8,
      bytes.slice(0, 2).toString("hex"));
    check("the stripped file keeps the eoi",
      bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9,
      bytes.slice(-2).toString("hex"));
    check("the exif block is gone", bytes.indexOf(Buffer.from("Exif\0\0", "latin1")) === -1);
    check("the size dropped by the app1 segment", bytes.length === file.length - segment.length,
      bytes.length + " vs " + (file.length - segment.length));
    check("the picture data is untouched",
      bytes.slice(0, 2).equals(file.slice(0, 2)) &&
        bytes.slice(2).equals(file.slice(2 + segment.length)));
  }

  /* a jpeg with no metadata in it at all */
  const plainUrl = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 20;
    c.height = 10;
    const x = c.getContext("2d");
    x.fillStyle = "#884422";
    x.fillRect(0, 0, 20, 10);
    return c.toDataURL("image/jpeg", 0.9);
  });
  await page.setInputFiles("#exif-file", {
    name: "plain.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(plainUrl.split(",")[1], "base64")
  });
  await page.waitForTimeout(700);
  const plainOut = await page.locator("#exif-out").innerText();
  check("a jpeg with no exif says so", plainOut === "no exif", plainOut);
  const plainRows = await page.locator("#exif-rows").innerText();
  check("the table says there is no exif", /No EXIF block/.test(plainRows), plainRows);
  const plainTags = await page.locator("#exif-tagcount").innerText();
  check("no tags are counted", plainTags === "0", plainTags);
  const plainStrip = await page.locator("#exif-strip-note").innerText();
  check("nothing is left to remove", /Nothing left to remove/.test(plainStrip), plainStrip);
  const plainSegs = await page.locator("#exif-segments tr").count();
  check("the segments are still listed", plainSegs > 3, String(plainSegs));

  /* and the file with metadata comes back */
  await page.setInputFiles("#exif-file", {
    name: "shot.jpg",
    mimeType: "image/jpeg",
    buffer: file
  });
  await page.waitForTimeout(700);
  const backOut = await page.locator("#exif-out").innerText();
  check("the metadata comes back", /tags/.test(backOut), backOut);
};
