/* ==========================================================================
   DevstackIO Tools — EXIF Viewer & Stripper
   Reads the APP1 segment of a JPEG by hand: find the TIFF header, walk IFD0,
   the Exif IFD and the GPS IFD, then decode the tags. Stripping rewrites the
   file without the metadata.
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------ TIFF types */

  var TYPE_SIZE = {
    1: 1, /* BYTE */
    2: 1, /* ASCII */
    3: 2, /* SHORT */
    4: 4, /* LONG */
    5: 8, /* RATIONAL */
    6: 1, /* SBYTE */
    7: 1, /* UNDEFINED */
    8: 2, /* SSHORT */
    9: 4, /* SLONG */
    10: 8, /* SRATIONAL */
    11: 4, /* FLOAT */
    12: 8, /* DOUBLE */
    13: 4 /* IFD */
  };

  var TYPE_NAME = {
    1: "BYTE",
    2: "ASCII",
    3: "SHORT",
    4: "LONG",
    5: "RATIONAL",
    6: "SBYTE",
    7: "UNDEFINED",
    8: "SSHORT",
    9: "SLONG",
    10: "SRATIONAL",
    11: "FLOAT",
    12: "DOUBLE",
    13: "IFD"
  };

  var ORIENTATION = {
    1: "normal",
    2: "mirrored horizontally",
    3: "rotated 180 degrees",
    4: "mirrored vertically",
    5: "mirrored then rotated 90 degrees",
    6: "rotated 90 degrees clockwise",
    7: "mirrored then rotated 270 degrees",
    8: "rotated 270 degrees clockwise"
  };

  /* tag id to a readable name, for the tags that are not decoded in full */
  var TAG_NAME = {
    0x010e: "ImageDescription",
    0x010f: "Make",
    0x0110: "Model",
    0x0112: "Orientation",
    0x011a: "XResolution",
    0x011b: "YResolution",
    0x0128: "ResolutionUnit",
    0x0131: "Software",
    0x0132: "DateTime",
    0x013b: "Artist",
    0x8298: "Copyright",
    0x8769: "ExifIFDPointer",
    0x8825: "GPSInfoIFDPointer",
    0x9003: "DateTimeOriginal",
    0x9004: "DateTimeDigitized",
    0x9101: "ComponentsConfiguration",
    0x9201: "ShutterSpeedValue",
    0x9202: "ApertureValue",
    0x9203: "BrightnessValue",
    0x9204: "ExposureBiasValue",
    0x9205: "MaxApertureValue",
    0x9207: "MeteringMode",
    0x9208: "LightSource",
    0x9209: "Flash",
    0x920a: "FocalLength",
    0x927c: "MakerNote",
    0x9286: "UserComment",
    0x9290: "SubSecTime",
    0x9291: "SubSecTimeOriginal",
    0x9292: "SubSecTimeDigitized",
    0xa000: "FlashpixVersion",
    0xa001: "ColorSpace",
    0xa002: "PixelXDimension",
    0xa003: "PixelYDimension",
    0xa20e: "FocalPlaneXResolution",
    0xa20f: "FocalPlaneYResolution",
    0xa210: "FocalPlaneResolutionUnit",
    0xa217: "SensingMethod",
    0xa300: "FileSource",
    0xa301: "SceneType",
    0xa401: "CustomRendered",
    0xa402: "ExposureMode",
    0xa403: "WhiteBalance",
    0xa404: "DigitalZoomRatio",
    0xa405: "FocalLengthIn35mmFilm",
    0xa406: "SceneCaptureType",
    0xa407: "GainControl",
    0xa430: "CameraOwnerName",
    0xa431: "BodySerialNumber",
    0xa432: "LensSpecification",
    0xa433: "LensMake",
    0xa434: "LensModel",
    0xa435: "LensSerialNumber"
  };

  var GPS_NAME = {
    0x0000: "GPSVersionID",
    0x0001: "GPSLatitudeRef",
    0x0002: "GPSLatitude",
    0x0003: "GPSLongitudeRef",
    0x0004: "GPSLongitude",
    0x0005: "GPSAltitudeRef",
    0x0006: "GPSAltitude",
    0x0007: "GPSTimeStamp",
    0x0008: "GPSSatellites",
    0x0012: "GPSMapDatum",
    0x001d: "GPSDateStamp"
  };

  var MARKER_NAME = {
    0xc0: "SOF0 baseline",
    0xc1: "SOF1 extended",
    0xc2: "SOF2 progressive",
    0xc4: "DHT",
    0xdb: "DQT",
    0xdd: "DRI",
    0xda: "SOS",
    0xd8: "SOI",
    0xd9: "EOI",
    0xe0: "APP0",
    0xe1: "APP1",
    0xe2: "APP2",
    0xed: "APP13",
    0xee: "APP14",
    0xfe: "COM"
  };

  /* --------------------------------------------------------------- reader */

  function Reader(bytes) {
    this.b = bytes;
  }

  Reader.prototype.u8 = function (p) {
    return this.b[p];
  };
  Reader.prototype.u16 = function (p) {
    return this.little ? this.b[p] | (this.b[p + 1] << 8) : (this.b[p] << 8) | this.b[p + 1];
  };
  Reader.prototype.u32 = function (p) {
    if (this.little) {
      return (
        (this.b[p] | (this.b[p + 1] << 8) | (this.b[p + 2] << 16) | (this.b[p + 3] << 24)) >>> 0
      );
    }
    return (
      ((this.b[p] << 24) | (this.b[p + 1] << 16) | (this.b[p + 2] << 8) | this.b[p + 3]) >>> 0
    );
  };
  Reader.prototype.s32 = function (p) {
    return this.little ? this.u32(p) | 0 : this.u32(p) | 0;
  };
  Reader.prototype.s16 = function (p) {
    var v = this.u16(p);
    return v > 32767 ? v - 65536 : v;
  };

  Reader.prototype.ascii = function (p, n) {
    var s = "";
    for (var i = 0; i < n; i++) {
      var c = this.b[p + i];
      if (c === 0) break;
      s += String.fromCharCode(c);
    }
    return s.replace(/\s+$/, "");
  };

  Reader.prototype.bytes = function (p, n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(this.b[p + i]);
    return out;
  };

  /* the value of an IFD entry, in the form the type calls for */
  Reader.prototype.value = function (entry) {
    var p = entry.valueOff;
    var n = entry.count;
    switch (entry.type) {
      case 1:
      case 7:
        return this.bytes(p, n);
      case 2:
        return this.ascii(p, n);
      case 3:
      case 8: {
        var shorts = [];
        for (var i = 0; i < n; i++) {
          shorts.push(entry.type === 3 ? this.u16(p + i * 2) : this.s16(p + i * 2));
        }
        return shorts;
      }
      case 4:
      case 13: {
        var longs = [];
        for (var j = 0; j < n; j++) longs.push(this.u32(p + j * 4));
        return longs;
      }
      case 9: {
        var slongs = [];
        for (var k = 0; k < n; k++) slongs.push(this.s32(p + k * 4));
        return slongs;
      }
      case 5:
      case 10: {
        var rats = [];
        for (var m = 0; m < n; m++) {
          var num = this.u32(p + m * 8);
          var den = this.u32(p + m * 8 + 4);
          rats.push({ num: num, den: den, value: den ? num / den : 0 });
        }
        return rats;
      }
      default:
        return this.bytes(p, Math.min(n, 32));
    }
  };

  /* ---------------------------------------------------------- the segment */

  /* walks the JPEG marker segments. Returns the segment list and the offset
     of the Exif APP1 payload, if there is one. */
  function walkSegments(bytes) {
    var segs = [];
    var exifAt = -1;
    var app1Count = 0;
    var p = 2;
    var limit = bytes.length;
    while (p < limit - 1) {
      if (bytes[p] !== 0xff) {
        p++;
        continue;
      }
      var marker = bytes[p + 1];
      if (marker === 0xff) {
        p++;
        continue;
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        p += 2;
        continue;
      }
      if (marker === 0xd9) {
        segs.push({ marker: marker, name: "EOI", size: 2, offset: p });
        break;
      }
      if (marker === 0xda) {
        segs.push({ marker: marker, name: "SOS", size: limit - p, offset: p });
        break;
      }
      if (p + 3 >= limit) break;
      var len = (bytes[p + 2] << 8) | bytes[p + 3];
      if (len < 2 || p + 2 + len > limit) {
        segs.push({ marker: marker, name: MARKER_NAME[marker] || "?", size: limit - p, offset: p });
        break;
      }
      var payload = p + 4;
      var isExif =
        marker === 0xe1 &&
        len >= 8 &&
        bytes[payload] === 0x45 &&
        bytes[payload + 1] === 0x78 &&
        bytes[payload + 2] === 0x69 &&
        bytes[payload + 3] === 0x66 &&
        bytes[payload + 4] === 0 &&
        bytes[payload + 5] === 0;
      var label = MARKER_NAME[marker] || ("APP" + (marker - 0xe0));
      if (isExif) {
        label = "APP1 Exif";
        exifAt = payload + 6;
      } else if (marker === 0xe1) {
        app1Count++;
        label = "APP1 (" + (app1Count > 1 ? "XMP or IPTC" : "XMP") + ")";
      }
      segs.push({ marker: marker, name: label, size: 2 + len, offset: p, exif: isExif });
      p += 2 + len;
    }
    return { segments: segs, exifAt: exifAt };
  }

  /* reads the IFD at a byte offset from the start of the TIFF header */
  function readIfd(r, tiff, off) {
    var entries = [];
    if (off <= 0 || tiff + off + 2 > r.b.length) return entries;
    var count = r.u16(tiff + off);
    if (count > 4096) return entries;
    for (var i = 0; i < count; i++) {
      var e = tiff + off + 2 + i * 12;
      if (e + 12 > r.b.length) break;
      var tag = r.u16(e);
      var type = r.u16(e + 2);
      var n = r.u32(e + 4);
      var size = (TYPE_SIZE[type] || 1) * n;
      var valueOff;
      if (size > 4) {
        valueOff = tiff + r.u32(e + 8);
      } else {
        valueOff = e + 8;
      }
      if (valueOff < 0 || valueOff + Math.min(size, 4) > r.b.length) continue;
      entries.push({ tag: tag, type: type, count: n, valueOff: valueOff, inline: size <= 4 });
    }
    return entries;
  }

  function findEntry(entries, tag) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].tag === tag) return entries[i];
    }
    return null;
  }

  function readAscii(r, entries, tag) {
    var e = findEntry(entries, tag);
    if (!e) return null;
    var v = r.value(e);
    return typeof v === "string" ? v : null;
  }

  function readNumber(r, entries, tag) {
    var e = findEntry(entries, tag);
    if (!e) return null;
    var v = r.value(e);
    if (typeof v === "number") return v;
    if (v && typeof v.length === "number") {
      if (v.length === 0) return null;
      if (typeof v[0] === "number") return v[0];
      if (v[0] && typeof v[0].value === "number") return v[0].value;
    }
    return null;
  }

  function readRationals(r, entries, tag) {
    var e = findEntry(entries, tag);
    if (!e) return null;
    var v = r.value(e);
    if (!v || typeof v.length !== "number" || !v.length) return null;
    var out = [];
    for (var i = 0; i < v.length; i++) {
      out.push(typeof v[i] === "number" ? v[i] : v[i].value);
    }
    return out;
  }

  function dms(parts) {
    var d = parts[0] || 0;
    var m = parts[1] || 0;
    var s = parts[2] || 0;
    return d + "° " + m + "' " + s.toFixed(2) + '"';
  }

  function decimal(parts) {
    return (parts[0] || 0) + (parts[1] || 0) / 60 + (parts[2] || 0) / 3600;
  }

  function exposureText(v) {
    if (v === null || v === undefined) return null;
    if (v === 0) return "0 s";
    if (v >= 1) return Math.round(v * 10) / 10 + " s";
    return "1/" + Math.round(1 / v) + " s";
  }

  /* ------------------------------------------------------------- the parse */

  function parse(bytes) {
    var out = { ok: false, error: null, rows: [], others: [], segments: [], gps: null };
    if (bytes.length < 4) {
      out.error = "The file is too short to be a JPEG.";
      return out;
    }
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
      out.error = "This is not a JPEG file. EXIF lives in a JPEG APP1 segment.";
      return out;
    }
    var walk = walkSegments(bytes);
    out.segments = walk.segments;
    if (walk.exifAt < 0) {
      out.error = null;
      out.noExif = true;
      return out;
    }
    var tiff = walk.exifAt;
    var r = new Reader(bytes);
    var bom = r.u16(tiff);
    if (bom === 0x4949) r.little = true;
    else if (bom === 0x4d4d) r.little = false;
    else {
      out.error = "The TIFF header inside the EXIF block is not readable.";
      return out;
    }
    if (r.u16(tiff + 2) !== 42) {
      out.error = "The TIFF header inside the EXIF block has the wrong magic number.";
      return out;
    }
    var ifd0 = readIfd(r, tiff, r.u32(tiff + 4));
    var exifEntries = [];
    var gpsEntries = [];
    var ptr = findEntry(ifd0, 0x8769);
    if (ptr) {
      var off = readNumber(r, [ptr], 0x8769);
      if (off) exifEntries = readIfd(r, tiff, off);
    }
    var gptr = findEntry(ifd0, 0x8825);
    if (gptr) {
      var goff = readNumber(r, [gptr], 0x8825);
      if (goff) gpsEntries = readIfd(r, tiff, goff);
    }

    var rows = [];
    function add(label, value, source) {
      if (value === null || value === undefined || value === "") return;
      rows.push({ label: label, value: String(value), source: source });
    }

    add("Make", readAscii(r, ifd0, 0x010f), "IFD0");
    add("Model", readAscii(r, ifd0, 0x0110), "IFD0");
    add("Lens model", readAscii(r, exifEntries, 0xa434), "Exif IFD");
    add("Software", readAscii(r, ifd0, 0x0131), "IFD0");
    add("Date and time", readAscii(r, ifd0, 0x0132), "IFD0");
    add("Date taken", readAscii(r, exifEntries, 0x9003), "Exif IFD");
    add("Date digitised", readAscii(r, exifEntries, 0x9004), "Exif IFD");

    var orient = readNumber(r, ifd0, 0x0112);
    if (orient !== null) {
      add(
        "Orientation",
        orient + (ORIENTATION[orient] ? " — " + ORIENTATION[orient] : " (unknown)"),
        "IFD0"
      );
    }

    var exp = readRationals(r, exifEntries, 0x829a);
    if (exp && exp.length) {
      add("Exposure time", exposureText(exp[0]), "Exif IFD");
    }
    var fnum = readRationals(r, exifEntries, 0x829d);
    if (fnum && fnum.length) {
      add("Aperture", "f/" + fnum[0].toFixed(1).replace(/\.0$/, ""), "Exif IFD");
    }
    var iso = readNumber(r, exifEntries, 0x8827);
    if (iso !== null) add("ISO", iso, "Exif IFD");
    var focal = readRationals(r, exifEntries, 0x920a);
    if (focal && focal.length) {
      add("Focal length", focal[0].toFixed(1).replace(/\.0$/, "") + " mm", "Exif IFD");
    }
    var focal35 = readNumber(r, exifEntries, 0xa405);
    if (focal35 !== null) add("Focal length (35 mm)", focal35 + " mm", "Exif IFD");

    var px = readNumber(r, ifd0, 0xa002);
    var py = readNumber(r, ifd0, 0xa003);
    if (px !== null) add("Pixel width", px + " px", "IFD0");
    if (py !== null) add("Pixel height", py + " px", "IFD0");

    var lat = readRationals(r, gpsEntries, 0x0002);
    var latRef = readAscii(r, gpsEntries, 0x0001);
    var lon = readRationals(r, gpsEntries, 0x0004);
    var lonRef = readAscii(r, gpsEntries, 0x0003);
    if (lat && lat.length >= 3) {
      add(
        "GPS latitude",
        dms(lat) + " " + (latRef || "") + "  (" + decimal(lat).toFixed(6) + "°)",
        "GPS IFD"
      );
    }
    if (lon && lon.length >= 3) {
      add(
        "GPS longitude",
        dms(lon) + " " + (lonRef || "") + "  (" + decimal(lon).toFixed(6) + "°)",
        "GPS IFD"
      );
    }
    var alt = readRationals(r, gpsEntries, 0x0006);
    var altRef = readNumber(r, gpsEntries, 0x0005);
    if (alt && alt.length) {
      add(
        "GPS altitude",
        (altRef === 1 ? "-" : "") + alt[0].toFixed(1) + " m",
        "GPS IFD"
      );
    }
    var gpsDate = readAscii(r, gpsEntries, 0x001d);
    if (gpsDate) add("GPS date", gpsDate, "GPS IFD");

    out.rows = rows;
    out.little = r.little;
    out.gps = lat && lon ? { lat: decimal(lat), lon: decimal(lon) } : null;

    /* every other tag that was found, so nothing is hidden */
    var seen = {};
    function collect(entries, source, names) {
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        var key = source + ":" + e.tag;
        if (seen[key]) continue;
        seen[key] = true;
        var v = r.value(e);
        var text;
        if (typeof v === "string") text = v;
        else if (v && v.length !== undefined) {
          if (typeof v[0] === "number") text = v.join(", ");
          else if (v[0] && typeof v[0].value === "number") {
            text = v
              .map(function (q) {
                return q.num + "/" + q.den;
              })
              .join(", ");
          } else text = String(v);
        }
        if (text === undefined || text === null || text === "") continue;
        out.others.push({
          tag: "0x" + ("000" + e.tag.toString(16)).slice(-4),
          name: names[e.tag] || TAG_NAME[e.tag] || "unknown",
          type: TYPE_NAME[e.type] || String(e.type),
          value: text.length > 90 ? text.slice(0, 90) + "…" : text,
          source: source
        });
      }
    }
    collect(ifd0, "IFD0", TAG_NAME);
    collect(exifEntries, "Exif IFD", TAG_NAME);
    collect(gpsEntries, "GPS IFD", GPS_NAME);

    out.ok = true;
    return out;
  }

  /* ---------------------------------------------------------- the stripper */

  function strip(bytes, dropAllApp1) {
    var out = [];
    var p = 2;
    var removed = 0;
    var removedBytes = 0;
    var limit = bytes.length;
    out.push(bytes[0], bytes[1]);
    while (p < limit) {
      if (bytes[p] !== 0xff) {
        out.push(bytes[p]);
        p++;
        continue;
      }
      if (p + 1 >= limit) {
        out.push(bytes[p]);
        p++;
        continue;
      }
      var marker = bytes[p + 1];
      if (marker === 0xff) {
        out.push(0xff);
        p++;
        continue;
      }
      if (marker === 0xd9) {
        out.push(0xff, 0xd9);
        p += 2;
        break;
      }
      if (marker === 0xda) {
        for (; p < limit; p++) out.push(bytes[p]);
        break;
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        out.push(0xff, marker);
        p += 2;
        continue;
      }
      if (p + 3 >= limit) {
        for (; p < limit; p++) out.push(bytes[p]);
        break;
      }
      var len = (bytes[p + 2] << 8) | bytes[p + 3];
      if (len < 2 || p + 2 + len > limit) {
        for (; p < limit; p++) out.push(bytes[p]);
        break;
      }
      var payload = p + 4;
      var isExif =
        marker === 0xe1 &&
        len >= 8 &&
        bytes[payload] === 0x45 &&
        bytes[payload + 1] === 0x78 &&
        bytes[payload + 2] === 0x69 &&
        bytes[payload + 3] === 0x66 &&
        bytes[payload + 4] === 0 &&
        bytes[payload + 5] === 0;
      var isApp1 = marker === 0xe1;
      if (isExif || (dropAllApp1 && isApp1)) {
        removed++;
        removedBytes += 2 + len;
      } else {
        for (var i = p; i < p + 2 + len; i++) out.push(bytes[i]);
      }
      p += 2 + len;
    }
    return { bytes: new Uint8Array(out), removed: removed, removedBytes: removedBytes };
  }

  function baseName(name) {
    var n = String(name || "image");
    var dot = n.lastIndexOf(".");
    if (dot > 0) n = n.slice(0, dot);
    return n.replace(/[^A-Za-z0-9._-]+/g, "-") || "image";
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>File</b><span id="exif-src" class="dat">no file</span></div>' +
      '<div class="pane-b">' +
      '<label class="drop" id="exif-drop" for="exif-file">' +
      "<b>Drop a JPEG here</b>" +
      "<span>or click to choose one &middot; nothing leaves this tab</span>" +
      '<input type="file" id="exif-file" accept="image/jpeg,.jpg,.jpeg">' +
      "</label>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><span>file size</span><b id="exif-size">—</b></div>' +
      '<div class="stat"><span>segments</span><b id="exif-segcount">—</b></div>' +
      '<div class="stat"><span>tags found</span><b id="exif-tagcount">—</b></div>' +
      '<div class="stat"><span>byte order</span><b id="exif-endian">—</b></div>' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk" for="exif-all-app1"><input type="checkbox" id="exif-all-app1">' +
      "<span>Strip every APP1 block</span></label>" +
      '<p class="hint">On by default only the Exif APP1 is removed. The checkbox also ' +
      "removes XMP and IPTC, which live in their own APP1 blocks.</p>" +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="exif-download">download stripped</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="exif-clear">clear</button>' +
      "</div>" +
      '<div id="exif-strip-note" class="hint" style="margin-top:10px">Load a JPEG to strip it.</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>EXIF</b><span id="exif-out" class="dat">waiting</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="exif-empty">No file yet. Drop a JPEG on the left to read its metadata.</div>' +
      '<div id="exif-work" style="display:none">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>tag</th><th>value</th><th>where</th>" +
      "</tr></thead><tbody id=\"exif-rows\"></tbody></table></div>" +
      '<div id="exif-gps-note"></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Segments</b><span class="dat">the JPEG marker structure</span></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>marker</th><th>name</th><th class=\"num\">bytes</th>" +
      "</tr></thead><tbody id=\"exif-segments\"></tbody></table></div>" +
      "</div>" +
      '<div class="pane-h"><b>Every tag found</b><span class="dat">nothing is hidden</span></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>tag</th><th>name</th><th>type</th><th>value</th>" +
      "</tr></thead><tbody id=\"exif-others\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      file: root.querySelector("#exif-file"),
      drop: root.querySelector("#exif-drop"),
      src: root.querySelector("#exif-src"),
      size: root.querySelector("#exif-size"),
      segCount: root.querySelector("#exif-segcount"),
      tagCount: root.querySelector("#exif-tagcount"),
      endian: root.querySelector("#exif-endian"),
      allApp1: root.querySelector("#exif-all-app1"),
      download: root.querySelector("#exif-download"),
      clear: root.querySelector("#exif-clear"),
      stripNote: root.querySelector("#exif-strip-note"),
      empty: root.querySelector("#exif-empty"),
      work: root.querySelector("#exif-work"),
      rows: root.querySelector("#exif-rows"),
      gpsNote: root.querySelector("#exif-gps-note"),
      segments: root.querySelector("#exif-segments"),
      others: root.querySelector("#exif-others"),
      out: root.querySelector("#exif-out")
    };

    var state = { file: null, bytes: null, parsed: null, stripped: null };

    function reset() {
      state.file = null;
      state.bytes = null;
      state.parsed = null;
      state.stripped = null;
      el.file.value = "";
      el.src.textContent = "no file";
      el.size.textContent = "—";
      el.segCount.textContent = "—";
      el.tagCount.textContent = "—";
      el.endian.textContent = "—";
      el.out.textContent = "waiting";
      el.empty.style.display = "";
      el.empty.className = "callout";
      el.empty.textContent = "No file yet. Drop a JPEG on the left to read its metadata.";
      el.work.style.display = "none";
      el.rows.innerHTML = "";
      el.segments.innerHTML = "";
      el.others.innerHTML = "";
      el.gpsNote.innerHTML = "";
      el.stripNote.textContent = "Load a JPEG to strip it.";
    }

    function doStrip() {
      if (!state.bytes) return;
      var res = strip(state.bytes, el.allApp1.checked);
      state.stripped = res;
      var before = state.bytes.length;
      var after = res.bytes.length;
      var diff = before - after;
      el.stripNote.innerHTML =
        "Before <b>" +
        TK.bytes(before) +
        "</b> (" +
        before.toLocaleString("en-US") +
        " bytes), after <b>" +
        TK.bytes(after) +
        "</b> (" +
        after.toLocaleString("en-US") +
        " bytes). " +
        (res.removed
          ? res.removed +
            " metadata block" +
            (res.removed === 1 ? "" : "s") +
            " removed, " +
            TK.bytes(diff) +
            " smaller."
          : "Nothing left to remove.");
    }

    function paint() {
      var parsed = state.parsed;
      if (!parsed.ok) {
        if (parsed.noExif) {
          /* a jpeg with no metadata in it: show the segments and say so */
          el.empty.style.display = "none";
          el.work.style.display = "";
          el.rows.innerHTML =
            '<tr><td colspan="3" class="faint">No EXIF block in this file.</td></tr>';
          el.others.innerHTML =
            '<tr><td colspan="4" class="faint">No EXIF block in this file.</td></tr>';
          el.out.textContent = "no exif";
          el.tagCount.textContent = "0";
          el.endian.textContent = "—";
          return;
        }
        el.empty.style.display = "";
        el.empty.className = "callout";
        el.empty.textContent = parsed.error || "This file could not be read.";
        el.work.style.display = "none";
        return;
      }
      el.empty.style.display = "none";
      el.work.style.display = "";
      if (parsed.noExif) {
        el.rows.innerHTML =
          '<tr><td colspan="3" class="faint">No EXIF block in this file.</td></tr>';
        el.out.textContent = "no exif";
        el.tagCount.textContent = "0";
        return;
      }
      el.out.textContent = parsed.rows.length + " tags";
      el.tagCount.textContent = String(parsed.rows.length);
      el.endian.textContent = state.endian || "—";
      el.rows.innerHTML = parsed.rows
        .map(function (r) {
          return (
            "<tr><td>" +
            TK.esc(r.label) +
            "</td><td>" +
            TK.esc(r.value) +
            '</td><td class="faint">' +
            TK.esc(r.source) +
            "</td></tr>"
          );
        })
        .join("");
      el.gpsNote.innerHTML = parsed.gps
        ? '<div class="callout" data-tone="warn" style="margin-top:12px"><b>This file carries a GPS position.</b> ' +
          TK.esc(parsed.gps.lat.toFixed(6)) +
          ", " +
          TK.esc(parsed.gps.lon.toFixed(6)) +
          ". Strip it before you publish the picture.</div>"
        : "";
      el.others.innerHTML = parsed.others
        .map(function (r) {
          return (
            "<tr><td>" +
            TK.esc(r.tag) +
            "</td><td>" +
            TK.esc(r.name) +
            "</td><td>" +
            TK.esc(r.type) +
            "</td><td>" +
            TK.esc(r.value) +
            "</td></tr>"
          );
        })
        .join("");
    }

    function takeFile(file) {
      if (!file) return;
      TK.readFile(file).then(
        function (bytes) {
          state.file = file;
          state.bytes = bytes;
          el.src.textContent = file.name;
          el.size.textContent = TK.bytes(file.size);
          var parsed = parse(bytes);
          state.parsed = parsed;
          state.endian = parsed.little === undefined ? "—" : parsed.little ? "little" : "big";
          el.segCount.textContent = String(parsed.segments.length);
          el.segments.innerHTML = parsed.segments
            .map(function (s) {
              return (
                "<tr><td>0x" +
                ("0" + s.marker.toString(16)).slice(-2) +
                "</td><td" +
                (s.exif ? ' class="sig"' : "") +
                ">" +
                TK.esc(s.name) +
                '</td><td class="num">' +
                s.size.toLocaleString("en-US") +
                "</td></tr>"
              );
            })
            .join("");
          paint();
          doStrip();
        },
        function (err) {
          reset();
          el.src.textContent = "failed";
          el.empty.className = "callout";
          el.empty.textContent = err && err.message ? err.message : "That file could not be read.";
        }
      );
    }

    el.file.addEventListener("change", function () {
      takeFile(el.file.files && el.file.files[0]);
    });
    ["dragenter", "dragover"].forEach(function (ev) {
      el.drop.addEventListener(ev, function (e) {
        e.preventDefault();
        el.drop.setAttribute("data-over", "true");
      });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      el.drop.addEventListener(ev, function (e) {
        e.preventDefault();
        el.drop.removeAttribute("data-over");
      });
    });
    el.drop.addEventListener("drop", function (e) {
      var dt = e.dataTransfer;
      if (dt && dt.files && dt.files[0]) takeFile(dt.files[0]);
    });

    el.allApp1.addEventListener("change", doStrip);

    el.clear.addEventListener("click", reset);

    el.download.addEventListener("click", function () {
      if (!state.stripped || !state.file) {
        TK.toast("Nothing to download yet");
        return;
      }
      var blob = new Blob([state.stripped.bytes], { type: "image/jpeg" });
      TK.download(baseName(state.file.name) + "-stripped.jpg", blob, "image/jpeg");
    });
  }

  render.about =
    "<p><b>What it does.</b> EXIF lives inside a JPEG as an APP1 segment whose " +
    "payload starts with <code>Exif\\0\\0</code> and is followed by a TIFF header. " +
    "This page walks the marker segments itself, finds that block, reads the byte " +
    "order mark to tell little endian from big endian, then walks IFD0, the Exif " +
    "IFD and the GPS IFD. Each entry is read according to its TIFF type: ASCII, " +
    "SHORT, LONG, RATIONAL and the rest.</p>" +
    "<p><b>Stripping.</b> The stripped file is rebuilt from the bytes themselves: " +
    "the SOI marker, then every segment except the metadata block, then the EOI. " +
    "The picture data is never re-encoded, so there is no quality loss. Only the " +
    "Exif APP1 is removed by default; tick the box to drop XMP and IPTC as well. " +
    "Metadata can also sit outside EXIF, in the filename or in the IPTC block of " +
    "an APP13 segment, and neither is touched here.</p>" +
    "<p><b>Privacy.</b> The file is read with the FileReader API and parsed in this " +
    "tab. Nothing is uploaded.</p>";

  TK.mount("exif", render);
})();
