/* ==========================================================================
   Devstackio Tools — CSV to JSON and back
   A real RFC 4180 reader: quoted fields, doubled quotes, embedded line
   breaks and a delimiter you choose. JSON goes the other way with nested
   objects flattened into dotted column names.
   ========================================================================== */

(function () {
  "use strict";

  var DELIMS = [
    { id: "comma", label: "comma  ,", value: "," },
    { id: "semi", label: "semicolon  ;", value: ";" },
    { id: "tab", label: "tab", value: "\t" },
    { id: "pipe", label: "pipe  |", value: "|" }
  ];

  var CSV_SAMPLE = [
    "name,role,team,notes",
    "Ada Lovelace,analyst,Eng,first programmer",
    '"Grace Hopper, Jr.",engineer,Comp,"said ""hello"" loudly"',
    "Alan Turing,researcher,R&D,\"two",
    'line note"'
  ].join("\n");

  var JSON_SAMPLE =
    '[\n' +
    '  { "id": 1, "user": { "name": "Ada", "city": "London" }, "tags": ["math", "code"] },\n' +
    '  { "id": 2, "user": { "name": "Grace", "city": "New York" }, "tags": ["navy"] }\n' +
    "]";

  /* ------------------------------------------------------------- helpers */

  /* RFC 4180 reader. Handles quoted fields, doubled quotes inside them,
     line breaks inside them, CRLF and LF line endings. */
  function parseCSV(text, delim) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;
    var started = false;
    var i = 0;
    var n = text.length;
    while (i < n) {
      var ch = text.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (text.charAt(i + 1) === '"') {
            field += '"';
            i += 2;
            continue;
          }
          inQuotes = false;
          i++;
          continue;
        }
        field += ch;
        i++;
        continue;
      }
      if (ch === '"') {
        inQuotes = true;
        started = true;
        i++;
        continue;
      }
      if (ch === delim) {
        row.push(field);
        field = "";
        started = true;
        i++;
        continue;
      }
      if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && text.charAt(i + 1) === "\n") i++;
        row.push(field);
        field = "";
        rows.push(row);
        row = [];
        started = false;
        i++;
        continue;
      }
      field += ch;
      started = true;
      i++;
    }
    if (inQuotes) {
      return { rows: rows, error: "A quoted field was never closed." };
    }
    if (field !== "" || row.length > 0 || started) {
      row.push(field);
      rows.push(row);
    }
    /* a blank line at the very end is not a record */
    while (
      rows.length &&
      rows[rows.length - 1].length === 1 &&
      rows[rows.length - 1][0] === ""
    ) {
      rows.pop();
    }
    return { rows: rows, error: null };
  }

  function inferType(value) {
    if (value === "") return "";
    if (value === "true" || value === "TRUE") return true;
    if (value === "false" || value === "FALSE") return false;
    if (value === "null" || value === "NULL") return null;
    if (/^-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?$/.test(value)) {
      return parseFloat(value);
    }
    return value;
  }

  function csvToJSON(rows, header, typed) {
    if (!rows.length) return [];
    if (!header) {
      var arr = [];
      for (var i = 0; i < rows.length; i++) {
        var line = [];
        for (var j = 0; j < rows[i].length; j++) {
          line.push(typed ? inferType(rows[i][j]) : rows[i][j]);
        }
        arr.push(line);
      }
      return arr;
    }
    var head = rows[0];
    var names = [];
    var seen = {};
    for (var k = 0; k < head.length; k++) {
      var name = head[k].replace(/^\s+|\s+$/g, "");
      if (!name) name = "_" + (k + 1);
      if (Object.prototype.hasOwnProperty.call(seen, name)) {
        seen[name]++;
        name = name + "_" + seen[name];
      } else {
        seen[name] = 1;
      }
      names.push(name);
    }
    var out = [];
    for (var r = 1; r < rows.length; r++) {
      var obj = {};
      for (var c = 0; c < names.length; c++) {
        var cell = rows[r][c];
        obj[names[c]] = cell === undefined ? null : typed ? inferType(cell) : cell;
      }
      for (var e = names.length; e < rows[r].length; e++) {
        obj["_" + (e + 1)] = typed ? inferType(rows[r][e]) : rows[r][e];
      }
      out.push(obj);
    }
    return out;
  }

  /* Flatten a value into dotted column names. Objects become a.b.c and
     arrays become a.0, a.1. */
  function flatten(value, prefix, out) {
    if (value === null || value === undefined) {
      if (prefix) out[prefix] = "";
      return out;
    }
    if (Array.isArray(value)) {
      if (!value.length) {
        if (prefix) out[prefix] = "";
        return out;
      }
      for (var i = 0; i < value.length; i++) {
        flatten(value[i], prefix ? prefix + "." + i : String(i), out);
      }
      return out;
    }
    if (typeof value === "object") {
      var keys = Object.keys(value);
      if (!keys.length) {
        if (prefix) out[prefix] = "";
        return out;
      }
      for (var j = 0; j < keys.length; j++) {
        flatten(
          value[keys[j]],
          prefix ? prefix + "." + keys[j] : keys[j],
          out
        );
      }
      return out;
    }
    if (prefix) out[prefix] = value;
    return out;
  }

  function cellText(v) {
    if (v === null || v === undefined) return "";
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
  }

  function csvCell(value, delim) {
    var s = value === null || value === undefined ? "" : String(value);
    if (s.indexOf('"') >= 0 || s.indexOf(delim) >= 0 || /[\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function jsonToCSV(value, delim) {
    var rows = [];
    var columns = [];
    var seen = {};

    function addColumn(name) {
      if (Object.prototype.hasOwnProperty.call(seen, name)) return;
      seen[name] = true;
      columns.push(name);
    }

    if (Array.isArray(value)) {
      if (!value.length) return { text: "", columns: 0, rows: 0 };
      var allObjects = true;
      var allArrays = true;
      for (var i = 0; i < value.length; i++) {
        if (value[i] === null || typeof value[i] !== "object") {
          allObjects = false;
          allArrays = false;
        } else if (!Array.isArray(value[i])) {
          allArrays = false;
        }
      }
      if (allObjects) {
        for (var k = 0; k < value.length; k++) {
          var flat = flatten(value[k], "", {});
          for (var key in flat) {
            addColumn(key);
          }
        }
        for (var m = 0; m < value.length; m++) {
          var row = flatten(value[m], "", {});
          var line = [];
          for (var c = 0; c < columns.length; c++) {
            line.push(cellText(row[columns[c]]));
          }
          rows.push(line);
        }
      } else if (allArrays) {
        var width = 0;
        for (var a = 0; a < value.length; a++) {
          if (value[a].length > width) width = value[a].length;
        }
        for (var w = 0; w < width; w++) addColumn(String(w));
        for (var b = 0; b < value.length; b++) {
          var line2 = [];
          for (var d = 0; d < width; d++) {
            line2.push(cellText(value[b][d]));
          }
          rows.push(line2);
        }
      } else {
        addColumn("value");
        for (var p = 0; p < value.length; p++) {
          rows.push([cellText(value[p])]);
        }
      }
    } else if (value !== null && typeof value === "object") {
      var flatOne = flatten(value, "", {});
      for (var key2 in flatOne) addColumn(key2);
      var line3 = [];
      for (var e = 0; e < columns.length; e++) {
        line3.push(cellText(flatOne[columns[e]]));
      }
      rows.push(line3);
    } else {
      addColumn("value");
      rows.push([cellText(value)]);
    }

    var out = [columns.map(function (c) {
      return csvCell(c, delim);
    }).join(delim)];
    for (var r2 = 0; r2 < rows.length; r2++) {
      out.push(
        rows[r2]
          .map(function (c) {
            return csvCell(c, delim);
          })
          .join(delim)
      );
    }
    return {
      text: out.join("\n"),
      columns: columns.length,
      rows: rows.length
    };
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
      return { line: line, column: pos - (lastBreak + 1) + 1 };
    }
    var m2 = /line (\d+) column (\d+)/.exec(message);
    if (m2) {
      return { line: parseInt(m2[1], 10), column: parseInt(m2[2], 10) };
    }
    return { line: 1, column: 1 };
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      "<style>" +
      ".cj-err{border:1px solid var(--bad-line);border-left:2px solid var(--bad);" +
      "border-radius:var(--radius);background:var(--bad-soft);padding:11px 12px;" +
      "font-size:var(--step--1);line-height:1.5}" +
      ".cj-err b{font-family:var(--ff-mono);font-size:var(--step--2);color:var(--ink)}" +
      ".cj-err div{font-family:var(--ff-mono);font-size:var(--step--2);" +
      "overflow-wrap:anywhere;margin-top:4px}" +
      "</style>" +
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input</b><span id="cj-in-label" class="faint">CSV</span></div>' +
      '<div class="pane-b">' +
      '<div class="seg" id="cj-mode" style="margin-bottom:14px;flex-wrap:wrap">' +
      '<button type="button" id="cj-mode-c2j" data-mode="c2j" aria-pressed="true">CSV to JSON</button>' +
      '<button type="button" id="cj-mode-j2c" data-mode="j2c" aria-pressed="false">JSON to CSV</button>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="cj-in"><span>paste here</span>' +
      '<b id="cj-size">0 B</b></label>' +
      '<textarea class="tinp" id="cj-in" rows="15" spellcheck="false"></textarea>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="cj-delim"><span>delimiter</span></label>' +
      '<select class="sel" id="cj-delim"></select>' +
      "</div>" +
      '<div class="field" id="cj-opts">' +
      '<label class="chk"><input type="checkbox" id="cj-header" checked> ' +
      "the first row is a header</label>" +
      '<label class="chk"><input type="checkbox" id="cj-typed" checked> ' +
      "read numbers, booleans and null</label>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Output</b><span id="cj-out-label" class="faint">JSON</span></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat"><span>rows</span><b id="cj-rows">0</b></div>' +
      '<div class="stat"><span>columns</span><b id="cj-cols">0</b></div>' +
      '<div class="stat"><span>output size</span><b id="cj-out-size">0 B</b></div>' +
      "</div>" +
      '<textarea class="tinp" id="cj-out" rows="16" readonly spellcheck="false" aria-label="converted output"></textarea>' +
      '<div class="btn-row">' +
      '<button class="btn btn--sm" type="button" id="cj-copy">copy</button>' +
      '<button class="btn btn--sm" type="button" id="cj-download">download</button>' +
      "</div>" +
      '<div id="cj-error" style="margin-top:12px"></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      mode: root.querySelector("#cj-mode"),
      input: root.querySelector("#cj-in"),
      delim: root.querySelector("#cj-delim"),
      header: root.querySelector("#cj-header"),
      typed: root.querySelector("#cj-typed"),
      opts: root.querySelector("#cj-opts"),
      out: root.querySelector("#cj-out"),
      rows: root.querySelector("#cj-rows"),
      cols: root.querySelector("#cj-cols"),
      size: root.querySelector("#cj-size"),
      outSize: root.querySelector("#cj-out-size"),
      error: root.querySelector("#cj-error"),
      inLabel: root.querySelector("#cj-in-label"),
      outLabel: root.querySelector("#cj-out-label")
    };

    el.delim.innerHTML = DELIMS.map(function (d) {
      return (
        '<option value="' +
        TK.esc(d.id) +
        '">' +
        TK.esc(d.label) +
        "</option>"
      );
    }).join("");

    var mode = "c2j";
    el.input.value = CSV_SAMPLE;

    function delimValue() {
      var id = el.delim.value;
      for (var i = 0; i < DELIMS.length; i++) {
        if (DELIMS[i].id === id) return DELIMS[i].value;
      }
      return ",";
    }

    function setMode(next) {
      mode = next;
      var btns = TK.$$("[data-mode]", el.mode);
      btns.forEach(function (b) {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("data-mode") === mode ? "true" : "false"
        );
      });
      el.inLabel.textContent = mode === "c2j" ? "CSV" : "JSON";
      el.outLabel.textContent = mode === "c2j" ? "JSON" : "CSV";
      el.opts.style.display = mode === "c2j" ? "block" : "none";
      el.input.value = mode === "c2j" ? CSV_SAMPLE : JSON_SAMPLE;
      paint();
    }

    function paint() {
      var text = el.input.value;
      el.size.textContent = TK.fmt(TK.utf8(text).length, 0) + " B";
      el.error.innerHTML = "";

      if (!text.trim()) {
        el.out.value = "";
        el.rows.textContent = "0";
        el.cols.textContent = "0";
        el.outSize.textContent = "0 B";
        return;
      }

      if (mode === "c2j") {
        var parsed = parseCSV(text, delimValue());
        if (parsed.error) {
          el.out.value = "";
          el.rows.textContent = "0";
          el.cols.textContent = "0";
          el.outSize.textContent = "—";
          el.error.innerHTML =
            '<div class="cj-err"><b>Could not read the CSV</b><div>' +
            TK.esc(parsed.error) +
            "</div></div>";
          return;
        }
        var data = csvToJSON(parsed.rows, el.header.checked, el.typed.checked);
        var json = JSON.stringify(data, null, 2);
        el.out.value = json;
        el.rows.textContent = TK.fmt(
          el.header.checked ? Math.max(0, parsed.rows.length - 1) : parsed.rows.length,
          0
        );
        el.cols.textContent = TK.fmt(
          parsed.rows.length ? parsed.rows[0].length : 0,
          0
        );
        el.outSize.textContent = TK.fmt(TK.utf8(json).length, 0) + " B";
        return;
      }

      var value;
      try {
        value = JSON.parse(text.replace(/^﻿/, ""));
      } catch (err) {
        var message = err && err.message ? err.message : String(err);
        var loc = locate(text, message);
        el.out.value = "";
        el.rows.textContent = "0";
        el.cols.textContent = "0";
        el.outSize.textContent = "—";
        el.error.innerHTML =
          '<div class="cj-err"><b>Invalid JSON</b><div>' +
          TK.esc(message) +
          "</div><div>line " +
          loc.line +
          ", column " +
          loc.column +
          "</div></div>";
        return;
      }
      var csv = jsonToCSV(value, delimValue());
      el.out.value = csv.text;
      el.rows.textContent = TK.fmt(csv.rows, 0);
      el.cols.textContent = TK.fmt(csv.columns, 0);
      el.outSize.textContent = TK.fmt(TK.utf8(csv.text).length, 0) + " B";
    }

    el.input.addEventListener("input", TK.debounce(paint, 140));
    el.delim.addEventListener("change", paint);
    el.header.addEventListener("change", paint);
    el.typed.addEventListener("change", paint);

    el.mode.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      setMode(btn.getAttribute("data-mode"));
    });

    root.querySelector("#cj-copy").addEventListener("click", function () {
      if (!el.out.value) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, el.out.value);
    });

    root.querySelector("#cj-download").addEventListener("click", function () {
      if (!el.out.value) return TK.toast("Nothing to download yet");
      var name = mode === "c2j" ? "data.json" : "data.csv";
      var mime = mode === "c2j" ? "application/json" : "text/csv";
      TK.download(name, el.out.value, mime);
    });

    paint();
  }

  render.about =
    "<p><b>The reader.</b> The CSV side follows RFC 4180. A field may be " +
    "wrapped in double quotes, a quote inside a quoted field is written " +
    "twice, and a quoted field may contain the delimiter or a line break. " +
    "Both CRLF and bare LF line endings are read, and a trailing blank " +
    "line is not treated as a record. With <b>the first row is a header</b> " +
    "on, each record becomes an object keyed by the header names, and a " +
    "record with more fields than the header gets the extra fields under " +
    "numbered names such as <code>_4</code>. With it off, each record " +
    "becomes an array of values instead.</p>" +
    "<p><b>Types.</b> By default a field that reads exactly as a number, " +
    "true, false or null becomes that type in the JSON. The test is " +
    "deliberately strict, so <code>007</code> and a zip code with a leading " +
    "zero stay strings. Turn the option off if you want every field to " +
    "stay a string.</p>" +
    "<p><b>The writer.</b> JSON to CSV flattens nested objects into dotted " +
    "column names, so <code>{\"user\":{\"name\":\"Ada\"}}</code> becomes the " +
    "column <code>user.name</code>, and arrays become indexed columns, so " +
    "<code>{\"tags\":[\"a\",\"b\"]}</code> becomes <code>tags.0</code> and " +
    "<code>tags.1</code>. The columns are the union of every record, in the " +
    "order they are first seen. Fields that contain the delimiter, a quote " +
    "or a line break are quoted, and quotes inside them are doubled.</p>" +
    "<p><b>Privacy.</b> The conversion runs in this tab. Nothing is sent " +
    "anywhere.</p>";

  TK.mount("csv-json", render);
})();
