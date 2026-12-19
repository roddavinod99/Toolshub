/* ==========================================================================
   DevstackIO Tools — Rotate PDF
   Rotate pages 90, 180 or 270 degrees. Rotate all pages at once or pick
   individual ones. Everything runs in this tab; nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var PDFOps = window.PDFOps;

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>PDF</b><span id="rtpdf-info" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="rtpdf-file"><span>pdf file</span></label>' +
      '<input type="file" id="rtpdf-file" accept="application/pdf">' +
      '<p class="hint">Pick one PDF. Pages are rotated in this tab; nothing is uploaded.</p>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>scope</span></div>' +
      '<div class="seg" id="rtpdf-scope">' +
      '<button type="button" data-scope="all" aria-pressed="true">all pages</button>' +
      '<button type="button" data-scope="selected">selected pages</button>' +
      '</div>' +
      '</div>' +
      '<div id="rtpdf-selected-field" class="field" style="margin-top:8px;display:none">' +
      '<label class="lbl" for="rtpdf-selected"><span>pages to rotate</span></label>' +
      '<input type="text" id="rtpdf-selected" placeholder="e.g. 1, 3-5, 8">' +
      '<p class="hint">Comma-separated page numbers or ranges (1-based).</p>' +
      '</div>' +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>degrees</span></div>' +
      '<div class="seg" id="rtpdf-degrees">' +
      '<button type="button" data-deg="90" aria-pressed="true">90°</button>' +
      '<button type="button" data-deg="180">180°</button>' +
      '<button type="button" data-deg="270">270°</button>' +
      '</div>' +
      '</div>' +
      '<div id="rtpdf-pages" style="margin-top:10px;max-height:220px;overflow-y:auto;border:1px solid var(--rule);border-radius:var(--radius);background:var(--panel-2);padding:8px"></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Rotated PDF</b><span id="rtpdf-stat" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="rtpdf-stats" class="statgrid" style="margin-top:10px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn" type="button" id="rtpdf-go">rotate pdf</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var els = {
      fileInput: root.querySelector("#rtpdf-file"),
      info: root.querySelector("#rtpdf-info"),
      scope: root.querySelector("#rtpdf-scope"),
      selectedField: root.querySelector("#rtpdf-selected-field"),
      selectedInput: root.querySelector("#rtpdf-selected"),
      degrees: root.querySelector("#rtpdf-degrees"),
      pages: root.querySelector("#rtpdf-pages"),
      stats: root.querySelector("#rtpdf-stats"),
      stat: root.querySelector("#rtpdf-stat"),
      go: root.querySelector("#rtpdf-go")
    };

    var state = { doc: null, pages: [], file: null };

    function escapeHtml(s) {
      return String(s)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    }

    function segUpdate(segEl, dataAttr, value) {
      var btns = TK.$$("button", segEl);
      btns.forEach(function (b) {
        var on = b.getAttribute(dataAttr) === value;
        b.setAttribute("aria-pressed", on ? "true" : "false");
        b.style.background = on ? "var(--signal-soft)" : "transparent";
        b.style.color = on ? "var(--signal-text)" : "var(--ink-dim)";
        b.style.borderColor = on ? "var(--signal-line)" : "var(--rule)";
      });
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
      els.pages.innerHTML = html || '<div style="color:var(--ink-faint);font-size:var(--step--2);padding:8px">no pages</div>';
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
      for (var n in selected) if (selected[n]) out.push(Number(n) - 1);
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

    async function rotateAndDownload() {
      if (!state.doc) return;
      var scope = els.scope.querySelector('button[data-scope][aria-pressed="true"]').getAttribute("data-scope");
      var degrees = Number(els.degrees.querySelector('button[data-deg][aria-pressed="true"]').getAttribute("data-deg"));
      var indexes;
      if (scope === "selected") {
        indexes = parseSelection(els.selectedInput.value, state.pages.length);
        if (indexes.length === 0) {
          TK.toast("Enter at least one page to rotate.");
          return;
        }
        indexes = indexes.filter(function (i) { return i >= 0 && i < state.pages.length; });
        if (indexes.length === 0) {
          TK.toast("No valid pages to rotate.");
          return;
        }
      } else {
        indexes = [];
        for (var i = 0; i < state.pages.length; i++) indexes.push(i);
      }

      var out;
      try {
        out = PDFOps.rotatePages(state.doc, indexes, degrees);
      } catch (e) {
        TK.toast("Rotate failed: " + (e && e.message ? e.message : String(e)));
        return;
      }

      var bytes;
      try {
        bytes = await PDFOps.save(out);
      } catch (e) {
        TK.toast("Save failed: " + (e && e.message ? e.message : String(e)));
        return;
      }

      var name = (state.file && state.file.name ? state.file.name.replace(/\.pdf$/i, "") : "pdf") + "-rotated.pdf";
      TK.download(name, bytes, "application/pdf");
      TK.toast("Rotated " + indexes.length + " page" + (indexes.length === 1 ? "" : "s") + " by " + degrees + "°.");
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

    els.scope.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-scope]");
      if (!btn) return;
      var val = btn.getAttribute("data-scope");
      segUpdate(els.scope, "data-scope", val);
      els.selectedField.style.display = val === "selected" ? "" : "none";
    });

    els.degrees.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-deg]");
      if (!btn) return;
      var val = btn.getAttribute("data-deg");
      segUpdate(els.degrees, "data-deg", val);
    });

    els.go.addEventListener("click", rotateAndDownload);

    /* Initialise */
    segUpdate(els.scope, "data-scope", "all");
    segUpdate(els.degrees, "data-deg", "90");
    renderPages();
    buildStats();
    els.go.disabled = true;
  }

  render.about =
    "<p><b>What it does.</b> Rotates chosen pages of a PDF by 90, 180 or " +
    "270 degrees. Choose <i>all pages</i> to rotate every page, or " +
    "<i>selected pages</i> and enter page numbers/ranges (1-based) to rotate " +
    "only specific ones. The page content is turned in place; page size and " +
    "margins are unchanged.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Your PDF is read, " +
    "rotated and saved locally; nothing is uploaded or sent to a server.</p>" +
    "<p><b>Output.</b> The result is downloaded as <i>name-rotated.pdf</i>.</p>";

  TK.mount("rotate-pdf", render);
})();
