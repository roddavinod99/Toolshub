/* ==========================================================================
   Devstackio Tools — Simple Calculator
   Four-function desk calculator: add, subtract, multiply, divide, percent,
   sign, memory and a running history. Immediate execution, so the display
   always shows one number and the line above shows what produced it.
   Client-side only; memory and history stay in this browser.
   ========================================================================== */

(function () {
  "use strict";

  var KEYS = [
    [
      { label: "AC", action: "clear", cls: "calc-btn--clear", aria: "clear all" },
      { label: "⌫", action: "back", cls: "calc-btn--back", aria: "backspace" },
      { label: "%", action: "percent", cls: "calc-btn--const", aria: "percent" },
      { label: "÷", action: "op", value: "÷", cls: "calc-btn--op", aria: "divide" }
    ],
    [
      { label: "7", action: "digit", value: "7" },
      { label: "8", action: "digit", value: "8" },
      { label: "9", action: "digit", value: "9" },
      { label: "×", action: "op", value: "×", cls: "calc-btn--op", aria: "multiply" }
    ],
    [
      { label: "4", action: "digit", value: "4" },
      { label: "5", action: "digit", value: "5" },
      { label: "6", action: "digit", value: "6" },
      { label: "−", action: "op", value: "−", cls: "calc-btn--op", aria: "minus" }
    ],
    [
      { label: "1", action: "digit", value: "1" },
      { label: "2", action: "digit", value: "2" },
      { label: "3", action: "digit", value: "3" },
      { label: "+", action: "op", value: "+", cls: "calc-btn--op", aria: "plus" }
    ],
    [
      { label: "±", action: "sign", cls: "calc-btn--const", aria: "change sign" },
      { label: "0", action: "digit", value: "0" },
      { label: ".", action: "dot", cls: "calc-btn--num", aria: "decimal point" },
      { label: "=", action: "equals", cls: "calc-btn--eq", aria: "equals" }
    ]
  ];

  /* Twelve significant digits removes the binary noise a reader does not
     want (0.1 + 0.2 shows 0.3) while leaving more precision than the
     display needs. Outside 1e-9..1e15 the exponent form is shorter. */
  function fmt(n) {
    if (!isFinite(n)) return "Error";
    if (n === 0) return "0";
    var abs = Math.abs(n);
    if (abs >= 1e15 || abs < 1e-9) {
      return n
        .toExponential(9)
        .replace(/\.?0+e/, "e")
        .replace("e+", "e");
    }
    return String(Number(n.toPrecision(12)));
  }

  function apply(a, op, b) {
    if (op === "+") return a + b;
    if (op === "−") return a - b;
    if (op === "×") return a * b;
    if (op === "÷") return b === 0 ? null : a / b;
    return b;
  }

  function render(root) {
    var rows = KEYS.map(function (row) {
      return (
        '<div class="calc-row calc-row--4">' +
        row
          .map(function (k) {
            var cls = "calc-btn " + (k.cls || "calc-btn--num");
            var attrs = ' data-action="' + k.action + '"';
            if (k.value !== undefined) attrs += ' data-value="' + k.value + '"';
            if (k.aria) attrs += ' aria-label="' + k.aria + '"';
            return (
              '<button class="' + cls + '" type="button"' + attrs + ">" +
              k.label + "</button>"
            );
          })
          .join("") +
        "</div>"
      );
    }).join("");

    root.innerHTML =
      '<div class="wb" style="max-width:420px;margin-inline:auto">' +
      '<div class="calc-toolbar">' +
      '<div class="calc-toolbar-left">' +
      '<button class="btn btn--quiet btn--sm" type="button" data-mem="clear" aria-label="clear memory">mc</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" data-mem="recall" aria-label="recall memory">mr</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" data-mem="add" aria-label="add to memory">m+</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" data-mem="sub" aria-label="subtract from memory">m−</button>' +
      "</div>" +
      '<div class="calc-toolbar-right">' +
      '<span class="calc-memory-indicator" id="sc-memory" hidden>M 0</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sc-history-btn" aria-expanded="false">history</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sc-copy">copy</button>' +
      "</div>" +
      "</div>" +

      '<div class="calc-display">' +
      '<div class="calc-display-expr" id="sc-expr" aria-hidden="true">&nbsp;</div>' +
      '<div class="calc-display-result" id="sc-display" role="status" aria-live="polite">0</div>' +
      "</div>" +

      '<div class="calc-keypad">' + rows + "</div>" +

      '<div class="calc-history" id="sc-history" hidden>' +
      '<div class="calc-history-header"><b>History</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sc-history-clear">clear</button></div>' +
      '<div class="calc-history-list" id="sc-history-list"></div>' +
      "</div>" +

      '<p class="hint">Type with the keyboard too: digits, + − * /, Enter for equals, ' +
      "Backspace to delete, Escape to clear. On this page / divides, so use the search box " +
      "or Ctrl K to search.</p>" +
      "</div>";

    var els = {
      expr: root.querySelector("#sc-expr"),
      display: root.querySelector("#sc-display"),
      memory: root.querySelector("#sc-memory"),
      history: root.querySelector("#sc-history"),
      historyList: root.querySelector("#sc-history-list"),
      historyBtn: root.querySelector("#sc-history-btn"),
      historyClear: root.querySelector("#sc-history-clear"),
      copy: root.querySelector("#sc-copy")
    };

    var state = {
      display: "0",
      acc: null,
      pending: null,
      fresh: true,
      tape: "",
      memory: TK.load("simple-calc.memory", 0),
      history: TK.load("simple-calc.history", [])
    };

    if (!isFinite(state.memory)) state.memory = 0;
    if (!Array.isArray(state.history)) state.history = [];

    function current() {
      var n = parseFloat(state.display);
      return isFinite(n) ? n : 0;
    }

    function paint() {
      els.display.textContent = state.display;
      els.expr.textContent = state.tape || "\u00a0";
      els.memory.hidden = state.memory === 0;
      els.memory.textContent = "M " + fmt(state.memory);
    }

    function setError(text) {
      state.display = "Error";
      state.tape = text;
      state.acc = null;
      state.pending = null;
      state.fresh = true;
      paint();
      TK.announce(text);
    }

    function remember(expr, result) {
      state.history.unshift({ expr: expr, result: result });
      if (state.history.length > 20) state.history.length = 20;
      TK.save("simple-calc.history", state.history);
      renderHistory();
    }

    function renderHistory() {
      if (!state.history.length) {
        els.historyList.innerHTML =
          '<div class="calc-history-empty">Nothing worked out yet.</div>';
        return;
      }
      els.historyList.innerHTML = state.history
        .map(function (h, i) {
          return (
            '<div class="calc-history-item" role="button" tabindex="0" data-history="' +
            i + '"><span class="calc-history-expr">' + TK.esc(h.expr) +
            '</span><span class="calc-history-result">' + TK.esc(h.result) +
            "</span></div>"
          );
        })
        .join("");
    }

    function digit(d) {
      if (state.display === "Error") reset(false);
      if (state.fresh) {
        state.display = d;
        state.fresh = false;
        return paint();
      }
      if (state.display === "0") {
        state.display = d;
      } else if (state.display.replace(/[-.]/g, "").length < 15) {
        state.display += d;
      }
      paint();
    }

    function dot() {
      if (state.display === "Error") reset(false);
      if (state.fresh) {
        state.display = "0.";
        state.fresh = false;
      } else if (state.display.indexOf(".") === -1) {
        state.display += ".";
      }
      paint();
    }

    function operator(op) {
      if (state.display === "Error") return;
      if (state.pending !== null && !state.fresh) {
        var result = apply(state.acc, state.pending, current());
        if (result === null) return setError("Cannot divide by zero.");
        state.acc = result;
        state.display = fmt(result);
      } else if (state.acc === null || !state.fresh) {
        state.acc = current();
      }
      state.pending = op;
      state.fresh = true;
      state.tape = fmt(state.acc) + " " + op;
      paint();
    }

    function equals() {
      if (state.display === "Error") return;
      if (state.pending === null) {
        state.tape = fmt(current()) + " =";
        state.fresh = true;
        return paint();
      }
      var right = current();
      var result = apply(state.acc, state.pending, right);
      if (result === null) return setError("Cannot divide by zero.");
      var expr = fmt(state.acc) + " " + state.pending + " " + fmt(right);
      state.tape = expr + " =";
      state.display = fmt(result);
      state.acc = null;
      state.pending = null;
      state.fresh = true;
      remember(expr + " =", state.display);
      TK.announce(expr + " equals " + state.display);
      paint();
    }

    function percent() {
      if (state.display === "Error") return;
      state.display = fmt(current() / 100);
      state.fresh = true;
      paint();
    }

    function sign() {
      if (state.display === "Error") return;
      if (state.display === "0") return;
      state.display =
        state.display.charAt(0) === "-"
          ? state.display.slice(1)
          : "-" + state.display;
      paint();
    }

    function back() {
      if (state.display === "Error") return reset(false);
      if (state.fresh) return;
      state.display = state.display.slice(0, -1) || "0";
      if (state.display === "-") state.display = "0";
      paint();
    }

    function reset(announce) {
      state.display = "0";
      state.acc = null;
      state.pending = null;
      state.fresh = true;
      state.tape = "";
      paint();
      if (announce) TK.announce("Cleared");
    }

    function act(action, value) {
      if (action === "digit") digit(value);
      else if (action === "dot") dot();
      else if (action === "op") operator(value);
      else if (action === "equals") equals();
      else if (action === "percent") percent();
      else if (action === "sign") sign();
      else if (action === "back") back();
      else if (action === "clear") reset(true);
    }

    /* ------------------------------------------------------------- memory */

    function memory(action) {
      if (action === "clear") {
        state.memory = 0;
        TK.toast("Memory cleared");
      } else if (action === "recall") {
        state.display = fmt(state.memory);
        state.fresh = true;
      } else if (action === "add" || action === "sub") {
        if (state.display === "Error") return;
        state.memory += action === "add" ? current() : -current();
        state.fresh = true;
        TK.toast(action === "add" ? "Added to memory" : "Subtracted from memory");
      }
      TK.save("simple-calc.memory", state.memory);
      paint();
    }

    /* ------------------------------------------------------------- wiring */

    root.addEventListener("click", function (e) {
      var mem = e.target.closest("[data-mem]");
      if (mem) {
        memory(mem.getAttribute("data-mem"));
        if (e.detail > 0) mem.blur();
        return;
      }
      var key = e.target.closest("button[data-action]");
      if (key) {
        act(key.getAttribute("data-action"), key.getAttribute("data-value"));
        /* A mouse click leaves the button focused, and the next Enter would
           re-press it rather than mean "equals". Blur only for pointer
           clicks, so a keyboard user tabbing through keeps their place. */
        if (e.detail > 0) key.blur();
      }
    });

    els.historyList.addEventListener("click", function (e) {
      var item = e.target.closest("[data-history]");
      if (!item) return;
      var entry = state.history[Number(item.getAttribute("data-history"))];
      if (!entry) return;
      state.display = entry.result;
      state.acc = null;
      state.pending = null;
      state.fresh = true;
      state.tape = entry.expr;
      paint();
    });

    els.historyList.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var item = e.target.closest("[data-history]");
      if (!item) return;
      e.preventDefault();
      item.click();
    });

    els.historyBtn.addEventListener("click", function () {
      var open = els.history.hidden;
      els.history.hidden = !open;
      els.historyBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });

    els.historyClear.addEventListener("click", function () {
      state.history = [];
      TK.save("simple-calc.history", state.history);
      renderHistory();
      TK.toast("History cleared");
    });

    els.copy.addEventListener("click", function () {
      TK.copy(state.display).then(
        function () { TK.toast("Copied " + state.display); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    /* ----------------------------------------------------------- keyboard */

    function mapKey(e) {
      var k = e.key;
      if (k >= "0" && k <= "9") return ["digit", k];
      if (k === "." || k === ",") return ["dot"];
      if (k === "+") return ["op", "+"];
      if (k === "-") return ["op", "−"];
      if (k === "*" || k === "x" || k === "X") return ["op", "×"];
      if (k === "%") return ["percent"];
      if (k === "Enter" || k === "=") return ["equals"];
      if (k === "Backspace") return ["back"];
      if (k === "Escape" || k === "Delete") return ["clear"];
      return null;
    }

    /* "/" is the site-wide search shortcut, bound on document by site.js.
       A calculator page is the one place where the key means division, so
       this capture listener takes it before site.js sees it. Ctrl K still
       opens search, and the hint under the keypad says so. The reader's
       keys toggle turns it off like any other single-key shortcut. */
    document.addEventListener(
      "keydown",
      function (e) {
        if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
        if (window.TB_keysEnabled && !window.TB_keysEnabled()) return;
        var el = document.activeElement;
        var tag = el ? el.tagName : "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        e.preventDefault();
        e.stopPropagation();
        act("op", "÷");
      },
      true
    );

    document.addEventListener("keydown", function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var el = document.activeElement;
      var tag = el ? el.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      /* A focused button already activates on Enter or Space; doing both
         would run the action twice. */
      var onButton = el && el.tagName === "BUTTON" && root.contains(el);
      if (onButton && (e.key === "Enter" || e.key === " ")) return;

      var mapped = mapKey(e);
      if (!mapped) return;
      e.preventDefault();
      e.stopPropagation();
      act(mapped[0], mapped[1]);
    });

    renderHistory();
    paint();
  }

  render.about =
    "<p><b>How it works.</b> This is a four-function desk calculator: it works out one " +
    "operation at a time, in the order you press the keys. The line above the display shows " +
    "the operation that produced the number below it. For a whole expression with brackets, " +
    "powers and functions, use the scientific calculator.</p>" +
    "<p><b>Percent.</b> The percent key divides the displayed number by 100. That is the " +
    "literal reading: 50 then % shows 0.5. Some desk calculators add a percentage of the " +
    "first operand instead (200 + 10 % = 220); this one does not, because that rule surprises " +
    "people when they want a plain conversion.</p>" +
    "<p><b>Memory.</b> M+ adds the displayed number to memory, M− subtracts it, MR puts the " +
    "stored number back on the display and MC clears it. Memory and the last 20 results are " +
    "kept in this browser's local storage, so they survive a reload. They are not uploaded.</p>" +
    "<p><b>Precision.</b> Results are rounded to twelve significant digits before display, " +
    "which removes binary rounding noise such as 0.30000000000000004. Very large or very " +
    "small results switch to exponent form.</p>" +
    "<p><b>Privacy.</b> Every keystroke is handled in this page. Nothing is sent anywhere.</p>";

  TK.mount("simple-calc", render);
})();
