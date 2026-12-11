/* ==========================================================================
   DevstackIO Tools — Roman numeral converter
   Standard Roman numerals from 1 to 3999, with the greedy subtraction shown
   step by step and a strict parser that rejects additive variants.
   ========================================================================== */

(function () {
  "use strict";

  var PAIRS = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"],
    [100, "C"], [90, "XC"], [50, "L"], [40, "XL"],
    [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]
  ];

  var SYMBOLS = [
    ["I", 1, "one"],
    ["V", 5, "five"],
    ["X", 10, "ten"],
    ["L", 50, "fifty"],
    ["C", 100, "one hundred"],
    ["D", 500, "five hundred"],
    ["M", 1000, "one thousand"]
  ];

  function toRoman(n) {
    if (n === 0) return "nulla";
    var out = "";
    var left = n;
    for (var i = 0; i < PAIRS.length; i++) {
      while (left >= PAIRS[i][0]) {
        out += PAIRS[i][1];
        left -= PAIRS[i][0];
      }
    }
    return out;
  }

  function stepsFor(n) {
    var rows = [];
    var left = n;
    for (var i = 0; i < PAIRS.length; i++) {
      var count = 0;
      while (left >= PAIRS[i][0]) {
        left -= PAIRS[i][0];
        count++;
      }
      if (count) {
        rows.push({
          token: PAIRS[i][1],
          value: PAIRS[i][0],
          count: count,
          left: left
        });
      }
    }
    return rows;
  }

  function relaxedValue(s) {
    var total = 0;
    for (var i = 0; i < s.length; i++) {
      var a = SYMBOLS.filter(function (x) { return x[0] === s.charAt(i); })[0];
      var b = SYMBOLS.filter(function (x) { return x[0] === s.charAt(i + 1); })[0];
      if (!a) return NaN;
      total += b && a[1] < b[1] ? -a[1] : a[1];
    }
    return total;
  }

  function parseRoman(raw) {
    var s = String(raw == null ? "" : raw).toUpperCase().replace(/[\s._-]/g, "");
    if (!s) return { error: "Enter a Roman numeral." };
    if (s === "NULLA") {
      return { value: 0, canonical: "nulla", rows: [], zero: true };
    }
    if (/[^IVXLCDM]/.test(s)) {
      return {
        error: "Use only I, V, X, L, C, D and M. \"" +
          s.charAt(s.search(/[^IVXLCDM]/)) + "\" is not a Roman digit."
      };
    }

    var m = /^(M{0,3})(CM|DC{0,3}|CD|C{0,3})(XC|LX{0,3}|XL|X{0,3})(IX|VI{0,3}|IV|I{0,3})$/.exec(s);
    if (!m) {
      var guess = relaxedValue(s);
      var hint = "";
      if (isFinite(guess) && guess > 0 && guess <= 3999) {
        hint = " The standard form of " + guess + " is " + toRoman(guess) + ".";
      }
      if (isFinite(guess) && guess > 3999) {
        hint = " That is " + guess + ", above the 3999 limit of the standard notation.";
      }
      return { error: "That is not a standard Roman numeral." + hint };
    }

    var value = 0;
    value += m[1].length * 1000;
    if (m[2] === "CM") value += 900;
    else if (m[2] === "CD") value += 400;
    else value += m[2].length * 100 + (m[2].charAt(0) === "D" ? 400 : 0);
    if (m[3] === "XC") value += 90;
    else if (m[3] === "XL") value += 40;
    else value += m[3].length * 10 + (m[3].charAt(0) === "L" ? 40 : 0);
    if (m[4] === "IX") value += 9;
    else if (m[4] === "IV") value += 4;
    else value += m[4].length + (m[4].charAt(0) === "V" ? 4 : 0);

    var rows = [];
    var running = 0;
    for (var i = 0; i < s.length; i++) {
      var cur = SYMBOLS.filter(function (x) { return x[0] === s.charAt(i); })[0];
      var next = SYMBOLS.filter(function (x) { return x[0] === s.charAt(i + 1); })[0];
      var subtract = next && cur[1] < next[1];
      running += subtract ? -cur[1] : cur[1];
      rows.push({
        symbol: cur[0],
        value: cur[1],
        action: subtract ? "subtract" : "add",
        running: running
      });
    }

    return {
      value: value,
      canonical: toRoman(value),
      rows: rows,
      zero: false
    };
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
      '<button type="button" id="roman-mode-number" aria-pressed="true">number to Roman</button>' +
      '<button type="button" id="roman-mode-roman" aria-pressed="false">Roman to number</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="roman-value"><span id="roman-value-label">number</span></label>' +
      '<input class="inp" id="roman-value" type="text" inputmode="text" spellcheck="false" autocomplete="off" value="1994">' +
      '<div class="hint" id="roman-value-hint">A whole number from 1 to 3999. Zero is written as nulla.</div>' +
      "</div>" +
      '<div class="samples">' +
      '<button class="chip" type="button" data-roman-sample="4">4</button>' +
      '<button class="chip" type="button" data-roman-sample="9">9</button>' +
      '<button class="chip" type="button" data-roman-sample="40">40</button>' +
      '<button class="chip" type="button" data-roman-sample="1994">1994</button>' +
      '<button class="chip" type="button" data-roman-sample="2024">2024</button>' +
      '<button class="chip" type="button" data-roman-sample="MCMXCIV">MCMXCIV</button>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="roman-clear">clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="roman-copy">copy result</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="roman-result">—</div>' +
      '<div class="callout" data-tone="bad" id="roman-error" hidden><span id="roman-error-text"></span></div>' +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>working</span><button class="copy" type="button" id="roman-copy-steps">copy</button></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th id="roman-step-head">token</th><th class="num">value</th><th class="num">left</th></tr></thead>' +
      '<tbody id="roman-steps"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>symbols</span></div>' +
      '<div class="chips" id="roman-chart"></div>' +
      "</div>" +
      '<div class="note" id="roman-note">Standard form uses subtractive pairs: IV, IX, XL, XC, CD and CM. Additive forms such as IIII are rejected.</div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      modeNumber: root.querySelector("#roman-mode-number"),
      modeRoman: root.querySelector("#roman-mode-roman"),
      value: root.querySelector("#roman-value"),
      valueLabel: root.querySelector("#roman-value-label"),
      valueHint: root.querySelector("#roman-value-hint"),
      result: root.querySelector("#roman-result"),
      error: root.querySelector("#roman-error"),
      errorText: root.querySelector("#roman-error-text"),
      steps: root.querySelector("#roman-steps"),
      stepHead: root.querySelector("#roman-step-head"),
      chart: root.querySelector("#roman-chart"),
      note: root.querySelector("#roman-note"),
      copy: root.querySelector("#roman-copy"),
      copySteps: root.querySelector("#roman-copy-steps"),
      clear: root.querySelector("#roman-clear")
    };

    var mode = "number";
    var last = null;

    el.chart.innerHTML = SYMBOLS.map(function (s) {
      return '<span class="chip">' + s[0] + " = " + s[1] + "</span>";
    }).join("");

    function setMode(next) {
      mode = next;
      el.modeNumber.setAttribute("aria-pressed", next === "number" ? "true" : "false");
      el.modeRoman.setAttribute("aria-pressed", next === "roman" ? "true" : "false");
      el.valueLabel.textContent = next === "number" ? "number" : "Roman numeral";
      el.valueHint.textContent = next === "number"
        ? "A whole number from 1 to 3999. Zero is written as nulla."
        : "I, V, X, L, C, D and M. Lowercase and spaces are accepted.";
      el.value.value = next === "number" ? "1994" : "MCMXCIV";
      paint();
    }

    function showError(message) {
      el.result.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = message;
      el.steps.innerHTML = "";
      last = null;
    }

    function paint() {
      var raw = el.value.value;
      if (mode === "number") {
        var text = String(raw).trim();
        if (!text) return showError("Enter a number.");
        if (!/^\d+$/.test(text)) {
          return showError("Use a whole number with no decimal point or sign.");
        }
        var n = Number(text);
        if (!isFinite(n) || n < 0) return showError("Enter a whole number from 0 to 3999.");
        if (n > 3999) return showError("Standard Roman numerals stop at 3999 (MMMCMXCIX).");
        el.error.hidden = true;
        var roman = toRoman(n);
        el.result.textContent = roman;
        var steps = stepsFor(n);
        el.stepHead.textContent = "token";
        el.steps.innerHTML = steps.map(function (s) {
          return "<tr><td class=\"mono\">" + s.token + "</td><td class=\"num\">" +
            s.value + " × " + s.count + "</td><td class=\"num\">" + s.left + "</td></tr>";
        }).join("");
        last = {
          result: roman,
          steps: steps.map(function (s) {
            return s.token + " = " + s.value + " (×" + s.count + "), " + s.left + " left";
          }).join("\n")
        };
        el.note.textContent = n === 0
          ? "Nulla is the Latin word for nothing. Classical notation had no zero symbol."
          : "The greedy table subtracts the largest value that still fits, which gives the standard form.";
      } else {
        var parsed = parseRoman(raw);
        if (parsed.error) return showError(parsed.error);
        el.error.hidden = true;
        el.result.textContent = String(parsed.value);
        el.stepHead.textContent = "symbol";
        if (parsed.zero) {
          el.steps.innerHTML = '<tr><td class="mono">nulla</td><td class="num">0</td><td class="num">0</td></tr>';
        } else {
          el.steps.innerHTML = parsed.rows.map(function (s) {
            return "<tr><td class=\"mono\">" + s.symbol + "</td><td class=\"num\">" +
              (s.action === "subtract" ? "−" : "+") + s.value + "</td><td class=\"num\">" +
              s.running + "</td></tr>";
          }).join("");
        }
        last = {
          result: String(parsed.value),
          steps: parsed.zero
            ? "nulla = 0"
            : parsed.rows.map(function (s) {
                return s.symbol + " " + (s.action === "subtract" ? "−" : "+") +
                  s.value + " = " + s.running;
              }).join("\n")
        };
        el.note.textContent = parsed.zero
          ? "Nulla is the Latin word for nothing. Classical notation had no zero symbol."
          : "A smaller symbol before a larger one is subtracted. The parser accepts only the standard pairs.";
      }
    }

    el.modeNumber.addEventListener("click", function () { setMode("number"); });
    el.modeRoman.addEventListener("click", function () { setMode("roman"); });
    TK.on(el.value, "input", TK.debounce(paint, 90));

    TK.$$("[data-roman-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        el.value.value = btn.getAttribute("data-roman-sample");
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

    el.copySteps.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copySteps, last.steps);
    });

    paint();
  }

  render.about =
    "<p><b>The model.</b> Roman notation is a greedy sum. Each step takes " +
    "the largest value that still fits: 1994 becomes M (1000), CM (900), XC " +
    "(90) and IV (4). The parser runs the same table in reverse, adding a " +
    "symbol or subtracting it when a smaller symbol sits before a larger one. " +
    "Only the six standard subtractive pairs are accepted, so IIII and VX are " +
    "rejected rather than quietly read as 4 and 5.</p>" +
    "<p><b>Limits.</b> Standard Roman numerals run from 1 to 3999, written " +
    "MMMCMXCIX at the top. Zero is shown as nulla, the Latin word for " +
    "nothing; classical notation had no zero symbol. Numbers above 3999 need " +
    "an overbar or another extension, which this tool does not invent.</p>" +
    "<p><b>Privacy.</b> The conversion runs in this tab. Nothing is uploaded " +
    "or stored.</p>";

  TK.mount("roman", render);
})();
