/* ==========================================================================
   DevstackIO Tools — PDF to Images
   Extract embedded images from a PDF file. Each image inside the PDF is
   saved as a separate PNG. Everything runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- load */

  function loadFileAsBytes(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onerror = function () {
        reject(fr.error || new Error("Could not read that file."));
      };
      fr.onload = function () {
        resolve(new Uint8Array(fr.result));
      };
      fr.readAsArrayBuffer(file);
    });
  }

  function bytesToString(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return s;
  }

  function stringToBytes(s) {
    var bytes = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
    return bytes;
  }

  /* Find all indirect objects in the PDF. */
  function findObjects(pdfStr) {
    var objs = {};
    var re = /(\d+)\s+(\d+)\s+obj([\s\S]*?)endobj/g;
    var m;
    while ((m = re.exec(pdfStr)) !== null) {
      var gen = Number(m[2]);
      if (gen !== 0) continue;
      var num = Number(m[1]);
      objs[num] = m[3];
    }
    return objs;
  }

  function resolveRef(ref, objs) {
    var m = /^(\d+)\s+0\s*R$/.exec(String(ref).trim());
    if (!m) return null;
    return objs[Number(m[1])] || null;
  }

  function dictGet(dictStr, key) {
    var re = new RegExp("/" + key + "\\s+([^\n\r\s/<>\[\]{}%]+)", "i");
    var m = re.exec(dictStr);
    return m ? m[1] : null;
  }

  /* Decompress FlateDecode using CompressionStream. */
  async function decompress(dataBytes) {
    var str = bytesToString(dataBytes);
    try {
      var cs = new CompressionStream("deflate-raw");
      var writer = cs.writable.getWriter();
      writer.write(stringToBytes(str));
      writer.close();
      var result = await new Response(cs.readable).arrayBuffer();
      return new Uint8Array(result);
    } catch (e) {
      return null;
    }
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="pdfimg-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="pdfimg-file"><span>pdf file</span>' +
      '<b id="pdfimg-info">—</b></label>' +
      '<input type="file" id="pdfimg-file" accept="application/pdf,.pdf">' +
      '<p class="hint">Pick a PDF file. Embedded images are extracted in this ' +
      "tab; nothing is uploaded.</p>" +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>options</span></div>' +
      '<div class="chk" style="margin:0"><label for="pdfimg-all"><input type="checkbox" id="pdfimg-all" checked> extract all images</label></div>' +
      '<div class="chk" style="margin:0"><label for="pdfimg-pages"><input type="checkbox" id="pdfimg-pages"> group by page</label></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Images</b><span id="pdfimg-stat" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="pdfimg-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;max-height:420px;overflow-y:auto"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="pdfimg-download-zip">download all (zip)</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      fileInput: root.querySelector("#pdfimg-file"),
      info: root.querySelector("#pdfimg-info"),
      clear: root.querySelector("#pdfimg-clear"),
      extractAll: root.querySelector("#pdfimg-all"),
      groupByPages: root.querySelector("#pdfimg-pages"),
      grid: root.querySelector("#pdfimg-grid"),
      stat: root.querySelector("#pdfimg-stat"),
      downloadZip: root.querySelector("#pdfimg-download-zip")
    };

    /* ------------------------------------------------------------- state */

    var state = {
      fileName: null,
      fileSize: 0,
      images: [], /* [{ name, bytes, mime, page }] */
      pageCount: 0
    };

    /* ------------------------------------------------------------- main */

    async function processPdf(bytes, fileName, fileSize) {
      state.fileName = fileName;
      state.fileSize = fileSize;
      el.info.textContent = fileName + " · " + TK.fmt(fileSize, 0) + " bytes";

      var pdfStr = bytesToString(bytes);
      var objs = findObjects(pdfStr);

      /* Find XObject images in the resources dictionaries. */
      var imageRefs = [];
      var objNums = Object.keys(objs).map(Number);
      objNums.forEach(function (num) {
        var body = objs[num];
        if (!body) return;
        var type = dictGet(body, "Type");
        var subtype = dictGet(body, "Subtype");
        if (type === "/XObject" && subtype === "/Image") {
          imageRefs.push(num);
        }
      });

      state.images = [];
      var extracted = 0;
      var total = imageRefs.length;

      for (var i = 0; i < imageRefs.length; i++) {
        var objNum = imageRefs[i];
        var body = objs[objNum];
        if (!body) continue;

        var width = dictGetNumber(body, "Width") || 0;
        var height = dictGetNumber(body, "Height") || 0;
        var filter = dictGet(body, "Filter") || "";
        var colorSpace = dictGet(body, "ColorSpace") || "";
        var bitsPerComponent = dictGetNumber(body, "BitsPerComponent") || 8;

        /* Find the stream data. */
        var streamMatch = /stream\r?\n([\s\S]*?)\r?\nendstream/.exec(body);
        if (!streamMatch) continue;
        var streamData = streamMatch[1];
        var streamBytes = stringToBytes(streamData);

        var decoded;
        if (/FlateDecode/.test(filter)) {
          var decBytes = await decompress(streamBytes);
          if (!decBytes) continue;
          decoded = decBytes;
        } else if (/DCTDecode/.test(filter) || /JPXDecode/.test(filter)) {
          /* JPEG or JPEG2000 - keep as-is */
          decoded = streamBytes;
        } else {
          /* Raw or unknown - try as-is */
          decoded = streamBytes;
        }

        /* Determine MIME type and create a downloadable blob. */
        var mime = "image/png";
        var outBytes = decoded;
        var ext = "png";

        if (/DCTDecode/.test(filter)) {
          mime = "image/jpeg";
          ext = "jpg";
        }

        /* For raw uncompressed images, create a canvas and draw pixel data. */
        if (!/DCTDecode|JPXDecode|FlateDecode/.test(filter) && width > 0 && height > 0) {
          var canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          var ctx = canvas.getContext("2d");
          var imgData = ctx.createImageData(width, height);
          var data = imgData.data;
          var idx = 0;
          var components = colorSpace.indexOf("/DeviceRGB") >= 0 ? 3 :
            colorSpace.indexOf("/DeviceCMYK") >= 0 ? 4 : 1;
          for (var y = 0; y < height; y++) {
            for (var x = 0; x < width; x++) {
              var pos = (y * width + x) * 4;
              if (components >= 3 && idx + 2 < streamBytes.length) {
                data[pos] = streamBytes[idx];
                data[pos + 1] = streamBytes[idx + 1];
                data[pos + 2] = streamBytes[idx + 2];
                data[pos + 3] = 255;
                idx += components;
              } else if (components === 1 && idx < streamBytes.length) {
                var v = streamBytes[idx];
                data[pos] = v;
                data[pos + 1] = v;
                data[pos + 2] = v;
                data[pos + 3] = 255;
                idx++;
              } else {
                data[pos] = 0;
                data[pos + 1] = 0;
                data[pos + 2] = 0;
                data[pos + 3] = 255;
              }
            }
          }
          ctx.putImageData(imgData, 0, 0);
          var pngUrl = canvas.toDataURL("image/png");
          var prefix = "data:image/png;base64,";
          var b64 = pngUrl.slice(prefix.length);
          var bin = atob(b64);
          outBytes = new Uint8Array(bin.length);
          for (var b = 0; b < bin.length; b++) outBytes[b] = bin.charCodeAt(b);
          mime = "image/png";
          ext = "png";
        }

        var name = "image-" + (extracted + 1) + "." + ext;
        state.images.push({
          name: name,
          bytes: outBytes,
          mime: mime,
          width: width,
          height: height
        });
        extracted++;
      }

      state.pageCount = extracted; /* number of images found */
      renderGrid();
      el.stat.textContent = extracted + " image" + (extracted === 1 ? "" : "s") + " extracted";
      el.downloadZip.disabled = extracted === 0;
    }

    function renderGrid() {
      var html = "";
      state.images.forEach(function (img, i) {
        var url = URL.createObjectURL(new Blob([img.bytes], { type: img.mime }));
        html +=
          '<div style="border:1px solid var(--rule);border-radius:var(--radius);' +
          'background:var(--panel-2);padding:8px;display:flex;flex-direction:column;align-items:center">' +
          '<img src="' + url + '" style="max-width:100px;max-height:100px;object-fit:contain;border-radius:3px">' +
          '<div style="margin-top:6px;font-family:var(--ff-mono);font-size:var(--step--2);color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
          img.name + "</div>" +
          '<div style="margin-top:2px;font-family:var(--ff-mono);font-size:var(--step--2);color:var(--ink-faint)">' +
          img.width + "×" + img.height + " · " + TK.fmt(img.bytes.length, 0) + " bytes" +
          "</div>" +
          '<div style="margin-top:6px">' +
          '<a href="' + url + '" download="' + img.name + '" class="btn btn--quiet btn--sm" style="padding:4px 8px">download</a>' +
          '</div>' +
          '</div>';
        URL.revokeObjectURL(url);
      });
      el.grid.innerHTML = html;
    }

    /* ------------------------------------------------------------- events */

    el.fileInput.addEventListener("change", function () {
      var file = this.files && this.files[0];
      if (!file) return;
      loadFileAsBytes(file).then(function (bytes) {
        processPdf(bytes, file.name, file.size);
      }, function (e) {
        TK.toast(e.message);
      });
    });

    el.clear.addEventListener("click", function () {
      state.fileName = null;
      state.fileSize = 0;
      state.images = [];
      state.pageCount = 0;
      el.fileInput.value = "";
      el.info.textContent = "—";
      el.grid.innerHTML = "";
      el.stat.textContent = "—";
      el.downloadZip.disabled = true;
    });

    el.downloadZip.addEventListener("click", function () {
      if (state.images.length === 0) return TK.toast("Nothing to download yet");
      /* Individual downloads since JSZip is not vendored. */
      state.images.forEach(function (img, i) {
        setTimeout(function () {
          var blob = new Blob([img.bytes], { type: img.mime });
          var url = URL.createObjectURL(blob);
          var link = document.createElement("a");
          link.href = url;
          link.download = img.name;
          document.body.appendChild(link);
          link.click();
          setTimeout(function () {
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
          }, 400);
        }, i * 200);
      });
    });

    /* Initialise */
    el.downloadZip.disabled = true;
  }

  render.about =
    "<p><b>What it does.</b> Extracts embedded images from a PDF file. It " +
    "parses the PDF structure, finds XObject images (subtype /Image), " +
    "decompresses FlateDecode streams and saves each image as a separate PNG " +
    "or JPEG file.</p>" +
    "<p><b>What it finds.</b> JPEG (DCTDecode) and raw uncompressed images " +
    "are supported. JPEG2000 (JPXDecode) images are passed through. Images " +
    "using other filters may not be extracted.</p>" +
    "<p><b>Output.</b> Each image is shown with its dimensions and byte size. " +
    "Click download under each image, or use the bulk download to save all " +
    "images one after another.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Nothing is uploaded " +
    "or stored.</p>";

  TK.mount("pdf-images", render);
})();
