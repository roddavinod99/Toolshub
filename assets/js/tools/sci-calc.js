/* ==========================================================================
   DevstackIO Tools — Scientific Calculator
   Expression-based scientific calculator with RapidTables-style layout.
   Shunting Yard parser. DEG/RAD modes. Memory, history, keyboard support.
   ========================================================================== */

(function () {
  "use strict";

  /* ============================================================ Constants */
  var PI = Math.PI;
  var E = Math.E;
  var DEG_TO_RAD = PI / 180;
  var RAD_TO_DEG = 180 / PI;
  var MAX_HISTORY = 50;
  var STORAGE_KEY = "tb-sci-calc-history";
  var ANGLE_KEY = "tb-sci-calc-angle";

  /* ============================================================ Tokenizer */
  function tokenize(input) {
    var tokens = [];
    var i = 0;
    var len = input.length;
    var lastToken = null;

    while (i < len) {
      var ch = input[i];

      if (/\s/.test(ch)) { i++; continue; }

      // Numbers (decimal, scientific notation)
      if (/\d/.test(ch) || ch === ".") {
        var num = "";
        var hasDot = false;
        var hasExp = false;
        while (i < len) {
          var c = input[i];
          if (/\d/.test(c)) {
            num += c;
          } else if (c === "." && !hasDot && !hasExp) {
            num += c;
            hasDot = true;
          } else if ((c === "e" || c === "E") && !hasExp && num !== "" && num !== ".") {
            var next = input[i + 1];
            if (next === "+" || next === "-" || /\d/.test(next)) {
              num += c;
              hasExp = true;
              hasDot = true;
            } else { break; }
          } else if (hasExp && (c === "+" || c === "-") && /[eE]$/.test(num)) {
            num += c;
          } else { break; }
          i++;
        }
        if (num === ".") num = "0.";
        if (num.endsWith(".")) num = num.slice(0, -1);
        tokens.push({ type: "NUMBER", value: parseFloat(num) });
        lastToken = "NUMBER";
        continue;
      }

      // Constants and functions (allow digits for log2, exp10, etc.)
      if (/[a-zA-Z]/.test(ch)) {
        var ident = "";
        while (i < len && /[a-zA-Z0-9]/.test(input[i])) {
          ident += input[i++].toLowerCase();
        }
        if (ident === "pi") {
          tokens.push({ type: "NUMBER", value: PI });
        } else if (ident === "e") {
          tokens.push({ type: "NUMBER", value: E });
        } else if (ident === "ans") {
          tokens.push({ type: "ANS" });
        } else {
          tokens.push({ type: "FUNC", value: ident });
        }
        lastToken = ident === "ans" ? "ANS" : (ident === "pi" || ident === "e") ? "NUMBER" : "FUNC";
        continue;
      }

      // Operators and punctuation
      switch (ch) {
        case "+":
          tokens.push({ type: "OP", value: "+", prec: 1, assoc: "L" });
          lastToken = "OP";
          break;
        case "-":
          if (lastToken === null || lastToken === "OP" || lastToken === "LPAREN" || lastToken === "FUNC") {
            tokens.push({ type: "UNARY_MINUS" });
          } else {
            tokens.push({ type: "OP", value: "-", prec: 1, assoc: "L" });
          }
          lastToken = "OP";
          break;
        case "*":
          tokens.push({ type: "OP", value: "*", prec: 2, assoc: "L" });
          lastToken = "OP";
          break;
        case "/":
          tokens.push({ type: "OP", value: "/", prec: 2, assoc: "L" });
          lastToken = "OP";
          break;
        case "^":
          tokens.push({ type: "OP", value: "^", prec: 4, assoc: "R" });
          lastToken = "OP";
          break;
        case "%":
          tokens.push({ type: "OP", value: "%", prec: 2, assoc: "L" });
          lastToken = "OP";
          break;
        case "(":
          tokens.push({ type: "LPAREN" });
          lastToken = "LPAREN";
          break;
        case ")":
          tokens.push({ type: "RPAREN" });
          lastToken = "RPAREN";
          break;
        case ",":
          tokens.push({ type: "COMMA" });
          lastToken = "COMMA";
          break;
        default:
          i++;
          continue;
      }
      i++;
    }
    return tokens;
  }

  /* ============================================================ Shunting Yard Parser */
  function parseAndEvaluate(tokens, angleMode, ansValue) {
    var outputQueue = [];
    var opStack = [];

    function isFunction(token) { return token.type === "FUNC"; }
    function isOperator(token) { return token.type === "OP"; }
    function getPrecedence(token) { return token.prec !== undefined ? token.prec : 0; }
    function getAssociativity(token) { return token.assoc || "L"; }

    function applyOperator(op, a, b) {
      switch (op) {
        case "+": return a + b;
        case "-": return a - b;
        case "*": return a * b;
        case "/": if (b === 0) throw new Error("Division by zero"); return a / b;
        case "^": return Math.pow(a, b);
        case "%": return a % b;
        default: throw new Error("Unknown operator: " + op);
      }
    }

    function applyFunction(func, arg) {
      var rad = angleMode === "DEG" ? arg * DEG_TO_RAD : arg;

      switch (func) {
        case "sin": return Math.sin(rad);
        case "cos": return Math.cos(rad);
        case "tan": return Math.tan(rad);
        case "asin":
          if (arg < -1 || arg > 1) throw new Error("Domain error: asin input must be [-1, 1]");
          return Math.asin(arg) / (angleMode === "DEG" ? DEG_TO_RAD : 1);
        case "acos":
          if (arg < -1 || arg > 1) throw new Error("Domain error: acos input must be [-1, 1]");
          return Math.acos(arg) / (angleMode === "DEG" ? DEG_TO_RAD : 1);
        case "atan":
          return Math.atan(arg) / (angleMode === "DEG" ? DEG_TO_RAD : 1);
        case "sinh": return Math.sinh(arg);
        case "cosh": return Math.cosh(arg);
        case "tanh": return Math.tanh(arg);
        case "asinh": return Math.asinh(arg);
        case "acosh":
          if (arg < 1) throw new Error("Domain error: acosh input must be >= 1");
          return Math.acosh(arg);
        case "atanh":
          if (arg <= -1 || arg >= 1) throw new Error("Domain error: atanh input must be (-1, 1)");
          return Math.atanh(arg);
        case "ln":
          if (arg <= 0) throw new Error("Domain error: ln input must be > 0");
          return Math.log(arg);
        case "log":
          if (arg <= 0) throw new Error("Domain error: log input must be > 0");
          return Math.log10(arg);
        case "log2":
          if (arg <= 0) throw new Error("Domain error: log2 input must be > 0");
          return Math.log2(arg);
        case "exp": return Math.exp(arg);
        case "exp10": return Math.pow(10, arg);
        case "exp2": return Math.pow(2, arg);
        case "sqrt":
          if (arg < 0) throw new Error("Domain error: sqrt input must be >= 0");
          return Math.sqrt(arg);
        case "cbrt": return Math.cbrt(arg);
        case "abs": return Math.abs(arg);
        case "fact":
          if (arg < 0 || arg !== Math.floor(arg)) throw new Error("Domain error: factorial requires non-negative integer");
          if (arg > 170) throw new Error("Overflow: factorial too large");
          var r = 1;
          for (var k = 2; k <= arg; k++) r *= k;
          return r;
        case "floor": return Math.floor(arg);
        case "ceil": return Math.ceil(arg);
        case "round": return Math.round(arg);
        case "trunc": return Math.trunc(arg);
        default:
          throw new Error("Unknown function: " + func);
      }
    }

    function applyTwoArgFunction(func, a, b) {
      switch (func) {
        case "npr":
          if (a < 0 || b < 0 || a !== Math.floor(a) || b !== Math.floor(b) || b > a)
            throw new Error("Domain error: nPr requires 0 <= r <= n, integers");
          var p = 1;
          for (var i = a; i > a - b; i--) p *= i;
          return p;
        case "ncr":
          if (a < 0 || b < 0 || a !== Math.floor(a) || b !== Math.floor(b) || b > a)
            throw new Error("Domain error: nCr requires 0 <= r <= n, integers");
          if (b > a - b) b = a - b;
          var c = 1;
          for (var j = 1; j <= b; j++) c = c * (a - b + j) / j;
          return c;
        default:
          throw new Error("Unknown two-arg function: " + func);
      }
    }

    for (var t = 0; t < tokens.length; t++) {
      var token = tokens[t];

      if (token.type === "NUMBER") {
        outputQueue.push(token.value);
      } else if (token.type === "ANS") {
        if (ansValue === null) throw new Error("No previous answer");
        outputQueue.push(ansValue);
      } else if (isFunction(token)) {
        opStack.push(token);
      } else if (token.type === "UNARY_MINUS") {
        opStack.push({ type: "OP", value: "u-", prec: 3, assoc: "R" });
      } else if (isOperator(token)) {
        var o1 = token;
        while (opStack.length > 0) {
          var o2 = opStack[opStack.length - 1];
          if (o2.type === "FUNC") break;
          if (isOperator(o2)) {
            var p1 = getPrecedence(o1), p2 = getPrecedence(o2);
            var a1 = getAssociativity(o1);
            if ((a1 === "L" && p1 <= p2) || (a1 === "R" && p1 < p2)) {
              outputQueue.push(opStack.pop().value);
            } else break;
          } else break;
        }
        opStack.push(o1);
      } else if (token.type === "LPAREN") {
        opStack.push(token);
      } else if (token.type === "RPAREN") {
        var found = false;
        while (opStack.length > 0) {
          var top = opStack.pop();
          if (top.type === "LPAREN") { found = true; break; }
          if (top.type === "FUNC") {
            outputQueue.push({ type: "FUNC_CALL", value: top.value });
          } else if (isOperator(top)) {
            outputQueue.push(top.value);
          }
        }
        if (!found) throw new Error("Mismatched parentheses");
        if (opStack.length > 0 && opStack[opStack.length - 1].type === "FUNC") {
          outputQueue.push({ type: "FUNC_CALL", value: opStack.pop().value });
        }
      } else if (token.type === "COMMA") {
        while (opStack.length > 0 && opStack[opStack.length - 1].type !== "LPAREN") {
          var popped = opStack.pop();
          if (popped.type === "FUNC") {
            outputQueue.push({ type: "FUNC_CALL", value: popped.value });
          } else if (isOperator(popped)) {
            outputQueue.push(popped.value);
          }
        }
        if (opStack.length === 0) throw new Error("Misplaced comma");
      }
    }

    while (opStack.length > 0) {
      var remaining = opStack.pop();
      if (remaining.type === "LPAREN" || remaining.type === "RPAREN")
        throw new Error("Mismatched parentheses");
      if (remaining.type === "FUNC") {
        outputQueue.push({ type: "FUNC_CALL", value: remaining.value });
      } else if (isOperator(remaining)) {
        outputQueue.push(remaining.value);
      }
    }

    var evalStack = [];
    for (var q = 0; q < outputQueue.length; q++) {
      var item = outputQueue[q];
      if (typeof item === "number") {
        evalStack.push(item);
      } else if (typeof item === "object" && item.type === "FUNC_CALL") {
        var funcName = item.value;
        if (funcName === "npr" || funcName === "ncr") {
          if (evalStack.length < 2) throw new Error("Insufficient arguments for " + funcName);
          var b2 = evalStack.pop(), a2 = evalStack.pop();
          evalStack.push(applyTwoArgFunction(funcName, a2, b2));
        } else {
          if (evalStack.length < 1) throw new Error("Insufficient arguments for " + funcName);
          var arg = evalStack.pop();
          evalStack.push(applyFunction(funcName, arg));
        }
      } else if (item === "u-") {
        if (evalStack.length < 1) throw new Error("Insufficient operands for unary minus");
        evalStack.push(-evalStack.pop());
      } else if (typeof item === "string" && /^[+\-*/^%]$/.test(item)) {
        if (evalStack.length < 2) throw new Error("Insufficient operands for " + item);
        var b = evalStack.pop(), a = evalStack.pop();
        evalStack.push(applyOperator(item, a, b));
      }
    }

    if (evalStack.length !== 1) throw new Error("Invalid expression");
    return evalStack[0];
  }

  /* ============================================================ Public API */
  function evaluateExpression(expr, angleMode, ansValue) {
    if (!expr || !expr.trim()) return { error: "Enter an expression" };
    try {
      var tokens = tokenize(expr);
      if (tokens.length === 0) return { error: "Enter an expression" };
      var result = parseAndEvaluate(tokens, angleMode, ansValue);
      if (!isFinite(result)) return { error: "Result is not a finite number" };
      return { value: result };
    } catch (e) {
      return { error: e.message };
    }
  }

  /* ============================================================ Formatting */
  function formatResult(value, formatMode) {
    if (!isFinite(value)) return "Error";
    if (value === 0) return "0";

    switch (formatMode) {
      case "SCI":
        return value.toExponential(10).replace(/e\+?(\-?)0?(\d+)$/, "×10^$1$2");
      case "ENG":
        var exp = Math.floor(Math.log10(Math.abs(value)) / 3) * 3;
        var coeff = value / Math.pow(10, exp);
        return coeff.toPrecision(11) + "×10^" + exp;
      case "FRAC":
        return toFraction(value);
      default:
        if (Math.abs(value) >= 1e10 || (Math.abs(value) < 1e-4 && value !== 0))
          return value.toExponential(10).replace(/e\+?(\-?)0?(\d+)$/, "×10^$1$2");
        var rounded = Math.round(value * 1e12) / 1e12;
        var str = rounded.toString();
        return str.length > 14 ? rounded.toPrecision(12) : str;
    }
  }

  function toFraction(value) {
    var maxDenom = 1000000, tolerance = 1e-10;
    var sign = value < 0 ? -1 : 1;
    var absVal = Math.abs(value);
    var whole = Math.floor(absVal), frac = absVal - whole;
    if (frac < tolerance) return (sign < 0 ? "-" : "") + whole;
    var a = 0, b = 1, c = 1, d = 0, num = frac;
    while (b <= maxDenom && d <= maxDenom) {
      var q = Math.floor(num);
      var a2 = q * c + a, b2 = q * d + b;
      if (b2 > maxDenom) break;
      a = c; b = d; c = a2; d = b2;
      num = 1 / (num - q);
      if (Math.abs(frac - c / d) < tolerance) break;
      if (num === Infinity) break;
    }
    if (whole > 0) return (sign < 0 ? "-" : "") + whole + " " + c + "/" + d;
    return (sign < 0 ? "-" : "") + c + "/" + d;
  }

  function formatForCopy(value) { return value.toString(); }

  /* ============================================================ History */
  function loadHistory() {
    try { var s = localStorage.getItem(STORAGE_KEY); return s ? JSON.parse(s) : []; } catch (e) { return []; }
  }
  function saveHistory(h) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(h.slice(-MAX_HISTORY))); } catch (e) {}
  }
  function addToHistory(h, expr, result, angleMode) {
    h.unshift({ expr: expr, result: result, angleMode: angleMode, time: Date.now() });
    if (h.length > MAX_HISTORY) h.pop();
    saveHistory(h);
  }

  /* ============================================================ Memory */
  function getMemory() {
    try { var m = localStorage.getItem("tb-sci-calc-memory"); return m ? parseFloat(m) : 0; } catch (e) { return 0; }
  }
  function setMemory(v) {
    try { localStorage.setItem("tb-sci-calc-memory", v.toString()); } catch (e) {}
  }
  function clearMemory() { try { localStorage.removeItem("tb-sci-calc-memory"); } catch (e) {} }

  function loadAngleMode() {
    try { var a = localStorage.getItem(ANGLE_KEY); return a || "DEG"; } catch (e) { return "DEG"; }
  }
  function saveAngleMode(a) { try { localStorage.setItem(ANGLE_KEY, a); } catch (e) {} }

  /* ============================================================ UI Render */
  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--calc">' +
      /* Display + History */
      '<div class="calc-display-area">' +
      '<div class="calc-history" id="calc-history" hidden>' +
      '<div class="calc-history-header"><b>History</b>' +
      '<button class="calc-btn calc-btn--sm" type="button" id="calc-history-close" title="Close">✕</button>' +
      '<button class="calc-btn calc-btn--sm" type="button" id="calc-history-clear" title="Clear">Clear</button>' +
      '</div><div class="calc-history-list" id="calc-history-list"></div></div>' +

      '<div class="calc-display" id="calc-display">' +
      '<div class="calc-display-expr" id="calc-expr" aria-label="Expression"></div>' +
      '<div class="calc-display-result" id="calc-result" aria-label="Result">0</div>' +
      '</div>' +

      /* Toolbar: Angle mode, Format, Memory indicator, Copy, Fullscreen */
      '<div class="calc-toolbar" id="calc-toolbar">' +
      '<div class="calc-toolbar-left">' +
      '<button class="calc-btn calc-btn--mode" type="button" data-action="mode" data-mode="DEG" id="calc-btn-deg" title="Degrees">Deg</button>' +
      '<button class="calc-btn calc-btn--mode" type="button" data-action="mode" data-mode="RAD" id="calc-btn-rad" title="Radians">Rad</button>' +
      '</div>' +
      '<div class="calc-toolbar-right">' +
      '<button class="calc-btn calc-btn--format" type="button" data-action="format" title="Display format" id="calc-btn-format">DEC ▼</button>' +
      '<span class="calc-memory-indicator" id="calc-mem" hidden>M</span>' +
      '<button class="calc-btn calc-btn--misc" type="button" data-action="copy" title="Copy result (Ctrl+C)">Copy</button>' +
      '<button class="calc-btn calc-btn--misc" type="button" data-action="fullscreen" title="Fullscreen" id="calc-btn-fs">⛶</button>' +
      '</div>' +
      '</div>' +

      /* Keypad: Function pad (left) + Number pad (right) */
      '<div class="calc-keys" id="calc-keys">' +
      '<div class="calc-fnpad" id="calc-fnpad" role="group" aria-label="Functions">' +
      /* Row 0 */ '<button class="calc-btn calc-btn--trig" type="button" data-action="func" data-func="sin" title="Sine">sin</button>' +
      '<button class="calc-btn calc-btn--trig" type="button" data-action="func" data-func="cos" title="Cosine">cos</button>' +
      '<button class="calc-btn calc-btn--trig" type="button" data-action="func" data-func="tan" title="Tangent">tan</button>' +
      /* Row 1 */ '<button class="calc-btn calc-btn--trig" type="button" data-action="func" data-func="asin" title="Arcsine">sin⁻¹</button>' +
      '<button class="calc-btn calc-btn--trig" type="button" data-action="func" data-func="acos" title="Arccosine">cos⁻¹</button>' +
      '<button class="calc-btn calc-btn--trig" type="button" data-action="func" data-func="atan" title="Arctangent">tan⁻¹</button>' +
      /* Row 2 */ '<button class="calc-btn calc-btn--log" type="button" data-action="func" data-func="ln" title="Natural log">ln</button>' +
      '<button class="calc-btn calc-btn--log" type="button" data-action="func" data-func="log" title="Base-10 log">log</button>' +
      '<button class="calc-btn calc-btn--root" type="button" data-action="func" data-func="nrt" title="n-th root">ⁿ√x</button>' +
      /* Row 3 */ '<button class="calc-btn calc-btn--exp" type="button" data-action="func" data-func="exp" title="eˣ">eˣ</button>' +
      '<button class="calc-btn calc-btn--exp" type="button" data-action="func" data-func="exp10" title="10ˣ">10ˣ</button>' +
      '<button class="calc-btn calc-btn--power" type="button" data-action="func" data-func="sqr" title="Square">x²</button>' +
      /* Row 4 */ '<button class="calc-btn calc-btn--const" type="button" data-action="insert" data-value="pi" title="π">π</button>' +
      '<button class="calc-btn calc-btn--const" type="button" data-action="insert" data-value="e" title="e">e</button>' +
      '<button class="calc-btn calc-btn--fact" type="button" data-action="func" data-func="fact" title="Factorial">n!</button>' +
      '</div>' +

      '<div class="calc-keypad" id="calc-keypad" role="grid" aria-label="Calculator keypad">' +
      /* Row 0: AC, √, xʸ, %, ⌫ */ '<div class="calc-row">' +
      '<button class="calc-btn calc-btn--clear" type="button" data-action="clear-all" title="All Clear (Esc)">AC</button>' +
      '<button class="calc-btn calc-btn--root" type="button" data-action="func" data-func="sqrt" title="Square root">√</button>' +
      '<button class="calc-btn calc-btn--power" type="button" data-action="insert" data-value="^" title="Power">xʸ</button>' +
      '<button class="calc-btn calc-btn--op" type="button" data-action="insert" data-value="%" title="Percent">%</button>' +
      '<button class="calc-btn calc-btn--back" type="button" data-action="backspace" title="Backspace">⌫</button>' +
      '</div>' +

      /* Row 1: 7 8 9 ( ) */ '<div class="calc-row">' +
      '<button class="calc-btn calc-btn--num" type="button" data-action="insert" data-value="7">7</button>' +
      '<button class="calc-btn calc-btn--num" type="button" data-action="insert" data-value="8">8</button>' +
      '<button class="calc-btn calc-btn--num" type="button" data-action="insert" data-value="9">9</button>' +
      '<button class="calc-btn calc-btn--op" type="button" data-action="insert" data-value="(" title="Left parenthesis">(</button>' +
      '<button class="calc-btn calc-btn--op" type="button" data-action="insert" data-value=")" title="Right parenthesis">)</button>' +
      '</div>' +

      /* Row 2: 4 5 6 × ÷ */ '<div class="calc-row">' +
      '<button class="calc-btn calc-btn--num" type="button" data-action="insert" data-value="4">4</button>' +
      '<button class="calc-btn calc-btn--num" type="button" data-action="insert" data-value="5">5</button>' +
      '<button class="calc-btn calc-btn--num" type="button" data-action="insert" data-value="6">6</button>' +
      '<button class="calc-btn calc-btn--op" type="button" data-action="insert" data-value="*" title="Multiply">×</button>' +
      '<button class="calc-btn calc-btn--op" type="button" data-action="insert" data-value="/" title="Divide">÷</button>' +
      '</div>' +

      /* Row 3: 1 2 3 + − */ '<div class="calc-row">' +
      '<button class="calc-btn calc-btn--num" type="button" data-action="insert" data-value="1">1</button>' +
      '<button class="calc-btn calc-btn--num" type="button" data-action="insert" data-value="2">2</button>' +
      '<button class="calc-btn calc-btn--num" type="button" data-action="insert" data-value="3">3</button>' +
      '<button class="calc-btn calc-btn--op" type="button" data-action="insert" data-value="+" title="Add">+</button>' +
      '<button class="calc-btn calc-btn--op" type="button" data-action="insert" data-value="-" title="Subtract">−</button>' +
      '</div>' +

      /* Row 4: 0 (wide) . Ans = */ '<div class="calc-row">' +
      '<button class="calc-btn calc-btn--num calc-btn--wide" type="button" data-action="insert" data-value="0" style="grid-column: span 2;">0</button>' +
      '<button class="calc-btn calc-btn--num" type="button" data-action="insert" data-value=".">.</button>' +
      '<button class="calc-btn calc-btn--const" type="button" data-action="insert" data-value="ans" title="Last answer">Ans</button>' +
      '<button class="calc-btn calc-btn--eq" type="button" data-action="equals" title="Calculate (= or Enter)">=</button>' +
      '</div>' +
      '</div>' + '</div>' +

      /* Toast */ '<div class="calc-toast" id="calc-toast" hidden></div>' +
      '</div>';

    /* ============================================================ Init Elements */
    var el = {
      expr: root.querySelector("#calc-expr"),
      result: root.querySelector("#calc-result"),
      historyPanel: root.querySelector("#calc-history"),
      historyList: root.querySelector("#calc-history-list"),
      historyClose: root.querySelector("#calc-history-close"),
      historyClear: root.querySelector("#calc-history-clear"),
      toolbar: root.querySelector("#calc-toolbar"),
      btnDeg: root.querySelector("#calc-btn-deg"),
      btnRad: root.querySelector("#calc-btn-rad"),
      btnFormat: root.querySelector("#calc-btn-format"),
      mem: root.querySelector("#calc-mem"),
      fnpad: root.querySelector("#calc-fnpad"),
      keypad: root.querySelector("#calc-keypad"),
      display: root.querySelector("#calc-display"),
      toast: root.querySelector("#calc-toast"),
      btnFs: root.querySelector("#calc-btn-fs")
    };

    /* ============================================================ State */
    var state = {
      expr: "",
      angleMode: loadAngleMode(), // DEG or RAD
      formatMode: "DEC",
      ans: null,
      memory: getMemory(),
      history: loadHistory(),
      justEvaluated: false,
      isFullscreen: false
    };

    /* ============================================================ Helpers */
    function showToast(msg, duration) {
      el.toast.textContent = msg; el.toast.hidden = false; el.toast.style.opacity = "1";
      setTimeout(function () { el.toast.style.opacity = "0"; setTimeout(function () { el.toast.hidden = true; }, 200); }, duration || 2000);
    }
    function updateMemoryIndicator() { el.mem.hidden = state.memory === 0; }
    function updateAngleUI() {
      el.btnDeg.classList.toggle("active", state.angleMode === "DEG");
      el.btnRad.classList.toggle("active", state.angleMode === "RAD");
    }
    function updateDisplay() {
      el.expr.textContent = state.expr || "";
      el.result.textContent = state.justEvaluated ? formatResult(state.ans, state.formatMode) : (state.expr || "0");
    }
    function formatResultForDisplay(v) { return formatResult(v, state.formatMode); }

    function insertText(text) {
      if (state.justEvaluated) {
        if (/^[\d\.pians]/.test(text) || text === "pi" || text === "e" || text === "ans") state.expr = "";
        state.justEvaluated = false;
      }
      state.expr += text; updateDisplay();
    }

    function evaluate() {
      if (!state.expr.trim()) return;
      var res = evaluateExpression(state.expr, state.angleMode, state.ans);
      if (res.error) { showToast(res.error, 3000); return; }
      state.ans = res.value; state.justEvaluated = true;
      addToHistory(state.history, state.expr, res.value, state.angleMode);
      renderHistory();
      updateDisplay();
      el.expr.textContent = state.expr;
      el.result.textContent = formatResultForDisplay(res.value);
    }

    function renderHistory() {
      if (state.history.length === 0) {
        el.historyList.innerHTML = '<div class="calc-history-empty">No calculations yet</div>'; return;
      }
      el.historyList.innerHTML = state.history.map(function (item, idx) {
        return '<div class="calc-history-item" data-idx="' + idx + '">' +
          '<div class="calc-history-expr">' + TK.esc(item.expr) + '</div>' +
          '<div class="calc-history-result">' + formatResult(item.result, "DEC") + ' <span class="calc-history-mode">' + item.angleMode + '</span></div></div>';
      }).join("");
    }

    function useHistoryItem(idx) {
      var item = state.history[idx];
      if (item) { state.expr = item.expr; state.justEvaluated = false; updateDisplay(); toggleHistory(false); }
    }
    function toggleHistory(show) {
      if (show === undefined) show = el.historyPanel.hidden;
      el.historyPanel.hidden = !show; if (show) renderHistory();
    }
    function toggleFullscreen() {
      if (!document.fullscreenElement) { root.requestFullscreen().catch(function() {}); }
      else { document.exitFullscreen(); }
    }

    function handleKeypadClick(e) {
      var btn = e.target.closest("[data-action]"); if (!btn) return;
      var action = btn.getAttribute("data-action");
      var value = btn.getAttribute("data-value");
      var func = btn.getAttribute("data-func");
      var mode = btn.getAttribute("data-mode");

      switch (action) {
        case "insert": insertText(value); break;
        case "func": insertText(func + "("); break;
        case "equals": evaluate(); break;
        case "clear-all": state.expr = ""; state.justEvaluated = false; updateDisplay(); break;
        case "backspace": if (state.expr.length) { state.expr = state.expr.slice(0, -1); updateDisplay(); } break;
        case "mode": state.angleMode = mode; saveAngleMode(mode); updateAngleUI(); save(); showToast("Angle: " + mode); break;
        case "format":
          var fmts = ["DEC", "SCI", "ENG", "FRAC"]; var fi = fmts.indexOf(state.formatMode);
          state.formatMode = fmts[(fi + 1) % fmts.length];
          btn.textContent = state.formatMode + " ▼";
          if (state.ans !== null) updateDisplay();
          showToast("Format: " + state.formatMode); break;
        case "mem-clear": state.memory = 0; clearMemory(); updateMemoryIndicator(); showToast("MC"); break;
        case "mem-recall": insertText(state.memory.toString()); break;
        case "mem-add": if (state.ans !== null) { state.memory += state.ans; setMemory(state.memory); updateMemoryIndicator(); showToast("M+"); } else showToast("No result"); break;
        case "mem-sub": if (state.ans !== null) { state.memory -= state.ans; setMemory(state.memory); updateMemoryIndicator(); showToast("M-"); } else showToast("No result"); break;
        case "history": toggleHistory(); break;
        case "copy": if (state.ans !== null) { navigator.clipboard.writeText(formatForCopy(state.ans)).then(function(){showToast("Copied");},function(){showToast("Failed");}); } else showToast("Nothing"); break;
        case "fullscreen": toggleFullscreen(); break;
      }
    }

    function handleKeydown(e) {
      var key = e.key, target = e.target.tagName;
      if (["Tab","Shift","Control","Alt","Meta","ArrowLeft","ArrowRight"].includes(key)) return;
      if (key === "Enter" || key === "=") { e.preventDefault(); evaluate(); return; }
      if (key === "Escape") { e.preventDefault(); if (document.fullscreenElement) document.exitFullscreen(); else { state.expr=""; state.justEvaluated=false; updateDisplay(); } return; }
      if (key === "Backspace") { e.preventDefault(); if (state.expr.length) { state.expr=state.expr.slice(0,-1); updateDisplay(); } return; }
      if (/^[0-9]$/.test(key)) { insertText(key); return; }
      if (key === ".") { insertText("."); return; }
      var opMap = {"+":"+","-":"-","*":"*","/":"/","^":"^","%":"%"}; if (opMap[key]) { insertText(opMap[key]); return; }
      if (key === "(" || key === ")") { insertText(key); return; }
      if (key === ",") { insertText(","); return; }
      var shortcuts = { "s":"sin(","c":"cos(","t":"tan(","l":"log(","n":"ln(","r":"sqrt(","p":"pi","a":"ans" };
      if (shortcuts[key] !== undefined) { insertText(shortcuts[key]); return; }
      if (key === "d") { var modes=["DEG","RAD"]; var mi=modes.indexOf(state.angleMode); state.angleMode=modes[(mi+1)%2]; saveAngleMode(state.angleMode); updateAngleUI(); save(); showToast("Angle: "+state.angleMode); return; }
      if (key === "F5" && state.ans!==null) { state.memory+=state.ans; setMemory(state.memory); updateMemoryIndicator(); showToast("M+"); return; }
      if (key === "F6" && state.ans!==null) { state.memory-=state.ans; setMemory(state.memory); updateMemoryIndicator(); showToast("M-"); return; }
      if (key === "F7") { insertText(state.memory.toString()); return; }
      if (key === "F8") { state.memory=0; clearMemory(); updateMemoryIndicator(); showToast("MC"); return; }
    }

    /* ============================================================ Event Listeners */
    el.keypad.addEventListener("click", handleKeypadClick);
    el.fnpad.addEventListener("click", handleKeypadClick);
    el.toolbar.addEventListener("click", handleKeypadClick);
    el.historyClose.addEventListener("click", function(){ toggleHistory(false); });
    el.historyClear.addEventListener("click", function(){ state.history=[]; saveHistory([]); renderHistory(); });
    el.historyList.addEventListener("click", function(e){ var it=e.target.closest(".calc-history-item"); if(it) useHistoryItem(parseInt(it.dataset.idx,10)); });
    el.btnFs.addEventListener("click", toggleFullscreen);
    document.addEventListener("keydown", handleKeydown);
    document.addEventListener("fullscreenchange", function(){ el.btnFs.textContent = document.fullscreenElement ? "⛶" : "⛶"; });

    /* ============================================================ Initial Render */
    updateMemoryIndicator(); updateAngleUI(); renderHistory(); updateDisplay();
  }

  render.about =
    "<p><b>Scientific calculator</b> with RapidTables-style layout. Left panel: trig, logs, powers, constants. Right panel: numbers and operators. Type or tap to build an expression, press <kbd>=</kbd> or <kbd>Enter</kbd>.</p>" +
    "<p><b>Angle modes.</b> <kbd>Deg</kbd> / <kbd>Rad</kbd> switch trig functions. Click or press <kbd>D</kbd> to toggle.</p>" +
    "<p><b>Display formats.</b> <kbd>DEC</kbd>, <kbd>SCI</kbd>, <kbd>ENG</kbd>, <kbd>FRAC</kbd>. Click format button to cycle.</p>" +
    "<p><b>Functions.</b> Trig: <code>sin</code>, <code>cos</code>, <code>tan</code>, inverses. Logs: <code>ln</code>, <code>log</code>. Powers: <code>eˣ</code>, <code>10ˣ</code>, <code>x²</code>, <code>xʸ</code> (<code>^</code>), <code>√</code>, <code>ⁿ√x</code>. Factorial: <code>n!</code>. Constants: <code>π</code>, <code>e</code>, <code>Ans</code>.</p>" +
    "<p><b>Memory.</b> <kbd>M+</kbd> (<kbd>F5</kbd>), <kbd>M-</kbd> (<kbd>F6</kbd>), <kbd>MR</kbd> (<kbd>F7</kbd>), <kbd>MC</kbd> (<kbd>F8</kbd>). Persists in <code>localStorage</code>.</p>" +
    "<p><b>History.</b> Click history button to see past calculations. Click any entry to reuse.</p>" +
    "<p><b>Keyboard.</b> Numbers, operators, shortcuts (<kbd>s</kbd>=sin, <kbd>c</kbd>=cos, <kbd>t</kbd>=tan, <kbd>l</kbd>=log, <kbd>n</kbd>=ln, <kbd>r</kbd>=sqrt, <kbd>p</kbd>=π, <kbd>a</kbd>=Ans, <kbd>d</kbd>=Deg/Rad, <kbd>Esc</kbd>=clear, <kbd>Enter</kbd>=calc).</p>" +
    "<p><b>Fullscreen.</b> Click ⛶ for fullscreen mode.</p>" +
    "<p><b>Privacy.</b> All local. History, memory, angle mode in browser only.</p>";

  TK.mount("sci-calc", render);
  window.SCI_CALC = { evaluateExpression: evaluateExpression, formatResult: formatResult, toFraction: toFraction };
})();