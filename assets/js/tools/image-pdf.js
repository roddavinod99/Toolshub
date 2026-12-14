/* ==========================================================================
   DevstackIO Tools — Image to PDF
   Combine multiple images into one PDF. Choose page size (A4 / Letter /
   auto-fit), orientation (portrait / landscape) and margins. Everything runs
   in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var PAGE_SIZES = {
    a4: { w: 595.28, h: 841.89 },   /* A4 in points (1/72 inch) */
    letter: { w: 612, h: 792 },     /* US Letter in points */
    auto: { w: 0, h: 0 }            /* fit to image */
  };

  var MARGINS = {
    none: 0,
    small: 36,   /* 0.5 inch */
    medium: 72,  /* 1 inch */
    large: 108   /* 1.5 inch */
  };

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

  /* ------------------------------------------------------------- pdf */

  function escapePdfString(s) {
    return "(" + String(s).replace(/[\\\n\r\t()]/g, function (c) {
      return "\\" + { "\\": "\\", "\n": "n", "\r": "r", "\t": "t", "(": "(", ")": ")" }[c];
    }) + ")";
  }

  function buildPdf(images, pageSizeKey, orientation, marginKey) {
    /* images: [{ img, name, jpegBytes }] */
    var pageSize = PAGE_SIZES[pageSizeKey];
    var margin = MARGINS[marginKey];
    var portrait = orientation === "portrait";

    var objects = [];
    var xrefOffsets = [];

    function addObject(content) {
      var objNum = objects.length + 1;
      var header = objNum + " 0 obj\n";
      var tail = "\nendobj\n";
      var full = header + content + tail;
      objects.push(full);
      return objNum;
    }

    function streamObject(dict, data) {
      var objNum = addObject(dict + "\nstream\n" +
        new TextDecoder("latin1").decode(data) + "\nendstream\nendobj");
      return objNum;
    }

    /* Build image XObject objects. */
    var imageObjs = [];
    images.forEach(function (img) {
      var jpeg = img.jpegBytes;
      var dict =
        "/Type /XObject\n" +
        "/Subtype /Image\n" +
        "/Width " + img.img.naturalWidth + "\n" +
        "/Height " + img.img.naturalHeight + "\n" +
        "/ColorSpace /DeviceRGB\n" +
        "/BitsPerComponent 8\n" +
        "/Filter /DCTDecode\n" +
        "/Length " + jpeg.length;
      var objNum = streamObject(dict, jpeg);
      imageObjs.push(objNum);
    });

    /* Build page objects. */
    var pageObjs = [];
    images.forEach(function (_, i) {
      var imgW = images[i].img.naturalWidth;
      var imgH = images[i].img.naturalHeight;

      var pw, ph;
      if (pageSizeKey === "auto") {
        pw = imgW;
        ph = imgH;
      } else {
        pw = pageSize.w;
        ph = pageSize.h;
        if (!portrait) { var t = pw; pw = ph; ph = t; }
      }

      /* Scale image to fit within margins. */
      var usableW = pw - 2 * margin;
      var usableH = ph - 2 * margin;
      var scale = Math.min(usableW / imgW, usableH / imgH, 1);
      var dispW = imgW * scale;
      var dispH = imgH * scale;
      var dx = margin + (usableW - dispW) / 2;
      var dy = ph - margin - dispH; /* PDF y is from bottom */

      var content =
        "BT\n" +
        "/F1 12 Tf\n" +
        "1 0 0 1 " + dx + " " + dy + " Tm\n" +
        "[" + escapePdfString(images[i].name) + "] TJ\n" +
        "ET\n" +
        "q " + dispW + " 0 0 " + dispH + " " + dx + " " + dy + " cm " +
        "/Im" + (i + 1) + " Do Q\n";

      var contentObjNum = streamObject(content, toBytes(content));
      var pageDict =
        "/Type /Page\n" +
        "/Parent " + (images.length + 1) + " 0 R\n" +
        "/MediaBox [0 0 " + pw + " " + ph + "]\n" +
        "/Contents " + contentObjNum + " 0 R\n" +
        "/Resources << /ProcSet [/PDF /Text /ImageB /ImageC /ImageI] " +
        "/XObject << /Im" + (i + 1) + " " + imageObjs[i] + " 0 R >> " +
        "/Font << /F1 " + (images.length * 2 + 3) + " 0 R >> >>";
      var pageObjNum = addObject(pageDict);
      pageObjs.push(pageObjNum);
    });

    /* Pages object (page tree). */
    var kids = pageObjs.map(function (p) { return p + " 0 R"; }).join(" ");
    var pagesDict =
      "/Type /Pages\n" +
      "/Kids [" + kids + "]\n" +
      "/Count " + pageObjs.length + "\n" +
      "/Resources << /ProcSet [/PDF /Text /ImageB /ImageC /ImageI] " +
      "/XObject << " +
      imageObjs.map(function (o, i) { return "/Im" + (i + 1) + " " + o + " 0 R"; }).join(" ") +
      " >> >>";
    var pagesObjNum = addObject(pagesDict);

    /* Font object (simple placeholder). */
    var fontDict =
      "/Type /Font\n" +
      "/Subtype /Type1\n" +
      "/BaseFont /Helvetica";
    var fontObjNum = addObject(fontDict);

    /* Catalog object. */
    var catalogDict =
      "/Type /Catalog\n" +
      "/Pages " + pagesObjNum + " 0 R";
    var catalogObjNum = addObject(catalogDict);

    /* Assemble PDF. */
    var pdf = "%PDF-1.4\n";
    xrefOffsets.push(0);
    var xrefTable = "xref\n0 " + (objects.length + 1) + "\n";
    xrefTable += "0000000000 65535 f \n";

    var pos = pdf.length;
    objects.forEach(function (obj, i) {
      var padded = ("0000000000" + pos).slice(-10) + " 00000 n \n";
      xrefTable += padded;
      pdf += obj;
      pos += obj.length;
    });

    var xrefStart = pdf.length;
    pdf += xrefTable;
    pdf += "trailer\n";
    pdf += "<< /Size " + (objects.length + 1) + "\n";
    pdf += "/Root " + catalogObjNum + " 0 R\n";
    pdf += ">>\n";
    pdf += "startxref\n";
    pdf += xrefStart + "\n";
    pdf += "%%EOF\n";

    return toBytes(pdf);
  }

  function toBytes(str) {
    var bytes = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i);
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

    function renderList() {
      var html = "";
      state.images.forEach(function (img, i) {
        var url = URL.createObjectURL(new Blob([img.jpegBytes], { type: "image/jpeg" }));
        html +=
          '<div style="border:1px solid var(--rule);border-radius:var(--radius);' +
          'background:var(--panel-2);padding:8px;display:flex;align-items:center;gap:8px;margin-bottom:6px">' +
          '<img src="' + url + '" style="width:40px;height:40px;object-fit:cover;border-radius:3px">' +
          '<div style="flex:1;min-width:0">' +
          '<div style="font-family:var(--ff-mono);font-size:var(--step--2);color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
          img.name + "</div>" +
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
        URL.revokeObjectURL(url);
      });
      el.list.innerHTML = html;
      el.count.textContent = state.images.length + " image" + (state.images.length === 1 ? "" : "s");
    }

    function buildAndRender() {
      if (state.images.length === 0) {
        el.stats.innerHTML = "";
        el.stat.textContent = "—";
        el.download.disabled = true;
        return;
      }

      /* Convert images to JPEG bytes. */
      var pending = state.images.length;
      var done = 0;
      var hasError = false;
      state.images.forEach(function (img, i) {
        var bytes = imageToJpegBytes(img.img, 0.92);
        state.images[i].jpegBytes = bytes;
        done++;
        if (done === pending && !hasError) {
          renderPdf();
        }
      });
    }

    function renderPdf() {
      try {
        var pdfBytes = buildPdf(state.images, state.pageSize, state.orientation, state.margins);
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
        TK.toast("PDF build failed: " + e.message);
      }
    }

    /* ------------------------------------------------------------- events */

    el.fileInput.addEventListener("change", function () {
      var files = this.files;
      if (!files || files.length === 0) return;
      var pending = files.length;
      var loaded = 0;
      var hasError = false;
      for (var i = 0; i < files.length; i++) {
        (function (file) {
          loadImage(file).then(function (result) {
            state.images.push(result);
            loaded++;
            if (loaded === pending && !hasError) {
              renderList();
              buildAndRender();
            }
            URL.revokeObjectURL(result.url);
          }, function (e) {
            hasError = true;
            loaded++;
            TK.toast(e.message);
            if (loaded === pending) {
              renderList();
              buildAndRender();
            }
          });
        })(files[i]);
      }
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
        var pending = handles.length;
        var loaded = 0;
        var hasError = false;
        handles.forEach(function (handle) {
          handle.getFile().then(function (file) {
            loadImage(file).then(function (result) {
              state.images.push(result);
              loaded++;
              if (loaded === pending && !hasError) {
                renderList();
                buildAndRender();
              }
              URL.revokeObjectURL(result.url);
            }, function (e) {
              hasError = true;
              loaded++;
              TK.toast(e.message);
              if (loaded === pending) {
                renderList();
                buildAndRender();
              }
            });
          });
        });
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
        renderList();
        buildAndRender();
        return;
      }
      var move = Number(btn.getAttribute("data-move"));
      if (move) {
        var newIdx = idx + move;
        if (newIdx >= 0 && newIdx < state.images.length) {
          var item = state.images.splice(idx, 1)[0];
          state.images.splice(newIdx, 0, item);
          renderList();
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
      buildAndRender();
    });

    el.orientation.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-orient]");
      if (!btn) return;
      state.orientation = btn.getAttribute("data-orient");
      segUpdate(el.orientation, "data-orient", state.orientation);
      buildAndRender();
    });

    el.margins.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-margin]");
      if (!btn) return;
      state.margins = btn.getAttribute("data-margin");
      segUpdate(el.margins, "data-margin", state.margins);
      buildAndRender();
    });

    el.clear.addEventListener("click", function () {
      state.images = [];
      el.fileInput.value = "";
      renderList();
      el.stats.innerHTML = "";
      el.stat.textContent = "—";
      el.download.disabled = true;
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
