/* ==========================================================================
   Devstackio Tools — Text Diff
   Compares two blocks of text with the jsdiff engine and draws the result
   as a unified diff, a side by side table or a word level diff.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLE_A = [
    "The quick brown fox jumps over the lazy dog.",
    "Pack my box with five dozen liquor jugs.",
    "How vexingly quick daft zebras jump!",
    "The five boxing wizards jump quickly.",
    "Sphinx of black quartz, judge my vow."
  ].join("\n");

  var SAMPLE_B = [
    "The quick brown fox jumps over the lazy dog.",
    "Pack my box with five dozen liquor jugs and crates.",
    "How vexingly quick daft zebras jump!",
    "The five boxing wizards jump quickly at dawn.",
    "Sphinx of black quartz, judge my vow.",
    "Jackdaws love my big sphinx of quartz."
  ].join("\n");

  var VIEWS = [
    { id: "unified", label: "unified" },
    { id: "side", label: "side by side" },
    { id: "words", label: "words" }
  ];

  /* ------------------------------------------------------------- helpers */

  function esc(s) {
    return TK.esc(s);
  }

  /* The lines of a text, with the trailing newline not counted as a line
     of its own. */
  function rawLines(text) {
    var s = String(text);
    if (!s) return [];
    var lines = s.split("\n");
    if (lines[lines.length - 1] === "") lines.pop();
    return lines;
  }

  /* Every run of spaces and tabs becomes one space and the ends are cut,
     which is what ignoring whitespace means. */
  function collapse(line) {
    return String(line)
      .replace(/[ \t]+/g, " ")
      .replace(/^[ \t]+|[ \t]+$/g, "");
  }

  function partsToRows(parts, linesA, linesB) {
    var rows = [];
    var ln = 1;
    var rn = 1;
    var ia = 0;
    var ib = 0;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var type = p.added ? "add" : p.removed ? "del" : "same";
      var lines = p.value.split("\n");
      if (lines.length && lines[lines.length - 1] === "") lines.pop();
      for (var j = 0; j < lines.length; j++) {
        var text = lines[j];
        if (type === "add") {
          if (ib < linesB.length) text = linesB[ib];
          ib++;
        } else {
          if (ia < linesA.length) text = linesA[ia];
          ia++;
          if (type === "same") ib++;
        }
        var row = { type: type, text: text, ln: 0, rn: 0 };
        if (type !== "add") row.ln = ln++;
        if (type !== "del") row.rn = rn++;
        rows.push(row);
      }
    }
    return rows;
  }

  /* The line diff treats the trailing newline as part of the last line, so
     a file that ends without one would look changed. Give both sides the
     same ending before comparing them. */
  function normalise(text) {
    var s = String(text);
    if (!s) return s;
    if (s.charAt(s.length - 1) !== "\n") s += "\n";
    return s;
  }

  function hunkCount(rows) {
    var n = 0;
    var inside = false;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].type === "same") inside = false;
      else if (!inside) {
        n++;
        inside = true;
      }
    }
    return n;
  }

  function unifiedText(rows) {
    var out = ["--- A", "+++ B"];
    var i = 0;
    var lastTo = 0;
    while (i < rows.length) {
      if (rows[i].type === "same") {
        i++;
        continue;
      }
      var from = Math.max(0, i - 3);
      if (from < lastTo) from = lastTo;
      if (from > i) from = i;
      var j = i;
      while (j < rows.length && rows[j].type !== "same") j++;
      var to = Math.min(rows.length, j + 3);
      if (to < from) to = from;
      lastTo = to;

      var aStart = rows[from].ln;
      var bStart = rows[from].rn;
      if (!aStart) aStart = from > 0 ? rows[from - 1].ln + 1 : 1;
      if (!bStart) bStart = from > 0 ? rows[from - 1].rn + 1 : 1;
      var aCount = 0;
      var bCount = 0;
      for (var k = from; k < to; k++) {
        if (rows[k].type !== "add") aCount++;
        if (rows[k].type !== "del") bCount++;
      }
      out.push(
        "@@ -" +
          aStart +
          "," +
          aCount +
          " +" +
          bStart +
          "," +
          bCount +
          " @@"
      );
      for (var m = from; m < to; m++) {
        var sign = rows[m].type === "add" ? "+" : rows[m].type === "del" ? "-" : " ";
        out.push(sign + rows[m].text);
      }
      i = j;
    }
    return out.join("\n");
  }

  function summaryText(add, del, same, hunks, similarity) {
    return (
      TK.fmt(add, 0) +
      " added, " +
      TK.fmt(del, 0) +
      " removed, " +
      TK.fmt(same, 0) +
      " unchanged, " +
      TK.fmt(hunks, 0) +
      (hunks === 1 ? " hunk" : " hunks") +
      ". " +
      TK.fmt(similarity, 0) +
      "% of the lines match."
    );
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      "<style>" +
      ".df-row{display:flex;align-items:flex-start;font-family:var(--ff-mono);" +
      "font-size:var(--step--2);line-height:1.6;white-space:pre-wrap;" +
      "overflow-wrap:anywhere;padding:1px 0}" +
      ".df-ln{flex:none;width:3.1em;text-align:right;padding-right:8px;" +
      "color:var(--ink-faint);user-select:none}" +
      ".df-sign{flex:none;width:1.1em;text-align:center;color:var(--ink-faint)}" +
      ".df-text{flex:1 1 auto;min-width:0}" +
      ".df-row--add{background:var(--ok-soft)}" +
      ".df-row--add .df-sign{color:var(--ok);font-weight:600}" +
      ".df-row--del{background:var(--bad-soft)}" +
      ".df-row--del .df-sign{color:var(--bad);font-weight:600}" +
      ".df-two{display:grid;grid-template-columns:1fr 1fr;gap:0;" +
      "border:var(--hairline);border-radius:var(--radius);overflow:hidden}" +
      ".df-side{border-right:1px solid var(--rule);min-width:0}" +
      ".df-side:last-child{border-right:0}" +
      ".df-head{display:grid;grid-template-columns:1fr 1fr;font-family:var(--ff-mono);" +
      "font-size:var(--step--2);color:var(--ink-faint);background:var(--panel-3);" +
      "border-bottom:var(--hairline)}" +
      ".df-head div{padding:6px 10px;min-width:0;overflow-wrap:anywhere}" +
      ".df-head div+div{border-left:1px solid var(--rule)}" +
      ".df-w{white-space:pre-wrap;overflow-wrap:anywhere;font-family:var(--ff-mono);" +
      "font-size:var(--step--2);line-height:1.6;padding:1px 0}" +
      ".df-w-add{background:var(--ok-soft-strong)}" +
      ".df-w-del{background:var(--bad-soft-strong);text-decoration:line-through;" +
      "text-decoration-color:var(--bad-line)}" +
      "@media (max-width:760px){.df-two{grid-template-columns:1fr}" +
      ".df-side{border-right:0;border-bottom:1px solid var(--rule)}}" +
      "</style>" +
      '<div class="wb">' +
      '<div class="wb wb--even" style="margin-top:0">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>A</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="df-paste-a">paste</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="df-clear-a">clear</button></div>' +
      '<div class="pane-b">' +
      '<textarea class="tinp" id="df-a" rows="9" spellcheck="false" ' +
      'aria-label="first block of text" placeholder="First block of text"></textarea>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>B</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="df-paste-b">paste</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="df-clear-b">clear</button></div>' +
      '<div class="pane-b">' +
      '<textarea class="tinp" id="df-b" rows="9" spellcheck="false" ' +
      'aria-label="second block of text" placeholder="Second block of text"></textarea>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Difference</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="df-swap">swap</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="df-copy">copy diff</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="df-sample">sample</button></div>' +
      '<div class="pane-b">' +
      '<div class="seg" id="df-views" style="margin-bottom:12px;flex-wrap:wrap"></div>' +
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat"><span>added</span><b id="df-added">0</b></div>' +
      '<div class="stat"><span>removed</span><b id="df-removed">0</b></div>' +
      '<div class="stat"><span>unchanged</span><b id="df-same">0</b></div>' +
      '<div class="stat"><span>hunks</span><b id="df-hunks">0</b></div>' +
      '<div class="stat"><span>lines match</span><b id="df-similar">0%</b></div>' +
      "</div>" +
      '<label class="chk"><input type="checkbox" id="df-ws"> ignore whitespace changes</label>' +
      '<div id="df-out" style="margin-top:12px"></div>' +
      '<p class="hint" id="df-summary">—</p>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      a: root.querySelector("#df-a"),
      b: root.querySelector("#df-b"),
      views: root.querySelector("#df-views"),
      out: root.querySelector("#df-out"),
      added: root.querySelector("#df-added"),
      removed: root.querySelector("#df-removed"),
      same: root.querySelector("#df-same"),
      hunks: root.querySelector("#df-hunks"),
      similar: root.querySelector("#df-similar"),
      summary: root.querySelector("#df-summary"),
      ws: root.querySelector("#df-ws")
    };

    var view = "unified";
    var lastRows = [];

    el.views.innerHTML = VIEWS.map(function (v) {
      return (
        '<button type="button" id="df-view-' +
        v.id +
        '" data-view="' +
        v.id +
        '" aria-pressed="' +
        (v.id === view ? "true" : "false") +
        '">' +
        TK.esc(v.label) +
        "</button>"
      );
    }).join("");

    function markView() {
      var btns = TK.$$("[data-view]", el.views);
      btns.forEach(function (b) {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("data-view") === view ? "true" : "false"
        );
      });
    }

    function rowHtml(row, side) {
      var sign =
        row.type === "add" ? "+" : row.type === "del" ? "-" : " ";
      var num = side === "left" ? row.ln : row.rn;
      return (
        '<div class="df-row df-row--' +
        row.type +
        '"><span class="df-ln">' +
        (num || "") +
        "</span>" +
        (side === "unified"
          ? '<span class="df-sign">' + sign + "</span>"
          : "") +
        '<span class="df-text">' +
        (row.text === "" ? "&nbsp;" : esc(row.text)) +
        "</span></div>"
      );
    }

    function renderUnified(rows) {
      var html = "";
      for (var i = 0; i < rows.length; i++) html += rowHtml(rows[i], "unified");
      return '<div class="df-two" style="grid-template-columns:1fr">' + html + "</div>";
    }

    function renderSide(rows) {
      var body = "";
      var i = 0;
      while (i < rows.length) {
        if (rows[i].type === "same") {
          body +=
            '<div class="df-side">' +
            rowHtml(rows[i], "left") +
            "</div>" +
            '<div class="df-side">' +
            rowHtml(rows[i], "right") +
            "</div>";
          i++;
          continue;
        }
        var dels = [];
        var adds = [];
        while (i < rows.length && rows[i].type !== "same") {
          if (rows[i].type === "del") dels.push(rows[i]);
          else adds.push(rows[i]);
          i++;
        }
        var n = Math.max(dels.length, adds.length);
        for (var k = 0; k < n; k++) {
          var left = dels[k]
            ? '<div class="df-side">' + rowHtml(dels[k], "left") + "</div>"
            : '<div class="df-side"></div>';
          var right = adds[k]
            ? '<div class="df-side">' + rowHtml(adds[k], "right") + "</div>"
            : '<div class="df-side"></div>';
          body += left + right;
        }
      }
      return (
        '<div class="df-head"><div>A</div><div>B</div></div>' +
        '<div class="df-two">' +
        body +
        "</div>"
      );
    }

    function renderWords(a, b) {
      var parts = Diff.diffWordsWithSpace(a, b);
      var html = "";
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        var cls = p.added ? "df-w-add" : p.removed ? "df-w-del" : "";
        html +=
          '<span class="df-w ' +
          cls +
          '">' +
          (p.value === "" ? "" : esc(p.value)) +
          "</span>";
      }
      return '<div class="out" style="margin:0">' + html + "</div>";
    }

    function paint() {
      var a = el.a.value;
      var b = el.b.value;
      var ignore = el.ws.checked;
      var linesA = rawLines(a);
      var linesB = rawLines(b);
      var cmpA = ignore ? linesA.map(collapse).join("\n") : a;
      var cmpB = ignore ? linesB.map(collapse).join("\n") : b;

      var parts = Diff.diffLines(normalise(cmpA), normalise(cmpB));
      var rows = partsToRows(parts, linesA, linesB);
      lastRows = rows;

      var add = 0;
      var del = 0;
      var same = 0;
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].type === "add") add++;
        else if (rows[i].type === "del") del++;
        else same++;
      }
      var hunks = hunkCount(rows);
      var total = add + del + same;
      var similarity = total ? Math.round((same / total) * 100) : 100;

      el.added.textContent = TK.fmt(add, 0);
      el.removed.textContent = TK.fmt(del, 0);
      el.same.textContent = TK.fmt(same, 0);
      el.hunks.textContent = TK.fmt(hunks, 0);
      el.similar.textContent = TK.fmt(similarity, 0) + "%";
      el.summary.textContent = summaryText(add, del, same, hunks, similarity);

      if (!a && !b) {
        el.out.innerHTML =
          '<span class="faint">Paste two blocks of text to compare them.</span>';
        return;
      }
      if (!a || !b) {
        el.out.innerHTML =
          '<span class="faint">One side is empty, so every line of the other ' +
          "side is a change.</span>";
      }

      if (view === "unified") el.out.innerHTML = renderUnified(rows);
      else if (view === "side") el.out.innerHTML = renderSide(rows);
      else el.out.innerHTML = renderWords(cmpA, cmpB);
    }

    el.a.addEventListener("input", TK.debounce(paint, 120));
    el.b.addEventListener("input", TK.debounce(paint, 120));
    el.ws.addEventListener("change", paint);

    el.views.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-view]");
      if (!btn) return;
      view = btn.getAttribute("data-view");
      markView();
      paint();
    });

    function pasteInto(which) {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        TK.toast("This browser will not read the clipboard");
        return;
      }
      navigator.clipboard.readText().then(
        function (text) {
          if (which === "a") el.a.value = text;
          else el.b.value = text;
          paint();
          TK.toast("Pasted into " + which.toUpperCase());
        },
        function () {
          TK.toast("The browser would not give the clipboard over");
        }
      );
    }

    root.querySelector("#df-paste-a").addEventListener("click", function () {
      pasteInto("a");
    });
    root.querySelector("#df-paste-b").addEventListener("click", function () {
      pasteInto("b");
    });
    root.querySelector("#df-clear-a").addEventListener("click", function () {
      el.a.value = "";
      paint();
    });
    root.querySelector("#df-clear-b").addEventListener("click", function () {
      el.b.value = "";
      paint();
    });
    root.querySelector("#df-swap").addEventListener("click", function () {
      var t = el.a.value;
      el.a.value = el.b.value;
      el.b.value = t;
      paint();
      TK.toast("Swapped");
    });
    root.querySelector("#df-sample").addEventListener("click", function () {
      el.a.value = SAMPLE_A;
      el.b.value = SAMPLE_B;
      paint();
    });
    root.querySelector("#df-copy").addEventListener("click", function () {
      if (!lastRows.length) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, unifiedText(lastRows));
    });

    paint();
  }

  render.about =
    "<p><b>How the comparison is made.</b> The two blocks are split into " +
    "lines and matched with the jsdiff engine, which finds the longest run " +
    "of lines that appear in both, then repeats until every line is placed. " +
    "Additions are green and removals are red in every view. The side by " +
    "side view pairs a removal with the addition that replaced it, so a " +
    "changed line sits on the left and its replacement on the right.</p>" +
    "<p><b>The three views.</b> Unified is the ordinary patch layout, with a " +
    "line number on each side and a sign in the middle. Side by side puts " +
    "the two documents in two columns. Words uses the word level diff " +
    "engine, so only the words that actually changed are marked. With " +
    "<b>ignore whitespace</b> on, lines that differ only in spaces or tabs " +
    "count as unchanged.</p>" +
    "<p><b>Privacy.</b> The comparison runs in this tab. Nothing is sent " +
    "anywhere. The paste buttons read the clipboard only when you press " +
    "them.</p>";

  TK.mount("diff", render);
})();
