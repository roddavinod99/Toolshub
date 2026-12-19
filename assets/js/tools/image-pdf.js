/* ==========================================================================
   DevstackIO Tools — Image to PDF
   Combine multiple images into one PDF. Choose page size (A4 / Letter /
   auto-fit), orientation (portrait / landscape) and margins. Everything runs
   in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- load */

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        resolve({ img: img, url: url, name: file.name, size: file.size });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("Could not decode " + file.name + "."));
      };
      img.src = url;
    });
  }

  function imageToJpegBytes(img, quality) {
    var canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    var ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    var dataUrl = canvas.toDataURL("image/jpeg", quality);
    var prefix = "data:image/jpeg;base64,";
    var b64 = dataUrl.slice(prefix.length);
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Images</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="imgpdf-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="imgpdf-file"><span>image files</span>' +
      '<b id="imgpdf-count">0 images</b></label>' +
      '<input type="file" id="imgpdf-file" accept="image/*" multiple>' +
      '<p class="hint">Pick one or more images (PNG, JPEG, WebP, GIF, BMP). ' +
      "They are combined into one PDF in this tab; nothing is uploaded.</p>" +
      "</div>" +
      '<div id="imgpdf-list" style="margin-top:10px;max-height:300px;overflow-y:auto"></div>' +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>page size</span></div>' +
      '<div class="seg" id="imgpdf-pagesize">' +
      '<button type="button" data-size="a4" aria-pressed="true">A4</button>' +
      '<button type="button" data-size="letter">Letter</button>' +
      '<button type="button" data-size="auto">Auto-fit</button>' +
      '</div>' +
      '</div>' +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>orientation</span></div>' +
      '<div class="seg" id="imgpdf-orientation">' +
      '<button type="button" data-orient="portrait" aria-pressed="true">Portrait</button>' +
      '<button type="button" data-orient="landscape">Landscape</button>' +
      '</div>' +
      '</div>' +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>margins</span></div>' +
      '<div class="seg" id="imgpdf-margins">' +
      '<button type="button" data-margin="none" aria-pressed="true">None</button>' +
      '<button type="button" data-margin="small">Small</button>' +
      '<button type="button" data-margin="medium">Medium</button>' +
      '<button type="button" data-margin="large">Large</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>PDF</b><span id="imgpdf-stat" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="imgpdf-stats" class="statgrid" style="margin-top:10px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="imgpdf-download">download pdf</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      fileInput: root.querySelector("#imgpdf-file"),
      count: root.querySelector("#imgpdf-count"),
      list: root.querySelector("#imgpdf-list"),
      pageSize: root.querySelector("#imgpdf-pagesize"),
      orientation: root.querySelector("#imgpdf-orientation"),
      margins: root.querySelector("#imgpdf-margins"),
      stats: root.querySelector("#imgpdf-stats"),
      stat: root.querySelector("#imgpdf-stat"),
      download: root.querySelector("#imgpdf-download"),
      clear: root.querySelector("#imgpdf-clear")
    };

    /* ------------------------------------------------------------- state */

    var state = {
      images: [],          /* [{ img, name, size, jpegBytes }] */
      pageSize: "a4",
      orientation: "portrait",
      margins: "none"
    };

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

    var thumbUrls = [];

    function renderList() {
      thumbUrls.forEach(function (u) { URL.revokeObjectURL(u); });
      thumbUrls = [];
      var html = "";
      state.images.forEach(function (img, i) {
        /* Keep the preview blob URLs alive until the next render; revoking
           them immediately stops the browser from ever loading the preview. */
        var url = "";
        if (img.jpegBytes) {
          url = URL.createObjectURL(new Blob([img.jpegBytes], { type: "image/jpeg" }));
          thumbUrls.push(url);
        }
        html +=
          '<div style="border:1px solid var(--rule);border-radius:var(--radius);' +
          'background:var(--panel-2);padding:8px;display:flex;align-items:center;gap:8px;margin-bottom:6px">' +
          '<img src="' + url + '" alt="" style="width:40px;height:40px;object-fit:cover;border-radius:3px">' +
          '<div style="flex:1;min-width:0">' +
          '<div style="font-family:var(--ff-mono);font-size:var(--step--2);color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
          TK.esc(img.name) + "</div>" +
          '<div style="font-family:var(--ff-mono);font-size:var(--step--2);color:var(--ink-faint)">' +
          TK.fmt(img.size, 0) + " bytes · " + img.img.naturalWidth + "×" + img.img.naturalHeight +
          "</div>" +
          '</div>' +
          '<div style="display:flex;gap:4px">' +
          '<button type="button" data-move="' + (i > 0 ? -1 : 0) + '" data-idx="' + i + '" ' +
          'class="btn btn--quiet btn--sm" style="padding:3px 6px">↑</button>' +
          '<button type="button" data-move="' + (i < state.images.length - 1 ? 1 : 0) + '" data-idx="' + i + '" ' +
          'class="btn btn--quiet btn--sm" style="padding:3px 6px">↓</button>' +
          '<button type="button" data-remove="' + i + '" class="btn btn--quiet btn--sm" style="padding:3px 6px">✕</button>' +
          '</div>' +
          '</div>';
      });
      el.list.innerHTML = html;
      el.count.textContent = state.images.length + " image" + (state.images.length === 1 ? "" : "s");
    }

    function buildAndRender() {
      if (state.images.length === 0) {
        renderList();
        el.stats.innerHTML = "";
        el.stat.textContent = "—";
        el.download.disabled = true;
        return;
      }

      /* Convert any image that has not been encoded to JPEG bytes yet, then
         paint the preview list and build the PDF from those same bytes. */
      state.images.forEach(function (item) {
        if (!item.jpegBytes) {
          item.jpegBytes = imageToJpegBytes(item.img, 0.92);
        }
      });
      renderList();
      renderPdf();
    }

    /* Load one batch of images (Files or Promises of Files) and append them
       in selection order, whether some of the files fail to decode or not. */
    function addFiles(items) {
      var list = Array.prototype.slice.call(items);
      if (list.length === 0) return;
      var results = new Array(list.length);
      var loaded = 0;
      function done() {
        loaded++;
        if (loaded < list.length) return;
        results.forEach(function (result) {
          if (result) state.images.push(result);
        });
        buildAndRender();
      }
      list.forEach(function (item, i) {
        Promise.resolve(item).then(function (file) {
          return loadImage(file);
        }).then(function (result) {
          results[i] = result;
          URL.revokeObjectURL(result.url);
          done();
        }, function (e) {
          TK.toast(e && e.message ? e.message : "Could not open an image.");
          done();
        });
      });
    }

    function renderPdf() {
      try {
        var pdfBytes = TPDF.build(
          state.images.map(function (item) {
            return {
              width: item.img.naturalWidth,
              height: item.img.naturalHeight,
              name: item.name,
              jpegBytes: item.jpegBytes
            };
          }),
          {
            pageSize: state.pageSize,
            orientation: state.orientation,
            margin: state.margins
          }
        );
        var totalBytes = pdfBytes.length;
        var pageSizeLabel = state.pageSize === "auto" ? "auto-fit" : state.pageSize.toUpperCase();

        el.stats.innerHTML =
          '<div class="stat"><b>' + state.images.length + '</b><span>pages</span></div>' +
          '<div class="stat"><b>' + pageSizeLabel + '</b><span>page size</span></div>' +
          '<div class="stat"><b>' + state.orientation + '</b><span>orientation</span></div>' +
          '<div class="stat"><b>' + TK.fmt(totalBytes, 0) + '</b><span>bytes</span></div>';

        el.stat.textContent = state.images.length + " page" + (state.images.length === 1 ? "" : "s") + " · " + TK.fmt(totalBytes, 0) + " bytes";
        el.download.disabled = false;

        el.download.onclick = function () {
          var blob = new Blob([pdfBytes], { type: "application/pdf" });
          /* Save directly to disk via File System Access API (Chromium),
             falling back to a regular download. */
          if (TK.chromium.fileSystem) {
            window.showSaveFilePicker({
              suggestedName: "images.pdf",
              types: [{ description: "PDF document", accept: { "application/pdf": [".pdf"] } }]
            }).then(function (handle) {
              return handle.createWritable().then(function (writable) {
                return writable.write(blob).then(function () {
                  return writable.close();
                });
              });
            }).then(function () {
              TK.toast("PDF saved to disk");
            }).catch(function (err) {
              if (err.name !== "AbortError") {
                TK.download("images.pdf", blob, "application/pdf");
                TK.toast("Could not save to disk, downloaded instead");
              }
            });
          } else {
            TK.download("images.pdf", blob, "application/pdf");
          }
        };
      } catch (e) {
        el.stats.innerHTML = "";
        el.stat.textContent = "—";
        el.download.disabled = true;
        el.download.onclick = null;
        TK.toast("PDF build failed: " + e.message);
      }
    }

    /* ------------------------------------------------------------- events */

    el.fileInput.addEventListener("change", function () {
      var files = this.files;
      if (!files || files.length === 0) return;
      addFiles(files);
    });

    /* Open multiple images from disk via File System Access API (Chromium). */
    var openFromDisk = document.createElement("button");
    openFromDisk.type = "button";
    openFromDisk.className = "btn btn--quiet btn--sm";
    openFromDisk.textContent = "open from disk…";
    openFromDisk.title = "Open images directly from disk (Chromium)";
    openFromDisk.addEventListener("click", function () {
      if (!TK.chromium.fileSystem) {
        el.fileInput.click();
        return;
      }
      window.showOpenFilePicker({
        types: [{ description: "Image files", accept: { "image/*": [".png",".jpg",".jpeg",".gif",".webp",".avif",".bmp",".svg",".ico"] } }],
        multiple: true
      }).then(function (handles) {
        if (!handles.length) return;
        addFiles(handles.map(function (handle) { return handle.getFile(); }));
      }).catch(function (err) {
        if (err.name !== "AbortError") TK.toast("Could not open files: " + err.message);
      });
    });
    var fileLabel = el.fileInput.parentNode;
    fileLabel.insertAdjacentElement("afterend", openFromDisk);

    el.list.addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn) return;
      var idx = Number(btn.getAttribute("data-idx"));
      if (btn.hasAttribute("data-remove")) {
        state.images.splice(idx, 1);
        buildAndRender();
        return;
      }
      var move = Number(btn.getAttribute("data-move"));
      if (move) {
        var newIdx = idx + move;
        if (newIdx >= 0 && newIdx < state.images.length) {
          var item = state.images.splice(idx, 1)[0];
          state.images.splice(newIdx, 0, item);
          buildAndRender();
        }
        return;
      }
    });

    el.pageSize.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-size]");
      if (!btn) return;
      state.pageSize = btn.getAttribute("data-size");
      segUpdate(el.pageSize, "data-size", state.pageSize);
      renderPdf();
    });

    el.orientation.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-orient]");
      if (!btn) return;
      state.orientation = btn.getAttribute("data-orient");
      segUpdate(el.orientation, "data-orient", state.orientation);
      renderPdf();
    });

    el.margins.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-margin]");
      if (!btn) return;
      state.margins = btn.getAttribute("data-margin");
      segUpdate(el.margins, "data-margin", state.margins);
      renderPdf();
    });

    el.clear.addEventListener("click", function () {
      state.images = [];
      el.fileInput.value = "";
      renderList();
      el.stats.innerHTML = "";
      el.stat.textContent = "—";
      el.download.disabled = true;
      el.download.onclick = null;
    });

    /* Initialise */
    segUpdate(el.pageSize, "data-size", state.pageSize);
    segUpdate(el.orientation, "data-orient", state.orientation);
    segUpdate(el.margins, "data-margin", state.margins);
    el.download.disabled = true;
    renderList();
  }

  render.about =
    "<p><b>What it does.</b> Combines one or more images into a single PDF " +
    "document, one image per page. Choose page size (A4, Letter or auto-fit " +
    "to the image), orientation (portrait or landscape) and margins (none, " +
    "small, medium or large). Images are reordered with the up/down buttons " +
    "and each becomes its own page.</p>" +
    "<p><b>Formats.</b> PNG, JPEG, WebP, GIF and BMP are accepted. Each image " +
    "is embedded as a JPEG stream inside the PDF.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Nothing is uploaded " +
    "or stored.</p>";

  TK.mount("image-pdf", render);
})();
