/* ==========================================================================
   Devstackio Tools — CSV Validator
   Parses CSV text and reports structural problems: mismatched column counts,
   unbalanced quotes, invalid delimiters and empty rows. Everything runs in
   this tab. Nothing is uploaded.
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
      '<label class="lbl" for="csv-text"><span>CSV text</span><b id="csv-count">0 characters</b></label>' +
      '<textarea class="tinp" id="csv-text" rows="12" spellcheck="false" ' +
      'placeholder="Paste CSV text to validate."></textarea>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>options</span></div>' +
      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="csv-delim"><span>delimiter</span></label>' +
      '<select class="sel" id="csv-delim">' +
      '<option value=",">comma (,)</option>' +
      '<option value="\t">tab</option>' +
      '<option value="|">pipe (|)</option>' +
      '<option value=";">semicolon (;)</option>' +
      '</select>' +
      '</div>' +
      '<div class="field">' +
      '<label class="chk" style="margin:0"><input type="checkbox" id="csv-header" checked> first row is header</label>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="csv-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Validation result</b><span id="csv-status" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat stat--sig"><span>rows</span><b id="csv-rows">0</b></div>' +
      '<div class="stat"><span>columns</span><b id="csv-cols">0</b></div>' +
      '<div class="stat"><span>issues</span><b id="csv-issues">0</b></div>' +
      '</div>' +
      '<div id="csv-issues-list" style="margin-top:12px"></div>' +
      '<div id="csv-table-wrap" style="margin-top:14px;display:none">' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      '<th>line</th><th>column</th><th>issue</th><th>detail</th>' +
      "</tr></thead><tbody id=\"csv-issues-table\"></tbody></table></div>" +
      '</div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="csv-copy">copy report</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      text: root.querySelector("#csv-text"),
      count: root.querySelector("#csv-count"),
      delim: root.querySelector("#csv-delim"),
      header: root.querySelector("#csv-header"),
      status: root.querySelector("#csv-status"),
      rows: root.querySelector("#csv-rows"),
      cols: root.querySelector("#csv-cols"),
      issues: root.querySelector("#csv-issues"),
      issuesList: root.querySelector("#csv-issues-list"),
      issuesTable: root.querySelector("#csv-issues-table"),
      tableWrap: root.querySelector("#csv-table-wrap"),
      samples: root.querySelector("#csv-samples"),
      copy: root.querySelector("#csv-copy")
    };

    var SAMPLES = [
      { label: "valid", text: "name,role,city\nAlice,Engineer,Berlin\nBob,Designer,Lisbon" },
      { label: "mismatched columns", text: "name,role,city\nAlice,Engineer,Berlin\nBob,Designer" },
      { label: "unbalanced quotes", text: 'name,note\nAlice,"hello world\nBob,"goodbye"' }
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

      if (!text.trim()) {
        el.status.textContent = "—";
        el.status.className = "dat";
        el.rows.textContent = "0";
        el.cols.textContent = "0";
        el.issues.textContent = "0";
        el.issuesList.innerHTML = '<div class="callout">Paste CSV text to validate.</div>';
        el.tableWrap.style.display = "none";
        return;
      }

      var delim = el.delim.value;
      var hasHeader = el.header.checked;

      var lines = text.split(/\r?\n/);
      // Remove trailing empty line
      while (lines.length > 0 && lines[lines.length - 1] === "") {
        lines.pop();
      }

      var issues = [];
      var expectedCols = null;
      var dataRows = 0;

      for (var li = 0; li < lines.length; li++) {
        var line = lines[li];
        var lineNum = li + 1;
        var fields = parseLine(line, delim, '"');

        // Check for unbalanced quotes (odd number of quotes)
        var quoteCount = (line.match(/"/g) || []).length;
        if (quoteCount % 2 !== 0) {
          issues.push({
            line: lineNum,
            column: "—",
            issue: "Unbalanced quotes",
            detail: "Odd number of double-quote characters (" + quoteCount + ")"
          });
          continue;
        }

        if (expectedCols === null) {
          expectedCols = fields.length;
          if (!hasHeader) {
            dataRows = lines.length;
          } else {
            dataRows = lines.length - 1;
          }
        }

        if (fields.length !== expectedCols) {
          issues.push({
            line: lineNum,
            column: "—",
            issue: "Column count mismatch",
            detail: "Expected " + expectedCols + " columns, found " + fields.length
          });
        }

        // Check for empty rows
        var allEmpty = fields.every(function (f) { return f === ""; });
        if (allEmpty && line.trim() !== "") {
          issues.push({
            line: lineNum,
            column: "—",
            issue: "Empty row",
            detail: "Row contains only delimiters"
          });
        }
      }

      el.rows.textContent = dataRows;
      el.cols.textContent = expectedCols !== null ? expectedCols : 0;
      el.issues.textContent = issues.length;

      if (issues.length === 0) {
        el.status.textContent = "valid";
        el.status.className = "dat";
        el.issuesList.innerHTML = '<div class="callout" data-tone="ok"><b>No issues found.</b> The CSV is structurally valid.</div>';
        el.tableWrap.style.display = "none";
      } else {
        el.status.textContent = issues.length + " issue" + (issues.length === 1 ? "" : "s");
        el.status.className = "dat";
        var issueHtml = "";
        for (var i = 0; i < issues.length; i++) {
          var iss = issues[i];
          issueHtml +=
            '<div class="out-line" style="margin-top:6px">' +
            '<b class="mono">line ' + iss.line + "</b>: " +
            TK.esc(iss.issue) +
            (iss.detail ? " — " + TK.esc(iss.detail) : "") +
            "</div>";
        }
        el.issuesList.innerHTML = issueHtml;

        var tableHtml = "";
        for (var i = 0; i < issues.length; i++) {
          var iss = issues[i];
          tableHtml +=
            "<tr><td>" + iss.line + "</td><td>" + iss.column + "</td>" +
            "<td>" + TK.esc(iss.issue) + "</td>" +
            "<td>" + TK.esc(iss.detail) + "</td></tr>";
        }
        el.issuesTable.innerHTML = tableHtml;
        el.tableWrap.style.display = "";
      }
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
    "<p><b>What it does.</b> Parses CSV text and checks for structural " +
    "problems: rows with different column counts, unbalanced quotes, and " +
    "empty rows. It reports the line number and a description of each issue.</p>" +
    "<p><b>Checks.</b> Column count is compared against the first row (or the " +
    "header row when \"first row is header\" is off). Quotes are counted per " +
    "line — an odd number means an unbalanced quoted field.</p>" +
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
  TK.mount("csv-validator", mount);
})();
