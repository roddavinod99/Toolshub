/* ==========================================================================
   DevstackIO Tools — scientific notation
   One number read as normalized scientific notation, engineering notation,
   E notation, plain decimal and an SI-prefixed value, with a chosen number
   of significant figures.
   ========================================================================== */

(function () {
  "use strict";

  var SI = [
    [-24, "y", "yocto"],
    [-21, "z", "zepto"],
    [-18, "a", "atto"],
    [-15, "f", "femto"],
    [-12, "p", "pico"],
    [-9, "n", "nano"],
    [-6, "µ", "micro"],
    [-3, "m", "milli"],
    [0, "", ""],
    [3, "k", "kilo"],
    [6, "M", "mega"],
    [9, "G", "giga"],
    [12, "T", "tera"],
    [15, "P", "peta"],
    [18, "E", "exa"],
    [21, "Z", "zetta"],
    [24, "Y", "yotta"]
  ];

  /* Format a coefficient with exactly sig significant digits. Trailing
     zeros are kept, because they are what carries the precision: 12.345
     to six significant figures is 12.3450, not 12.345. Rounding can carry
     into the next power of ten (9.99 to two figures is 10), so the decimal
     place count is reduced when that happens. */
  function sigFixed(x, sig) {
    if (x === 0) return "0";
    var abs = Math.abs(x);
    var order = Math.floor(Math.log10(abs));
    var decimals = Math.max(0, Math.min(20, sig - 1 - order));
    var s = x.toFixed(decimals);
    if (Math.abs(Number(s)) >= Math.pow(10, order + 1)) {
      decimals = Math.max(0, decimals - 1);
      s = x.toFixed(decimals);
    }
    return s;
  }

  function parseInput(raw) {
    var s = String(raw == null ? "" : raw).trim().replace(/[\s,_]/g, "");
    if (!s) return { error: "Enter a number." };
    s = s.replace(/×/g, "x").replace(/\*/g, "x").replace(/X/g, "x");
    var m = /^([+-]?(?:\d+\.?\d*|\.\d+))(?:[eE]([+-]?\d+)|x10\^([+-]?\d+))?$/.exec(s);
    if (!m) {
      return { error: "Use a number such as 12345, 6.022e23 or 6.022 x 10^23." };
    }
    var exponent = m[2] != null ? Number(m[2]) : m[3] != null ? Number(m[3]) : 0;
    var value = Number(m[1]) * Math.pow(10, exponent);
    if (!isFinite(value)) {
      return { error: "That value is outside the range of a JavaScript number." };
    }
    return { value: value, original: String(raw).trim() };
  }

  function scientificParts(value, sig) {
    if (value === 0) {
      return { coefficient: "0", exponent: 0, text: "0", digits: 1 };
    }
    var text = value.toExponential(sig - 1);
    var m = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(text);
    if (!m) return null;
    var frac = m[3] || "";
    var coefficient = m[1] + m[2] + (frac ? "." + frac : "");
    var digits = (m[2] + frac).length;
    return {
      coefficient: coefficient,
      exponent: Number(m[4]),
      text: coefficient + " × 10^" + Number(m[4]),
      digits: digits
    };
  }

  function engineeringParts(value, sig) {
    if (value === 0) {
      return { coefficient: "0", exponent: 0, text: "0" };
    }
    var sci = scientificParts(value, sig);
    var engExp = Math.floor(sci.exponent / 3) * 3;
    var coefficient = value / Math.pow(10, engExp);
    var cText = sigFixed(coefficient, sig);
    /* 999.9 to three figures rounds to 1000, which is one engineering
       step too high: it belongs at 1.00 × 10^3, not 1000 × 10^0. */
    if (Math.abs(Number(cText)) >= 1000) {
      engExp += 3;
      coefficient = value / Math.pow(10, engExp);
      cText = sigFixed(coefficient, sig);
    }
    return {
      coefficient: cText,
      exponent: engExp,
      text: cText + " × 10^" + engExp
    };
  }

  function siParts(value, sig) {
    if (value === 0) return { text: "0", name: "" };
    var abs = Math.abs(value);
    var engExp = Math.floor(Math.log10(abs) / 3) * 3;
    engExp = Math.max(-24, Math.min(24, engExp));
    var coefficient = value / Math.pow(10, engExp);
    var text = sigFixed(coefficient, sig);
    /* A carry at the top of a prefix (999.9 -> 1000) needs the next
       prefix up, unless the 10^24 ceiling has already been reached. */
    if (Math.abs(Number(text)) >= 1000 && engExp < 24) {
      engExp += 3;
      coefficient = value / Math.pow(10, engExp);
      text = sigFixed(coefficient, sig);
    }
    var entry = SI.filter(function (s) { return s[0] === engExp; })[0];
    return {
      text: text + (entry[1] ? " " + entry[1] : ""),
      name: entry[2]
    };
  }

  /* Expand JavaScript's exponential form into plain decimal, so the row
     labelled plain decimal is actually plain even above 1e21 or below 1e-6.
     Fifteen significant digits hides the binary floating point noise that
     would otherwise turn 6.022e23 into 602200000000000100000000. */
  function plainText(value) {
    if (value === 0) return "0";
    var s = value.toPrecision(15);
    if (s.indexOf("e") === -1) {
      if (s.indexOf(".") > -1) s = s.replace(/0+$/, "").replace(/\.$/, "");
      return s;
    }
    var m = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(s);
    if (!m) return s;
    var sign = m[1];
    var digits = (m[2] + (m[3] || "")).replace(/0+$/, "");
    if (!digits) digits = "0";
    var point = 1 + Number(m[4]);
    if (point <= 0) {
      return sign + "0." + new Array(-point + 1).join("0") + digits;
    }
    if (point >= digits.length) {
      return sign + digits + new Array(point - digits.length + 1).join("0");
    }
    return sign + digits.slice(0, point) + "." + digits.slice(point);
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Enter a number</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="scientific-value"><span>number</span></label>' +
      '<input class="inp" id="scientific-value" type="text" inputmode="text" spellcheck="false" autocomplete="off" value="12345">' +
      '<div class="hint">Plain decimal, e notation, or a value written as 6.022 × 10^23.</div>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="scientific-sig"><span>significant figures</span><b id="scientific-sig-value">6</b></label>' +
      '<input class="rng" id="scientific-sig" type="range" min="1" max="15" step="1" value="6">' +
      '<div class="hint">Rounding is applied once, before any notation is drawn.</div>' +
      "</div>" +
      '<div class="samples">' +
      '<button class="chip" type="button" data-scientific-sample="12345">12345</button>' +
      '<button class="chip" type="button" data-scientific-sample="0.00042">0.00042</button>' +
      '<button class="chip" type="button" data-scientific-sample="6.022e23">6.022e23</button>' +
      '<button class="chip" type="button" data-scientific-sample="-3.5e-9">-3.5e-9</button>' +
      '<button class="chip" type="button" data-scientific-sample="0">0</button>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="scientific-clear">clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="scientific-copy">copy scientific</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="scientific-result">—</div>' +
      '<div class="callout" data-tone="bad" id="scientific-error" hidden><span id="scientific-error-text"></span></div>' +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>all notations</span><button class="copy" type="button" id="scientific-copy-all">copy all</button></div>' +
      '<div class="out-line"><span>scientific</span><span class="mono" id="scientific-sci">—</span></div>' +
      '<div class="out-line"><span>e notation</span><span class="mono" id="scientific-e">—</span></div>' +
      '<div class="out-line"><span>engineering</span><span class="mono" id="scientific-eng">—</span></div>' +
      '<div class="out-line"><span>plain decimal</span><span class="mono" id="scientific-plain">—</span></div>' +
      '<div class="out-line"><span>SI prefix</span><span class="mono" id="scientific-si">—</span></div>' +
      '<div class="out-line"><span>coefficient</span><span class="mono" id="scientific-coefficient">—</span></div>' +
      '<div class="out-line"><span>exponent</span><span class="mono" id="scientific-exponent">—</span></div>' +
      '<div class="out-line"><span>order of magnitude</span><span class="mono" id="scientific-order">—</span></div>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat"><b id="scientific-used">—</b><span>significant figures</span></div>' +
      '<div class="stat"><b id="scientific-shift">—</b><span>decimal places moved</span></div>' +
      "</div>" +
      '<div class="note" id="scientific-note">Scientific notation keeps one non-zero digit before the point. Engineering notation uses exponents that are multiples of three, which line up with SI prefixes.</div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      value: root.querySelector("#scientific-value"),
      sig: root.querySelector("#scientific-sig"),
      sigValue: root.querySelector("#scientific-sig-value"),
      result: root.querySelector("#scientific-result"),
      error: root.querySelector("#scientific-error"),
      errorText: root.querySelector("#scientific-error-text"),
      sci: root.querySelector("#scientific-sci"),
      e: root.querySelector("#scientific-e"),
      eng: root.querySelector("#scientific-eng"),
      plain: root.querySelector("#scientific-plain"),
      si: root.querySelector("#scientific-si"),
      coefficient: root.querySelector("#scientific-coefficient"),
      exponent: root.querySelector("#scientific-exponent"),
      order: root.querySelector("#scientific-order"),
      used: root.querySelector("#scientific-used"),
      shift: root.querySelector("#scientific-shift"),
      note: root.querySelector("#scientific-note"),
      copy: root.querySelector("#scientific-copy"),
      copyAll: root.querySelector("#scientific-copy-all"),
      clear: root.querySelector("#scientific-clear")
    };

    var last = null;

    function showError(message) {
      el.result.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = message;
      [el.sci, el.e, el.eng, el.plain, el.si, el.coefficient, el.exponent, el.order, el.used, el.shift].forEach(function (n) {
        n.textContent = "—";
      });
      last = null;
    }

    function paint() {
      var sig = Number(el.sig.value);
      el.sigValue.textContent = String(sig);
      var parsed = parseInput(el.value.value);
      if (parsed.error) return showError(parsed.error);
      el.error.hidden = true;

      var value = parsed.value;
      var sci = scientificParts(value, sig);
      var eng = engineeringParts(value, sig);
      var si = siParts(value, sig);

      if (!sci) return showError("That value could not be formatted.");

      el.result.textContent = sci.text;
      el.sci.textContent = sci.text;
      el.e.textContent = sci.coefficient + "e" + (sci.exponent >= 0 ? "+" : "") + sci.exponent;
      el.eng.textContent = eng.text;
      el.plain.textContent = plainText(value);
      el.si.textContent = si.text + (si.name ? " (" + si.name + ")" : "");
      el.coefficient.textContent = sci.coefficient;
      el.exponent.textContent = String(sci.exponent);
      el.order.textContent = value === 0 ? "—" : String(Math.floor(Math.log10(Math.abs(value))));
      el.used.textContent = String(sci.digits);
      el.shift.textContent = value === 0 ? "0" : String(sci.exponent);

      el.note.textContent = value === 0
        ? "Zero has no non-zero leading digit. It is written simply as 0, and its exponent is left at 0."
        : "Scientific notation keeps one non-zero digit before the point. Trailing zeros are kept, so the coefficient carries the number of significant figures you chose. Engineering notation uses exponents that are multiples of three, which line up with SI prefixes.";

      last = {
        sci: sci.text,
        all: [
          "Scientific: " + sci.text,
          "E notation: " + el.e.textContent,
          "Engineering: " + eng.text,
          "Plain: " + el.plain.textContent,
          "SI: " + el.si.textContent
        ].join("\n")
      };
    }

    TK.on(el.value, "input", TK.debounce(paint, 90));
    TK.on(el.sig, "input", paint);

    TK.$$("[data-scientific-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        el.value.value = btn.getAttribute("data-scientific-sample");
        paint();
      });
    });

    el.clear.addEventListener("click", function () {
      el.value.value = "";
      el.value.focus();
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, last.sci);
    });

    el.copyAll.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyAll, last.all);
    });

    paint();
  }

  render.about =
    "<p><b>Three ways to write one number.</b> Scientific notation keeps a " +
    "single non-zero digit before the decimal point and moves the rest into " +
    "the exponent. Engineering notation uses exponents that are multiples of " +
    "three, so 12345 is 12.345 × 10^3 and can be read as 12.345k. E notation " +
    "is the same value in the compact form JavaScript and many data files " +
    "use.</p>" +
    "<p><b>Significant figures.</b> The slider rounds the number first, then " +
    "formats it, so the coefficient and the exponent always agree. Trailing " +
    "zeros are kept, because they carry the precision: 12.345 to six " +
    "significant figures is 12.3450, and 9.99 to two significant figures " +
    "becomes 1.0 × 10^1, not 9.9 × 10^0. The arithmetic is IEEE-754 double " +
    "precision, so values beyond about 1.8 × 10^308 are rejected rather than " +
    "silently becoming Infinity.</p>" +
    "<p><b>Privacy.</b> The conversion runs in this tab. Nothing is uploaded " +
    "or stored.</p>";

  TK.mount("scientific", render);
})();
