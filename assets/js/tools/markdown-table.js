/* ==========================================================================
   Devstackio Tools — Markdown Table Builder
   Turn tabs or pasted CSV into a GitHub flavoured Markdown table, with a
   live preview of how it will render.
   ========================================================================== */

(function () {
  "use strict";

  var STYLES = [
    { id: "padded", label: "padded   | a | b |" },
    { id: "compact", label: "compact  |a|b|" },
    { id: "edges", label: "no outer pipes   a | b" },
    { id: "aligned", label: "aligned   | a    | b    |" }
  ];

  var ALIGNS = [
    { id: "none", label: "none" },
    { id: "left", label: "left" },
    { id: "center", label: "centre" },
    { id: "right", label: "right" }
  ];

  /* ------------------------------------------------------------ the parsers */

  /* A real CSV reader: quoted fields, doubled quotes, newlines in fields. */
  function parseCsv(text, delim) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;
    var i = 0;
    var n = text.length;
    var c;
    while (i < n) {
      c = text.charAt(i);
      if (inQuotes) {
        if (c === '"') {
          if (text.charAt(i + 1) === '"') {
            field += '"';
            i += 2;
            continue;
          }
          inQuotes = false;
          i++;
          continue;
        }
        field += c;
        i++;
        continue;
      }
      if (c === '"') {
        inQuotes = true;
        i++;
        continue;
      }
      if (c === delim) {
        row.push(field);
        field = "";
        i++;
        continue;
      }
      if (c === "\r") {
        i++;
        continue;
      }
      if (c === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
        i++;
        continue;
      }
      field += c;
      i++;
    }
    row.push(field);
    rows.push(row);
    while (rows.length && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === "") {
      rows.pop();
    }
    return rows;
  }

  function parseTsv(text) {
    var rows = [];
    var lines = text.split(/\r\n|\r|\n/);
    for (var i = 0; i < lines.length; i++) {
      if (i === lines.length - 1 && lines[i] === "") continue;
      rows.push(lines[i].split("\t"));
    }
    return rows;
  }

  /* ------------------------------------------------------------- the writer */

  function escapeCell(text, escapePipes) {
    var s = String(text == null ? "" : text);
    s = s.replace(/\r?\n/g, " ");
    if (escapePipes) s = s.replace(/\|/g, "\\|");
    return s;
  }

  function alignMarker(align) {
    if (align === "left") return ":---";
    if (align === "center") return ":---:";
    if (align === "right") return "---:";
    return "---";
  }

  function buildMarkdown(rows, opts) {
    if (!rows.length) return "";
    var cols = 0;
    var i, j;
    for (i = 0; i < rows.length; i++) cols = Math.max(cols, rows[i].length);
    if (!opts.header && rows.length) {
      /* without a header row the first line of data becomes one */
      rows = rows.slice();
    }
    var header = opts.header ? rows[0] : null;
    var body = opts.header ? rows.slice(1) : rows;

    /* the widest cell in each column, for the aligned style */
    var widths = [];
    for (j = 0; j < cols; j++) {
      var w = 3;
      var cells = body.slice();
      if (header) cells = [header].concat(cells);
      for (i = 0; i < cells.length; i++) {
        var cell = cells[i][j] == null ? "" : String(cells[i][j]);
        if (opts.escape) cell = escapeCell(cell, true);
        if (cell.length > w) w = cell.length;
      }
      widths.push(w);
    }

    function line(cells, isSeparator) {
      var parts = [];
      for (var k = 0; k < cols; k++) {
        var text = cells && cells[k] != null ? String(cells[k]) : "";
        if (isSeparator) {
          var marker = alignMarker(opts.align[k] || "none");
          if (opts.style === "aligned") {
            var pad = widths[k] - marker.length;
            var dashes = marker.length + Math.max(0, pad);
            if (marker.charAt(0) === ":") {
              parts.push(":" + repeat("-", dashes - 1));
            } else if (marker.charAt(marker.length - 1) === ":") {
              parts.push(repeat("-", dashes - 1) + ":");
            } else {
              parts.push(repeat("-", dashes));
            }
          } else {
            parts.push(marker);
          }
          continue;
        }
        if (opts.escape) text = escapeCell(text, true);
        else text = String(text).replace(/\r?\n/g, " ");
        if (opts.style === "aligned") {
          var extra = widths[k] - text.length;
          if (extra > 0) {
            var al = opts.align[k] || "none";
            if (al === "right") text = repeat(" ", extra) + text;
            else if (al === "center") {
              var left = Math.floor(extra / 2);
              text = repeat(" ", left) + text + repeat(" ", extra - left);
            } else text = text + repeat(" ", extra);
          }
        }
        parts.push(text);
      }
      if (opts.style === "edges") return parts.join(" | ");
      if (opts.style === "compact") return "|" + parts.join("|") + "|";
      return "| " + parts.join(" | ") + " |";
    }

    var out = [];
    if (header) {
      out.push(line(header, false));
      out.push(line(null, true));
    }
    for (i = 0; i < body.length; i++) out.push(line(body[i], false));
    return out.join("\n");
  }

  function repeat(str, n) {
    var s = "";
    for (var i = 0; i < n; i++) s += str;
    return s;
  }

  /* ------------------------------------------- a tiny markdown table reader */

  function renderMarkdownTable(md) {
    var lines = md.split("\n").filter(function (l) {
      return l.trim().length;
    });
    if (!lines.length) return "";

    function cells(line) {
      var t = line.trim();
      if (t.charAt(0) === "|") t = t.slice(1);
      if (t.charAt(t.length - 1) === "|" && t.indexOf("\\|") === t.length - 2) t = t.slice(0, -1);
      var out = [];
      var cur = "";
      for (var i = 0; i < t.length; i++) {
        if (t.charAt(i) === "\\" && t.charAt(i + 1) === "|") {
          cur += "|";
          i++;
          continue;
        }
        if (t.charAt(i) === "|") {
          out.push(cur.trim());
          cur = "";
          continue;
        }
        cur += t.charAt(i);
      }
      out.push(cur.trim());
      return out;
    }

    function isSeparator(line) {
      return /^\|?[\s:\-|]+\|?$/.test(line.trim()) && line.indexOf("-") >= 0;
    }

    var aligns = [];
    var rows = [];
    var i;
    for (i = 0; i < lines.length; i++) {
      if (isSeparator(lines[i])) {
        aligns = cells(lines[i]).map(function (c) {
          var left = c.charAt(0) === ":";
          var right = c.charAt(c.length - 1) === ":";
          if (left && right) return "center";
          if (right) return "right";
          if (left) return "left";
          return "none";
        });
        continue;
      }
      rows.push(cells(lines[i]));
    }

    var html = "<table>";
    for (i = 0; i < rows.length; i++) {
      var tag = i === 0 && aligns.length ? "th" : "td";
      html += "<tr>";
      for (var j = 0; j < rows[i].length; j++) {
        var style = "";
        if (i > 0 && aligns[j] && aligns[j] !== "none") style = ' style="text-align:' + aligns[j] + '"';
        html += "<" + tag + style + ">" + escapeHtml(rows[i][j]) + "</" + tag + ">";
      }
      html += "</tr>";
    }
    html += "</table>";
    return html;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Data</b><span id="mt-shape" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="mt-input"><span>pasted data</span><b id="mt-bytes">0 chars</b></label>' +
      '<textarea class="tinp" id="mt-input" spellcheck="false"></textarea>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="mt-source"><span>read it as</span></label>' +
      '<select class="sel" id="mt-source">' +
      '<option value="auto">auto detect</option>' +
      '<option value="tabs">tab separated</option>' +
      '<option value="csv">csv</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="mt-delim"><span>csv delimiter</span></label>' +
      '<select class="sel" id="mt-delim">' +
      '<option value=",">comma  ,</option>' +
      '<option value=";">semicolon  ;</option>' +
      '<option value="\\t">tab</option>' +
      '<option value="|">pipe  |</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="mt-style"><span>pipe style</span></label>' +
      '<select class="sel" id="mt-style">' +
      STYLES.map(function (s, i) {
        return '<option value="' + s.id + '"' + (i === 0 ? " selected" : "") + ">" + s.label + "</option>";
      }).join("") +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="chk" for="mt-header"><input type="checkbox" id="mt-header" checked>' +
      "<span>the first row is a header</span></label>" +
      '<label class="chk" for="mt-escape"><input type="checkbox" id="mt-escape" checked>' +
      "<span>escape pipes inside cells</span></label>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>column alignment</span></div>' +
      '<div id="mt-aligns" class="chips"></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="mt-samples">' +
      '<button type="button" data-sample="tabs">tabs</button>' +
      '<button type="button" data-sample="csv">csv</button>' +
      '<button type="button" data-sample="pipes">pipes in cells</button>' +
      '<button type="button" data-sample="wide">many columns</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Markdown</b><span id="mt-rows" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="out" id="mt-out">—</div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--primary btn--sm" type="button" id="mt-copy">copy</button>' +
      '<button class="btn btn--sm" type="button" id="mt-download">download .md</button>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Preview</b><span id="mt-cols" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="mt-preview" style="overflow-x:auto"></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#mt-input"),
      source: root.querySelector("#mt-source"),
      delim: root.querySelector("#mt-delim"),
      style: root.querySelector("#mt-style"),
      header: root.querySelector("#mt-header"),
      escape: root.querySelector("#mt-escape"),
      aligns: root.querySelector("#mt-aligns"),
      samples: root.querySelector("#mt-samples"),
      shape: root.querySelector("#mt-shape"),
      bytes: root.querySelector("#mt-bytes"),
      out: root.querySelector("#mt-out"),
      rows: root.querySelector("#mt-rows"),
      cols: document.getElementById("mt-cols"),
      preview: root.querySelector("#mt-preview")
    };

    var SAMPLES = {
      tabs: "Name\tRole\tYears\nAda Lovelace\tEngineer\t12\nGrace Hopper\tAdmiral\t28",
      csv: "Name,Role,Years\n\"Lovelace, Ada\",Engineer,12\nGrace Hopper,Admiral,28",
      pipes: "Name\tNote\nAda\treads | and writes\nGrace\tuses {braces} too",
      wide: "One\tTwo\tThree\tFour\tFive\n1\t2\t3\t4\t5\nalpha\tbeta\tgamma\tdelta\tepsilon"
    };

    var alignments = [];
    var columns = 0;

    function buildAligns(count) {
      if (count === columns) return;
      columns = count;
      while (alignments.length < count) alignments.push("none");
      alignments.length = count;
      el.aligns.innerHTML = alignments
        .map(function (a, i) {
          return (
            '<label class="chip" for="mt-align-' + i + '"><span class="sr-only">column ' + (i + 1) +
            "</span>" +
            '<select class="sel" id="mt-align-' + i + '" data-col="' + i + '" style="border:0;background:transparent;padding:0;width:auto">' +
            ALIGNS.map(function (o) {
              return '<option value="' + o.id + '"' + (a === o.id ? " selected" : "") + ">" +
                (i + 1) + ": " + o.label + "</option>";
            }).join("") +
            "</select></label>"
          );
        })
        .join("");
    }

    function parseInput() {
      var text = el.input.value;
      var source = el.source.value;
      if (source === "auto") {
        if (text.indexOf("\t") >= 0) source = "tabs";
        else if (text.indexOf(",") >= 0) source = "csv";
        else source = "tabs";
      }
      if (source === "tabs") return parseTsv(text);
      var delim = el.delim.value;
      if (delim === "\\t") delim = "\t";
      return parseCsv(text, delim);
    }

    function paint() {
      var text = el.input.value;
      el.bytes.textContent = text.length + " chars";
      var rows = parseInput();

      var cols = 0;
      var i, j;
      for (i = 0; i < rows.length; i++) cols = Math.max(cols, rows[i].length);
      buildAligns(cols);

      if (!rows.length || !cols) {
        el.out.textContent = "—";
        el.preview.innerHTML = '<p class="hint">Paste some data on the left.</p>';
        el.shape.textContent = "0 rows";
        el.rows.textContent = "—";
        el.cols.textContent = "—";
        return;
      }

      var opts = {
        header: el.header.checked,
        escape: el.escape.checked,
        style: el.style.value,
        align: alignments
      };
      var md = buildMarkdown(rows, opts);
      el.out.textContent = md;
      el.preview.innerHTML = renderMarkdownTable(md);
      var dataRows = el.header.checked ? Math.max(0, rows.length - 1) : rows.length;
      el.shape.textContent = rows.length + " rows, " + cols + " columns";
      el.rows.textContent = dataRows + " data rows";
      el.cols.textContent = cols + " columns";
    }

    var update = TK.debounce(paint, 110);
    el.input.addEventListener("input", update);
    el.source.addEventListener("change", paint);
    el.delim.addEventListener("change", paint);
    el.style.addEventListener("change", paint);
    el.header.addEventListener("change", paint);
    el.escape.addEventListener("change", paint);

    el.aligns.addEventListener("change", function (e) {
      var sel = e.target.closest("select[data-col]");
      if (!sel) return;
      alignments[parseInt(sel.getAttribute("data-col"), 10)] = sel.value;
      paint();
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = SAMPLES[btn.getAttribute("data-sample")];
      paint();
    });

    root.querySelector("#mt-copy").addEventListener("click", function () {
      TK.copyFrom(this, el.out.textContent);
    });
    root.querySelector("#mt-download").addEventListener("click", function () {
      TK.download("table.md", el.out.textContent, "text/markdown");
    });

    el.input.value = SAMPLES.tabs;
    paint();
  }

  render.about =
    "<p><b>How GitHub reads a table.</b> A Markdown table is a row of cells " +
    "separated by pipes, then a row of dashes that tells the renderer how to " +
    "line the columns up, then the rows of data. The dashes row is not " +
    "optional: without it the pipes are just characters in a paragraph. " +
    "A colon at the left of a cell in that row makes the column left " +
    "aligned, a colon at the right makes it right aligned and one at each " +
    "end centres it. GitHub also accepts a colon on its own as a left " +
    "align.</p>" +
    "<p><b>The pipes inside a cell.</b> A pipe is the separator, so a cell " +
    "that contains one has to escape it with a backslash. Leaving that off " +
    "is the most common reason a table comes out with the wrong number of " +
    "columns. The escape switch on this page does it for you.</p>" +
    "<p><b>Reading the pasted data.</b> The csv reader understands quoted " +
    "fields, a doubled quote inside a quoted field and a line break inside a " +
    "quoted field. The tab reader is the plain one. With auto detect on, " +
    "tabs win over commas, which is what you want when a sheet was copied " +
    "out of a spreadsheet.</p>" +
    "<p><b>The preview.</b> The table under the output is rendered by the " +
    "small reader in this file, which takes the Markdown apart again, so it " +
    "shows what the text says rather than what the browser table looks like.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab.</p>";

  TK.mount("markdown-table", render);
})();
