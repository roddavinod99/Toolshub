/* ==========================================================================
   Devstackio Tools — Sort & Deduplicate Lines
   Cleans a list: trim, drop blanks, remove duplicates, then sort by
   letters, numbers, length or a key column.
   ========================================================================== */

(function () {
  "use strict";

  var DELIMS = [
    { id: "none", label: "none", value: "" },
    { id: "comma", label: "comma  ,", value: "," },
    { id: "semi", label: "semicolon  ;", value: ";" },
    { id: "tab", label: "tab", value: "\t" },
    { id: "pipe", label: "pipe  |", value: "|" },
    { id: "space", label: "space", value: " " }
  ];

  var SORTS = [
    { id: "none", label: "keep the order" },
    { id: "asc", label: "ascending  A to Z" },
    { id: "desc", label: "descending  Z to A" },
    { id: "numeric", label: "numeric  1 to 9" },
    { id: "length", label: "by length  short to long" },
    { id: "lengthdesc", label: "by length  long to short" },
    { id: "random", label: "random" }
  ];

  var SAMPLE = [
    "  Banana  ",
    "apple",
    "cherry",
    "Apple",
    "",
    "10 lemons",
    "9 lemons",
    "banana",
    "  ",
    "date",
    "Cherry"
  ].join("\n");

  /* ------------------------------------------------------------- helpers */

  function splitLines(text) {
    var t = String(text).replace(/\r\n|\r|\n$/, "");
    if (t === "") return [];
    return t.split(/\r\n|\r|\n/);
  }

  function firstNumber(s) {
    var m = /[-+]?\d*\.?\d+/.exec(String(s));
    return m ? parseFloat(m[0]) : NaN;
  }

  function cmpAlpha(a, b) {
    return String(a).localeCompare(String(b));
  }

  function cmpNumeric(a, b) {
    var na = firstNumber(a);
    var nb = firstNumber(b);
    var aNum = isFinite(na);
    var bNum = isFinite(nb);
    if (aNum && bNum) {
      if (na !== nb) return na - nb;
      return cmpAlpha(a, b);
    }
    if (aNum) return -1;
    if (bNum) return 1;
    return cmpAlpha(a, b);
  }

  function cmpLength(a, b) {
    var la = String(a).length;
    var lb = String(b).length;
    if (la !== lb) return la - lb;
    return cmpAlpha(a, b);
  }

  function comparatorFor(mode) {
    if (mode === "desc") return function (a, b) {
      return cmpAlpha(b, a);
    };
    if (mode === "numeric") return cmpNumeric;
    if (mode === "length") return cmpLength;
    if (mode === "lengthdesc") return function (a, b) {
      return cmpLength(b, a);
    };
    return cmpAlpha;
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>List</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sd-sample">sample</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sd-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="sd-in"><span>one item per line</span>' +
      '<b id="sd-n-in">0 lines</b></label>' +
      '<textarea class="tinp" id="sd-in" rows="12" spellcheck="false" ' +
      'placeholder="One item per line"></textarea>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="sd-sort"><span>sort</span></label>' +
      '<select class="sel" id="sd-sort"></select>' +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="sd-delim"><span>delimiter</span></label>' +
      '<select class="sel" id="sd-delim"></select>' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="sd-col"><span>key column</span></label>' +
      '<input class="inp" id="sd-col" type="number" min="1" max="99" step="1" value="1">' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="chk chk--block"><input type="checkbox" id="sd-usekey"> ' +
      "sort by the key column</label>" +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="sd-dedupe" checked> ' +
      "remove duplicate lines</label>" +
      '<label class="chk"><input type="checkbox" id="sd-ci"> ' +
      "treat case only differences as duplicates</label>" +
      '<label class="chk"><input type="checkbox" id="sd-trim" checked> ' +
      "trim whitespace</label>" +
      '<label class="chk"><input type="checkbox" id="sd-empty" checked> ' +
      "drop empty lines</label>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="sd-keep"><span>keep which copy</span></label>' +
      '<select class="sel" id="sd-keep">' +
      '<option value="first">the first one</option>' +
      '<option value="last">the last one</option>' +
      "</select>" +
      '<p class="hint">The order of work is trim, drop blanks, remove ' +
      "duplicates, then sort.</p>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sd-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sd-download">download</button></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat"><span>lines in</span><b id="sd-c-in">0</b></div>' +
      '<div class="stat"><span>lines out</span><b id="sd-c-out">0</b></div>' +
      '<div class="stat"><span>duplicates removed</span><b id="sd-c-dupes">0</b></div>' +
      '<div class="stat"><span>blanks removed</span><b id="sd-c-blanks">0</b></div>' +
      "</div>" +
      '<label class="lbl" for="sd-out"><span>output</span>' +
      '<b id="sd-c-chars">0 characters</b></label>' +
      '<textarea class="tinp" id="sd-out" rows="14" readonly spellcheck="false"></textarea>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#sd-in"),
      sort: root.querySelector("#sd-sort"),
      delim: root.querySelector("#sd-delim"),
      col: root.querySelector("#sd-col"),
      usekey: root.querySelector("#sd-usekey"),
      dedupe: root.querySelector("#sd-dedupe"),
      ci: root.querySelector("#sd-ci"),
      trim: root.querySelector("#sd-trim"),
      empty: root.querySelector("#sd-empty"),
      keep: root.querySelector("#sd-keep"),
      out: root.querySelector("#sd-out"),
      nIn: root.querySelector("#sd-n-in"),
      cIn: root.querySelector("#sd-c-in"),
      cOut: root.querySelector("#sd-c-out"),
      cDupes: root.querySelector("#sd-c-dupes"),
      cBlanks: root.querySelector("#sd-c-blanks"),
      cChars: root.querySelector("#sd-c-chars")
    };

    el.sort.innerHTML = SORTS.map(function (s) {
      return (
        '<option value="' +
        s.id +
        '">' +
        TK.esc(s.label) +
        "</option>"
      );
    }).join("");

    el.delim.innerHTML = DELIMS.map(function (d) {
      return (
        '<option value="' +
        TK.esc(d.id) +
        '">' +
        TK.esc(d.label) +
        "</option>"
      );
    }).join("");

    el.input.value = SAMPLE;

    function delimValue() {
      var id = el.delim.value;
      for (var i = 0; i < DELIMS.length; i++) {
        if (DELIMS[i].id === id) return DELIMS[i].value;
      }
      return "";
    }

    function paint() {
      var lines = splitLines(el.input.value);
      var inCount = lines.length;
      var blanks = 0;
      var dupes = 0;

      if (el.trim.checked) {
        var trimmed = [];
        for (var i = 0; i < lines.length; i++) {
          trimmed.push(lines[i].replace(/^\s+|\s+$/g, ""));
        }
        lines = trimmed;
      }

      if (el.empty.checked) {
        var kept = [];
        for (var j = 0; j < lines.length; j++) {
          if (lines[j] === "") blanks++;
          else kept.push(lines[j]);
        }
        lines = kept;
      }

      if (el.dedupe.checked) {
        var ci = el.ci.checked;
        var keepLast = el.keep.value === "last";
        var seen = {};
        var order = [];
        for (var k = 0; k < lines.length; k++) {
          var key = ci ? lines[k].toLowerCase() : lines[k];
          if (!Object.prototype.hasOwnProperty.call(seen, key)) {
            seen[key] = lines[k];
            order.push(key);
          } else {
            dupes++;
            if (keepLast) seen[key] = lines[k];
          }
        }
        var result = [];
        for (var m = 0; m < order.length; m++) result.push(seen[order[m]]);
        lines = result;
      }

      var mode = el.sort.value;
      if (mode === "random") {
        lines = TK.shuffle(lines);
      } else if (mode !== "none") {
        var cmp = comparatorFor(mode);
        var delim = delimValue();
        var useKey = el.usekey.checked && delim !== "";
        var col = Math.max(1, TK.num(el.col.value, 1)) - 1;
        var keyed = lines.map(function (line, index) {
          var key = line;
          if (useKey) {
            var parts = line.split(delim);
            key = col < parts.length ? parts[col].replace(/^\s+|\s+$/g, "") : "";
          }
          return { line: line, key: key, index: index };
        });
        keyed.sort(function (a, b) {
          var c = cmp(a.key, b.key);
          if (c !== 0) return c;
          return a.index - b.index;
        });
        lines = keyed.map(function (x) {
          return x.line;
        });
      }

      var text = lines.join("\n");
      el.out.value = text;
      el.nIn.textContent = TK.fmt(inCount, 0) + " lines";
      el.cIn.textContent = TK.fmt(inCount, 0);
      el.cOut.textContent = TK.fmt(lines.length, 0);
      el.cDupes.textContent = TK.fmt(dupes, 0);
      el.cBlanks.textContent = TK.fmt(blanks, 0);
      el.cChars.textContent = TK.fmt(text.length, 0) + " characters";
    }

    var update = TK.debounce(paint, 110);
    el.input.addEventListener("input", update);
    el.col.addEventListener("input", update);
    TK.$$("#sd-in, #sd-sort, #sd-delim, #sd-col, #sd-usekey, #sd-dedupe, #sd-ci, #sd-trim, #sd-empty, #sd-keep", root).forEach(
      function (node) {
        node.addEventListener("change", paint);
      }
    );

    root.querySelector("#sd-sample").addEventListener("click", function () {
      el.input.value = SAMPLE;
      paint();
    });

    root.querySelector("#sd-clear").addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    root.querySelector("#sd-copy").addEventListener("click", function () {
      if (!el.out.value) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, el.out.value);
    });

    root.querySelector("#sd-download").addEventListener("click", function () {
      if (!el.out.value) return TK.toast("Nothing to download yet");
      TK.download("sorted.txt", el.out.value, "text/plain");
    });

    paint();
  }

  render.about =
    "<p><b>The order of work.</b> Each line is trimmed, blank lines are " +
    "dropped, duplicates are removed and only then is the list sorted. " +
    "Duplicates are judged after trimming, so <code> apple </code> and " +
    "<code>apple</code> are the same line. With <b>treat case only " +
    "differences as duplicates</b> on, the comparison ignores letter case " +
    "but the copy that is kept is the one you asked for, first or last in " +
    "the original order.</p>" +
    "<p><b>How the sorts behave.</b> Ascending and descending use " +
    "alphabetical order that ignores letter case. Numeric reads the first " +
    "number in each line, so <code>item 10</code> sorts after " +
    "<code>item 9</code>. The length sorts compare the number of characters " +
    "in the line. Random shuffles the list with the browser's cryptographic " +
    "random source, so it reorders again on every change. When a delimiter " +
    "and a key column are set, the sort compares that column instead of the " +
    "whole line, which is how a list of comma separated records gets " +
    "ordered by, say, the surname in column three.</p>" +
    "<p><b>Privacy.</b> The list stays in this tab. Nothing is sent " +
    "anywhere.</p>";

  TK.mount("sort-dedupe", render);
})();
