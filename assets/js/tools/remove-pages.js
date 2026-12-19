/* ==========================================================================
   DevstackIO Tools — Remove Pages
   Delete chosen pages from a PDF and download the rest. Pick pages by
   number or range. Everything runs in this tab; nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var PDFOps = window.PDFOps;

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>PDF</b><span id="rpdf-info" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="rpdf-file"><span>pdf file</span></label>' +
      '<input type="file" id="rpdf-file" accept="application/pdf">' +
      '<p class="hint">Pick one PDF. Pages are removed in this tab; nothing is uploaded.</p>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<label class="lbl" for="rpdf-pages"><span>pages to remove</span></label>' +
      '<input type="text" id="rpdf-pages" placeholder="e.g. 1, 3-5, 8">' +
      '<p class="hint">Comma-separated page numbers or ranges (1-based). Leave empty to remove nothing.</p>' +
      '</div>' +
      '<div id="rpdf-pages-list" style="margin-top:10px;max-height:260px;overflow-y:auto;border:1px solid var(--rule);border-radius:var(--radius);background:var(--panel-2);padding:8px"></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>PDF without removed pages</b><span id="rpdf-stat" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="rpdf-stats" class="statgrid" style="margin-top:10px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn" type="button" id="rpdf-go">remove pages</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var els = {
      fileInput: root.querySelector("#rpdf-file"),
      info: root.querySelector("#rpdf-info"),
      pagesInput: root.querySelector("#rpdf-pages"),
      pagesList: root.querySelector("#rpdf-pages-list"),
      stats: root.querySelector("#rpdf-stats"),
      stat: root.querySelector("#rpdf-stat"),
      go: root.querySelector("#rpdf-go")
    };

    var state = { doc: null, pages: [], file: null };

    function escapeHtml(s) {
      return String(s)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    }

    function renderPages() {
      var html = "";
      state.pages.forEach(function (p, i) {
        html +=
          '<div style="border-bottom:1px solid var(--rule);padding:6px 0;display:flex;justify-content:space-between;align-items:center;font-family:var(--ff-mono);font-size:var(--step--2)">' +
          '<span>page <b>' + (i + 1) + "</b></span>" +
          '<span>' + TK.fmt(p.size.width, 0) + "×" + TK.fmt(p.size.height, 0) + " pt</span>" +
          '</div>';
      });
      els.pagesList.innerHTML = html || '<div style="color:var(--ink-faint);font-size:var(--step--2);padding:8px">no pages</div>';
    }

    function parseSelection(text, total) {
      var selected = {};
      String(text).split(",").forEach(function (part) {
        part = part.trim();
        if (!part) return;
        var m = /^(\d+)\s*-\s*(\d+)$/.exec(part);
        if (m) {
          for (var n = Number(m[1]); n <= Number(m[2]); n++) selected[n] = true;
        } else {
          var n = Number(part);
          if (isFinite(n)) selected[n] = true;
        }
      });
      var out = [];
      for (var n in selected) if (selected[n]) out.push(Number(n) - 1); /* 0-based */
      return out.sort(function (a, b) { return a - b; });
    }

    function buildStats() {
      var n = state.pages.length;
      els.stats.innerHTML =
        '<div class="stat"><b>' + n + '</b><span>pages in source</span></div>' +
        '<div class="stat"><b>' + (state.doc ? PDFOps.pageCount(state.doc) : 0) + '</b><span>total pages</span></div>';
      els.stat.textContent = n + " page" + (n === 1 ? "" : "s") + " in source";
      els.go.disabled = !state.doc;
    }

    async function removeAndDownload() {
      if (!state.doc) return;
      var indexes = parseSelection(els.pagesInput.value, state.pages.length);
      if (indexes.length === 0) {
        TK.toast("Enter at least one page to remove.");
        return;
      }
      indexes = indexes.filter(function (i) { return i >= 0 && i < state.pages.length; });
      if (indexes.length === 0) {
        TK.toast("No valid pages to remove.");
        return;
      }
      if (indexes.length >= state.pages.length) {
        TK.toast("Cannot remove all pages. Keep at least one.");
        return;
      }

      var out;
      try {
        out = await PDFOps.removePages(state.doc, indexes);
      } catch (e) {
        TK.toast("Remove failed: " + (e && e.message ? e.message : String(e)));
        return;
      }

      var bytes;
      try {
        bytes = await PDFOps.save(out);
      } catch (e) {
        TK.toast("Save failed: " + (e && e.message ? e.message : String(e)));
        return;
      }

      var name = (state.file && state.file.name ? state.file.name.replace(/\.pdf$/i, "") : "pdf") + "-without-pages.pdf";
      TK.download(name, bytes, "application/pdf");
      TK.toast("Removed " + indexes.length + " page" + (indexes.length === 1 ? "" : "s") + ".");
    }

    /* ------------------------------------------------------------- events */

    els.fileInput.addEventListener("change", function () {
      var file = this.files && this.files[0];
      if (!file) return;
      PDFOps.readBytes(file).then(function (bytes) {
        return PDFOps.load(bytes);
      }).then(function (doc) {
        state.doc = doc;
        state.file = file;
        state.pages = PDFOps.pageSizes(doc);
        var n = state.pages.length;
        els.info.textContent = escapeHtml(file.name) + " · " + n + " page" + (n === 1 ? "" : "s");
        renderPages();
        buildStats();
      }, function (e) {
        TK.toast("Could not open that PDF: " + (e && e.message ? e.message : String(e)));
      });
    });

    els.pagesInput.addEventListener("input", function () {
      buildStats();
    });

    els.go.addEventListener("click", removeAndDownload);

    /* Initialise */
    renderPages();
    buildStats();
    els.go.disabled = true;
  }

  render.about =
    "<p><b>What it does.</b> Removes chosen pages from a PDF and downloads " +
    "the rest as a new file. Enter page numbers or ranges (1-based), for " +
    "example <i>1, 3-5, 8</i>. The original file stays intact.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Your PDF is read, " +
    "edited and saved locally; nothing is uploaded or sent to a server.</p>" +
    "<p><b>Output.</b> The result is downloaded as <i>name-without-pages.pdf</i>. " +
    "You cannot remove every page — at least one page must remain.</p>";

  TK.mount("remove-pages", render);
})();
