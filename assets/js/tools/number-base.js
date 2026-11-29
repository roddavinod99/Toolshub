/* ==========================================================================
   Devstackio Tools — number base converter
   Arbitrary precision integers and fractions between any two bases from 2
   to 36. The integer part is exact BigInt arithmetic; the fraction is
   expanded digit by digit and a repeating cycle is shown in parentheses.
   ========================================================================== */

(function () {
  "use strict";

  var DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";
  var BASES = [];
  for (var b = 2; b <= 36; b++) BASES.push(b);

  var BASE_NAMES = {
    2: "binary",
    3: "ternary",
    4: "quaternary",
    5: "quinary",
    6: "senary",
    7: "septenary",
    8: "octal",
    9: "nonary",
    10: "decimal",
    11: "undecimal",
    12: "duodecimal",
    13: "tridecimal",
    14: "tetradecimal",
    15: "pentadecimal",
    16: "hexadecimal",
    20: "vigesimal",
    32: "duotrigesimal",
    36: "hexatrigesimal"
  };

  function digitValue(ch) {
    var i = DIGITS.indexOf(ch.toLowerCase());
    return i;
  }

  function baseLabel(n) {
    var name = BASE_NAMES[n];
    return n + (name ? " " + name : "");
  }

  function group(str, size, fromLeft) {
    if (!str) return str;
    var out = [];
    var i;
    if (fromLeft) {
      for (i = 0; i < str.length; i += size) out.push(str.slice(i, i + size));
    } else {
      for (i = str.length; i > 0; i -= size) {
        out.unshift(str.slice(Math.max(0, i - size), i));
      }
    }
    return out.join(" ");
  }

  function parseValue(raw, base, autoPrefix) {
    var s = String(raw == null ? "" : raw).trim().replace(/[\s_]/g, "");
    if (!s) return { error: "Enter a value to convert." };

    var sign = 1;
    if (s.charAt(0) === "-") {
      sign = -1;
      s = s.slice(1);
    } else if (s.charAt(0) === "+") {
      s = s.slice(1);
    }
    if (!s) return { error: "Enter digits after the sign." };

    var low = s.toLowerCase();
    var prefix = 0;
    if (autoPrefix && low.slice(0, 2) === "0x") {
      prefix = 16;
      s = s.slice(2);
    } else if (autoPrefix && low.slice(0, 2) === "0b") {
      prefix = 2;
      s = s.slice(2);
    } else if (autoPrefix && low.slice(0, 2) === "0o") {
      prefix = 8;
      s = s.slice(2);
    }
    if (prefix) base = prefix;
    if (base < 2 || base > 36) {
      return { error: "A base has to be between 2 and 36." };
    }
    if (!s) return { error: "Enter digits after the base prefix." };

    var parts = s.split(".");
    if (parts.length > 2) {
      return { error: "Use one decimal point at most." };
    }
    var intText = parts[0] || "0";
    var fracText = parts[1] || "";

    var intVal = BigInt(0);
    var i;
    var d;
    for (i = 0; i < intText.length; i++) {
      d = digitValue(intText.charAt(i));
      if (d < 0 || d >= base) {
        return {
          error:
            "\"" + intText.charAt(i) + "\" is not a digit in base " + base +
            ". Valid digits are 0-" + DIGITS.charAt(base - 1) + "."
        };
      }
      intVal = intVal * BigInt(base) + BigInt(d);
    }

    var num = BigInt(0);
    var den = BigInt(1);
    for (i = 0; i < fracText.length; i++) {
      d = digitValue(fracText.charAt(i));
      if (d < 0 || d >= base) {
        return {
          error:
            "\"" + fracText.charAt(i) + "\" is not a digit in base " + base +
            ". Valid digits are 0-" + DIGITS.charAt(base - 1) + "."
        };
      }
      num = num * BigInt(base) + BigInt(d);
      den = den * BigInt(base);
    }

    var zero = intVal === BigInt(0) && num === BigInt(0);
    if (zero) sign = 1;

    return {
      sign: sign,
      int: intVal,
      num: num,
      den: den,
      base: base,
      hasFraction: fracText.length > 0,
      negative: sign < 0
    };
  }

  /* Long division in the target base. Remainders are remembered so a cycle
     can be shown instead of an endless string of digits. */
  function fractionDigits(num, den, base, limit) {
    var digits = [];
    var seen = {};
    var cycleAt = -1;
    var i = 0;
    var bigBase = BigInt(base);
    while (num !== BigInt(0) && i < limit) {
      var key = num.toString();
      if (seen[key] !== undefined) {
        cycleAt = seen[key];
        break;
      }
      seen[key] = i;
      num = num * bigBase;
      var d = num / den;
      num = num % den;
      digits.push(DIGITS.charAt(Number(d)));
      i++;
    }
    return {
      digits: digits.join(""),
      cycleAt: cycleAt,
      exact: num === BigInt(0)
    };
  }

  function formatValue(parsed, base, limit) {
    var sign = parsed.negative ? "-" : "";
    var intText = parsed.int.toString(base);
    if (parsed.num === BigInt(0)) return sign + intText;

    var f = fractionDigits(parsed.num, parsed.den, base, limit);
    var frac;
    if (f.cycleAt >= 0) {
      frac =
        f.digits.slice(0, f.cycleAt) + "(" + f.digits.slice(f.cycleAt) + ")";
    } else if (!f.exact) {
      frac = f.digits + "…";
    } else {
      frac = f.digits;
    }
    return sign + intText + "." + frac;
  }

  function digitCount(parsed, base) {
    var text = formatValue(parsed, base, 64);
    return text.replace(/[^0-9a-z]/gi, "").length;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Convert a number</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="number-base-value"><span>value</span></label>' +
      '<input class="inp" id="number-base-value" type="text" inputmode="text" spellcheck="false" autocomplete="off" value="255">' +
      '<div class="hint">Digits, a decimal point, an optional sign, and 0x / 0b / 0o prefixes.</div>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="number-base-from"><span>from base</span></label>' +
      '<select class="sel" id="number-base-from">' +
      BASES.map(function (n) {
        return '<option value="' + n + '"' + (n === 10 ? " selected" : "") + ">" + baseLabel(n) + "</option>";
      }).join("") +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="number-base-to"><span>to base</span></label>' +
      '<select class="sel" id="number-base-to">' +
      BASES.map(function (n) {
        return '<option value="' + n + '"' + (n === 16 ? " selected" : "") + ">" + baseLabel(n) + "</option>";
      }).join("") +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="number-base-precision"><span>fraction digits</span><b id="number-base-precision-value">24</b></label>' +
      '<input class="rng" id="number-base-precision" type="range" min="1" max="64" step="1" value="24">' +
      '<div class="hint">Long division stops after this many digits, or earlier when the cycle repeats.</div>' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="number-base-prefix" checked> detect 0x, 0b and 0o prefixes</label>' +
      '<label class="chk"><input type="checkbox" id="number-base-group" checked> group digits</label>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="number-base-swap">swap bases</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="number-base-clear">clear</button>' +
      "</div>" +
      '<div class="samples">' +
      '<button class="chip" type="button" data-number-base-sample="255">255</button>' +
      '<button class="chip" type="button" data-number-base-sample="0b1010">0b1010</button>' +
      '<button class="chip" type="button" data-number-base-sample="0xdeadbeef">0xdeadbeef</button>' +
      '<button class="chip" type="button" data-number-base-sample="3.14159">3.14159</button>' +
      '<button class="chip" type="button" data-number-base-sample="-42">-42</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="number-base-copy">copy result</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="number-base-result">—</div>' +
      '<div class="callout" data-tone="bad" id="number-base-error" hidden><span id="number-base-error-text"></span></div>' +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="number-base-bits">—</b><span>bits</span></div>' +
      '<div class="stat"><b id="number-base-bytes">—</b><span>bytes</span></div>' +
      '<div class="stat"><b id="number-base-digits">—</b><span>digits in target</span></div>' +
      '<div class="stat"><b id="number-base-power">—</b><span>power of two</span></div>' +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>grouped</span><button class="copy" type="button" id="number-base-copy-grouped">copy</button></div>' +
      '<div class="out" id="number-base-grouped">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>same value in other bases</span><button class="copy" type="button" id="number-base-copy-table">copy all</button></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>base</th><th>value</th><th class="num">digits</th></tr></thead>' +
      '<tbody id="number-base-table"></tbody></table></div>' +
      "</div>" +
      '<div class="note" id="number-base-note">A repeating fraction is written with the repeating block in parentheses. An ellipsis means the expansion was cut off at the digit limit.</div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      value: root.querySelector("#number-base-value"),
      from: root.querySelector("#number-base-from"),
      to: root.querySelector("#number-base-to"),
      precision: root.querySelector("#number-base-precision"),
      precisionValue: root.querySelector("#number-base-precision-value"),
      prefix: root.querySelector("#number-base-prefix"),
      group: root.querySelector("#number-base-group"),
      swap: root.querySelector("#number-base-swap"),
      clear: root.querySelector("#number-base-clear"),
      result: root.querySelector("#number-base-result"),
      error: root.querySelector("#number-base-error"),
      errorText: root.querySelector("#number-base-error-text"),
      bits: root.querySelector("#number-base-bits"),
      bytes: root.querySelector("#number-base-bytes"),
      digits: root.querySelector("#number-base-digits"),
      power: root.querySelector("#number-base-power"),
      grouped: root.querySelector("#number-base-grouped"),
      table: root.querySelector("#number-base-table"),
      copy: root.querySelector("#number-base-copy"),
      copyGrouped: root.querySelector("#number-base-copy-grouped"),
      copyTable: root.querySelector("#number-base-copy-table"),
      note: root.querySelector("#number-base-note")
    };

    var last = null;

    function groupSize(base) {
      if (base === 2) return 4;
      if (base === 8) return 3;
      if (base === 16) return 4;
      return 3;
    }

    function showError(message) {
      el.result.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = message;
      el.bits.textContent = "—";
      el.bytes.textContent = "—";
      el.digits.textContent = "—";
      el.power.textContent = "—";
      el.grouped.textContent = "—";
      el.table.innerHTML = "";
      last = null;
    }

    function paint() {
      var fromBase = Number(el.from.value);
      var toBase = Number(el.to.value);
      var limit = Number(el.precision.value);
      el.precisionValue.textContent = String(limit);

      var parsed = parseValue(el.value.value, fromBase, el.prefix.checked);
      if (parsed.error) {
        showError(parsed.error);
        return;
      }
      el.error.hidden = true;

      var out = formatValue(parsed, toBase, limit);
      el.result.textContent = out;

      var absInt = parsed.int;
      var bits = absInt === BigInt(0) ? 0 : absInt.toString(2).length;
      el.bits.textContent = String(bits);
      el.bytes.textContent = String(bits === 0 ? 0 : Math.ceil(bits / 8));
      el.digits.textContent = String(digitCount(parsed, toBase));

      var isPower = false;
      if (absInt > BigInt(0)) {
        isPower = (absInt & (absInt - BigInt(1))) === BigInt(0);
      }
      el.power.textContent = isPower ? "yes" : "no";

      var intPart = out.split(".")[0];
      var fracPart = out.indexOf(".") > -1 ? out.slice(out.indexOf(".") + 1) : "";
      var grouped =
        group(intPart.replace("-", ""), groupSize(toBase), false) +
        (fracPart ? "." + group(fracPart, groupSize(toBase), true) : "");
      if (out.charAt(0) === "-") grouped = "-" + grouped;
      el.grouped.textContent = grouped;

      var bases = [2, 8, 10, 16, 36];
      if (bases.indexOf(fromBase) === -1) bases.push(fromBase);
      if (bases.indexOf(toBase) === -1) bases.push(toBase);
      bases.sort(function (a, b) { return a - b; });

      el.table.innerHTML = bases
        .map(function (base) {
          var text = formatValue(parsed, base, limit);
          var mark = base === toBase ? ' style="color:var(--signal-text);font-weight:600"' : "";
          return (
            "<tr" + mark + "><td>" + baseLabel(base) + "</td><td class=\"mono\">" +
            TK.esc(text) + "</td><td class=\"num\">" + digitCount(parsed, base) + "</td></tr>"
          );
        })
        .join("");

      last = {
        out: out,
        grouped: grouped,
        table: bases.map(function (base) {
          return baseLabel(base) + ": " + formatValue(parsed, base, limit);
        }).join("\n")
      };
    }

    TK.on(el.value, "input", TK.debounce(paint, 90));
    TK.on(el.from, "change", paint);
    TK.on(el.to, "change", paint);
    TK.on(el.precision, "input", paint);
    TK.on(el.prefix, "change", paint);
    TK.on(el.group, "change", paint);

    el.swap.addEventListener("click", function () {
      var f = el.from.value;
      el.from.value = el.to.value;
      el.to.value = f;
      paint();
    });

    el.clear.addEventListener("click", function () {
      el.value.value = "";
      el.value.focus();
      paint();
    });

    TK.$$("[data-number-base-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        el.value.value = btn.getAttribute("data-number-base-sample");
        paint();
      });
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, last.out);
    });

    el.copyGrouped.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyGrouped, last.grouped);
    });

    el.copyTable.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyTable, last.table);
    });

    paint();
  }

  render.about =
    "<p><b>How it works.</b> The integer part is parsed into a BigInt by " +
    "multiplying the running value by the base and adding each digit. That " +
    "keeps every digit exact even when the number is far larger than a " +
    "JavaScript Number can hold. The fraction is kept as a numerator over a " +
    "denominator, then expanded in the target base by repeated long division. " +
    "Remainders are remembered, so a repeating block is shown in parentheses " +
    "instead of being cut off silently.</p>" +
    "<p><b>What the limits mean.</b> Bases run from 2 to 36 because that is " +
    "the range BigInt.toString accepts. A finite digit limit only affects " +
    "fractions that do not terminate; the integer part is always complete. " +
    "Prefixes 0x, 0b and 0o are read only when the prefix box is ticked, and " +
    "they override the from base. A leading minus sign is preserved; negative " +
    "fractions are not written in two's complement.</p>" +
    "<p><b>Privacy.</b> The conversion is arithmetic in this tab. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("number-base", render);
})();
