/* ==========================================================================
   Toolbench — percentage calculator
   Five questions in one box: what is X% of Y, what percent is X of Y,
   percentage change, and adding or removing a percentage.
   ========================================================================== */

(function () {
  "use strict";

  var MODES = {
    of: {
      label: "What is X% of Y?",
      a: { label: "percent", unit: "%" },
      b: { label: "value", unit: "" },
      formula: "result = X / 100 x Y",
      calc: function (a, b) {
        return {
          value: (a / 100) * b,
          other: ((100 - a) / 100) * b,
          otherLabel: "the remaining " + (100 - a) + "% is",
          work:
            "result = " +
            a +
            " / 100 x " +
            b +
            "\nthe rest (" +
            (100 - a) +
            "%) is " +
            (100 - a) +
            " / 100 x " +
            b
        };
      }
    },
    is: {
      label: "X is what percent of Y?",
      a: { label: "value", unit: "" },
      b: { label: "total", unit: "" },
      formula: "result = X / Y x 100",
      needsB: true,
      calc: function (a, b) {
        return {
          value: (a / b) * 100,
          other: b - a,
          otherLabel: "the rest of the total is",
          work:
            "result = " +
            a +
            " / " +
            b +
            " x 100" +
            "\n" +
            a +
            " out of " +
            b +
            " is " +
            ((a / b) * 100).toFixed(4) +
            "%"
        };
      }
    },
    change: {
      label: "Percentage change from A to B",
      a: { label: "from", unit: "" },
      b: { label: "to", unit: "" },
      formula: "result = (B - A) / A x 100",
      needsA: true,
      calc: function (a, b) {
        var diff = b - a;
        var dir = diff > 0 ? "an increase" : diff < 0 ? "a decrease" : "no change";
        return {
          value: (diff / a) * 100,
          other: diff,
          otherLabel: "absolute change is",
          work:
            "result = (" +
            b +
            " - " +
            a +
            ") / " +
            a +
            " x 100\n" +
            b +
            " is " +
            dir +
            " of " +
            a +
            "\nabsolute change " +
            (diff >= 0 ? "+" : "") +
            diff
        };
      }
    },
    add: {
      label: "Add X% to Y",
      a: { label: "percent", unit: "%" },
      b: { label: "value", unit: "" },
      formula: "result = Y x (1 + X / 100)",
      calc: function (a, b) {
        var value = b * (1 + a / 100);
        return {
          value: value,
          other: value - b,
          otherLabel: "the amount added is",
          work:
            "result = " +
            b +
            " x (1 + " +
            a +
            " / 100)\nthe amount added is " +
            (value - b)
        };
      }
    },
    sub: {
      label: "Subtract X% from Y",
      a: { label: "percent", unit: "%" },
      b: { label: "value", unit: "" },
      formula: "result = Y x (1 - X / 100)",
      calc: function (a, b) {
        var value = b * (1 - a / 100);
        return {
          value: value,
          other: b - value,
          otherLabel: "the amount removed is",
          work:
            "result = " +
            b +
            " x (1 - " +
            a +
            " / 100)\nthe amount removed is " +
            (b - value)
        };
      }
    }
  };

  function fmtNum(n) {
    if (!isFinite(n)) return "—";
    if (Math.abs(n - Math.round(n)) < 1e-9) return TK.fmt(Math.round(n), 0);
    return TK.fmt(n, 4);
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Question</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="percentage-mode"><span>mode</span></label>' +
      '<select class="sel" id="percentage-mode">' +
      Object.keys(MODES)
        .map(function (key) {
          return (
            '<option value="' +
            key +
            '">' +
            TK.esc(MODES[key].label) +
            "</option>"
          );
        })
        .join("") +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="percentage-a"><span id="percentage-a-label">percent</span>' +
      '<b id="percentage-a-unit">%</b></label>' +
      '<input class="inp" id="percentage-a" type="number" inputmode="decimal" step="any" value="15">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="percentage-b"><span id="percentage-b-label">value</span>' +
      '<b id="percentage-b-unit"></b></label>' +
      '<input class="inp" id="percentage-b" type="number" inputmode="decimal" step="any" value="200">' +
      "</div>" +
      '<p class="hint" id="percentage-formula">result = X / 100 x Y</p>' +
      "</div>" +
      "</div>" +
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
      resultLabel: root.querySelector("#percentage-result-label"),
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

    function paint() {
      var mode = MODES[el.mode.value] || MODES.of;

      el.aLabel.textContent = mode.a.label;
      el.aUnit.textContent = mode.a.unit;
      el.bLabel.textContent = mode.b.label;
      el.bUnit.textContent = mode.b.unit;
      el.formula.textContent = mode.formula;
      el.resultLabel.textContent = "result";

      var a = TK.num(el.a.value, NaN);
      var b = TK.num(el.b.value, NaN);

      if (!isFinite(a) || !isFinite(b)) {
        fail("Enter two numbers.");
        return;
      }

      if (mode.needsB && b === 0) {
        fail("The total is zero, and a share of zero has no percentage.");
        return;
      }

      if (mode.needsA && a === 0) {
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
        fail("Percentage change from zero is not defined. There is no base to divide by.");
        return;
      }

      var r = mode.calc(a, b);

      if (!isFinite(r.value)) {
        fail("That does not produce a number. Check the two values.");
        return;
      }

      var pct = el.mode.value === "is" || el.mode.value === "change";
      var shown = fmtNum(r.value) + (pct ? "%" : "");

      el.error.hidden = true;
      el.result.textContent = shown;
      el.resultStat.textContent = shown;
      el.otherLabel.textContent = r.otherLabel;
      el.other.textContent = fmtNum(r.other);
      el.work.textContent = r.work;

      el.lineLabel.textContent = pct ? "percentage" : "result";
      el.line.textContent = pct ? fmtNum(r.value) + "%" : fmtNum(r.value);

      if (el.mode.value === "of") {
        el.frac.textContent = a + "% of " + b;
      } else if (el.mode.value === "is") {
        el.frac.textContent = a + " of " + b;
      } else if (el.mode.value === "change") {
        el.frac.textContent = (b - a >= 0 ? "+" : "") + fmtNum(b - a) + " absolute";
      } else {
        el.frac.textContent = b + (el.mode.value === "add" ? " + " : " - ") + a + "%";
      }

      last = { text: el.lineLabel.textContent + ": " + el.line.textContent, value: r.value };
    }

    TK.on(el.mode, "change", paint);
    TK.on(el.a, "input", TK.debounce(paint, 120));
    TK.on(el.b, "input", TK.debounce(paint, 120));

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copy(last.text).then(
        function () {
          TK.toast("Answer copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    el.copyLine.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copy(el.line.textContent).then(
        function () {
          TK.toast("Copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>Five questions.</b> The mode picker changes which two numbers the " +
    "page wants and what it does with them: a share of a value, a value as a " +
    "share of a total, the percentage change between two values, and adding or " +
    "removing a percentage. The working is shown under the answer so you can see " +
    "the substitution, not just the number.</p>" +
    "<p><b>Where the maths stops.</b> A share of zero has no percentage, and " +
    "percentage change from zero has no base to divide by, so both are refused " +
    "with an explanation instead of a zero or a division by zero. Negative " +
    "values are allowed and keep their sign: a change from -10 to -5 is a " +
    "decrease of 50%, which is what the formula says even though it reads oddly " +
    "in words.</p>" +
    "<p><b>Privacy.</b> Everything is computed in the page. Nothing is sent " +
    "anywhere.</p>";

  TK.mount("percentage", render);
})();
