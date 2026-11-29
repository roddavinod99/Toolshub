/* ==========================================================================
   Devstackio Tools — fraction and decimal converter
   Exact decimal-to-fraction conversion with BigInt, repeating-cycle
   detection in both directions, mixed numbers and a bounded approximation.
   ========================================================================== */

(function () {
  "use strict";

  var ZERO = BigInt(0);
  var ONE = BigInt(1);
  var TEN = BigInt(10);

  function abs(n) {
    return n < ZERO ? -n : n;
  }

  function gcd(a, b) {
    a = abs(a);
    b = abs(b);
    while (b !== ZERO) {
      var t = a % b;
      a = b;
      b = t;
    }
    return a === ZERO ? ONE : a;
  }

  function reduce(n, d) {
    if (d === ZERO) return { error: "The denominator cannot be zero." };
    var sign = (n < ZERO ? -1 : 1) * (d < ZERO ? -1 : 1);
    n = abs(n);
    d = abs(d);
    var g = gcd(n, d);
    return { n: sign < 0 ? -(n / g) : n / g, d: d / g };
  }

  function pow10(k) {
    var out = ONE;
    for (var i = 0; i < k; i++) out *= TEN;
    return out;
  }

  function bigPow(base, exp) {
    var out = ONE;
    var b = BigInt(base);
    for (var i = 0; i < exp; i++) out *= b;
    return out;
  }

  /* 1.2e3 -> 1200, 1.2e-3 -> 0.0012, without going through a float. */
  function expandExponent(raw) {
    var m = /^([+-]?)(\d*)(?:\.(\d*))?[eE]([+-]?\d+)$/.exec(raw);
    if (!m) return raw;
    var sign = m[1];
    var intPart = m[2] || "";
    var fracPart = m[3] || "";
    var exp = Number(m[4]);
    if (!isFinite(exp) || Math.abs(exp) > 1000) return null;
    var digits = intPart + fracPart;
    if (!digits) return null;
    var point = intPart.length + exp;
    var out;
    if (point <= 0) {
      out = "0." + new Array(-point + 1).join("0") + digits;
    } else if (point >= digits.length) {
      out = digits + new Array(point - digits.length + 1).join("0");
    } else {
      out = digits.slice(0, point) + "." + digits.slice(point);
    }
    return sign + out;
  }

  function parseDecimal(raw) {
    var s = String(raw == null ? "" : raw).trim().replace(/[\s,_]/g, "");
    if (!s) return { error: "Enter a decimal number." };
    if (/[eE]/.test(s)) {
      s = expandExponent(s);
      if (!s) return { error: "That exponent is too large or malformed." };
    }

    var sign = 1;
    if (s.charAt(0) === "-") {
      sign = -1;
      s = s.slice(1);
    } else if (s.charAt(0) === "+") {
      s = s.slice(1);
    }
    if (!s) return { error: "Enter digits after the sign." };

    var ellipsis = false;
    if (/\.\.\.$/.test(s)) {
      ellipsis = true;
      s = s.slice(0, -3);
    }

    var rep = "";
    var repMatch = /^(\d*)\.(\d*)\((\d+)\)$/.exec(s);
    var intText;
    var nonRep;
    if (repMatch) {
      intText = repMatch[1] || "0";
      nonRep = repMatch[2] || "";
      rep = repMatch[3];
      if (!rep) return { error: "The repeating block is empty." };
    } else {
      var plain = /^(\d*)(?:\.(\d*))?$/.exec(s);
      if (!plain || (!plain[1] && !plain[2])) {
        return { error: "Use digits, one decimal point, or a repeating block in parentheses." };
      }
      intText = plain[1] || "0";
      nonRep = plain[2] || "";
      if (ellipsis) {
        var all = nonRep;
        if (!all) return { error: "An ellipsis needs decimal digits before it." };
        var period = 0;
        for (var p = 1; p <= Math.floor(all.length / 2); p++) {
          var tail = all.slice(all.length - p);
          var two = tail + tail;
          if (all.slice(all.length - 2 * p) === two) {
            period = p;
            break;
          }
        }
        if (!period) period = 1;
        rep = all.slice(all.length - period);
        nonRep = all.slice(0, all.length - period);
      }
    }

    var intVal = BigInt(intText);
    var a = nonRep.length;
    var b = rep.length;
    var n;
    var d;
    if (b > 0) {
      n = BigInt(nonRep + rep) - BigInt(nonRep || "0");
      d = pow10(a) * (bigPow(10, b) - ONE);
      n += intVal * d;
    } else {
      n = BigInt(intText + nonRep);
      d = pow10(a);
    }
    if (sign < 0) n = -n;
    var r = reduce(n, d);
    if (r.error) return r;
    r.kind = b > 0 ? "repeating" : "terminating";
    r.original = (sign < 0 ? "-" : "") + intText +
      (nonRep || rep ? "." + nonRep + (rep ? "(" + rep + ")" : "") : "");
    return r;
  }

  function parseFraction(raw) {
    var s = String(raw == null ? "" : raw).trim().replace(/_/g, " ");
    if (!s) return { error: "Enter a fraction." };

    var m = /^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(s);
    if (m) {
      var whole = BigInt(m[1]);
      var num = BigInt(m[2]);
      var den = BigInt(m[3]);
      if (den === ZERO) return { error: "The denominator cannot be zero." };
      var sign = whole < ZERO ? -1 : 1;
      var n = abs(whole) * den + num;
      if (sign < 0) n = -n;
      var mixed = reduce(n, den);
      if (mixed.error) return mixed;
      mixed.kind = "fraction";
      mixed.original = s;
      return mixed;
    }

    m = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(s);
    if (m) {
      var r = reduce(BigInt(m[1]), BigInt(m[2]));
      if (r.error) return r;
      r.kind = "fraction";
      r.original = s;
      return r;
    }

    if (/^[+-]?\d+$/.test(s)) {
      var r2 = reduce(BigInt(s), ONE);
      r2.kind = "fraction";
      r2.original = s;
      return r2;
    }

    return { error: "Use a/b, a whole number, or a mixed number such as 1 1/2." };
  }

  /* Long division with cycle detection. */
  function decimalExpansion(n, d, limit) {
    if (d === ZERO) return { error: "The denominator cannot be zero." };
    var sign = n < ZERO ? "-" : "";
    n = abs(n);
    var whole = n / d;
    var rem = n % d;
    if (rem === ZERO) {
      return { text: sign + whole.toString(), cycleAt: -1, exact: true, digits: "" };
    }
    var digits = [];
    var seen = {};
    var cycleAt = -1;
    var i = 0;
    while (rem !== ZERO && i < limit) {
      var key = rem.toString();
      if (seen[key] !== undefined) {
        cycleAt = seen[key];
        break;
      }
      seen[key] = i;
      rem *= TEN;
      digits.push((rem / d).toString());
      rem %= d;
      i++;
    }
    var body = digits.join("");
    var text;
    if (cycleAt >= 0) {
      text = sign + whole.toString() + "." +
        body.slice(0, cycleAt) + "(" + body.slice(cycleAt) + ")";
    } else if (rem === ZERO) {
      text = sign + whole.toString() + "." + body;
    } else {
      text = sign + whole.toString() + "." + body + "…";
    }
    return {
      text: text,
      cycleAt: cycleAt,
      exact: rem === ZERO,
      digits: body
    };
  }

  function mixedText(n, d) {
    var sign = n < ZERO ? "-" : "";
    n = abs(n);
    var whole = n / d;
    var rem = n % d;
    if (rem === ZERO) return sign + whole.toString();
    if (whole === ZERO) return sign + n.toString() + "/" + d.toString();
    return sign + whole.toString() + " " + rem.toString() + "/" + d.toString();
  }

  function percentText(n, d) {
    var x = decimalExpansion(n * BigInt(100), d, 32);
    if (x.error) return "—";
    return x.text + "%";
  }

  /* Brute force is honest here: the bound is capped at 10000, and every
     denominator in the range is tried. */
  function approximate(n, d, maxDen) {
    var value = Number(n) / Number(d);
    if (!isFinite(value)) return null;
    var bestN = ZERO;
    var bestD = ONE;
    var bestErr = Infinity;
    for (var den = 1; den <= maxDen; den++) {
      var num = Math.round(value * den);
      var err = Math.abs(value - num / den);
      if (err < bestErr) {
        bestErr = err;
        bestN = BigInt(num);
        bestD = BigInt(den);
      }
    }
    var r = reduce(bestN, bestD);
    return {
      n: r.n,
      d: r.d,
      error: bestErr,
      exact: bestErr === 0
    };
  }

  function fmtError(e) {
    if (e === 0) return "exact";
    if (e < 1e-12) return e.toExponential(2);
    return String(Number(e.toPrecision(3)));
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Convert</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>direction</span></div>' +
      '<div class="seg" role="group" aria-label="Conversion direction">' +
      '<button type="button" id="fraction-mode-decimal" aria-pressed="true">decimal to fraction</button>' +
      '<button type="button" id="fraction-mode-fraction" aria-pressed="false">fraction to decimal</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fraction-value"><span id="fraction-value-label">decimal</span></label>' +
      '<input class="inp" id="fraction-value" type="text" inputmode="decimal" spellcheck="false" autocomplete="off" value="0.75">' +
      '<div class="hint" id="fraction-value-hint">Terminating or repeating, for example 0.75, 0.(3) or 0.333...</div>' +
      "</div>" +
      '<div class="field" id="fraction-approx-field">' +
      '<label class="lbl" for="fraction-max-den"><span>approximate with denominator up to</span><b id="fraction-max-den-value">1000</b></label>' +
      '<input class="rng" id="fraction-max-den" type="range" min="1" max="10000" step="1" value="1000">' +
      "</div>" +
      '<div class="samples">' +
      '<button class="chip" type="button" data-fraction-sample="0.75">0.75</button>' +
      '<button class="chip" type="button" data-fraction-sample="0.333...">0.333...</button>' +
      '<button class="chip" type="button" data-fraction-sample="1.5">1.5</button>' +
      '<button class="chip" type="button" data-fraction-sample="3/4">3/4</button>' +
      '<button class="chip" type="button" data-fraction-sample="1 1/2">1 1/2</button>' +
      '<button class="chip" type="button" data-fraction-sample="22/7">22/7</button>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="fraction-clear">clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="fraction-copy">copy result</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="fraction-result">—</div>' +
      '<div class="callout" data-tone="bad" id="fraction-error" hidden><span id="fraction-error-text"></span></div>' +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>readings</span><button class="copy" type="button" id="fraction-copy-all">copy all</button></div>' +
      '<div class="out-line"><span>simplified</span><span class="mono" id="fraction-simplified">—</span></div>' +
      '<div class="out-line"><span>mixed number</span><span class="mono" id="fraction-mixed">—</span></div>' +
      '<div class="out-line"><span>decimal</span><span class="mono" id="fraction-decimal">—</span></div>' +
      '<div class="out-line"><span>percentage</span><span class="mono" id="fraction-percent">—</span></div>' +
      '<div class="out-line"><span>approximation</span><span class="mono" id="fraction-approx">—</span></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="fraction-steps">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      modeDecimal: root.querySelector("#fraction-mode-decimal"),
      modeFraction: root.querySelector("#fraction-mode-fraction"),
      value: root.querySelector("#fraction-value"),
      valueLabel: root.querySelector("#fraction-value-label"),
      valueHint: root.querySelector("#fraction-value-hint"),
      maxDen: root.querySelector("#fraction-max-den"),
      maxDenValue: root.querySelector("#fraction-max-den-value"),
      approxField: root.querySelector("#fraction-approx-field"),
      result: root.querySelector("#fraction-result"),
      error: root.querySelector("#fraction-error"),
      errorText: root.querySelector("#fraction-error-text"),
      simplified: root.querySelector("#fraction-simplified"),
      mixed: root.querySelector("#fraction-mixed"),
      decimal: root.querySelector("#fraction-decimal"),
      percent: root.querySelector("#fraction-percent"),
      approx: root.querySelector("#fraction-approx"),
      steps: root.querySelector("#fraction-steps"),
      copy: root.querySelector("#fraction-copy"),
      copyAll: root.querySelector("#fraction-copy-all"),
      clear: root.querySelector("#fraction-clear")
    };

    var mode = "decimal";
    var last = null;

    function setMode(next) {
      mode = next;
      el.modeDecimal.setAttribute("aria-pressed", next === "decimal" ? "true" : "false");
      el.modeFraction.setAttribute("aria-pressed", next === "fraction" ? "true" : "false");
      el.valueLabel.textContent = next === "decimal" ? "decimal" : "fraction";
      el.valueHint.textContent = next === "decimal"
        ? "Terminating or repeating, for example 0.75, 0.(3) or 0.333..."
        : "Use a/b, a whole number, or a mixed number such as 1 1/2.";
      el.approxField.style.display = next === "decimal" ? "" : "none";
      el.value.value = next === "decimal" ? "0.75" : "3/4";
      paint();
    }

    function showError(message) {
      el.result.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = message;
      el.simplified.textContent = "—";
      el.mixed.textContent = "—";
      el.decimal.textContent = "—";
      el.percent.textContent = "—";
      el.approx.textContent = "—";
      el.steps.textContent = "—";
      last = null;
    }

    function paint() {
      var maxDen = Number(el.maxDen.value);
      el.maxDenValue.textContent = String(maxDen);

      var parsed = mode === "decimal" ? parseDecimal(el.value.value) : parseFraction(el.value.value);
      if (parsed.error) return showError(parsed.error);
      el.error.hidden = true;

      var dec = decimalExpansion(parsed.n, parsed.d, 64);
      if (dec.error) return showError(dec.error);

      var simp = parsed.n.toString() + "/" + parsed.d.toString();
      var mixed = mixedText(parsed.n, parsed.d);
      var pct = percentText(parsed.n, parsed.d);
      var approx = approximate(parsed.n, parsed.d, maxDen);
      var approxText = "—";
      if (approx) {
        approxText = approx.n.toString() + "/" + approx.d.toString() +
          " (error " + fmtError(approx.error) + ")";
      }

      el.result.textContent = mode === "decimal" ? simp : dec.text;
      el.simplified.textContent = simp;
      el.mixed.textContent = mixed;
      el.decimal.textContent = dec.text;
      el.percent.textContent = pct;
      el.approx.textContent = approxText;

      var lines = [];
      if (mode === "decimal") {
        lines.push("Input: " + parsed.original);
        if (parsed.kind === "repeating") {
          lines.push("Repeating block detected, so the value is an exact rational.");
        } else {
          lines.push("The decimal terminates, so the denominator is a power of ten.");
        }
        lines.push("Fraction: " + parsed.n.toString() + "/" + parsed.d.toString());
        lines.push("Mixed number: " + mixed);
        lines.push("Decimal expansion: " + dec.text);
        lines.push("Percentage: " + pct);
      } else {
        lines.push("Input: " + parsed.original);
        lines.push("Divide both parts by gcd " + gcd(parsed.n, parsed.d).toString() + ".");
        lines.push("Simplified: " + simp);
        lines.push("Mixed number: " + mixed);
        lines.push("Long division: " + dec.text);
        lines.push("Percentage: " + pct);
      }
      if (approx) {
        lines.push("Best fraction with denominator <= " + maxDen + ": " +
          approx.n.toString() + "/" + approx.d.toString() +
          " (error " + fmtError(approx.error) + ")");
      }
      el.steps.textContent = lines.join("\n");

      last = {
        result: el.result.textContent,
        all: [
          "Simplified: " + simp,
          "Mixed: " + mixed,
          "Decimal: " + dec.text,
          "Percentage: " + pct,
          "Approximation: " + approxText
        ].join("\n")
      };
    }

    el.modeDecimal.addEventListener("click", function () { setMode("decimal"); });
    el.modeFraction.addEventListener("click", function () { setMode("fraction"); });
    TK.on(el.value, "input", TK.debounce(paint, 90));
    TK.on(el.maxDen, "input", paint);

    TK.$$("[data-fraction-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        el.value.value = btn.getAttribute("data-fraction-sample");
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
      TK.copyFrom(el.copy, last.result);
    });

    el.copyAll.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyAll, last.all);
    });

    paint();
  }

  render.about =
    "<p><b>The maths.</b> A terminating decimal is a fraction over a power " +
    "of ten: 0.75 is 75/100, which reduces to 3/4. A repeating decimal uses " +
    "the standard subtraction trick. For 0.(3), ten times the value minus " +
    "the value leaves 3, so the value is 3/9, or 1/3. The tool also reads " +
    "0.1(6) and an ellipsis such as 0.333..., then keeps the numerator and " +
    "denominator as BigInt so long decimals do not lose digits.</p>" +
    "<p><b>Going the other way.</b> Long division produces decimal digits " +
    "until the remainder repeats, at which point the repeating block is " +
    "written in parentheses. The approximation row tries every denominator " +
    "up to the limit you choose and reports the closest one and its error, " +
    "which is useful when the exact fraction has an awkward denominator.</p>" +
    "<p><b>Privacy.</b> All of this is integer arithmetic in this tab. " +
    "Nothing is uploaded or stored.</p>";

  TK.mount("fraction", render);
})();
