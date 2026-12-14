/* ==========================================================================
   DevstackIO Tools — CSV Viewer
   Parse CSV with delimiter and quoting controls, show a table with row and
   column counts, and copy or download the parsed rows. Everything runs in
   this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- csv */

  /* Split one CSV line into fields, honouring the delimiter and quote char.
     Handles escaped quotes (two quotes in a row = one literal quote). */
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
        i++;
        continue;
      }
      if (ch === delim) {
        fields.push(cur);
        cur = "";
        i++;
        continue;
      }
      cur += ch;
      i++;
    }
    fields.push(cur);
    return fields;
  }

  /* Parse full CSV text into rows of fields. First row is the header unless
     the reader opts out. */
  function parseCSV(text, delim, quote, hasHeader) {
    var lines = text.split(/\r?\n/);
    var rows = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (line === "" && i === lines.length - 1) continue; /* trailing newline */
      rows.push(parseLine(line, delim, quote));
    }
    var header = null;
    var data = rows;
    if (hasHeader && rows.length > 0) {
      header = rows[0];
      data = rows.slice(1);
    }
    return { header: header, rows: data };
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="csv-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="csv-in"><span>csv text</span>' +
      '<b id="csv-count">0 characters</b></label>' +
      '<textarea class="tinp" id="csv-in" rows="10" spellcheck="false" ' +
      'placeholder="Paste CSV text."></textarea>' +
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
      '<div class="grid2" style="margin-top:10px">' +
      '<div class="field">' +
      '<label class="lbl" for="csv-quote"><span>quote char</span></label>' +
      '<select class="sel" id="csv-quote">' +
      '<option value="&quot;">double quote ("")</option>' +
      '<option value="' + String.fromCharCode(39) + '">single quote (' + String.fromCharCode(39) + String.fromCharCode(39) + ')</option>' +
      '</select>' +
      '</div>' +
      '<div class="field" style="margin-top:0">' +
      '<label class="chk" style="margin:0"><input type="checkbox" id="csv-trim"> trim fields</label>' +
      '</div>' +
      '</div>' +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="csv-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Table</b><span id="csv-stat" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="csv-wrap" class="tbl-wrap"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="csv-copy">copy TSV</button>' +
      '<button class="btn btn--sm" type="button" id="csv-download">download CSV</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#csv-in"),
      count: root.querySelector("#csv-count"),
      delim: root.querySelector("#csv-delim"),
      header: root.querySelector("#csv-header"),
      quote: root.querySelector("#csv-quote"),
      trim: root.querySelector("#csv-trim"),
      stat: root.querySelector("#csv-stat"),
      wrap: root.querySelector("#csv-wrap"),
      samples: root.querySelector("#csv-samples")
    };

    var SAMPLES = [
      {
        label: "example",
        text: "name,role,city\nAlice,Engineer,Berlin\nBob,Designer,Lisbon\nCarol,Manager,Madrid"
      }
    ];

    el.samples.innerHTML = SAMPLES.map(function (s, i) {
      return (
        '<button type="button" data-sample="' +
        i +
        '">' +
        TK.esc(s.label) +
        "</button>"
      );
    }).join("");

    function tableHtml(parsed) {
      var rows = parsed.rows;
      var header = parsed.header;
      var html = [];
      var colCount = 0;
      var rowCount = rows.length;

      if (header) {
        colCount = header.length;
        html.push('<table class="tbl"><thead><tr>');
        for (var h = 0; h < header.length; h++) {
          html.push('<th>' + escapeHtml(header[h]) + '</th>');
        }
        html.push('</tr></thead><tbody>');
      } else {
        /* infer column count from widest row */
        for (var r = 0; r < rows.length; r++) {
          if (rows[r].length > colCount) colCount = rows[r].length;
        }
        html.push('<table class="tbl"><thead><tr>');
        for (var c = 0; c < colCount; c++) {
          html.push('<th>col ' + (c + 1) + '</th>');
        }
        html.push('</tr></thead><tbody>');
      }

      for (var r = 0; r < rows.length; r++) {
        html.push('<tr>');
        for (var c = 0; c < colCount; c++) {
          var val = c < rows[r].length ? rows[r][c] : "";
          html.push('<td>' + escapeHtml(val) + '</td>');
        }
        html.push('</tr>');
      }
      html.push('</tbody></table>');
      return { html: html.join(""), colCount: colCount, rowCount: rowCount };
    }

    function paint() {
      var text = el.input.value;
      var delim = el.delim.value;
      var quote = el.quote.value;
      var hasHeader = el.header.checked;
      var doTrim = el.trim.checked;

      var parsed = parseCSV(text, delim, quote, hasHeader);

      if (doTrim) {
        parsed.rows = parsed.rows.map(function (row) {
          return row.map(function (f) { return f.trim(); });
        });
        if (parsed.header) {
          parsed.header = parsed.header.map(function (h) { return h.trim(); });
        }
      }

      var built = tableHtml(parsed);
      el.wrap.innerHTML = built.html;
      el.stat.textContent =
        built.rowCount + " rows \u00b7 " + built.colCount + " cols";
      el.count.textContent = TK.fmt(text.length, 0) + " characters";
    }

    el.input.addEventListener("input", TK.debounce(paint, 80));
    el.delim.addEventListener("change", paint);
    el.quote.addEventListener("change", paint);
    el.header.addEventListener("change", paint);
    el.trim.addEventListener("change", paint);

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = SAMPLES[parseInt(btn.getAttribute("data-sample"), 10)].text;
      paint();
    });

    root.querySelector("#csv-clear").addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    root.querySelector("#csv-copy").addEventListener("click", function () {
      var text = el.input.value;
      if (!text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, text);
    });

    root.querySelector("#csv-download").addEventListener("click", function () {
      var text = el.input.value;
      if (!text) return TK.toast("Nothing to download yet");
      TK.download("view.csv", text, "text/csv");
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Parses CSV text into a table. Choose the " +
    "delimiter (comma, tab, pipe or semicolon), the quote character, and " +
    "whether the first row is a header. The table updates as you type.</p>" +
    "<p><b>Parsing.</b> Quoted fields are handled correctly, including " +
    "escaped quotes (two quotes in a row). Fields are trimmed when the trim " +
    "option is on.</p>" +
    "<p><b>Output.</b> The table shows every row and column. Copy gives the " +
    "original CSV text; download saves it as a .csv file.</p>" +
    "<p><b>Privacy.</b> The parsing happens in this tab. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("csv-viewer", render);
})();
