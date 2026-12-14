/* ==========================================================================
   DevstackIO Tools — HTML Table Generator
   Converts tab-separated or delimited text into a formatted HTML table,
   with optional header row and styling. Everything runs in this tab.
   ========================================================================== */

(function () {
  "use strict";

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ht-text"><span>tabular text</span><b id="ht-count">0 characters</b></label>' +
      '<textarea class="tinp" id="ht-text" rows="12" spellcheck="false" ' +
      'placeholder="Paste tab-separated or delimited text."></textarea>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>options</span></div>' +
      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="ht-delim"><span>delimiter</span></label>' +
      '<select class="sel" id="ht-delim">' +
      '<option value="\t">tab</option>' +
      '<option value=",">comma</option>' +
      '<option value="|">pipe</option>' +
      '<option value=";">semicolon</option>' +
      '</select>' +
      '</div>' +
      '<div class="field">' +
      '<label class="chk" style="margin:0"><input type="checkbox" id="ht-header" checked> first row is header</label>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="ht-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>HTML table</b></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat stat--sig"><span>rows</span><b id="ht-rows">0</b></div>' +
      '<div class="stat"><span>columns</span><b id="ht-cols">0</b></div>' +
      '</div>' +
      '<div class="tbl-wrap" id="ht-preview-wrap" style="margin-bottom:12px">' +
      '<table class="tbl tbl--tight" id="ht-preview"></table>' +
      '</div>' +
      '<div class="out out--well" id="ht-html" style="margin-top:12px;max-height:300px;overflow:auto"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ht-copy">copy HTML</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ht-download">download .html</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      text: root.querySelector("#ht-text"),
      count: root.querySelector("#ht-count"),
      delim: root.querySelector("#ht-delim"),
      header: root.querySelector("#ht-header"),
      rows: root.querySelector("#ht-rows"),
      cols: root.querySelector("#ht-cols"),
      preview: root.querySelector("#ht-preview"),
      previewWrap: root.querySelector("#ht-preview-wrap"),
      html: root.querySelector("#ht-html"),
      samples: root.querySelector("#ht-samples"),
      copy: root.querySelector("#ht-copy"),
      download: root.querySelector("#ht-download")
    };

    var SAMPLES = [
      { label: "example", text: "Name\tRole\tCity\nAlice\tEngineer\tBerlin\nBob\tDesigner\tLisbon\nCarol\tManager\tMadrid" }
    ];

    el.samples.innerHTML = SAMPLES.map(function (s, i) {
      return (
        '<button type="button" data-sample="' + i + '">' +
        TK.esc(s.label) + "</button>"
      );
    }).join("");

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
        el.rows.textContent = "0";
        el.cols.textContent = "0";
        el.preview.innerHTML = "";
        el.previewWrap.style.display = "none";
        el.html.textContent = "";
        return;
      }

      var rows = [];
      var maxCols = 0;
      for (var i = 0; i < lines.length; i++) {
        var fields = lines[i].split(delim);
        if (fields.length > maxCols) maxCols = fields.length;
        rows.push(fields);
      }

      var dataStart = hasHeader ? 1 : 0;
      var dataRows = lines.length - dataStart;

      var html = [];
      html.push('<table class="tbl tbl--tight">');
      if (hasHeader && rows.length > 0) {
        html.push("<thead><tr>");
        for (var c = 0; c < rows[0].length; c++) {
          html.push("<th>" + escapeHtml(rows[0][c]) + "</th>");
        }
        html.push("</tr></thead>");
      }
      html.push("<tbody>");
      for (var i = dataStart; i < rows.length; i++) {
        html.push("<tr>");
        for (var c = 0; c < maxCols; c++) {
          var val = c < rows[i].length ? rows[i][c] : "";
          html.push("<td>" + escapeHtml(val) + "</td>");
        }
        html.push("</tr>");
      }
      html.push("</tbody></table>");

      el.preview.innerHTML = html.join("");
      el.previewWrap.style.display = "";
      el.rows.textContent = dataRows;
      el.cols.textContent = maxCols;

      var fullHtml =
        '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
        '<title>HTML Table</title>\n<style>\nbody { font-family: system-ui, sans-serif; padding: 2rem; }\n' +
        'table { border-collapse: collapse; width: 100%; }\nth, td { border: 1px solid #ccc; padding: 0.5rem; text-align: left; }\n' +
        'th { background: #f5f5f5; }\n</style>\n</head>\n<body>\n' +
        html.join("") + "\n</body>\n</html>";
      el.html.textContent = fullHtml;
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
      if (!el.html.textContent) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, el.html.textContent);
    });

    el.download.addEventListener("click", function () {
      if (!el.html.textContent) return TK.toast("Nothing to download yet");
      TK.download("table.html", el.html.textContent, "text/html");
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Converts tab-separated or delimited text into " +
    "a formatted HTML table. Choose the delimiter, toggle the header row, " +
    "and copy or download the HTML.</p>" +
    "<p><b>Privacy.</b> Your data stays in this tab. Nothing is uploaded " +
    "or stored.</p>";

  TK.mount("html-table-generator", render);
})();
