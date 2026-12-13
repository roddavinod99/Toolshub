/* ==========================================================================
   Devstackio Tools — Barcode Generator
   A thin, validated front end to JsBarcode 3.12.3 (MIT). The library draws
   the bars; this file owns the format rules, check digits and error messages
   so an invalid value is explained instead of silently rejected.
   ========================================================================== */

(function () {
  "use strict";

  var FORMATS = {
    CODE128: {
      label: "Code 128",
      hint: "Any printable ASCII character. The library picks the A, B or C subset.",
      sample: "Devstackio Tools-2026"
    },
    CODE39: {
      label: "Code 39",
      hint: "Digits, A to Z, space and - . $ / + %. Lowercase is converted to uppercase.",
      sample: "HELLO-123"
    },
    EAN13: {
      label: "EAN-13",
      hint: "12 digits, or 13 with the check digit. A 12 digit value gets its check digit added.",
      sample: "4006381333931"
    },
    EAN8: {
      label: "EAN-8",
      hint: "7 digits, or 8 with the check digit. A 7 digit value gets its check digit added.",
      sample: "96385074"
    },
    UPC: {
      label: "UPC-A",
      hint: "11 digits, or 12 with the check digit. A 11 digit value gets its check digit added.",
      sample: "123456789012"
    },
    ITF14: {
      label: "ITF-14",
      hint: "13 digits, or 14 with the check digit. Used on cartons and outer cases.",
      sample: "10012345000017"
    },
    MSI: {
      label: "MSI",
      hint: "Digits only. MSI is a numeric symbology used on shelf labels.",
      sample: "1234567"
    },
    pharmacode: {
      label: "Pharmacode",
      hint: "A whole number from 3 to 131070, used on pharmaceutical packaging.",
      sample: "1234"
    },
    qrcode: {
      label: "QR Code",
      hint: "2D matrix code for URLs, text, contact info. Supports alphanumeric, binary, kanji.",
      sample: "https://devstackio.com"
    },
    datamatrix: {
      label: "Data Matrix",
      hint: "Compact 2D matrix code for small items. Supports alphanumeric and binary data.",
      sample: "DM123456789"
    },
    pdf417: {
      label: "PDF417",
      hint: "Stacked linear 2D barcode for IDs, transport, inventory. High data capacity.",
      sample: "PDF417-EXAMPLE-2026"
    },
    aztec: {
      label: "Aztec Code",
      hint: "Compact 2D code for tickets, boarding passes. No quiet zone required.",
      sample: "AZTEC-2026-TICKET"
    },
    codabar: {
      label: "Codabar",
      hint: "Library, blood bank, photo lab use. Digits, A-D, $ + - . / :. Start/stop: A B C D.",
      sample: "A123456789B"
    },
    code93: {
      label: "Code 93",
      hint: "Enhanced Code 39 with full ASCII. Digits, A-Z, space, $ % + - . /.",
      sample: "CODE93-TEST"
    },
    rss14: {
      label: "RSS-14 (GS1 DataBar)",
      hint: "GS1 DataBar for fresh produce, coupons. 14 digits with check digit.",
      sample: "01234567890128"
    },
    telepen: {
      label: "Telepen",
      hint: "Library, university use. Full ASCII via two-character encoding. Numeric compression.",
      sample: "TELEPEN123"
    }
  };

  function checkDigit(digits) {
    var sum = 0;
    var weight = 3;
    for (var i = digits.length - 1; i >= 0; i--) {
      sum += Number(digits.charAt(i)) * weight;
      weight = weight === 3 ? 1 : 3;
    }
    return (10 - (sum % 10)) % 10;
  }

  function validateGtin(raw, dataLen, name) {
    var v = raw.trim();
    if (!/^\d+$/.test(v)) {
      return { error: name + " accepts digits only." };
    }
    if (v.length !== dataLen && v.length !== dataLen + 1) {
      return {
        error: name + " needs " + dataLen + " digits, or " + (dataLen + 1) +
          " with the check digit. You entered " + v.length + "."
      };
    }
    if (v.length === dataLen) {
      var added = checkDigit(v);
      return {
        value: v + added,
        note: "Check digit " + added + " will be added, giving " + v + added + "."
      };
    }
    var expected = checkDigit(v.slice(0, dataLen));
    if (Number(v.charAt(dataLen)) !== expected) {
      return {
        error: "The check digit is " + v.charAt(dataLen) + ", but " +
          name + " expects " + expected + ". Use " + v.slice(0, dataLen) + expected + "."
      };
    }
    return { value: v, note: "The check digit is correct." };
  }

  function validate(format, raw) {
    var v = raw.trim();
    if (!v) return { error: "Enter a value to encode." };

    if (format === "EAN13") return validateGtin(v, 12, "EAN-13");
    if (format === "EAN8") return validateGtin(v, 7, "EAN-8");
    if (format === "UPC") return validateGtin(v, 11, "UPC-A");
    if (format === "ITF14") return validateGtin(v, 13, "ITF-14");

    if (format === "CODE39") {
      var upper = v.toUpperCase();
      if (!/^[0-9A-Z\-. $/+%]+$/.test(upper)) {
        return { error: "Code 39 accepts digits, A to Z, space and - . $ / + % only." };
      }
      return {
        value: upper,
        note: upper === v ? "" : "Lowercase was converted to uppercase for Code 39."
      };
    }

    if (format === "CODE128") {
      if (!/^[\x20-\x7e]+$/.test(v)) {
        return { error: "Code 128 accepts printable ASCII characters only." };
      }
      if (v.length > 120) {
        return { error: "Keep Code 128 values to 120 characters or fewer." };
      }
      return { value: v, note: "" };
    }

    if (format === "MSI") {
      if (!/^\d+$/.test(v)) return { error: "MSI accepts digits only." };
      if (v.length > 30) return { error: "Keep MSI values to 30 digits or fewer." };
      return { value: v, note: "" };
    }

    if (format === "pharmacode") {
      if (!/^\d+$/.test(v)) return { error: "Pharmacode accepts a whole number only." };
      var n = Number(v);
      if (n < 3 || n > 131070) {
        return { error: "Pharmacode runs from 3 to 131070. " + v + " is outside that range." };
      }
      return { value: String(n), note: "" };
    }

    // QR Code - accepts any text, URL, etc.
    if (format === "qrcode") {
      if (v.length > 2953) {
        return { error: "QR Code capacity exceeded. Maximum 2953 alphanumeric characters." };
      }
      return { value: v, note: "" };
    }

    // Data Matrix - accepts alphanumeric and binary
    if (format === "datamatrix") {
      if (v.length > 2335) {
        return { error: "Data Matrix capacity exceeded. Maximum 2335 alphanumeric characters." };
      }
      return { value: v, note: "" };
    }

    // PDF417 - high capacity stacked barcode
    if (format === "pdf417") {
      if (v.length > 1850) {
        return { error: "PDF417 capacity exceeded. Maximum 1850 text characters." };
      }
      return { value: v, note: "" };
    }

    // Aztec Code - compact 2D
    if (format === "aztec") {
      if (v.length > 3067) {
        return { error: "Aztec Code capacity exceeded. Maximum 3067 alphanumeric characters." };
      }
      return { value: v, note: "" };
    }

    // Codabar - digits, A-D, $ + - . / :
    if (format === "codabar") {
      var upperCodabar = v.toUpperCase();
      if (!/^[0-9A-D\$\+\-\.\/\:]+$/.test(upperCodabar)) {
        return { error: "Codabar accepts digits, A-D, $ + - . / : only." };
      }
      // Check start/stop characters
      if (upperCodabar.length < 2) {
        return { error: "Codabar needs at least start and stop characters (A, B, C, or D)." };
      }
      var startChar = upperCodabar.charAt(0);
      var stopChar = upperCodabar.charAt(upperCodabar.length - 1);
      if (!/^[ABCD]$/.test(startChar) || !/^[ABCD]$/.test(stopChar)) {
        return { error: "Codabar must start and end with A, B, C, or D." };
      }
      return {
        value: upperCodabar,
        note: upperCodabar === v ? "" : "Lowercase was converted to uppercase for Codabar."
      };
    }

    // Code 93 - enhanced Code 39 with full ASCII
    if (format === "code93") {
      if (!/^[\x20-\x7e]+$/.test(v)) {
        return { error: "Code 93 accepts printable ASCII characters only." };
      }
      if (v.length > 80) {
        return { error: "Keep Code 93 values to 80 characters or fewer." };
      }
      return { value: v, note: "" };
    }

    // RSS-14 (GS1 DataBar) - 14 digits with check digit
    if (format === "rss14") {
      var vRss = v.trim();
      if (!/^\d+$/.test(vRss)) {
        return { error: "RSS-14 accepts digits only." };
      }
      if (vRss.length !== 13 && vRss.length !== 14) {
        return {
          error: "RSS-14 needs 13 digits, or 14 with the check digit. You entered " + vRss.length + "."
        };
      }
      if (vRss.length === 13) {
        var addedRss = checkDigit(vRss);
        return {
          value: vRss + addedRss,
          note: "Check digit " + addedRss + " will be added, giving " + vRss + addedRss + "."
        };
      }
      var expectedRss = checkDigit(vRss.slice(0, 13));
      if (Number(vRss.charAt(13)) !== expectedRss) {
        return {
          error: "The check digit is " + vRss.charAt(13) + ", but RSS-14 expects " + expectedRss + ". Use " + vRss.slice(0, 13) + expectedRss + "."
        };
      }
      return { value: vRss, note: "The check digit is correct." };
    }

    // Telepen - full ASCII via two-character encoding
    if (format === "telepen") {
      if (!/^[\x20-\x7e]+$/.test(v)) {
        return { error: "Telepen accepts printable ASCII characters only." };
      }
      if (v.length > 60) {
        return { error: "Keep Telepen values to 60 characters or fewer." };
      }
      return { value: v, note: "" };
    }

    return { error: "That format is not supported." };
  }

  function render(root) {
    var options = Object.keys(FORMATS).map(function (id) {
      return '<option value="' + id + '"' + (id === "EAN13" ? " selected" : "") + ">" +
        FORMATS[id].label + "</option>";
    }).join("");

    var samples = ["EAN13", "CODE128", "CODE39", "UPC", "ITF14", "pharmacode", "qrcode", "datamatrix", "pdf417", "aztec", "codabar", "code93", "rss14", "telepen"].map(function (id) {
      return '<button class="chip" type="button" data-barcode-sample="' + id + '">' +
        FORMATS[id].label + "</button>";
    }).join("");

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Barcode</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="barcode-format"><span>format</span></label>' +
      '<select class="sel" id="barcode-format">' + options + "</select>" +
      '<p class="hint" id="barcode-format-hint">' + FORMATS.EAN13.hint + "</p>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="barcode-value"><span>value</span></label>' +
      '<input class="inp" id="barcode-value" type="text" spellcheck="false" autocomplete="off" value="4006381333931">' +
      "</div>" +

      '<div class="samples">' + samples + "</div>" +

      '<div class="grid2" style="margin-top:14px">' +
      '<div class="field">' +
      '<label class="lbl" for="barcode-width"><span>bar width</span><b id="barcode-width-v">2 px</b></label>' +
      '<input class="rng" id="barcode-width" type="range" min="1" max="4" step="1" value="2">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="barcode-height"><span>height</span><b id="barcode-height-v">90 px</b></label>' +
      '<input class="rng" id="barcode-height" type="range" min="40" max="160" step="5" value="90">' +
      "</div>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="barcode-margin"><span>margin</span><b id="barcode-margin-v">10 px</b></label>' +
      '<input class="rng" id="barcode-margin" type="range" min="0" max="24" step="1" value="10">' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="barcode-font"><span>caption size</span><b id="barcode-font-v">18 px</b></label>' +
      '<input class="rng" id="barcode-font" type="range" min="10" max="30" step="1" value="18">' +
      "</div>" +

      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="barcode-display" checked> show the value under the bars</label>' +
      "</div>" +

      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="barcode-fg"><span>bars</span><b id="barcode-fg-v">#111111</b></label>' +
      '<input class="inp" id="barcode-fg" type="color" value="#111111">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="barcode-bg"><span>background</span><b id="barcode-bg-v">#ffffff</b></label>' +
      '<input class="inp" id="barcode-bg" type="color" value="#ffffff">' +
      "</div>" +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b><span id="barcode-kind" class="dat">EAN-13</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" data-tone="bad" id="barcode-error" hidden><span id="barcode-error-text"></span></div>' +
      '<div style="display:grid;place-items:center;padding:12px;border:var(--hairline);border-radius:var(--radius);background:#ffffff;overflow:auto">' +
      '<svg id="barcode-svg" role="img" aria-label="Barcode preview"></svg>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="barcode-stat-format">—</b><span>format</span></div>' +
      '<div class="stat"><b id="barcode-stat-chars">—</b><span>characters</span></div>' +
      '<div class="stat"><b id="barcode-stat-bars">—</b><span>bars</span></div>' +
      '<div class="stat"><b id="barcode-stat-size">—</b><span>size</span></div>' +
      "</div>" +
      '<div class="note" id="barcode-note">EAN, UPC and ITF-14 carry a check digit. The tool checks it when you supply one and adds it when you leave it off.</div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="barcode-copy-svg">copy SVG</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="barcode-download-svg">download SVG</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="barcode-download-png">download PNG</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      format: root.querySelector("#barcode-format"),
      hint: root.querySelector("#barcode-format-hint"),
      value: root.querySelector("#barcode-value"),
      width: root.querySelector("#barcode-width"),
      widthV: root.querySelector("#barcode-width-v"),
      height: root.querySelector("#barcode-height"),
      heightV: root.querySelector("#barcode-height-v"),
      margin: root.querySelector("#barcode-margin"),
      marginV: root.querySelector("#barcode-margin-v"),
      font: root.querySelector("#barcode-font"),
      fontV: root.querySelector("#barcode-font-v"),
      display: root.querySelector("#barcode-display"),
      fg: root.querySelector("#barcode-fg"),
      fgV: root.querySelector("#barcode-fg-v"),
      bg: root.querySelector("#barcode-bg"),
      bgV: root.querySelector("#barcode-bg-v"),
      svg: root.querySelector("#barcode-svg"),
      kind: root.querySelector("#barcode-kind"),
      error: root.querySelector("#barcode-error"),
      errorText: root.querySelector("#barcode-error-text"),
      statFormat: root.querySelector("#barcode-stat-format"),
      statChars: root.querySelector("#barcode-stat-chars"),
      statBars: root.querySelector("#barcode-stat-bars"),
      statSize: root.querySelector("#barcode-stat-size"),
      note: root.querySelector("#barcode-note"),
      copySvg: root.querySelector("#barcode-copy-svg"),
      downloadSvg: root.querySelector("#barcode-download-svg"),
      downloadPng: root.querySelector("#barcode-download-png")
    };

    var state = { ok: false, svg: "", name: "barcode.svg" };

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
      el.svg.innerHTML = "";
      el.svg.removeAttribute("width");
      el.svg.removeAttribute("height");
      el.svg.removeAttribute("viewBox");
      el.kind.textContent = "-";
      el.statFormat.textContent = "—";
      el.statChars.textContent = "—";
      el.statBars.textContent = "—";
      el.statSize.textContent = "—";
      state.ok = false;
      state.svg = "";
    }

    function paint() {
      var format = el.format.value;
      var meta = FORMATS[format];
      var width = parseInt(el.width.value, 10) || 2;
      var height = parseInt(el.height.value, 10) || 90;
      var margin = parseInt(el.margin.value, 10) || 0;
      var fontSize = parseInt(el.font.value, 10) || 18;
      var display = el.display.checked;
      var fg = el.fg.value;
      var bg = el.bg.value;

      el.hint.textContent = meta.hint;
      el.widthV.textContent = width + " px";
      el.heightV.textContent = height + " px";
      el.marginV.textContent = margin + " px";
      el.fontV.textContent = fontSize + " px";
      el.fgV.textContent = fg;
      el.bgV.textContent = bg;
      el.kind.textContent = meta.label;

      var checked = validate(format, el.value.value);
      if (checked.error) return showError(checked.error);

      el.svg.innerHTML = "";
      try {
        JsBarcode(el.svg, checked.value, {
          format: format,
          width: width,
          height: height,
          margin: margin,
          displayValue: display,
          fontSize: fontSize,
          lineColor: fg,
          background: bg
        });
      } catch (e) {
        return showError("This value cannot be encoded as " + meta.label + ". Check the format hint.");
      }

      var rects = el.svg.querySelectorAll("rect").length;
      var w = Math.round(parseFloat(el.svg.getAttribute("width")) || 0);
      var h = Math.round(parseFloat(el.svg.getAttribute("height")) || 0);

      state.ok = true;
      state.svg = new XMLSerializer().serializeToString(el.svg);
      state.name = "barcode-" + format.toLowerCase() + ".svg";

      el.error.hidden = true;
      el.statFormat.textContent = meta.label;
      el.statChars.textContent = String(checked.value.length);
      el.statBars.textContent = String(Math.max(0, rects - 1));
      el.statSize.textContent = w + " × " + h;
      el.note.textContent = checked.note ||
        "The bars are drawn as an SVG, so the same file stays sharp at any print size.";
    }

    var update = TK.debounce(paint, 80);

    el.format.addEventListener("change", paint);
    el.value.addEventListener("input", update);
    el.width.addEventListener("input", paint);
    el.height.addEventListener("input", paint);
    el.margin.addEventListener("input", paint);
    el.font.addEventListener("input", paint);
    el.display.addEventListener("change", paint);
    el.fg.addEventListener("input", paint);
    el.bg.addEventListener("input", paint);

    TK.$$("[data-barcode-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-barcode-sample");
        el.format.value = id;
        el.value.value = FORMATS[id].sample;
        paint();
      });
    });

    el.copySvg.addEventListener("click", function () {
      if (!state.ok) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copySvg, state.svg);
    });

    el.downloadSvg.addEventListener("click", function () {
      if (!state.ok) return TK.toast("Nothing to download yet");
      TK.download(state.name, state.svg, "image/svg+xml");
      TK.toast("SVG downloaded");
    });

    el.downloadPng.addEventListener("click", function () {
      if (!state.ok) return TK.toast("Nothing to download yet");
      var text = new XMLSerializer().serializeToString(el.svg);
      var w = Math.round(parseFloat(el.svg.getAttribute("width")) || 0);
      var h = Math.round(parseFloat(el.svg.getAttribute("height")) || 0);
      if (!w || !h) return TK.toast("The barcode has no size yet");
      var url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text);
      var img = new Image();
      img.onload = function () {
        var scale = 2;
        var canvas = document.createElement("canvas");
        canvas.width = w * scale;
        canvas.height = h * scale;
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function (blob) {
          if (!blob) return TK.toast("The browser refused to export the image");
          TK.download("barcode.png", blob, "image/png");
          TK.toast("PNG downloaded");
        }, "image/png");
      };
      img.onerror = function () {
        TK.toast("The browser could not rasterise the barcode");
      };
      img.src = url;
    });

    paint();
  }

  render.about =
    "<p><b>What the formats are.</b> Code 128 packs the full printable ASCII " +
    "set into three subsets and picks between them automatically. Code 39 is " +
    "an older, wider symbology with a fixed character set. EAN-13, EAN-8 and " +
    "UPC-A are retail numbers whose last digit is a check digit; ITF-14 is the " +
    "same idea for cartons. MSI is a numeric shelf-label format, and Pharmacode " +
    "is a small numeric code used on medicine packaging.</p>" +
    "<p><b>2D Matrix Codes.</b> QR Code stores URLs, text, and contact info " +
    "with error correction. Data Matrix is compact for small items. PDF417 is " +
    "a stacked linear 2D code with high capacity for IDs and transport. Aztec " +
    "Code is compact with no quiet zone, used for tickets and boarding passes.</p>" +
    "<p><b>Specialized Linear Codes.</b> Codabar uses digits and A-D with " +
    "start/stop characters for libraries and blood banks. Code 93 extends " +
    "Code 39 with full ASCII support. RSS-14 (GS1 DataBar) is a 14-digit " +
    "format for fresh produce and coupons with a check digit. Telepen encodes " +
    "full ASCII via two-character pairs for library and university use.</p>" +
    "<p><b>Check digits.</b> For EAN, UPC, ITF-14 and RSS-14 the tool computes " +
    "the check digit from the data digits, using alternating weights of 3 and 1 " +
    "from the right. If you supply a full number with a wrong check digit it " +
    "says what the correct one is. If you supply only the data digits it " +
    "shows the digit that will be added. JsBarcode 3.12.3 (MIT) draws the " +
    "bars; the validation and the check digit maths are this page's own.</p>" +
    "<p><b>Printing.</b> Keep the background light and the bars dark, and " +
    "leave the quiet zone alone. A barcode that is scaled below its module " +
    "width can stop scanning. The SVG download stays sharp at any size; the " +
    "PNG is rasterised at twice the preview size.</p>" +
    "<p><b>Privacy.</b> Everything is generated in this tab. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("barcode", render);
})();
