/* ==========================================================================
   DevstackIO Tools — Merge PDF
   Combine several PDFs into one, in the order you choose. Reorder files
   before merging. Everything runs in this tab; nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var PDFOps = window.PDFOps;

  /* ---------------------------------------------------------------- render */

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>PDFs</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mpdf-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="mpdf-file"><span>pdf files</span>' +
      '<b id="mpdf-count">0 files</b></label>' +
      '<input type="file" id="mpdf-file" accept="application/pdf" multiple>' +
      '<p class="hint">Pick one or more PDFs. They are merged in this tab; nothing is uploaded.</p>' +
      "</div>" +
      '<div id="mpdf-list" style="margin-top:10px;max-height:300px;overflow-y:auto"></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Merged PDF</b><span id="mpdf-stat" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="mpdf-stats" class="statgrid" style="margin-top:10px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn" type="button" id="mpdf-go">merge pdf</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var els = {
      fileInput: root.querySelector("#mpdf-file"),
      count: root.querySelector("#mpdf-count"),
      list: root.querySelector("#mpdf-list"),
      stats: root.querySelector("#mpdf-stats"),
      stat: root.querySelector("#mpdf-stat"),
      go: root.querySelector("#mpdf-go"),
      clear: root.querySelector("#mpdf-clear")
    };

    /* ------------------------------------------------------------- state */

    var state = { files: [] }; /* [{ file, bytes, pages, size }] */

    function escapeHtml(s) {
      return String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    }

    function renderList() {
      var html = "";
      state.files.forEach(function (f, i) {
        html +=
          '<div style="border:1px solid var(--rule);border-radius:var(--radius);' +
          'background:var(--panel-2);padding:8px;display:flex;align-items:center;gap:8px;margin-bottom:6px">' +
          '<div style="flex:1;min-width:0">' +
          '<div style="font-family:var(--ff-mono);font-size:var(--step--2);color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
          escapeHtml(f.file.name) + "</div>" +
          '<div style="font-family:var(--ff-mono);font-size:var(--step--2);color:var(--ink-faint)">' +
          PDFOps.pageCount(f.doc) + " page" + (PDFOps.pageCount(f.doc) === 1 ? "" : "s") +
          " · " + TK.fmt(f.file.size, 0) + " bytes" +
          '</div>' +
          '</div>' +
          '<div style="display:flex;gap:4px">' +
          '<button type="button" data-move="' + (i > 0 ? -1 : 0) + '" data-idx="' + i + '" ' +
          'class="btn btn--quiet btn--sm" style="padding:3px 6px" aria-label="move up">' +
          (i > 0 ? "↑" : "") + '</button>' +
          '<button type="button" data-move="' + (i < state.files.length - 1 ? 1 : 0) + '" data-idx="' + i + '" ' +
          'class="btn btn--quiet btn--sm" style="padding:3px 6px" aria-label="move down">' +
          (i < state.files.length - 1 ? "↓" : "") + '</button>' +
          '<button type="button" data-remove="' + i + '" class="btn btn--quiet btn--sm" style="padding:3px 6px">✕</button>' +
          '</div>' +
          '</div>';
      });
      els.list.innerHTML = html;
      els.count.textContent = state.files.length + " file" + (state.files.length === 1 ? "" : "s");
      buildStats();
      els.go.disabled = state.files.length === 0;
    }

    function readFile(file) {
      return PDFOps.readBytes(file).then(function (bytes) {
        return PDFOps.load(bytes).then(function (doc) {
          return { file: file, bytes: bytes, doc: doc };
        });
      });
    }

    function addFiles(fileList) {
      var list = Array.prototype.slice.call(fileList);
      if (list.length === 0) return;
      var pending = list.length;
      var results = new Array(list.length);
      list.forEach(function (file, i) {
        readFile(file).then(function (result) {
          results[i] = result;
          pending--;
          if (pending === 0) {
            results.forEach(function (r) { if (r) state.files.push(r); });
            renderList();
          }
        }, function (e) {
          pending--;
          TK.toast("Could not read " + (file && file.name ? file.name : "a file") + ": " + (e && e.message ? e.message : String(e)));
          if (pending === 0) renderList();
        });
      });
    }

    function buildStats() {
      var totalPages = 0;
      state.files.forEach(function (f) { totalPages += PDFOps.pageCount(f.doc); });
      els.stats.innerHTML =
        '<div class="stat"><b>' + state.files.length + '</b><span>files</span></div>' +
        '<div class="stat"><b>' + totalPages + '</b><span>pages</span></div>';
      els.stat.textContent = state.files.length + " file" + (state.files.length === 1 ? "" : "s") +
        " · " + totalPages + " page" + (totalPages === 1 ? "" : "s");
    }

    async function mergeAndDownload() {
      if (state.files.length === 0) return;
      els.go.disabled = true;
      var oldText = els.go.textContent;
      els.go.textContent = "merging…";

      var docs = state.files.map(function (f) { return f.doc; });
      var merged;
      try {
        merged = await PDFOps.merge(docs);
      } catch (e) {
        els.go.disabled = false;
        els.go.textContent = oldText;
        TK.toast("Merge failed: " + (e && e.message ? e.message : String(e)));
        return;
      }

      var bytes;
      try {
        bytes = await PDFOps.save(merged);
      } catch (e) {
        els.go.disabled = false;
        els.go.textContent = oldText;
        TK.toast("Save failed: " + (e && e.message ? e.message : String(e)));
        return;
      }

      var blob = new Blob([bytes], { type: "application/pdf" });
      if (TK.chromium.fileSystem) {
        window.showSaveFilePicker({
          suggestedName: "merged.pdf",
          types: [{ description: "PDF document", accept: { "application/pdf": [".pdf"] } }]
        }).then(function (handle) {
          return handle.createWritable().then(function (writable) {
            return writable.write(blob).then(function () { return writable.close(); });
          });
        }).then(function () {
          TK.toast("Merged PDF saved to disk");
        }).catch(function (err) {
          if (err.name !== "AbortError") {
            TK.download("merged.pdf", blob, "application/pdf");
            TK.toast("Could not save to disk, downloaded instead");
          }
        }).then(function () {
          els.go.disabled = false;
          els.go.textContent = oldText;
        });
      } else {
        TK.download("merged.pdf", blob, "application/pdf");
        TK.toast("Merged PDF downloaded");
        els.go.disabled = false;
        els.go.textContent = oldText;
      }
    }

    /* ------------------------------------------------------------- events */

    els.fileInput.addEventListener("change", function () {
      var files = this.files;
      if (!files || files.length === 0) return;
      addFiles(files);
    });

    els.list.addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn) return;
      var idx = Number(btn.getAttribute("data-idx"));
      if (btn.hasAttribute("data-remove")) {
        state.files.splice(idx, 1);
        renderList();
        buildStats();
        return;
      }
      var move = Number(btn.getAttribute("data-move"));
      if (move) {
        var newIdx = idx + move;
        if (newIdx >= 0 && newIdx < state.files.length) {
          var item = state.files.splice(idx, 1)[0];
          state.files.splice(newIdx, 0, item);
          renderList();
          buildStats();
        }
        return;
      }
    });

    els.go.addEventListener("click", mergeAndDownload);

    els.clear.addEventListener("click", function () {
      state.files = [];
      els.fileInput.value = "";
      renderList();
      els.stats.innerHTML = "";
      els.stat.textContent = "—";
      els.go.disabled = true;
    });

    /* Initialise */
    renderList();
    buildStats();
    els.go.disabled = true;
  }

  render.about =
    "<p><b>What it does.</b> Combines two or more PDF files into a single PDF " +
    "document, appending every page of each file in the order you choose. " +
    "Use the up/down buttons on each file to reorder them before merging.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Your PDFs are read, " +
    "merged and saved locally; nothing is uploaded or sent to a server.</p>" +
    "<p><b>Output.</b> The merged file is downloaded as <i>merged.pdf</i>. " +
    "On Chromium you can also save it directly to disk via the File System " +
    "Access API.</p>";

  TK.mount("merge-pdf", render);
})();
