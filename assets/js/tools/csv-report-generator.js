/* ==========================================================================
   Devstackio Tools — CSV Report Generator
   Summarizes CSV data: column statistics, row counts, and basic aggregates
   (sum, average, min, max) for numeric columns. Everything runs in this tab.
   ========================================================================== */

(function () {
  "use strict";

  function parseLine(line, delim, quote) {
    var fields = [];
    var cur = "";
    var inQuote = false;
    var i = 0;
    var len = line.length;
    while (i < len) {
      var ch = line.charAt(i);
      if (inQuote) {
        if (ch === quote) {
          if (line.charAt(i + 1) === quote) {
            cur += quote;
            i += 2;
            continue;
          }
          inQuote = false;
        } else {
          cur += ch;
        }
        i++;
        continue;
      }
      if (ch === quote) {
        inQuote = true;
      } else if (ch === delim) {
        fields.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
      i++;
    }
    fields.push(cur);
    return fields;
  }

  function isNumeric(s) {
    return s !== "" && !isNaN(Number(s)) && s.trim() !== "";
  }

  function fmt(n) {
    if (!isFinite(n)) return "—";
    return Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split"><style>' +
  '.btn:active, .seg button:active, .copy:active {' +
  '  transform: scale(0.96);' +
  '}' +
  '.copy.is-copied {' +
  '  background: var(--signal);' +
  '  color: var(--ink-faint);' +
  '  border-color: var(--signal);' +
  '  animation: anim-pop 220ms var(--ease);' +
  '}' +
  '@keyframes anim-pop {' +
  '  0% { transform: scale(1); }' +
  '  50% { transform: scale(0.92); opacity: 1; }' +
  '  100% { transform: scale(1); opacity: 1; }' +
  '}' +
  '.out.is-popping {' +
  '  animation: anim-result-pop 300ms var(--ease);' +
  '}' +
  '@keyframes anim-result-pop {' +
  '  0% { transform: scale(1); opacity: 0.85; }' +
  '  50% { transform: scale(1.06); opacity: 1; }' +
  '  100% { transform: scale(1); opacity: 1; }' +
  '}' +
  '.out.is-entering {' +
  '  animation: anim-result-enter 350ms var(--ease);' +
  '}' +
  '@keyframes anim-result-enter {' +
  '  0% { transform: translateY(8px); opacity: 0.6; }' +
  '  100% { transform: translateY(0); opacity: 1; }' +
  '}' +
  '.callout.is-shaking {' +
  '  animation: anim-shake 400ms var(--ease);' +
  '}' +
  '@keyframes anim-shake {' +
  '  0%, 100% { transform: translateX(0); }' +
  '  25% { transform: translateX(-5px); }' +
  '  75% { transform: translateX(5px); }' +
  '}' +
  '.callout.is-success {' +
  '  background: var(--ok);' +
  '  color: #ffffff;' +
  '  animation: anim-success 400ms var(--ease);' +
  '}' +
  '@keyframes anim-success {' +
  '  0% { background: var(--panel-2); }' +
  '  50% { background: var(--ok); }' +
  '  100% { background: var(--panel-2); }' +
  '}' +
  '@media (prefers-reduced-motion: reduce) {' +
  '  .btn:active, .seg button:active, .copy:active,' +
  '  .copy.is-copied, .out.is-popping, .out.is-entering,' +
  '  .callout.is-shaking, .callout.is-success {' +
  '    animation: none !important;' +
  '    transform: none !important;' +
  '    opacity: 1 !important;' +
  '  }' +
  '}' +
  '</style>' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="cr-text"><span>CSV text</span><b id="cr-count">0 characters</b></label>' +
      '<textarea class="tinp" id="cr-text" rows="12" spellcheck="false" ' +
      'placeholder="Paste CSV text with a header row."></textarea>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>options</span></div>' +
      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="cr-delim"><span>delimiter</span></label>' +
      '<select class="sel" id="cr-delim">' +
      '<option value=",">comma (,)</option>' +
      '<option value="\t">tab</option>' +
      '<option value="|">pipe (|)</option>' +
      '<option value=";">semicolon (;)</option>' +
      '</select>' +
      '</div>' +
      '<div class="field">' +
      '<label class="chk" style="margin:0"><input type="checkbox" id="cr-header" checked> first row is header</label>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="cr-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Report</b></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      '<th>column</th><th>type</th><th>count</th><th>sum</th><th>avg</th><th>min</th><th>max</th>' +
      "</tr></thead><tbody id='cr-report-rows'></tbody></table></div>" +
      '<div class="callout" id="cr-summary" style="margin-top:12px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="cr-copy">copy report</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      text: root.querySelector("#cr-text"),
      count: root.querySelector("#cr-count"),
      delim: root.querySelector("#cr-delim"),
      header: root.querySelector("#cr-header"),
      rows: root.querySelector("#cr-report-rows"),
      summary: root.querySelector("#cr-summary"),
      samples: root.querySelector("#cr-samples"),
      copy: root.querySelector("#cr-copy")
    };

    var SAMPLES = [
      { label: "sales", text: "product,region,units,price\nWidget,North,10,25.00\nGadget,South,5,50.00\nWidget,East,8,25.00\nGadget,North,12,50.00\nWidget,West,15,25.00" }
    ];

    el.samples.innerHTML = SAMPLES.map(function (s, i) {
      return (
        '<button type="button" data-sample="' + i + '">' +
        TK.esc(s.label) + "</button>"
      );
    }).join("");

    function escapeHtml(s) {
      return String(s == null ? "" : s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function paint() {
      var text = el.text.value;
      el.count.textContent = text.length + " characters";
      var delim = el.delim.value;
      var hasHeader = el.header.checked;

      var lines = text.split(/\r?\n/);
      while (lines.length > 0 && lines[lines.length - 1] === "") {
        lines.pop();
      }

      if (lines.length === 0) {
        el.rows.innerHTML = "";
        el.summary.innerHTML = '<div class="callout">Paste CSV text to generate a report.</div>';
        return;
      }

      var parsed = [];
      for (var i = 0; i < lines.length; i++) {
        parsed.push(parseLine(lines[i], delim, '"'));
      }

      var headerRow = hasHeader ? parsed[0] : null;
      var dataStart = hasHeader ? 1 : 0;
      var colCount = parsed[0].length;

      // Determine column types
      var colTypes = [];
      var colStats = [];
      for (var c = 0; c < colCount; c++) {
        var isNum = true;
        var hasVals = false;
        var sum = 0, min = Infinity, max = -Infinity, cnt = 0;
        for (var r = dataStart; r < parsed.length; r++) {
          var val = parsed[r][c];
          if (val === undefined || val === "") continue;
          hasVals = true;
          if (isNumeric(val)) {
            var nv = Number(val);
            sum += nv;
            if (nv < min) min = nv;
            if (nv > max) max = nv;
            cnt++;
          } else {
            isNum = false;
          }
        }
        colTypes.push(isNum && hasVals ? "numeric" : "text");
        colStats.push({ sum: sum, min: isNum && cnt > 0 ? min : 0, max: isNum && cnt > 0 ? max : 0, cnt: cnt, avg: cnt > 0 ? sum / cnt : 0 });
      }

      var html = [];
      for (var c = 0; c < colCount; c++) {
        var colName = hasHeader ? parsed[0][c] : "col" + (c + 1);
        var st = colStats[c];
        html.push("<tr>");
        html.push("<td>" + escapeHtml(colName) + "</td>");
        html.push("<td>" + colTypes[c] + "</td>");
        html.push("<td>" + st.cnt + "</td>");
        html.push("<td>" + (colTypes[c] === "numeric" ? fmt(st.sum) : "—") + "</td>");
        html.push("<td>" + (colTypes[c] === "numeric" ? fmt(st.avg) : "—") + "</td>");
        html.push("<td>" + (colTypes[c] === "numeric" && st.cnt > 0 ? fmt(st.min) : "—") + "</td>");
        html.push("<td>" + (colTypes[c] === "numeric" && st.cnt > 0 ? fmt(st.max) : "—") + "</td>");
        html.push("</tr>");
      }
      el.rows.innerHTML = html.join("");

      var numericCols = colTypes.filter(function (t) { return t === "numeric"; }).length;
      var textCols = colTypes.filter(function (t) { return t === "text"; }).length;
      var totalRows = parsed.length - dataStart;
      el.summary.innerHTML =
        '<div class="callout"><b>' + totalRows + " data rows</b>, <b>" + colCount + "</b> columns (" +
        numericCols + " numeric, " + textCols + " text).</div>";
    }

    el.text.addEventListener("input", TK.debounce(paint, 140));
    el.delim.addEventListener("change", paint);
    el.header.addEventListener("change", paint);

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      var idx = Number(btn.getAttribute("data-sample"));
      el.text.value = SAMPLES[idx].text;
      paint();
    });

    el.copy.addEventListener("click", function () {
      var text = el.text.value;
      if (!text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, text);
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Parses CSV text and produces a column-by-column " +
    "report: row count, data type (numeric/text), and for numeric columns the " +
    "sum, average, minimum and maximum.</p>" +
    "<p><b>Privacy.</b> Your data stays in this tab. Nothing is uploaded or " +
    "stored.</p>";

  
    /* add a class briefly, then remove it; forces reflow so it restarts */
    function tempClass(el, className, ms) {
      if (!el) return;
      el.classList.remove(className);
      void el.offsetHeight;
      el.classList.add(className);
      setTimeout(function () {
        el.classList.remove(className);
      }, ms);
    }

  /* copy-button flash: fires on every .copy click, alongside existing
     copy handlers (event listeners are additive). */
  function copyFlash(root) {
    function tempClass(el, className, ms) {
      if (!el) return;
      el.classList.remove(className);
      void el.offsetHeight;
      el.classList.add(className);
      setTimeout(function () {
        el.classList.remove(className);
      }, ms);
    }
    TK.$$("button.copy", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        tempClass(btn, "is-copied", 600);
      });
    });
  }

  var mount = function (root, tool) {
    render(root, tool);
    copyFlash(root);
  };
  mount.about = render.about;
  TK.mount("csv-report-generator", mount);
})();
