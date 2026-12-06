/* ==========================================================================
   Devstackio Tools — JSON Formatter
   Pretty print, minify and validate JSON, point at the exact line and
   column of a syntax error, count the shape of the document, and give any
   node you click a JSON Pointer.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLE =
    '{\n' +
    '  "tool": "json-fmt",\n' +
    '  "version": 2,\n' +
    '  "tags": ["text", "developer", "formatting"],\n' +
    '  "nested": {\n' +
    '    "deep": { "ok": true, "ratio": 0.75, "note": null },\n' +
    '    "list": [1, 2, 3]\n' +
    '  },\n' +
    '  "authors": [\n' +
    '    { "name": "Ada", "active": true },\n' +
    '    { "name": "Grace", "active": false }\n' +
    '  ]\n' +
    "}";

  var INDENTS = [
    { id: "min", label: "minify (one line)", value: "" },
    { id: "2", label: "2 spaces", value: "2" },
    { id: "4", label: "4 spaces", value: "4" },
    { id: "tab", label: "tab", value: "tab" },
    { id: "1", label: "1 space", value: "1" },
    { id: "3", label: "3 spaces", value: "3" }
  ];

  /* ------------------------------------------------------------- helpers */

  function bytesOf(str) {
    return TK.utf8(String(str)).length;
  }

  function fmtBytes(n) {
    if (n < 1024) return TK.fmt(n, 0) + " B";
    return TK.bytes(n);
  }

  function survey(value) {
    var s = { keys: 0, arrays: 0, leaves: 0 };
    walk(value, s);
    return s;
  }

  function walk(value, s) {
    if (Array.isArray(value)) {
      s.arrays++;
      for (var i = 0; i < value.length; i++) walk(value[i], s);
    } else if (value && typeof value === "object") {
      var keys = Object.keys(value);
      s.keys += keys.length;
      for (var j = 0; j < keys.length; j++) walk(value[keys[j]], s);
    } else {
      s.leaves++;
    }
  }

  function depthOf(value) {
    if (Array.isArray(value)) {
      if (!value.length) return 1;
      var max = 0;
      for (var i = 0; i < value.length; i++) {
        var d = depthOf(value[i]);
        if (d > max) max = d;
      }
      return 1 + max;
    }
    if (value && typeof value === "object") {
      var keys = Object.keys(value);
      if (!keys.length) return 1;
      var m = 0;
      for (var j = 0; j < keys.length; j++) {
        var dd = depthOf(value[keys[j]]);
        if (dd > m) m = dd;
      }
      return 1 + m;
    }
    return 0;
  }

  function pointerEscape(token) {
    return String(token).replace(/~/g, "~0").replace(/\//g, "~1");
  }

  function pointerOf(tokens) {
    if (!tokens.length) return "";
    var parts = [];
    for (var i = 0; i < tokens.length; i++) parts.push(pointerEscape(tokens[i]));
    return "/" + parts.join("/");
  }

  /* A JSON scanner that reports the first place a document goes wrong.
     Some browsers put the position in the parser message and some do not,
     so the position is worked out here either way. */
  function scanJSON(text) {
    var i = 0;
    var n = text.length;

    function fail(msg, pos) {
      return { message: msg, position: pos == null ? i : pos };
    }
    function skip() {
      while (i < n) {
        var c = text.charAt(i);
        if (c === " " || c === "\t" || c === "\n" || c === "\r") i++;
        else break;
      }
    }
    function readString() {
      i++;
      while (i < n) {
        var c = text.charAt(i);
        if (c === '"') {
          i++;
          return null;
        }
        if (c === "\\") {
          i++;
          if (i >= n) return fail("Unterminated string", i);
          var e = text.charAt(i);
          if (e === "u") {
            if (!/^[0-9a-fA-F]{4}$/.test(text.substr(i + 1, 4))) {
              return fail("Bad Unicode escape in a string", i + 1);
            }
            i += 5;
            continue;
          }
          if ('"\\/bfnrt'.indexOf(e) === -1) {
            return fail("Bad escape in a string", i);
          }
          i++;
          continue;
        }
        if (c < " ") return fail("Unescaped control character in a string", i);
        i++;
      }
      return fail("Unterminated string", i);
    }
    function readNumber() {
      var start = i;
      if (text.charAt(i) === "-") i++;
      if (text.charAt(i) === "0") {
        i++;
      } else if (/[1-9]/.test(text.charAt(i))) {
        while (i < n && /[0-9]/.test(text.charAt(i))) i++;
      } else {
        return fail("Unexpected token in a number", start);
      }
      if (text.charAt(i) === ".") {
        i++;
        if (!/[0-9]/.test(text.charAt(i))) {
          return fail("Unexpected token in a number", i);
        }
        while (i < n && /[0-9]/.test(text.charAt(i))) i++;
      }
      if (text.charAt(i) === "e" || text.charAt(i) === "E") {
        i++;
        if (text.charAt(i) === "+" || text.charAt(i) === "-") i++;
        if (!/[0-9]/.test(text.charAt(i))) {
          return fail("Unexpected token in a number", i);
        }
        while (i < n && /[0-9]/.test(text.charAt(i))) i++;
      }
      return null;
    }
    function readLiteral(word) {
      if (text.substr(i, word.length) !== word) {
        return fail("Unexpected token " + text.charAt(i), i);
      }
      i += word.length;
      return null;
    }
    function readValue() {
      skip();
      if (i >= n) return fail("Unexpected end of input", i);
      var c = text.charAt(i);
      if (c === "{") {
        i++;
        skip();
        if (text.charAt(i) === "}") {
          i++;
          return null;
        }
        for (;;) {
          skip();
          if (text.charAt(i) !== '"') {
            return fail("Expected a property name in double quotes", i);
          }
          var s = readString();
          if (s) return s;
          skip();
          if (text.charAt(i) !== ":") {
            return fail("Expected a colon after the property name", i);
          }
          i++;
          var v = readValue();
          if (v) return v;
          skip();
          if (text.charAt(i) === ",") {
            i++;
            continue;
          }
          if (text.charAt(i) === "}") {
            i++;
            return null;
          }
          return fail("Expected a comma or a closing brace", i);
        }
      }
      if (c === "[") {
        i++;
        skip();
        if (text.charAt(i) === "]") {
          i++;
          return null;
        }
        for (;;) {
          var v2 = readValue();
          if (v2) return v2;
          skip();
          if (text.charAt(i) === ",") {
            i++;
            continue;
          }
          if (text.charAt(i) === "]") {
            i++;
            return null;
          }
          return fail("Expected a comma or a closing bracket", i);
        }
      }
      if (c === '"') return readString();
      if (c === "-" || /[0-9]/.test(c)) return readNumber();
      if (c === "t") return readLiteral("true");
      if (c === "f") return readLiteral("false");
      if (c === "n") return readLiteral("null");
      return fail("Unexpected token " + c, i);
    }

    var err = readValue();
    if (err) return err;
    skip();
    if (i < n) return fail("Unexpected token after the end of the value", i);
    return null;
  }

  /* Turn a parser message into a line and a column. Chrome reports a byte
     offset in the message; the line and column are derived from it so the
     numbers do not depend on the browser version. */
  function locate(text, message) {
    var pos = null;
    var m = /position (\d+)/.exec(message);
    if (m) pos = parseInt(m[1], 10);
    if (pos === null) {
      var scan = scanJSON(text);
      if (scan) pos = scan.position;
    }
    if (pos !== null) {
      if (pos > text.length) pos = text.length;
      var before = text.slice(0, pos);
      var line = before.split("\n").length;
      var lastBreak = before.lastIndexOf("\n");
      var column = pos - (lastBreak + 1) + 1;
      return { line: line, column: column, offset: pos };
    }
    var m2 = /line (\d+) column (\d+)/.exec(message);
    if (m2) {
      return { line: parseInt(m2[1], 10), column: parseInt(m2[2], 10), offset: null };
    }
    return { line: 1, column: 1, offset: null };
  }

  function typeName(v) {
    if (v === null) return "null";
    if (Array.isArray(v)) return "array";
    return typeof v;
  }

  /* Every node that would be drawn, so a huge document can be skipped
     before the tree is built rather than after. */
  function countNodes(value) {
    var n = 1;
    if (Array.isArray(value)) {
      for (var i = 0; i < value.length; i++) n += countNodes(value[i]);
    } else if (value && typeof value === "object") {
      var ks = Object.keys(value);
      for (var j = 0; j < ks.length; j++) n += countNodes(value[ks[j]]);
    }
    return n;
  }

  function preview(v) {
    var s;
    try {
      s = JSON.stringify(v);
    } catch (e) {
      s = String(v);
    }
    if (s === undefined) s = String(v);
    if (s.length > 160) s = s.slice(0, 157) + "…";
    return s;
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      "<style>" +
      ".jf-err{border:1px solid var(--bad-line);border-left:2px solid var(--bad);" +
      "border-radius:var(--radius);background:var(--bad-soft);padding:11px 12px}" +
      ".jf-err b{display:block;font-family:var(--ff-mono);font-size:var(--step--2);" +
      "color:var(--ink);margin-bottom:5px}" +
      ".jf-err-msg{font-family:var(--ff-mono);font-size:var(--step--2);" +
      "line-height:1.5;overflow-wrap:anywhere}" +
      ".jf-err-loc{font-family:var(--ff-mono);font-size:var(--step--2);" +
      "color:var(--signal-text);margin-top:4px}" +
      ".jf-src{margin:9px 0 0;font-family:var(--ff-mono);font-size:var(--step--2);" +
      "line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}" +
      ".jf-ctx{color:var(--ink-faint);display:block}" +
      ".jf-bad{color:var(--ink);display:block;background:var(--bad-soft-strong);" +
      "border-left:2px solid var(--bad);padding-left:4px;margin-left:-6px}" +
      ".jf-ln{display:inline-block;min-width:2.4em;text-align:right;" +
      "margin-right:8px;color:var(--ink-faint)}" +
      ".jf-ul{list-style:none;margin:0;padding:0 0 0 14px;" +
      "border-left:1px dotted var(--rule)}" +
      ".jf-root{padding-left:0;border-left:0}" +
      ".jf-key{font-family:var(--ff-mono);font-size:var(--step--2);color:var(--signal-text);" +
      "background:transparent;border:0;padding:1px 4px;border-radius:2px;cursor:pointer;" +
      "max-width:100%;overflow-wrap:anywhere;text-align:left}" +
      ".jf-key:hover{background:var(--signal-soft)}" +
      ".jf-type-object,.jf-type-array,.jf-type-string,.jf-type-number," +
      ".jf-type-null,.jf-type-bool{font-family:var(--ff-mono);font-size:var(--step--2);" +
      "color:var(--ink-faint);margin-left:6px}" +
      ".jf-leaf{font-size:var(--step--2);margin-left:8px;color:var(--ink-mid);" +
      "overflow-wrap:anywhere}" +
      "</style>" +
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<span id="jf-valid" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="jf-in"><span>JSON</span>' +
      '<b id="jf-size-in">0 B</b></label>' +
      '<textarea class="tinp" id="jf-in" rows="14" spellcheck="false" ' +
      'style="min-height:260px"></textarea>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="jf-indent"><span>indent</span></label>' +
      '<select class="sel" id="jf-indent"></select>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary btn--sm" type="button" id="jf-pretty">pretty print</button>' +
      '<button class="btn btn--sm" type="button" id="jf-minify">minify</button>' +
      '<button class="btn btn--sm" type="button" id="jf-copy">copy</button>' +
      '<button class="btn btn--sm" type="button" id="jf-download">download</button>' +
      "</div>" +
      '<div id="jf-error" style="display:none;margin-top:14px"></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Formatted</b>' +
      '<span id="jf-size-out" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<pre class="out" id="jf-out" style="margin:0;max-height:340px;overflow:auto"></pre>' +
      '<div class="pane-h"><b>Structure</b></div>' +
      '<div class="statgrid">' +
      '<div class="stat"><span>size before</span><b id="jf-bytes-in">0 B</b></div>' +
      '<div class="stat"><span>size after</span><b id="jf-bytes-out">0 B</b></div>' +
      '<div class="stat"><span>depth</span><b id="jf-depth">0</b></div>' +
      '<div class="stat"><span>keys</span><b id="jf-keys">0</b></div>' +
      '<div class="stat"><span>arrays</span><b id="jf-arrays">0</b></div>' +
      '<div class="stat"><span>leaf values</span><b id="jf-leaves">0</b></div>' +
      "</div>" +
      '<div class="pane-h"><b>Tree</b>' +
      '<span class="faint">click a node for its JSON Pointer</span></div>' +
      '<div class="pane-b">' +
      /* The pointer line is the result of picking a node, so it is read out
         when it changes: Chromium does not expose aria-current on a button,
         and the reader still has to hear which node they are holding. */
      '<div class="out-line"><span>pointer</span>' +
      '<b class="mono" id="jf-pointer" aria-live="polite" aria-atomic="true">—</b>' +
      '<button class="copy" type="button" id="jf-pointer-copy">copy</button></div>' +
      '<div class="out" id="jf-pointer-value" style="margin-top:8px">—</div>' +
      '<div id="jf-tree" style="margin-top:12px"></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#jf-in"),
      indent: root.querySelector("#jf-indent"),
      out: root.querySelector("#jf-out"),
      valid: root.querySelector("#jf-valid"),
      sizeIn: root.querySelector("#jf-size-in"),
      sizeOut: root.querySelector("#jf-size-out"),
      bytesIn: root.querySelector("#jf-bytes-in"),
      bytesOut: root.querySelector("#jf-bytes-out"),
      depth: root.querySelector("#jf-depth"),
      keys: root.querySelector("#jf-keys"),
      arrays: root.querySelector("#jf-arrays"),
      leaves: root.querySelector("#jf-leaves"),
      tree: root.querySelector("#jf-tree"),
      pointer: root.querySelector("#jf-pointer"),
      pointerValue: root.querySelector("#jf-pointer-value"),
      error: root.querySelector("#jf-error")
    };

    el.indent.innerHTML = INDENTS.map(function (i) {
      return (
        '<option value="' +
        TK.esc(i.value) +
        '"' +
        (i.value === "2" ? " selected" : "") +
        ">" +
        TK.esc(i.label) +
        "</option>"
      );
    }).join("");

    el.input.value = SAMPLE;

    var lastGood = null;
    var nodeIndex = 0;
    var pointerValues = {};
    /* the node the reader picked; null until they pick one */
    var selectedPointer = null;

    function indentValue() {
      var v = el.indent.value;
      if (v === "") return 0;
      if (v === "tab") return "\t";
      return parseInt(v, 10) || 2;
    }

    function stringify(value) {
      var ind = indentValue();
      if (!ind) return JSON.stringify(value);
      return JSON.stringify(value, null, ind);
    }

    function lineAt(text, line) {
      var lines = text.split(/\r\n|\r|\n/);
      var out = [];
      var from = Math.max(1, line - 2);
      var to = Math.min(lines.length, line + 2);
      for (var i = from; i <= to; i++) {
        var body = lines[i - 1];
        var isBad = i === line;
        out.push(
          '<span class="' +
          (isBad ? "jf-bad" : "jf-ctx") +
          '"><span class="jf-ln">' +
          i +
          "</span> " +
          TK.esc(body === undefined ? "" : body) +
          "</span>"
        );
      }
      return out.join("\n");
    }

    function showError(message, loc, text) {
      el.error.style.display = "block";
      el.error.innerHTML =
        '<div class="jf-err">' +
        "<b>Invalid JSON</b>" +
        '<div class="jf-err-msg">' +
        TK.esc(message) +
        "</div>" +
        '<div class="jf-err-loc">line ' +
        loc.line +
        ", column " +
        loc.column +
        "</div>" +
        '<pre class="jf-src">' +
        lineAt(text, loc.line) +
        "</pre>" +
        "</div>";
    }

    function clearError() {
      el.error.style.display = "none";
      el.error.innerHTML = "";
    }

    function buildTree(value) {
      nodeIndex = 0;
      pointerValues = {};
      var html = nodeHtml(value, [], "", true);
      return html;
    }

    /* Mark the node the reader picked. The tree does not collapse anything,
       so there is no expanded state to report; aria-current says which node
       is the one in hand. */
    function markCurrent() {
      var buttons = el.tree.querySelectorAll(".jf-key");
      for (var i = 0; i < buttons.length; i++) {
        var b = buttons[i];
        if (selectedPointer !== null && b.getAttribute("data-pointer") === selectedPointer) {
          b.setAttribute("aria-current", "true");
        } else {
          b.removeAttribute("aria-current");
        }
      }
    }

    function nodeHtml(value, tokens, label, isRoot) {
      var pointer = pointerOf(tokens);
      pointerValues[pointer] = value;
      var id = "jf-node-" + ++nodeIndex;
      var type = typeName(value);
      var isBranch = type === "object" || type === "array";
      var kids = "";
      if (isBranch) {
        var entries = [];
        if (type === "array") {
          for (var i = 0; i < value.length; i++) entries.push([String(i), value[i]]);
        } else {
          var ks = Object.keys(value);
          for (var j = 0; j < ks.length; j++) entries.push([ks[j], value[ks[j]]]);
        }
        var inner = "";
        for (var k = 0; k < entries.length; k++) {
          inner += nodeHtml(entries[k][1], tokens.concat([entries[k][0]]), entries[k][0], false);
        }
        kids =
          '<ul class="jf-ul">' +
          inner +
          "</ul>";
      }
      var kindClass =
        type === "object"
          ? "jf-type-object"
          : type === "array"
          ? "jf-type-array"
          : type === "string"
          ? "jf-type-string"
          : type === "number"
          ? "jf-type-number"
          : type === "null"
          ? "jf-type-null"
          : "jf-type-bool";
      var nodeLabel = isRoot ? "root" : label;
      /* The key on its own says nothing to a screen reader, so the button
         carries the whole node: its key, its type and, for a branch, how
         many children it holds. */
      var countText = "";
      var ariaLabel = nodeLabel + ", " + type;
      if (isBranch) {
        var count = type === "array" ? value.length : Object.keys(value).length;
        countText =
          count +
          " " +
          (type === "array" ? "item" : "key") +
          (count === 1 ? "" : "s");
        ariaLabel += ", " + countText;
      }
      var head =
        '<button class="jf-key" type="button" id="' +
        id +
        '" data-pointer="' +
        TK.esc(pointer) +
        '" aria-label="' +
        TK.esc(ariaLabel) +
        '">' +
        TK.esc(nodeLabel) +
        "</button>" +
        '<span class="' +
        kindClass +
        '">' +
        type +
        "</span>";
      if (!isBranch) {
        head +=
          '<span class="jf-leaf mono">' +
          TK.esc(preview(value)) +
          "</span>";
      } else {
        head += '<span class="jf-leaf mono faint">' + countText + "</span>";
      }
      return "<li>" + head + kids + "</li>";
    }

    function paint() {
      var text = el.input.value;
      el.sizeIn.textContent = fmtBytes(bytesOf(text));
      el.bytesIn.textContent = fmtBytes(bytesOf(text));

      if (!text.trim()) {
        clearError();
        el.valid.textContent = "empty";
        el.out.textContent = "";
        el.sizeOut.textContent = "—";
        el.bytesOut.textContent = "—";
        el.depth.textContent = "0";
        el.keys.textContent = "0";
        el.arrays.textContent = "0";
        el.leaves.textContent = "0";
        el.tree.innerHTML = '<span class="faint">Nothing to show.</span>';
        return;
      }

      var value;
      try {
        value = JSON.parse(text.replace(/^﻿/, ""));
      } catch (err) {
        var message = err && err.message ? err.message : String(err);
        var loc = locate(text, message);
        el.valid.textContent = "invalid";
        el.valid.style.color = "var(--bad)";
        showError(message, loc, text);
        el.out.textContent = lastGood === null ? "" : lastGood;
        el.sizeOut.textContent = lastGood === null ? "—" : fmtBytes(bytesOf(lastGood));
        el.bytesOut.textContent = lastGood === null ? "—" : fmtBytes(bytesOf(lastGood));
        return;
      }

      clearError();
      el.valid.textContent = "valid JSON";
      el.valid.style.color = "var(--ok)";

      var pretty = stringify(value);
      lastGood = pretty;
      el.out.textContent = pretty;
      el.sizeOut.textContent = fmtBytes(bytesOf(pretty));
      el.bytesOut.textContent = fmtBytes(bytesOf(pretty));

      var s = survey(value);
      el.depth.textContent = TK.fmt(depthOf(value), 0);
      el.keys.textContent = TK.fmt(s.keys, 0);
      el.arrays.textContent = TK.fmt(s.arrays, 0);
      el.leaves.textContent = TK.fmt(s.leaves, 0);

      if (countNodes(value) > 600) {
        el.tree.innerHTML =
          '<span class="faint">The tree is too large to draw here. ' +
          "The formatted output above is complete.</span>";
      } else {
        el.tree.innerHTML = '<ul class="jf-ul jf-root">' + buildTree(value) + "</ul>";
      }
      /* the tree has just been drawn again, so the node in hand has to be
         marked again — the pointer panel still shows it. */
      markCurrent();
    }

    el.input.addEventListener("input", TK.debounce(paint, 140));
    el.indent.addEventListener("change", paint);

    root.querySelector("#jf-pretty").addEventListener("click", function () {
      var ind = indentValue();
      if (!ind) {
        el.indent.value = "2";
      }
      paint();
      TK.toast(el.indent.value === "tab" ? "Tab indented" : el.indent.value + " space indented");
    });

    root.querySelector("#jf-minify").addEventListener("click", function () {
      el.indent.value = "";
      paint();
      TK.toast("Minified");
    });

    root.querySelector("#jf-copy").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, el.out.textContent);
    });

    root.querySelector("#jf-download").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to download yet");
      TK.download("data.json", el.out.textContent, "application/json");
    });

    root.querySelector("#jf-pointer-copy").addEventListener("click", function () {
      var p = el.pointer.textContent;
      if (!p || p === "—") return TK.toast("Click a node first");
      TK.copyFrom(this, p);
    });

    el.tree.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-pointer]");
      if (!btn) return;
      var pointer = btn.getAttribute("data-pointer");
      selectedPointer = pointer;
      markCurrent();
      el.pointer.textContent = pointer === "" ? "(root)" : pointer;
      var v = pointerValues[pointer];
      el.pointerValue.textContent =
        v === undefined ? "(not found)" : preview(v);
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> The text is parsed with the browser's own " +
    "JSON parser, then written back out with the indent you choose. Sizes " +
    "are counted in UTF-8 bytes, which is what the file on disk would " +
    "weigh, not in characters. Depth is the number of nesting levels, so a " +
    "flat object has depth one. Keys count every property in the document, " +
    "arrays count every array, and leaf values count the strings, numbers, " +
    "booleans and nulls that sit at the bottom of the tree.</p>" +
    "<p><b>When it will not parse.</b> The parser message is shown as it " +
    "stands, and the line and column are worked out from the byte offset in " +
    "that message, so the numbers do not depend on the browser version. " +
    "The offending line is quoted with the lines around it. The last good " +
    "formatted output stays on the right while you fix the source.</p>" +
    "<p><b>JSON Pointer.</b> Click any node in the tree and the panel shows " +
    "its pointer in the RFC 6901 form, where <code>~</code> becomes " +
    "<code>~0</code> and <code>/</code> becomes <code>~1</code>. The root " +
    "of the document is the empty pointer.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Nothing is sent " +
    "anywhere.</p>";

  TK.mount("json-fmt", render);
})();
