/* ==========================================================================
   Devstackio Tools — Code Formatter
   Format JavaScript, CSS and HTML with consistent indentation and brace
   placement. Everything runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- js */

  /* Very small JavaScript formatter: indentation and brace placement.
     Handles braces, parentheses, brackets, semicolons and newlines. */
  function formatJS(text) {
    var out = "";
    var indent = 0;
    var i = 0;
    var len = text.length;
    var inString = false;
    var stringChar = "";
    var inLineComment = false;
    var inBlockComment = false;
    var pendingNewline = false;
    var lastNonSpace = "";

    function isWhitespace(ch) {
      return ch === " " || ch === "\t" || ch === "\n" || ch === "\r";
    }

    function push(ch) {
      out += ch;
    }

    function newline() {
      if (pendingNewline) return;
      push("\n");
      for (var k = 0; k < indent; k++) push("  ");
      pendingNewline = true;
    }

    while (i < len) {
      var ch = text.charAt(i);
      var next = text.charAt(i + 1);

      /* String handling. */
      if (inString) {
        push(ch);
        if (ch === "\\") {
          push(text.charAt(i + 1));
          i += 2;
          continue;
        }
        if (ch === stringChar) inString = false;
        i++;
        continue;
      }

      /* Line comment. */
      if (inLineComment) {
        push(ch);
        if (ch === "\n") {
          inLineComment = false;
          pendingNewline = true;
        }
        i++;
        continue;
      }

      /* Block comment. */
      if (inBlockComment) {
        push(ch);
        if (ch === "*" && next === "/") {
          push("/");
          inBlockComment = false;
          i += 2;
          pendingNewline = true;
          continue;
        }
        i++;
        continue;
      }

      if (ch === "\n" || ch === "\r") {
        pendingNewline = true;
        i++;
        continue;
      }

      if (isWhitespace(ch)) {
        i++;
        continue;
      }

      /* Comments. */
      if (ch === "/" && next === "/") {
        inLineComment = true;
        push("//");
        i += 2;
        continue;
      }
      if (ch === "/" && next === "*") {
        inBlockComment = true;
        push("/*");
        i += 2;
        continue;
      }

      /* Strings. */
      if (ch === '"' || ch === "'" || ch === "`") {
        if (pendingNewline) { newline(); pendingNewline = false; }
        inString = true;
        stringChar = ch;
        push(ch);
        i++;
        continue;
      }

      if (pendingNewline) { newline(); pendingNewline = false; }

      /* Opening brace. */
      if (ch === "{") {
        push("{");
        indent++;
        pendingNewline = true;
        i++;
        continue;
      }

      /* Closing brace. */
      if (ch === "}") {
        if (indent > 0) indent--;
        if (pendingNewline) { newline(); pendingNewline = false; }
        newline();
        push("}");
        pendingNewline = true;
        i++;
        continue;
      }

      /* Semicolon. */
      if (ch === ";") {
        push(";");
        pendingNewline = true;
        i++;
        continue;
      }

      /* Parens and brackets - keep inline but reset pending newline after. */
      if (ch === "(" || ch === "[" || ch === ")" || ch === "]") {
        push(ch);
        i++;
        continue;
      }

      /* Comma - space after. */
      if (ch === ",") {
        push(", ");
        i++;
        continue;
      }

      push(ch);
      i++;
    }

    return out.replace(/\n{3,}/g, "\n\n").replace(/\n+$/, "") + "\n";
  }

  /* ---------------------------------------------------------------- css */

  function formatCSS(text) {
    var out = "";
    var indent = 0;
    var i = 0;
    var len = text.length;
    var inString = false;
    var stringChar = "";
    var inLineComment = false;
    var inBlockComment = false;
    var pendingNewline = false;

    function isWhitespace(ch) {
      return ch === " " || ch === "\t" || ch === "\n" || ch === "\r";
    }

    function push(ch) {
      out += ch;
    }

    function newline() {
      if (pendingNewline) return;
      push("\n");
      for (var k = 0; k < indent; k++) push("  ");
      pendingNewline = true;
    }

    while (i < len) {
      var ch = text.charAt(i);
      var next = text.charAt(i + 1);

      if (inString) {
        push(ch);
        if (ch === "\\") { push(text.charAt(i + 1)); i += 2; continue; }
        if (ch === stringChar) inString = false;
        i++;
        continue;
      }

      if (inLineComment) {
        push(ch);
        if (ch === "\n") { inLineComment = false; pendingNewline = true; }
        i++;
        continue;
      }

      if (inBlockComment) {
        push(ch);
        if (ch === "*" && next === "/") { push("/"); inBlockComment = false; i += 2; pendingNewline = true; continue; }
        i++;
        continue;
      }

      if (ch === "\n" || ch === "\r") { pendingNewline = true; i++; continue; }
      if (isWhitespace(ch)) { i++; continue; }

      if (ch === "/" && next === "/") { inLineComment = true; push("//"); i += 2; continue; }
      if (ch === "/" && next === "*") { inBlockComment = true; push("/*"); i += 2; continue; }

      if (ch === '"' || ch === "'") {
        if (pendingNewline) { newline(); pendingNewline = false; }
        inString = true; stringChar = ch; push(ch); i++; continue;
      }

      if (pendingNewline) { newline(); pendingNewline = false; }

      if (ch === "{") {
        push(" {");
        indent++;
        pendingNewline = true;
        i++;
        continue;
      }

      if (ch === "}") {
        if (indent > 0) indent--;
        if (pendingNewline) { newline(); pendingNewline = false; }
        newline();
        push("}");
        pendingNewline = true;
        i++;
        continue;
      }

      if (ch === ";") {
        push(";");
        pendingNewline = true;
        i++;
        continue;
      }

      if (ch === ":") {
        push(": ");
        i++;
        continue;
      }

      if (ch === ",") {
        push(", ");
        i++;
        continue;
      }

      push(ch);
      i++;
    }

    return out.replace(/\n{3,}/g, "\n\n").replace(/\n+$/, "") + "\n";
  }

  /* ---------------------------------------------------------------- html */

  var VOID = {};
  ("area base br col embed hr img input link meta param source track wbr")
    .split(" ")
    .forEach(function (t) { if (t) VOID[t] = true; });

  function formatHTML(text) {
    var out = "";
    var indent = 0;
    var i = 0;
    var len = text.length;
    var inTag = false;
    var inAttr = false;
    var attrQuote = "";
    var pendingNewline = false;
    var buffer = "";

    function flushBuffer() {
      if (buffer) {
        var trimmed = buffer.replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
        if (trimmed) {
          if (pendingNewline) { pushNewline(); pendingNewline = false; }
          push(trimmed);
        }
        buffer = "";
      }
    }

    function push(ch) { out += ch; }
    function pushNewline() {
      if (pendingNewline) return;
      push("\n");
      for (var k = 0; k < indent; k++) push("  ");
      pendingNewline = true;
    }
    function pushIndent() {
      pushNewline();
    }

    while (i < len) {
      var ch = text.charAt(i);
      var next = text.charAt(i + 1);

      if (inAttr) {
        buffer += ch;
        if (ch === attrQuote) inAttr = false;
        i++;
        continue;
      }

      if (inTag) {
        buffer += ch;
        if (ch === ">") {
          flushBuffer();
          var tag = buffer;
          buffer = "";
          inTag = false;

          var m = /^<\s*(\/?)([a-zA-Z0-9]+)/.exec(tag);
          if (m) {
            var close = m[1] === "/";
            var name = m[2].toLowerCase();

            if (!close && !VOID[name]) {
              indent++;
              pushIndent();
              push(tag);
            } else if (close) {
              if (indent > 0) indent--;
              pushIndent();
              push(tag);
            } else {
              /* void element */
              if (pendingNewline) { pushNewline(); pendingNewline = false; }
              push(tag);
            }
          } else {
            push(tag);
          }
          pendingNewline = true;
          i++;
          continue;
        }
        if (ch === '"' || ch === "'") { attrQuote = ch; inAttr = true; }
        i++;
        continue;
      }

      if (ch === "<") {
        flushBuffer();
        if (next === "!") {
          /* Comment or doctype. */
          if (text.substr(i, 4) === "<!--") {
            var end = text.indexOf("-->", i);
            if (end < 0) end = len - 1;
            pushIndent();
            push(text.substring(i, end + 3));
            pendingNewline = true;
            i = end + 3;
            continue;
          }
          if (text.substr(i, 9) === "<!DOCTYPE") {
            var end2 = text.indexOf(">", i);
            if (end2 < 0) end2 = len - 1;
            pushIndent();
            push(text.substring(i, end2 + 1));
            pendingNewline = true;
            i = end2 + 1;
            continue;
          }
        }
        if (next === "/") {
          /* Closing tag. */
          var end = text.indexOf(">", i);
          if (end < 0) end = len - 1;
          if (indent > 0) indent--;
          pushIndent();
          push(text.substring(i, end + 1));
          pendingNewline = true;
          i = end + 1;
          continue;
        }
        /* Opening tag. */
        inTag = true;
        buffer = "<";
        i++;
        continue;
      }

      if (ch === "\n" || ch === "\r") { pendingNewline = true; i++; continue; }
      if (isWhiteSpace(ch)) { buffer += " "; i++; continue; }
      buffer += ch;
      i++;
    }

    flushBuffer();
    return out.replace(/\n{3,}/g, "\n\n").replace(/\n+$/, "") + "\n";

    function isWhiteSpace(c) {
      return c === " " || c === "\t" || c === "\n" || c === "\r";
    }
  }

  /* ---------------------------------------------------------------- modes */

  var MODES = [
    { id: "js", label: "JavaScript", ext: "js", run: formatJS,
      desc: "Indent braces, semicolons and statements." },
    { id: "css", label: "CSS", ext: "css", run: formatCSS,
      desc: "Indent rules, declarations and blocks." },
    { id: "html", label: "HTML", ext: "html", run: formatHTML,
      desc: "Indent tags and keep void elements inline." }
  ];

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="cf-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="cf-in"><span>code</span>' +
      '<b id="cf-count">0 characters</b></label>' +
      '<textarea class="tinp" id="cf-in" rows="12" spellcheck="false" ' +
      'placeholder="Paste JavaScript, CSS or HTML to format."></textarea>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>language</span></div>' +
      '<div class="seg" id="cf-modes"></div>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="cf-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="cf-mode-name" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="out" id="cf-out" style="margin-top:14px;max-height:440px;overflow:auto"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="cf-copy">copy result</button>' +
      '<button class="btn btn--sm" type="button" id="cf-apply">use as source</button>' +
      '<button class="btn btn--sm" type="button" id="cf-download">download</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#cf-in"),
      count: root.querySelector("#cf-count"),
      modes: root.querySelector("#cf-modes"),
      modeName: root.querySelector("#cf-mode-name"),
      samples: root.querySelector("#cf-samples"),
      out: root.querySelector("#cf-out")
    };

    var mode = "js";

    var SAMPLES = [
      {
        label: "JavaScript",
        text: "function add(a,b){return a+b;}\nvar x=add(1,2);console.log(x);"
      },
      {
        label: "CSS",
        text: ".button{display:flex;align-items:center;padding:8px 12px;background:#f77f00;color:#fff;border-radius:6px;}"
      },
      {
        label: "HTML",
        text: "<div><h1>Title</h1><p>Paragraph with <strong>bold</strong> text.</p></div>"
      }
    ];

    el.modes.innerHTML = MODES.map(function (m) {
      return (
        '<button type="button" id="cf-mode-' +
        m.id +
        '" data-mode="' +
        m.id +
        '" aria-pressed="' +
        (m.id === mode ? "true" : "false") +
        '">' +
        TK.esc(m.label) +
        "</button>"
      );
    }).join("");

    el.samples.innerHTML = SAMPLES.map(function (s, i) {
      return (
        '<button type="button" data-sample="' +
        i +
        '">' +
        TK.esc(s.label) +
        "</button>"
      );
    }).join("");

    function currentMode() {
      for (var i = 0; i < MODES.length; i++) {
        if (MODES[i].id === mode) return MODES[i];
      }
      return MODES[0];
    }

    function markActive() {
      var btns = TK.$$("[data-mode]", el.modes);
      btns.forEach(function (b) {
        var on = b.getAttribute("data-mode") === mode;
        b.setAttribute("aria-pressed", on ? "true" : "false");
        b.style.background = on ? "var(--signal-soft)" : "transparent";
        b.style.color = on ? "var(--signal-text)" : "var(--ink-dim)";
        b.style.borderColor = on ? "var(--signal-line)" : "var(--rule)";
      });
      el.modeName.textContent = currentMode().label;
      el.modeName.title = currentMode().desc;
    }

    function paint() {
      var text = el.input.value;
      var m = currentMode();
      var out = m.run(text);
      el.out.textContent = out;
      el.count.textContent = TK.fmt(text.length, 0) + " characters";
      markActive();
    }

    el.input.addEventListener("input", TK.debounce(paint, 80));

    el.modes.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      mode = btn.getAttribute("data-mode");
      paint();
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = SAMPLES[parseInt(btn.getAttribute("data-sample"), 10)].text;
      paint();
    });

    root.querySelector("#cf-clear").addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    root.querySelector("#cf-copy").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, el.out.textContent);
    });

    root.querySelector("#cf-apply").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to apply yet");
      el.input.value = el.out.textContent;
      paint();
      TK.toast("Source replaced");
    });

    root.querySelector("#cf-download").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to download yet");
      TK.download(currentMode().id + ".txt", el.out.textContent, "text/plain");
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Formats JavaScript, CSS and HTML code with " +
    "consistent indentation, brace placement and spacing. Pick a language, " +
    "paste your code, and the formatted result updates as you type.</p>" +
    "<p><b>Languages.</b> JavaScript formatting indents blocks, semicolons " +
    "and statements. CSS formatting indents rules and declarations. HTML " +
    "formatting indents opening and closing tags and keeps void elements " +
    "(br, img, input and so on) inline.</p>" +
    "<p><b>Privacy.</b> The formatting happens in this tab. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("code-format", render);
})();
