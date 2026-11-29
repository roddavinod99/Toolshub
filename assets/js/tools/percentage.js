/* ==========================================================================
   Devstackio Tools — percentage calculator
   Rebuilt from scratch. Six percentage questions: a share of a value, a value
   as a share of a total, percentage change between two values, adding or
   removing a percentage, and reversing a percentage increase or decrease to
   find the original figure. The working is shown under every answer. Nothing
   leaves the page.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- modes ---------- */
  var MODES = [
    {
      id: "of",
      label: "What is X% of Y?",
      aLabel: "percent",
      aUnit: "%",
      bLabel: "value",
      bUnit: "",
      formula: "result = X / 100 x Y",
      needsB: false,
      needsA: false,
      calc: function (a, b) {
        var value = (a / 100) * b;
        return {
          value: value,
          other: ((100 - a) / 100) * b,
          otherLabel: "the remaining " + (100 - a) + "% is",
          frac: a + "% of " + b,
          work: "result = " + a + " / 100 x " + b +
            "\nthe rest (" + (100 - a) + ")% is " +
            ((100 - a) / 100) * b
        };
      }
    },
    {
      id: "is",
      label: "X is what percent of Y?",
      aLabel: "value",
      aUnit: "",
      bLabel: "total",
      bUnit: "",
      formula: "result = X / Y x 100",
      needsB: true,
      needsA: false,
      calc: function (a, b) {
        var value = (a / b) * 100;
        return {
          value: value,
          other: b - a,
          otherLabel: "the rest of the total is",
          frac: a + " of " + b,
          work: "result = " + a + " / " + b + " x 100" +
            "\n" + a + " out of " + b + " is " +
            value.toFixed(4) + "%"
        };
      }
    },
    {
      id: "change",
      label: "Percentage change from A to B",
      aLabel: "from",
      aUnit: "",
      bLabel: "to",
      bUnit: "",
      formula: "result = (B - A) / A x 100",
      needsB: true,
      needsA: true,
      calc: function (a, b) {
        var diff = b - a;
        var dir = diff > 0 ? "an increase" : diff < 0 ? "a decrease" : "no change";
        return {
          value: (diff / a) * 100,
          other: diff,
          otherLabel: "absolute change is",
          frac: (diff >= 0 ? "+" : "") + diff + " absolute",
          work: "result = (" + b + " - " + a + ") / " + a + " x 100" +
            "\n" + b + " is " + dir + " of " + a +
            "\nabsolute change " + (diff >= 0 ? "+" : "") + diff
        };
      }
    },
    {
      id: "add",
      label: "Add X% to Y",
      aLabel: "percent",
      aUnit: "%",
      bLabel: "value",
      bUnit: "",
      formula: "result = Y x (1 + X / 100)",
      needsB: false,
      needsA: false,
      calc: function (a, b) {
        var value = b * (1 + a / 100);
        return {
          value: value,
          other: value - b,
          otherLabel: "the amount added is",
          frac: b + " + " + a + "%",
          work: "result = " + b + " x (1 + " + a + " / 100)" +
            "\nthe amount added is " + (value - b)
        };
      }
    },
    {
      id: "sub",
      label: "Subtract X% from Y",
      aLabel: "percent",
      aUnit: "%",
      bLabel: "value",
      bUnit: "",
      formula: "result = Y x (1 - X / 100)",
      needsB: false,
      needsA: false,
      calc: function (a, b) {
        var value = b * (1 - a / 100);
        return {
          value: value,
          other: b - value,
          otherLabel: "the amount removed is",
          frac: b + " - " + a + "%",
          work: "result = " + b + " x (1 - " + a + " / 100)" +
            "\nthe amount removed is " + (b - value)
        };
      }
    },
    {
      id: "reverse",
      label: "Y is X% more than what? (reverse)",
      aLabel: "percent",
      aUnit: "%",
      bLabel: "value",
      bUnit: "",
      formula: "result = Y / (1 + X / 100)",
      needsB: false,
      needsA: false,
      calc: function (a, b) {
        var value = b / (1 + a / 100);
        return {
          value: value,
          other: b - value,
          otherLabel: "the increase was",
          frac: b + " is " + a + "% more than",
          work: "result = " + b + " / (1 + " + a + " / 100)" +
            "\nthe increase was " + (b - value)
        };
      }
    },
    {
      id: "reverse-down",
      label: "Y is X% less than what? (reverse)",
      aLabel: "percent",
      aUnit: "%",
      bLabel: "value",
      bUnit: "",
      formula: "result = Y / (1 - X / 100)",
      needsB: false,
      needsA: false,
      calc: function (a, b) {
        var value = b / (1 - a / 100);
        return {
          value: value,
          other: value - b,
          otherLabel: "the decrease was",
          frac: b + " is " + a + "% less than",
          work: "result = " + b + " / (1 - " + a + " / 100)" +
            "\nthe decrease was " + (value - b)
        };
      }
    }
  ];

  /* ---------- formatting ---------- */

  function fmtNum(n) {
    if (!isFinite(n)) return "—";
    if (Math.abs(n - Math.round(n)) < 1e-9) {
      return TK.fmt(Math.round(n), 0);
    }
    return TK.fmt(n, 4);
  }

  function pctNum(n) {
    if (!isFinite(n)) return "—";
    return fmtNum(n) + "%";
  }

  /* ---------- render ---------- */

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      /* ---- input pane ---- */
      '<div class="pane">' +
      '<div class="pane-h"><b>Question</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="percentage-mode"><span>mode</span></label>' +
      '<select class="sel" id="percentage-mode" aria-label="percentage question type">' +
      (function () {
        var opts = "";
        for (var m = 0; m < MODES.length; m++) {
          opts += '<option value="' + MODES[m].id + '">' +
            TK.esc(MODES[m].label) + "</option>";
        }
        return opts;
      })() +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="percentage-a"><span id="percentage-a-label">percent</span>' +
      '<b id="percentage-a-unit">%</b></label>' +
      '<input class="inp" id="percentage-a" type="number" inputmode="decimal" step="any" value="15" aria-label="first value">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="percentage-b"><span id="percentage-b-label">value</span>' +
      '<b id="percentage-b-unit"></b></label>' +
      '<input class="inp" id="percentage-b" type="number" inputmode="decimal" step="any" value="200" aria-label="second value">' +
      "</div>" +
      '<p class="hint" id="percentage-formula">result = X / 100 x Y</p>' +
      "</div>" +
      "</div>" +
      /* ---- answer pane ---- */
      '<div class="pane">' +
      '<div class="pane-h"><b>Answer</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="percentage-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="percentage-result">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span id="percentage-result-label">result</span>' +
      '<b id="percentage-result-stat">—</b></div>' +
      '<div class="stat"><span id="percentage-other-label">the other part</span>' +
      '<b id="percentage-other">—</b></div>' +
      '<div class="stat"><span>how it reads</span><b id="percentage-frac">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="percentage-work">—</div>' +
      "</div>" +
      '<div class="field" id="percentage-error" hidden>' +
      '<div class="callout" data-tone="bad" id="percentage-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>as a copyable line</span></div>' +
      '<div class="out-line"><span id="percentage-line-label">result</span>' +
      '<b class="mono" id="percentage-line">—</b>' +
      '<button class="copy" type="button" id="percentage-copy-line">copy</button></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      mode: root.querySelector("#percentage-mode"),
      a: root.querySelector("#percentage-a"),
      b: root.querySelector("#percentage-b"),
      aLabel: root.querySelector("#percentage-a-label"),
      aUnit: root.querySelector("#percentage-a-unit"),
      bLabel: root.querySelector("#percentage-b-label"),
      bUnit: root.querySelector("#percentage-b-unit"),
      formula: root.querySelector("#percentage-formula"),
      result: root.querySelector("#percentage-result"),
      resultStat: root.querySelector("#percentage-result-stat"),
      otherLabel: root.querySelector("#percentage-other-label"),
      other: root.querySelector("#percentage-other"),
      frac: root.querySelector("#percentage-frac"),
      work: root.querySelector("#percentage-work"),
      error: root.querySelector("#percentage-error"),
      errorText: root.querySelector("#percentage-error-text"),
      lineLabel: root.querySelector("#percentage-line-label"),
      line: root.querySelector("#percentage-line"),
      copy: root.querySelector("#percentage-copy"),
      copyLine: root.querySelector("#percentage-copy-line")
    };

    var last = null;

    function fail(msg) {
      el.result.textContent = "—";
      el.resultStat.textContent = "—";
      el.other.textContent = "—";
      el.frac.textContent = "—";
      el.work.textContent = "—";
      el.line.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function modeFor(id) {
      for (var m = 0; m < MODES.length; m++) {
        if (MODES[m].id === id) return MODES[m];
      }
      return MODES[0];
    }

    function paint() {
      var mode = modeFor(el.mode.value);

      el.aLabel.textContent = mode.aLabel;
      el.aUnit.textContent = mode.aUnit;
      el.bLabel.textContent = mode.bLabel;
      el.bUnit.textContent = mode.bUnit;
      el.formula.textContent = mode.formula;

      var a = TK.num(el.a.value, NaN);
      var b = TK.num(el.b.value, NaN);

      if (!isFinite(a) || !isFinite(b)) {
        fail("Enter two numbers.");
        return;
      }

      /* division-by-zero guards specific to each mode */
      if (mode.id === "is" && b === 0) {
        fail("A share of zero has no percentage.");
        return;
      }
      if (mode.id === "change" && a === 0) {
        if (b === 0) {
          el.error.hidden = true;
          el.result.textContent = "0%";
          el.resultStat.textContent = "0%";
          el.other.textContent = "0";
          el.otherLabel.textContent = "absolute change is";
          el.frac.textContent = "0 of 0";
          el.work.textContent = "both values are zero, so nothing changed";
          el.lineLabel.textContent = "percentage change";
          el.line.textContent = "0%";
          last = { text: "percentage change: 0%", value: 0 };
          return;
        }
        fail("Percentage change from zero has no base to divide by.");
        return;
      }
      if (mode.id === "reverse-down" && a >= 100) {
        fail("A value cannot be 100% or more less than its original.");
        return;
      }

      var r = mode.calc(a, b);
      if (!isFinite(r.value)) {
        fail("Those values do not produce a number.");
        return;
      }

      var isPct = (mode.id === "is" || mode.id === "change");
      var shown = isPct ? pctNum(r.value) : fmtNum(r.value);

      el.error.hidden = true;
      el.result.textContent = shown;
      el.resultStat.textContent = shown;
      el.otherLabel.textContent = r.otherLabel;
      el.other.textContent = fmtNum(r.other);
      el.work.textContent = r.work;
      el.frac.textContent = r.frac;

      el.lineLabel.textContent = isPct ? "percentage" : "result";
      el.line.textContent = isPct ? pctNum(r.value) : fmtNum(r.value);

      last = {
        text: el.lineLabel.textContent + ": " + el.line.textContent,
        value: r.value,
        mode: mode.id
      };
    }

    TK.on(el.mode, "change", paint);
    TK.on(el.a, "input", TK.debounce(paint, 120));
    TK.on(el.b, "input", TK.debounce(paint, 120));

    el.copy.addEventListener("click", function () {
      if (!last) {
        TK.toast("Nothing to copy yet");
        return;
      }
      TK.copy(last.text).then(
        function () { TK.toast("Answer copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    el.copyLine.addEventListener("click", function () {
      if (!last) {
        TK.toast("Nothing to copy yet");
        return;
      }
      TK.copy(el.line.textContent).then(
        function () { TK.toast("Copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    paint();
  }

  render.about =
    "<p><b>Six questions.</b> The mode picker changes which two numbers the " +
    "page wants and what it does with them: a share of a value, a value as a " +
    "share of a total, the percentage change between two values, adding or " +
    "removing a percentage, and reversing an increase or a decrease to find the " +
    "original figure. The working is shown under the answer so you can see the " +
    "substitution, not just the number.</p>" +
    "<p><b>Reverse percentage.</b> A common real case is a price that already " +
    "includes tax or a salary that already includes a raise. Reverse mode " +
    "divides by (1 + rate) or (1 - rate) to recover the figure before the " +
    "change was applied.</p>" +
    "<p><b>Where the maths stops.</b> A share of zero has no percentage, and " +
    "percentage change from zero has no base to divide by, so both are refused " +
    "with an explanation instead of a zero or a division by zero. Negative " +
    "values keep their sign: a change from -10 to -5 is a decrease of 50%, " +
    "which is what the formula says.</p>" +
    "<p><b>Privacy.</b> Everything is computed in the page. Nothing is sent " +
    "anywhere.</p>";

  TK.mount("percentage", render);
})();
