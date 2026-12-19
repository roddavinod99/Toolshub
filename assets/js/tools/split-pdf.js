/* ==========================================================================
   DevstackIO Tools — Split PDF
   Separate one page or a whole set into independent PDF files. Split by
   page ranges or one file per page. Everything runs in this tab; nothing
   is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var PDFOps = window.PDFOps;

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>PDF</b><span id="spdf-info" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="spdf-file"><span>pdf file</span></label>' +
      '<input type="file" id="spdf-file" accept="application/pdf">' +
      '<p class="hint">Pick one PDF. It is split in this tab; nothing is uploaded.</p>' +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>split mode</span></div>' +
      '<div class="seg" id="spdf-mode">' +
      '<button type="button" data-mode="ranges" aria-pressed="true">by page ranges</button>' +
      '<button type="button" data-mode="per-page">one file per page</button>' +
      '</div>' +
      '</div>' +
      '<div id="spdf-range-field" class="field" style="margin-top:10px">' +
      '<label class="lbl" for="spdf-ranges"><span>page ranges</span></label>' +
      '<textarea id="spdf-ranges" rows="3" placeholder="e.g. 1-3, 5, 7-9"></textarea>' +
      '<p class="hint">Comma-separated page ranges or single pages (1-based). Leave empty to split every page into its own file.</p>' +
      '</div>' +
      '<div id="spdf-pages" style="margin-top:10px;max-height:260px;overflow-y:auto;border:1px solid var(--rule);border-radius:var(--radius);background:var(--panel-2);padding:8px"></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Split PDFs</b><span id="spdf-stat" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="spdf-stats" class="statgrid" style="margin-top:10px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn" type="button" id="spdf-go">split pdf</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var els = {
      fileInput: root.querySelector("#spdf-file"),
      info: root.querySelector("#spdf-info"),
      mode: root.querySelector("#spdf-mode"),
      rangeField: root.querySelector("#spdf-range-field"),
      ranges: root.querySelector("#spdf-ranges"),
      pages: root.querySelector("#spdf-pages"),
      stats: root.querySelector("#spdf-stats"),
      stat: root.querySelector("#spdf-stat"),
      go: root.querySelector("#spdf-go")
    };

    var state = { doc: null, pages: [] }; /* pages: [{ index, size }] */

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

    function buildStats() {
      var n = state.pages.length;
      els.stats.innerHTML =
        '<div class="stat"><b>' + n + '</b><span>pages in source</span></div>' +
        '<div class="stat"><b>' + (state.doc ? PDFOps.pageCount(state.doc) : 0) + '</b><span>total pages</span></div>';
      els.stat.textContent = n + " page" + (n === 1 ? "" : "s") + " in source";
      els.go.disabled = !state.doc;
    }

    function parseRanges(text, total) {
      var parts = String(text).split(",");
      var ranges = [];
      parts.forEach(function (part) {
        part = part.trim();
        if (!part) return;
        var m = /^(\d+)\s*-\s*(\d+)$/.exec(part);
        if (m) {
          ranges.push({ from: Number(m[1]), to: Number(m[2]) });
        } else {
          var n = Number(part);
          if (isFinite(n)) ranges.push({ from: n, to: n });
        }
      });
      return ranges;
    }

    function downloadPart(name, bytes) {
      var blob = new Blob([bytes], { type: "application/pdf" });
      TK.download(name, blob, "application/pdf");
    }

    async function splitAndDownload() {
      if (!state.doc) return;
      var mode = els.mode.querySelector('button[data-mode][aria-pressed="true"]').getAttribute("data-mode");
      var rangesText = els.ranges.value;
      var docs;
      try {
        if (mode === "per-page") {
          docs = await PDFOps.split(state.doc, []);
        } else {
          var ranges = parseRanges(rangesText, state.pages.length);
          if (ranges.length === 0) {
            TK.toast("Enter at least one page range, or switch to 'one file per page'.");
            return;
          }
          docs = await PDFOps.split(state.doc, ranges);
        }
      } catch (e) {
        TK.toast("Split failed: " + (e && e.message ? e.message : String(e)));
        return;
      }

      if (docs.length === 0) {
        TK.toast("No pages matched the ranges you entered.");
        return;
      }

      var base = state.file && state.file.name ? state.file.name.replace(/\.pdf$/i, "") : "split";
      var i = 0;
      function next() {
        if (i >= docs.length) {
          TK.toast("Downloaded " + docs.length + " file" + (docs.length === 1 ? "" : "s"));
          return;
        }
        PDFOps.save(docs[i]).then(function (bytes) {
          downloadPart(base + "-" + TK.fmt(i + 1, 0) + ".pdf", bytes);
          i++;
          next();
        }, function (e) {
          TK.toast("Could not save part " + (i + 1) + ": " + (e && e.message ? e.message : String(e)));
          i++;
          next();
        });
      }
      next();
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

    els.mode.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-mode]");
      if (!btn) return;
      var val = btn.getAttribute("data-mode");
      segUpdate(els.mode, "data-mode", val);
      els.rangeField.style.display = val === "ranges" ? "" : "none";
    });

    els.go.addEventListener("click", splitAndDownload);

    /* Initialise */
    segUpdate(els.mode, "data-mode", "ranges");
    els.rangeField.style.display = "";
    renderPages();
    buildStats();
    els.go.disabled = true;
  }

  render.about =
    "<p><b>What it does.</b> Splits one PDF into several smaller PDFs. " +
    "Choose <i>by page ranges</i> and enter comma-separated ranges (for example " +
    "<i>1-3, 5, 7-9</i>) to pull out specific pages or groups of pages. " +
    "Choose <i>one file per page</i> to give every page its own PDF.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Your PDF is read, " +
    "split and saved locally; nothing is uploaded or sent to a server.</p>" +
    "<p><b>Output.</b> Each part is downloaded as <i>split-1.pdf</i>, " +
    "<i>split-2.pdf</i>, and so on. On Chromium each part is saved through " +
    "the save-to-disk flow; other browsers download normally.</p>";

  TK.mount("split-pdf", render);
})();
