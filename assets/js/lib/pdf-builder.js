/* ==========================================================================
   DevstackIO Tools — minimal PDF writer (global: TPDF)
   Builds a PDF 1.4 document from JPEG images, one image per page.
   Binary-safe: streams are kept as Uint8Array bytes, every /Length and
   every cross-reference offset is measured in bytes, and no binary data
   is ever decoded through a text encoding. Plain script, no modules, so
   tool pages work from file:// too.

   References
   - PDF 1.4 / ISO 32000-1:
       * 7.3.8 Stream objects: dictionary, `stream`, exact /Length bytes,
         optional EOL, `endstream`.
       * 7.3.9 Indirect objects: `n 0 obj ... endobj`, exactly one endobj.
       * 7.5.2 File header: `%PDF-1.4` plus a binary comment line.
       * 7.5.4 Cross-reference table: 20-byte entries, offsets from the
         start of the file, trailer /Size and /Root.
       * 7.7.3.3 Page tree: every Page's /Parent points at its Pages node.
   ========================================================================== */

(function () {
  "use strict";

  var PAGE_SIZES = {
    a4: { w: 595.28, h: 841.89 },   /* A4 in points (1/72 inch) */
    letter: { w: 612, h: 792 },     /* US Letter in points */
    auto: { w: 0, h: 0 }            /* fit to image */
  };

  var MARGINS = {
    none: 0,
    small: 36,   /* 0.5 inch */
    medium: 72,  /* 1 inch */
    large: 108   /* 1.5 inch */
  };

  /* ASCII bytes only: PDF syntax strings are never UTF-8 encoded. */
  function asciiBytes(str) {
    var out = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
    return out;
  }

  function concatChunks(chunks) {
    var length = 0;
    for (var i = 0; i < chunks.length; i++) length += chunks[i].length;
    var out = new Uint8Array(length);
    var at = 0;
    for (var j = 0; j < chunks.length; j++) {
      out.set(chunks[j], at);
      at += chunks[j].length;
    }
    return out;
  }

  /* PDF numbers have no exponent notation; keep three decimals and -0 -> 0. */
  function num(value) {
    var rounded = Math.round(value * 1000) / 1000;
    if (rounded === 0) rounded = 0;
    return String(rounded);
  }

  function escapePdfString(s) {
    return "(" + String(s).replace(/[\\\n\r\t()]/g, function (c) {
      return "\\" + { "\\": "\\", "\n": "n", "\r": "r", "\t": "t", "(": "(", ")": ")" }[c];
    }) + ")";
  }

  /* images: [{ width, height, name, jpegBytes }]
     options: { pageSize: a4|letter|auto, orientation: portrait|landscape,
                margin: none|small|medium|large }
     Returns the complete PDF file as a Uint8Array. */
  function build(images, options) {
    if (!images || images.length === 0) throw new Error("No images to convert.");
    options = options || {};
    var pageSizeKey = options.pageSize || "a4";
    var orientation = options.orientation || "portrait";
    var marginKey = options.margin || "none";
    var pageSize = PAGE_SIZES[pageSizeKey] || PAGE_SIZES.a4;
    var margin = MARGINS[marginKey];
    if (margin === undefined) margin = 0;
    var portrait = orientation !== "landscape";

    images.forEach(function (image, i) {
      if (!image || !(image.width > 0) || !(image.height > 0)) {
        throw new Error("Image " + (i + 1) + " has no dimensions.");
      }
      if (!image.jpegBytes || image.jpegBytes.length === 0) {
        throw new Error("Image " + (i + 1) + " has no JPEG data.");
      }
    });

    /* Object numbers are reserved first and filled afterwards, so no
       reference is ever computed from a guessed object layout. */
    var bodies = []; /* 1-based object number -> array of byte chunks */
    function reserve() {
      bodies.push(null);
      return bodies.length;
    }
    function define(objNum, chunks) {
      bodies[objNum - 1] = chunks;
    }

    var imageNums = images.map(function () { return reserve(); });
    var contentNums = images.map(function () { return reserve(); });
    var pageNums = images.map(function () { return reserve(); });
    var pagesNum = reserve();
    var fontNum = reserve();
    var catalogNum = reserve();

    /* Image XObjects. */
    images.forEach(function (image, i) {
      var jpeg = image.jpegBytes;
      var dict =
        "<< /Type /XObject\n" +
        "/Subtype /Image\n" +
        "/Width " + image.width + "\n" +
        "/Height " + image.height + "\n" +
        "/ColorSpace /DeviceRGB\n" +
        "/BitsPerComponent 8\n" +
        "/Filter /DCTDecode\n" +
        "/Length " + jpeg.length + " >>\n";
      define(imageNums[i], [
        asciiBytes(dict + "stream\n"),
        jpeg,
        asciiBytes("\nendstream")
      ]);
    });

    /* Content streams and Page objects. */
    images.forEach(function (image, i) {
      var imgW = image.width;
      var imgH = image.height;

      var pw, ph;
      if (pageSizeKey === "auto") {
        pw = imgW;
        ph = imgH;
      } else {
        pw = pageSize.w;
        ph = pageSize.h;
        if (!portrait) { var swap = pw; pw = ph; ph = swap; }
      }

      var usableW = pw - 2 * margin;
      var usableH = ph - 2 * margin;
      var scale = usableW > 0 && usableH > 0
        ? Math.min(usableW / imgW, usableH / imgH, 1)
        : 0;
      var dispW = imgW * scale;
      var dispH = imgH * scale;
      var dx = margin + (usableW - dispW) / 2;
      var dy = ph - margin - dispH; /* PDF y is from bottom */

      var content =
        "BT\n" +
        "/F1 12 Tf\n" +
        "1 0 0 1 " + num(dx) + " " + num(dy) + " Tm\n" +
        "[" + escapePdfString(image.name) + "] TJ\n" +
        "ET\n" +
        "q\n" +
        num(dispW) + " 0 0 " + num(dispH) + " " + num(dx) + " " + num(dy) + " cm\n" +
        "/Im" + (i + 1) + " Do\n" +
        "Q\n";
      var contentBytes = asciiBytes(content);

      define(contentNums[i], [
        asciiBytes("<< /Length " + contentBytes.length + " >>\nstream\n"),
        contentBytes,
        asciiBytes("\nendstream")
      ]);

      define(pageNums[i], [asciiBytes(
        "<< /Type /Page\n" +
        "/Parent " + pagesNum + " 0 R\n" +
        "/MediaBox [0 0 " + num(pw) + " " + num(ph) + "]\n" +
        "/Resources << /ProcSet [/PDF /Text /ImageB /ImageC /ImageI]\n" +
        "/XObject << /Im" + (i + 1) + " " + imageNums[i] + " 0 R >>\n" +
        "/Font << /F1 " + fontNum + " 0 R >> >>\n" +
        "/Contents " + contentNums[i] + " 0 R >>"
      )]);
    });

    define(pagesNum, [asciiBytes(
      "<< /Type /Pages\n" +
      "/Kids [" + pageNums.map(function (n) { return n + " 0 R"; }).join(" ") + "]\n" +
      "/Count " + pageNums.length + " >>"
    )]);

    define(fontNum, [asciiBytes(
      "<< /Type /Font\n" +
      "/Subtype /Type1\n" +
      "/BaseFont /Helvetica >>"
    )]);

    define(catalogNum, [asciiBytes(
      "<< /Type /Catalog\n" +
      "/Pages " + pagesNum + " 0 R >>"
    )]);

    /* Assemble the file, measuring offsets in bytes. */
    var chunks = [];
    var cursor = 0;
    function push(bytes) {
      chunks.push(bytes);
      cursor += bytes.length;
    }

    push(asciiBytes("%PDF-1.4\n"));
    push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); /* binary marker comment */

    var offsets = [];
    bodies.forEach(function (parts, index) {
      if (!parts) throw new Error("PDF object " + (index + 1) + " was not defined.");
      var objChunks = [asciiBytes((index + 1) + " 0 obj\n")];
      for (var p = 0; p < parts.length; p++) objChunks.push(parts[p]);
      objChunks.push(asciiBytes("\nendobj\n"));
      offsets.push(cursor);
      push(concatChunks(objChunks));
    });

    var xrefOffset = cursor;
    var xref = "xref\n0 " + (bodies.length + 1) + "\n0000000000 65535 f \n";
    offsets.forEach(function (off) {
      xref += ("0000000000" + off).slice(-10) + " 00000 n \n";
    });
    push(asciiBytes(xref));

    push(asciiBytes(
      "trailer\n" +
      "<< /Size " + (bodies.length + 1) + "\n" +
      "/Root " + catalogNum + " 0 R >>\n" +
      "startxref\n" + xrefOffset + "\n" +
      "%%EOF\n"
    ));

    return concatChunks(chunks);
  }

  window.TPDF = {
    PAGE_SIZES: PAGE_SIZES,
    MARGINS: MARGINS,
    build: build
  };
})();
