/* ==========================================================================
   Devstackio Tools — PNG to ICO
   Convert a PNG image into a multi-resolution Windows icon (.ico) containing
   16, 32, 48, 64, 128 and 256 pixel frames. Encodes the ICO container
   directly in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var SIZES = [16, 32, 48, 64, 128, 256];

  /* ---------------------------------------------------------------- load */

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        resolve({ img: img, url: url });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("That file is not an image this browser can decode."));
      };
      img.src = url;
    });
  }

  function canvasToPngBytes(canvas) {
    var dataUrl = canvas.toDataURL("image/png");
    var prefix = "data:image/png;base64,";
    var b64 = dataUrl.slice(prefix.length);
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  /* -------------------------------------------------------------- ico */

  /* Build an ICO container with PNG-encoded frames for each size. */
  function buildIco(frames) {
    /* frames: [{ size, bytes }] */
    var count = frames.length;
    var headerSize = 6;
    var entrySize = 16;
    var dirSize = headerSize + count * entrySize;

    var offsets = [];
    var cursor = dirSize;
    for (var i = 0; i < count; i++) {
      offsets.push(cursor);
      cursor += frames[i].bytes.length;
    }

    var total = cursor;
    var out = new Uint8Array(total);
    var dv = new DataView(out.buffer);

    /* ICONDIR header */
    dv.setUint16(0, 0, true);            /* reserved */
    dv.setUint16(2, 1, true);            /* type: 1 = icon */
    dv.setUint16(4, count, true);        /* image count */

    var off = headerSize;
    for (var i = 0; i < count; i++) {
      var size = frames[i].size;
      var w = size >= 256 ? 0 : size;    /* 0 means 256 in ICO */
      var h = size >= 256 ? 0 : size;
      dv.setUint8(off, w);               /* width */
      dv.setUint8(off + 1, h);           /* height */
      dv.setUint8(off + 2, 0);           /* color count */
      dv.setUint8(off + 3, 0);           /* reserved */
      dv.setUint16(off + 4, 1, true);    /* planes */
      dv.setUint16(off + 6, 32, true);   /* bit count */
      dv.setUint32(off + 8, frames[i].bytes.length, true); /* bytes in res */
      dv.setUint32(off + 12, offsets[i], true);            /* image offset */
      off += entrySize;
    }

    /* Copy each frame's PNG bytes after the directory. */
    for (var i = 0; i < count; i++) {
      out.set(frames[i].bytes, offsets[i]);
    }
    return out;
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ico-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ico-file"><span>png file</span>' +
      '<b id="ico-info">—</b></label>' +
      '<input type="file" id="ico-file" accept="image/png,.png">' +
      '<p class="hint">Pick a PNG file. It is converted to a multi-size ICO ' +
      "in this tab; nothing is uploaded.</p>" +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>sizes</span></div>' +
      '<div class="chips" id="ico-sizes" style="display:flex;flex-wrap:wrap;gap:6px"></div>' +
      '<p class="hint">Six sizes are embedded: 16, 32, 48, 64, 128 and 256 px.</p>' +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>preview</span></div>' +
      '<div id="ico-preview-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b></div>' +
      '<div class="pane-b">' +
      '<div id="ico-stats" class="statgrid" style="margin-top:10px"></div>' +
      '<div class="note" id="ico-hint" style="margin-top:10px">For a website favicon, 16, 32 and 48 px are used. For Windows apps, shortcuts and folders, 16 through 256 px.</div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="ico-download">download favicon.ico</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ico-copy-html">copy favicon html</button>' +
      '</div>' +
      '<div class="callout" id="ico-html" style="margin-top:12px;display:none"></div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      fileInput: root.querySelector("#ico-file"),
      info: root.querySelector("#ico-info"),
      clear: root.querySelector("#ico-clear"),
      sizes: root.querySelector("#ico-sizes"),
      previewGrid: root.querySelector("#ico-preview-grid"),
      stats: root.querySelector("#ico-stats"),
      download: root.querySelector("#ico-download"),
      copyHtml: root.querySelector("#ico-copy-html"),
      html: root.querySelector("#ico-html")
    };

    /* ------------------------------------------------------------- state */

    var state = {
      img: null,
      fileName: null,
      fileSize: 0,
      icoBytes: null
    };

    function baseName(name) {
      var n = String(name || "image");
      var dot = n.lastIndexOf(".");
      if (dot > 0) n = n.slice(0, dot);
      return n.replace(/[^A-Za-z0-9._-]+/g, "-") || "image";
    }

    function sizeChips() {
      var html = "";
      SIZES.forEach(function (s) {
        html += '<span class="chip" style="padding:4px 8px;border:1px solid var(--rule);border-radius:var(--radius);background:var(--panel-2);font-family:var(--ff-mono);font-size:var(--step--2);color:var(--ink-dim)">' +
          s + "×" + s + "</span>";
      });
      el.sizes.innerHTML = html;
    }

    function renderPreviews(frames) {
      var html = "";
      frames.forEach(function (f) {
        var url = URL.createObjectURL(new Blob([f.bytes], { type: "image/png" }));
        html +=
          '<div style="border:1px solid var(--rule);border-radius:var(--radius);background:var(--panel);padding:6px;display:flex;flex-direction:column;align-items:center">' +
          '<img src="' + url + '" style="width:' + f.size + 'px;height:' + f.size + 'px;image-rendering:pixelated">' +
          '<div style="margin-top:4px;font-family:var(--ff-mono);font-size:var(--step--2);color:var(--ink-faint)">' +
          f.size + "×" + f.size + "</div>" +
          '</div>';
      });
      el.previewGrid.innerHTML = html;
    }

    function buildAndRender() {
      if (!state.img) return;

      var frames = [];
      SIZES.forEach(function (target) {
        var canvas = document.createElement("canvas");
        canvas.width = target;
        canvas.height = target;
        var ctx = canvas.getContext("2d");

        /* Draw the source image, centred with transparent background. */
        var scale = Math.min(target / state.img.naturalWidth, target / state.img.naturalHeight);
        var drawW = state.img.naturalWidth * scale;
        var drawH = state.img.naturalHeight * scale;
        var dx = (target - drawW) / 2;
        var dy = (target - drawH) / 2;
        ctx.drawImage(state.img, dx, dy, drawW, drawH);

        var bytes = canvasToPngBytes(canvas);
        frames.push({ size: target, bytes: bytes });
      });

      state.icoBytes = buildIco(frames);

      var totalBytes = state.icoBytes.length;
      el.stats.innerHTML =
        '<div class="stat"><b>' + SIZES.join(", ") + '</b><span>sizes (px)</span></div>' +
        '<div class="stat"><b>' + SIZES.length + '</b><span>frames</span></div>' +
        '<div class="stat"><b>' + TK.fmt(totalBytes, 0) + '</b><span>bytes</span></div>' +
        '<div class="stat"><b>' + state.fileName + '</b><span>source</span></div>';

      renderPreviews(frames);
      el.download.disabled = false;
      el.copyHtml.disabled = false;

      var bn = baseName(state.fileName);
      var html =
        '<link rel="icon" type="image/x-icon" href="/' + bn + '.ico">' + "\n" +
        '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">' + "\n" +
        '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">' + "\n" +
        '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">';
      el.html.textContent = html;
    }

    /* ------------------------------------------------------------- events */

    el.fileInput.addEventListener("change", function () {
      var file = this.files && this.files[0];
      if (!file) return;
      loadImage(file).then(function (result) {
        state.img = result.img;
        state.fileName = file.name;
        state.fileSize = file.size;
        el.info.textContent = file.name + " · " + TK.fmt(file.size, 0) + " bytes";
        sizeChips();
        buildAndRender();
        URL.revokeObjectURL(result.url);
      }, function (e) {
        TK.toast(e.message);
      });
    });

    el.clear.addEventListener("click", function () {
      state.img = null;
      state.fileName = null;
      state.fileSize = 0;
      state.icoBytes = null;
      el.fileInput.value = "";
      el.info.textContent = "—";
      el.stats.innerHTML = "";
      el.previewGrid.innerHTML = "";
      el.download.disabled = true;
      el.copyHtml.disabled = true;
      el.html.style.display = "none";
      el.html.textContent = "";
    });

    el.download.addEventListener("click", function () {
      if (!state.icoBytes) return TK.toast("Nothing to download yet");
      var blob = new Blob([state.icoBytes], { type: "image/x-icon" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = baseName(state.fileName) + ".ico";
      document.body.appendChild(link);
      link.click();
      setTimeout(function () {
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }, 400);
    });

    el.copyHtml.addEventListener("click", function () {
      if (!el.html.textContent) return TK.toast("Generate the ICO first");
      TK.copyFrom(this, el.html.textContent);
      el.html.style.display = "block";
    });

    /* Initialise */
    sizeChips();
    el.download.disabled = true;
    el.copyHtml.disabled = true;
  }

  render.about =
    "<p><b>What it does.</b> Converts a PNG image into a multi-resolution " +
    "Windows icon (.ico) file containing six frames: 16, 32, 48, 64, 128 and " +
    "256 pixels. The source image is drawn centred in each frame with a " +
    "transparent background, preserving any alpha in the PNG.</p>" +
    "<p><b>ICO container.</b> Each frame is stored as a PNG inside the ICO " +
    "container, which is the format Windows Vista and later expect. The 256 " +
    "px frame is the largest size an ICO can hold.</p>" +
    "<p><b>Favicon HTML.</b> The copy button gives you the &lt;link&gt; tags " +
    "to paste into your page &lt;head&gt;, including the classic 16×16 and " +
    "32×32 PNG fallbacks plus an Apple touch icon placeholder.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Nothing is uploaded " +
    "or stored.</p>";

  TK.mount("png-ico", render);
})();
