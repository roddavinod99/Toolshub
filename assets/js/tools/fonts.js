/* ==========================================================================
   Devstackio Tools — Font and glyph tester
   See the same string in every font the machine has, and check which of a
   chosen set of characters each one can actually draw.
   ========================================================================== */

(function () {
  "use strict";

  var GENERIC = [
    "serif",
    "sans-serif",
    "monospace",
    "cursive",
    "fantasy",
    "system-ui",
    "ui-serif",
    "ui-sans-serif",
    "ui-monospace",
    "ui-rounded",
    "math",
    "emoji",
    "fangsong"
  ];

  var FAMILIES = [
    "Times New Roman", "Times", "Georgia", "Garamond", "Palatino Linotype",
    "Book Antiqua", "Bookman Old Style", "Cambria", "Constantia", "Bodoni MT",
    "Didot", "Baskerville", "Rockwell", "Century Schoolbook", "Sitka Text",
    "Charter", "Hoefler Text", "Playfair Display", "Merriweather", "Lora",
    "EB Garamond", "Libre Baskerville", "Source Serif Pro", "Noto Serif",
    "DejaVu Serif", "Liberation Serif", "Nimbus Roman",
    "Arial", "Helvetica", "Helvetica Neue", "Verdana", "Tahoma", "Trebuchet MS",
    "Segoe UI", "Calibri", "Candara", "Corbel", "Franklin Gothic Medium",
    "Futura", "Gill Sans", "Optima", "Century Gothic", "Impact", "Arial Black",
    "Roboto", "Open Sans", "Lato", "Montserrat", "Source Sans Pro", "Ubuntu",
    "Fira Sans", "IBM Plex Sans", "Inter", "Noto Sans", "DejaVu Sans",
    "Liberation Sans", "Nimbus Sans", "Avenir", "Avenir Next", "Poppins",
    "Montserrat Alternates", "Segoe UI Variable Display",
    "Courier New", "Courier", "Consolas", "Menlo", "Monaco", "Lucida Console",
    "Lucida Sans Typewriter", "Cascadia Mono", "Cascadia Code",
    "DejaVu Sans Mono", "Noto Sans Mono", "Source Code Pro", "Fira Code",
    "IBM Plex Mono", "JetBrains Mono", "Liberation Mono", "Nimbus Mono PS",
    "Terminal", "Fixedsys",
    "Segoe UI Emoji", "Segoe UI Symbol", "Symbol", "Wingdings", "Webdings",
    "Apple Color Emoji", "Noto Color Emoji", "Noto Sans Symbols"
  ];

  var CHARSETS = [
    {
      id: "latin",
      label: "Basic Latin (letters and digits)",
      chars: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    },
    {
      id: "accents",
      label: "Latin accents",
      chars: "àáâäãåæçèéêëîïñòóôöõøùúûüýÿ"
    },
    {
      id: "greek",
      label: "Greek",
      chars: "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθικλμνξοπρςστυφχψω"
    },
    {
      id: "cyrillic",
      label: "Cyrillic",
      chars: "АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюя"
    },
    {
      id: "math",
      label: "Maths and operators",
      chars: "±×÷≈≠≤≥√∑∏π∞∫∂∈∉⊂⊃∪∩∅∝∞"
    },
    {
      id: "currency",
      label: "Currency",
      chars: "$€£¥₹₽₩¢₿₺₴₦"
    },
    {
      id: "box",
      label: "Box drawing",
      chars: "─│┌┐└┘├┤┬┴┼╭╮╯╰═║╔╗╚╝"
    },
    {
      id: "arrows",
      label: "Arrows",
      chars: "→←↑↓↔⇒⇐⇑⇓↩↪⟶⟵⟷"
    },
    {
      id: "emoji",
      label: "Emoji",
      chars: "😀🎉🚀❤️🔥✅⭐🌍☀️"
    },
    {
      id: "cjk",
      label: "CJK",
      chars: "日本語漢字한글中文简体繁體"
    }
  ];

  var DEFAULT_SAMPLE =
    "The quick brown fox jumps over the lazy dog. 0123456789";

  var MISSING_FAMILY = "__tb_no_such_family__";
  var NOTDEF = "\uE000";
  var PROBE = "WMiljm.,1@#";

  var measureCanvas = document.createElement("canvas");
  var mctx = measureCanvas.getContext("2d");

  var inkCanvas = document.createElement("canvas");
  inkCanvas.width = 32;
  inkCanvas.height = 32;
  var ictx = inkCanvas.getContext("2d", { willReadFrequently: true });

  function widthOf(font, text) {
    mctx.font = font;
    return mctx.measureText(text).width;
  }

  /* The pixels a font draws for one character. Two renderings that are
     identical in every alpha value are the same glyph. */
  function inkOf(font, ch) {
    ictx.clearRect(0, 0, 32, 32);
    ictx.font = "32px " + font;
    ictx.textBaseline = "alphabetic";
    ictx.fillStyle = "#ffffff";
    ictx.fillText(ch, 2, 26);
    return ictx.getImageData(0, 0, 32, 32).data;
  }

  function sameInk(fontA, chA, fontB, chB) {
    var a = inkOf(fontA, chA);
    var b = inkOf(fontB, chB);
    for (var i = 3; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  function familyStack(family) {
    /* single quotes keep the value safe inside an HTML style attribute and
       are still valid CSS font shorthand */
    return "'" + family.replace(/'/g, "") + "'";
  }

  function isGeneric(family) {
    return GENERIC.indexOf(family) > -1;
  }

  /* A font is installed when it draws the probe differently from the
     fallback the browser would use on its own. document.fonts.check cannot
     see system fonts, so it is only trusted for fonts loaded as web fonts. */
  function isWebFont(family) {
    var found = false;
    if (!document.fonts || !document.fonts.forEach) return false;
    document.fonts.forEach(function (face) {
      if (face.family === family) found = true;
    });
    return found;
  }

  function isInstalled(family) {
    if (isGeneric(family)) return true;
    var viaCheck =
      document.fonts && document.fonts.check
        ? document.fonts.check('16px "' + family + '"')
        : false;
    var own = widthOf('32px ' + familyStack(family) + ', monospace', PROBE);
    var fallback = widthOf(
      '32px "' + MISSING_FAMILY + '", monospace',
      PROBE
    );
    if (Math.abs(own - fallback) > 0.01) return true;
    if (viaCheck && isWebFont(family)) return true;
    return false;
  }

  /* The system default is whatever the browser draws when no font matches.
     A family that matches it exactly is the default font itself. */
  function isSystemDefault(family) {
    if (isGeneric(family)) return false;
    var own = widthOf('32px ' + familyStack(family), PROBE);
    var def = widthOf('32px "' + MISSING_FAMILY + '"', PROBE);
    return Math.abs(own - def) < 0.01;
  }

  /* A character is missing when the font does not draw it itself. The width
     gives the fast answer, but two fonts can share an advance width by
     accident, so the ambiguous cases are settled by comparing the pixels. */
  function covers(font, ch) {
    var w = widthOf("32px " + font, ch);
    if (!w) return false;

    var def = widthOf('32px "' + MISSING_FAMILY + '"', ch);
    var nd = widthOf("32px " + font, NOTDEF);
    var sameAsDefault = Math.abs(w - def) < 0.01;
    var sameAsNotdef = Math.abs(w - nd) < 0.01;

    if (!sameAsDefault && !sameAsNotdef) return true;
    if (sameAsDefault && sameInk(font, ch, '"' + MISSING_FAMILY + '"', ch)) {
      return false;
    }
    if (sameAsNotdef && sameInk(font, ch, font, NOTDEF)) return false;
    return true;
  }

  function hexOf(ch) {
    var cp = ch.codePointAt ? ch.codePointAt(0) : ch.charCodeAt(0);
    var s = cp.toString(16).toUpperCase();
    while (s.length < 4) s = "0" + s;
    return "U+" + s;
  }

  /* One entry per code point, so an astral character is never split into
     its two surrogate halves. */
  function charsOf(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        out.push(str.substr(i, 2));
        i++;
      } else {
        out.push(str[i]);
      }
    }
    return out;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Sample</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="fnt-clear">reset</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="fnt-in"><span>text</span>' +
      '<b id="fnt-len">0 characters</b></label>' +
      '<textarea class="tinp" id="fnt-in" spellcheck="false" autocomplete="off" ' +
      'placeholder="Type the string to preview"></textarea>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fnt-size"><span>size</span>' +
      '<b id="fnt-size-val">24 px</b></label>' +
      '<input class="rng" id="fnt-size" type="range" min="10" max="72" step="1" value="24">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fnt-style"><span>style</span></label>' +
      '<select class="sel" id="fnt-style">' +
      '<option value="normal">normal</option>' +
      '<option value="italic">italic</option>' +
      '<option value="bold">bold</option>' +
      '<option value="bold italic">bold italic</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fnt-chars"><span>characters to test</span></label>' +
      '<select class="sel" id="fnt-chars">' +
      CHARSETS.map(function (c) {
        return '<option value="' + c.id + '">' + TK.esc(c.label) + "</option>";
      }).join("") +
      "</select>" +
      '<p class="hint">Each font is measured against a family that does not ' +
      "exist, which gives the width the system default would use.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fnt-only"><span>font list</span></label>' +
      '<label class="chk chk--block" for="fnt-only">' +
      '<input type="checkbox" id="fnt-only" checked>' +
      "<span>Only show fonts this machine has</span></label>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fnt-stack"><span>CSS font stack</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="fnt-copy-stack">copy</button></label>' +
      '<input class="inp" id="fnt-stack" type="text" autocomplete="off" ' +
      'spellcheck="false">' +
      '<p class="hint">Built from the fonts found here. Edit it if you want ' +
      "a different order.</p>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Fonts on this machine</b><span id="fnt-found">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="fnt-list"></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#fnt-in"),
      len: root.querySelector("#fnt-len"),
      size: root.querySelector("#fnt-size"),
      sizeVal: root.querySelector("#fnt-size-val"),
      style: root.querySelector("#fnt-style"),
      chars: root.querySelector("#fnt-chars"),
      only: root.querySelector("#fnt-only"),
      stack: root.querySelector("#fnt-stack"),
      list: root.querySelector("#fnt-list"),
      found: root.querySelector("#fnt-found")
    };

    var charset = CHARSETS[0].chars;
    var stackTouched = false;

    el.input.value = DEFAULT_SAMPLE;
    el.stack.value = 'system-ui, "Segoe UI", Arial, sans-serif';

    function charsetFor(id) {
      for (var i = 0; i < CHARSETS.length; i++) {
        if (CHARSETS[i].id === id) return CHARSETS[i].chars;
      }
      return CHARSETS[0].chars;
    }

    function buildStack(installed) {
      var serif = [];
      var sans = [];
      var mono = [];
      installed.forEach(function (f) {
        if (/mono|code|courier|console|terminal/i.test(f)) mono.push(f);
        else if (/serif|georgia|garamond|times|book|roman|baskerville|didot/i.test(f))
          serif.push(f);
        else sans.push(f);
      });
      var pick = function (list, n) {
        return list.slice(0, n).map(function (f) {
          return '"' + f + '"';
        });
      };
      if (sans.length) {
        return pick(sans, 4).concat(["sans-serif"]).join(", ");
      }
      if (serif.length) {
        return pick(serif, 4).concat(["serif"]).join(", ");
      }
      return pick(mono, 4).concat(["monospace"]).join(", ");
    }

    function paint() {
      var text = el.input.value;
      var size = parseInt(el.size.value, 10) || 24;
      var style = el.style.value;
      var only = el.only.checked;

      el.len.textContent =
        text.length + (text.length === 1 ? " character" : " characters");
      el.sizeVal.textContent = size + " px";

      charset = charsetFor(el.chars.value);

      var rows = [];
      var installedCount = 0;

      FAMILIES.forEach(function (family) {
        var installed = isInstalled(family);
        if (installed) installedCount++;
        if (only && !installed) return;

        var isDefault = installed && !isGeneric(family) && isSystemDefault(family);
        var points = charsOf(charset);
        var covered = 0;
        var missing = [];
        if (!isDefault) {
          for (var i = 0; i < points.length; i++) {
            var ch = points[i];
            if (covers(familyStack(family), ch)) covered++;
            else missing.push(ch);
          }
        }

        var badge = isDefault
          ? '<span class="chip chip--dead">system default</span>'
          : installed
            ? '<span class="chip">installed</span>'
            : '<span class="chip chip--dead">not found</span>';

        var coverage = isDefault
          ? ""
          : '<div class="meter" style="margin-top:8px" data-tone="' +
            (missing.length === 0 ? "ok" : covered > points.length / 2 ? "warn" : "bad") +
            '"><i style="width:' +
            Math.round((covered / points.length) * 100) +
            '%"></i></div>' +
            '<p class="hint">' +
            covered +
            " of " +
            points.length +
            " characters come from this font" +
            (missing.length
              ? " · " +
                missing.length +
                " drawn by another font: " +
                missing
                  .map(function (m) {
                    return TK.esc(m) + " (" + hexOf(m) + ")";
                  })
                  .join(", ")
              : "") +
            "</p>";

        rows.push(
          '<div class="out-line" style="display:block;padding:12px 13px">' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
          '<b class="mono" style="color:var(--ink)">' +
          TK.esc(family) +
          "</b>" +
          badge +
          "</div>" +
          '<div style="font-family:' +
          familyStack(family) +
          ";font-size:" +
          size +
          "px;font-style:" +
          style +
          ';line-height:1.35;margin-top:8px;overflow-wrap:anywhere">' +
          TK.esc(text || " ") +
          "</div>" +
          coverage +
          "</div>"
        );
      });

      if (!rows.length) {
        rows.push(
          '<p class="hint">No font in the list was found on this machine. ' +
          "Untick the box above to see the whole list.</p>"
        );
      }
      el.list.innerHTML = rows.join("");
      el.found.textContent =
        installedCount + " of " + FAMILIES.length + " installed";

      if (!stackTouched) {
        el.stack.value = buildStack(
          FAMILIES.filter(function (f) {
            return isInstalled(f);
          })
        );
      }
    }

    el.input.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 120)
    );

    el.size.addEventListener("input", function () {
      paint();
    });

    el.style.addEventListener("change", function () {
      paint();
    });

    el.chars.addEventListener("change", function () {
      paint();
    });

    el.only.addEventListener("change", function () {
      paint();
    });

    el.stack.addEventListener("input", function () {
      stackTouched = true;
    });

    root.querySelector("#fnt-copy-stack").addEventListener("click", function () {
      TK.copyFrom(this, el.stack.value);
    });

    root.querySelector("#fnt-clear").addEventListener("click", function () {
      el.input.value = DEFAULT_SAMPLE;
      el.size.value = "24";
      el.style.value = "normal";
      el.chars.value = CHARSETS[0].id;
      el.only.checked = true;
      stackTouched = false;
      paint();
    });

    paint();
  }

  render.about =
    "<p><b>How a font is found.</b> The browser will not say whether a system " +
    "font is installed: <code>document.fonts.check</code> answers yes for any " +
    "name it is given, because it only knows about fonts loaded through " +
    "the CSS font loading API. So the list is measured instead. Each family " +
    "is drawn on a canvas with a fallback that is missing, and the width is " +
    "compared with the width the fallback would have produced. A different " +
    "width means the machine really has the font.</p>" +
    "<p><b>How a glyph is checked.</b> The same measurement decides it. A " +
    "character counts as coming from the font when the font draws it " +
    "differently from the system default. When the drawing is identical, " +
    "the browser quietly borrowed another font, so the character is listed " +
    "as drawn by another font. The widths give the fast answer and the " +
    "pixels settle the cases where two fonts share an advance width by " +
    "accident. The system default font itself is marked as such and left " +
    "out of the count.</p>" +
    "<p><b>The limits.</b> This is a measurement, not a font parser. A " +
    "character the browser draws with the same font whether or not you ask " +
    "for it is reported as coming from elsewhere, which is why the emoji " +
    "look identical for every font on a machine that ships one colour emoji " +
    "font. The list is about what the browser draws, not about the glyphs " +
    "inside the font file.</p>" +
    "<p><b>Privacy.</b> Everything is measured in this tab. Nothing is " +
    "uploaded and nothing is stored.</p>";

  TK.mount("fonts", render);
})();
