/* ==========================================================================
   DevstackIO Tools — SVG to PNG
   Rasterize an SVG file to PNG at any scale, with optional background colour
   and custom dimensions. Runs entirely in this tab using the browser's canvas.
   Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- load */

  function loadSvgText(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onerror = function () {
        reject(fr.error || new Error("Could not read that file."));
      };
      fr.onload = function () {
        resolve(String(fr.result));
      };
      fr.readAsText(file);
    });
  }

  /* Parse a width/height attribute like "100", "100px", "100%" to a number. */
  function parseSizeAttr(value) {
    if (value == null || value === "") return 0;
    var m = /^\s*(\d+(?:\.\d+)?)\s*(px)?\s*$/i.exec(String(value));
    if (!m) return 0;
    return Number(m[1]);
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="svgp-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="svgp-file"><span>svg file</span>' +
      '<b id="svgp-info">—</b></label>' +
      '<input type="file" id="svgp-file" accept="image/svg+xml,.svg">' +
      '<p class="hint">Pick an SVG file. It is rasterized in this tab; nothing ' +
      "is uploaded.</p>" +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>scale</span></div>' +
      '<div class="seg" id="svgp-scale">' +
      '<button type="button" data-scale="1" aria-pressed="true">1×</button>' +
      '<button type="button" data-scale="2">2×</button>' +
      '<button type="button" data-scale="3">3×</button>' +
      '<button type="button" data-scale="4">4×</button>' +
      '<button type="button" data-scale="5">5×</button>' +
      '</div>' +
      '<p class="hint">Multiply the SVG viewBox size by this factor.</p>' +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>size</span></div>' +
      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" style="margin:0" for="svgp-width"><span>width</span></label>' +
      '<input class="inp--sm" id="svgp-width" type="number" min="1" step="1" ' +
      'placeholder="px">' +
      '</div>' +
      '<div class="field">' +
      '<label class="lbl" style="margin:0" for="svgp-height"><span>height</span></label>' +
      '<input class="inp--sm" id="svgp-height" type="number" min="1" step="1" ' +
      'placeholder="px">' +
      '</div>' +
      '</div>' +
      '<div class="chk" style="margin-top:8px">' +
      '<label><input type="checkbox" id="svgp-lock" checked> lock aspect ratio</label>' +
      '</div>' +
      '<p class="hint">Leave blank to use the SVG viewBox (scaled).</p>' +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<label class="lbl" for="svgp-bg"><span>background</span></label>' +
      '<input class="inp" id="svgp-bg" type="color" value="#ffffff">' +
      '<label class="chk" style="margin-left:10px"><input type="checkbox" ' +
      'id="svgp-transparent"> transparent background</label>' +
      '<p class="hint">Transparent is the default for PNG.</p>' +
      "</div>" +
      '</div>' +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b><span id="svgp-mode" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="svgp-preview" style="border:1px solid var(--rule);' +
      'border-radius:var(--radius);background:var(--panel);' +
      'max-width:100%;max-height:420px;overflow:auto;display:flex;' +
      'align-items:center;justify-content:center;margin-bottom:12px">' +
      '<div class="hint">Preview appears here</div>' +
      '</div>' +
      '<div id="svgp-stats" class="statgrid" style="margin-top:10px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="svgp-download">download png</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      fileInput: root.querySelector("#svgp-file"),
      info: root.querySelector("#svgp-info"),
      clear: root.querySelector("#svgp-clear"),
      scale: root.querySelector("#svgp-scale"),
      width: root.querySelector("#svgp-width"),
      height: root.querySelector("#svgp-height"),
      lock: root.querySelector("#svgp-lock"),
      bg: root.querySelector("#svgp-bg"),
      transparent: root.querySelector("#svgp-transparent"),
      preview: root.querySelector("#svgp-preview"),
      stats: root.querySelector("#svgp-stats"),
      mode: root.querySelector("#svgp-mode"),
      download: root.querySelector("#svgp-download")
    };

    /* ------------------------------------------------------------- state */

    var state = {
      svgText: null,
      fileName: null,
      fileSize: 0,
      viewBox: null,   /* {w, h} from viewBox or width/height attrs */
      img: null,       /* Image object once the SVG is loaded */
      scale: 1,
      width: 0,
      height: 0,
      lock: true,
      transparent: true,
      bgColor: "#ffffff"
    };

    /* Parse viewBox or width/height from the SVG root element. */
    function parseViewBox(svgText) {
      var m;
      m = /<svg[^>]*viewBox\s*=\s*["']([^"']*)["']/i.exec(svgText);
      if (m) {
        var parts = m[1].split(/\s+/).map(function (v) { return Number(v); });
        if (parts.length === 4 && isFinite(parts[2]) && isFinite(parts[3])) {
          return { w: parts[2], h: parts[3] };
        }
      }
      var w = parseSizeAttr(/<svg[^>]*width\s*=\s*["']([^"']*)["']/i.exec(svgText) ?
        RegExp.$1 : null);
      var h = parseSizeAttr(/<svg[^>]*height\s*=\s*["']([^"']*)["']/i.exec(svgText) ?
        RegExp.$1 : null);
      if (w > 0 && h > 0) return { w: w, h: h };
      return null;
    }

    function targetSize() {
      var s = state.scale;
      var tw = state.viewBox ? state.viewBox.w * s : 0;
      var th = state.viewBox ? state.viewBox.h * s : 0;
      if (state.width > 0) tw = state.width;
      if (state.height > 0) th = state.height;
      if (state.lock && state.viewBox && state.width > 0 && state.height === 0) {
        th = Math.round(tw * (state.viewBox.h / state.viewBox.w));
      }
      if (state.lock && state.viewBox && state.height > 0 && state.width === 0) {
        tw = Math.round(th * (state.viewBox.w / state.viewBox.h));
      }
      return { w: Math.max(1, Math.floor(tw || 1)), h: Math.max(1, Math.floor(th || 1)) };
    }

    function syncInputs() {
      el.width.value = state.width || "";
      el.height.value = state.height || "";
      el.lock.checked = state.lock;
      el.transparent.checked = state.transparent;
      el.bg.disabled = state.transparent;
      el.bg.value = state.bgColor;
      var btns = TK.$$("button", el.scale);
      btns.forEach(function (b) {
        var on = Number(b.getAttribute("data-scale")) === state.scale;
        b.setAttribute("aria-pressed", on ? "true" : "false");
        b.style.background = on ? "var(--signal-soft)" : "transparent";
        b.style.color = on ? "var(--signal-text)" : "var(--ink-dim)";
        b.style.borderColor = on ? "var(--signal-line)" : "var(--rule)";
      });
    }

    function renderImage() {
      if (!state.img) return;
      var size = targetSize();
      var canvas = document.createElement("canvas");
      canvas.width = size.w;
      canvas.height = size.h;
      var ctx = canvas.getContext("2d");

      /* Background: transparent or solid colour. */
      if (!state.transparent) {
        ctx.fillStyle = state.bgColor;
        ctx.fillRect(0, 0, size.w, size.h);
      }

      /* Draw the SVG image, scaled to fill the canvas. */
      ctx.drawImage(state.img, 0, 0, size.w, size.h);

      var preview = el.preview;
      preview.innerHTML = "";
      preview.appendChild(canvas);

      var blobUrl = canvas.toDataURL("image/png");

      el.mode.textContent = size.w + "×" + size.h + " px";
      el.stats.innerHTML =
        '<div class="stat"><b>' + size.w + '</b><span>width</span></div>' +
        '<div class="stat"><b>' + size.h + '</b><span>height</span></div>' +
        '<div class="stat"><b>' + state.scale + '×</b><span>scale</span></div>' +
        '<div class="stat"><b>' + TK.esc(state.fileName || "image") + '</b><span>source</span></div>';

      el.download.disabled = false;
      el.download.onclick = function () {
        var link = document.createElement("a");
        link.href = blobUrl;
        link.download = (state.fileName || "image").replace(/\.svg$/i, "") + ".png";
        document.body.appendChild(link);
        link.click();
        setTimeout(function () {
          document.body.removeChild(link);
          URL.revokeObjectURL(blobUrl);
        }, 400);
      };
    }

    function loadAndRender(svgText, fileName, fileSize) {
      state.svgText = svgText;
      state.fileName = fileName;
      state.fileSize = fileSize;
      state.viewBox = parseViewBox(svgText);

      el.info.textContent = fileName + " · " +
        TK.fmt(fileSize, 0) + " bytes";

      /* Create an image from the SVG text so canvas can rasterize it. */
      var blob = new Blob([svgText], { type: "image/svg+xml" });
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        state.img = img;
        syncInputs();
        renderImage();
        URL.revokeObjectURL(url);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        TK.toast("Could not render that SVG.");
      };
      img.src = url;
    }

    /* ------------------------------------------------------------- events */

    el.fileInput.addEventListener("change", function () {
      var file = this.files && this.files[0];
      if (!file) return;
      loadSvgText(file).then(function (text) {
        loadAndRender(text, file.name, file.size);
      }, function (e) {
        TK.toast(e.message);
      });
    });

    el.scale.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-scale]");
      if (!btn) return;
      state.scale = Number(btn.getAttribute("data-scale"));
      state.width = 0;
      state.height = 0;
      syncInputs();
      renderImage();
    });

    el.width.addEventListener("input", function () {
      state.width = Number(this.value) || 0;
      renderImage();
    });

    el.height.addEventListener("input", function () {
      state.height = Number(this.value) || 0;
      renderImage();
    });

    el.lock.addEventListener("change", function () {
      state.lock = this.checked;
      renderImage();
    });

    el.bg.addEventListener("input", function () {
      state.bgColor = this.value;
      state.transparent = false;
      el.transparent.checked = false;
      el.bg.disabled = false;
      renderImage();
    });

    el.transparent.addEventListener("change", function () {
      state.transparent = this.checked;
      el.bg.disabled = state.transparent;
      renderImage();
    });

    el.clear.addEventListener("click", function () {
      state.svgText = null;
      state.fileName = null;
      state.fileSize = 0;
      state.viewBox = null;
      state.img = null;
      el.fileInput.value = "";
      el.info.textContent = "—";
      el.preview.innerHTML = '<div class="hint">Preview appears here</div>';
      el.stats.innerHTML = "";
      el.mode.textContent = "—";
      el.download.disabled = true;
      syncInputs();
    });

    /* Initialise */
    syncInputs();
    el.download.disabled = true;
  }

  render.about =
    "<p><b>What it does.</b> Rasterizes an SVG file to a PNG image. The SVG " +
    "is drawn to a canvas at your chosen scale or exact pixel size, then " +
    "exported as a downloadable PNG.</p>" +
    "<p><b>Scale.</b> Choose 1× to 5× to multiply the SVG viewBox size, or " +
    "type an exact width and height. With aspect ratio locked, changing one " +
    "side scales the other proportionally.</p>" +
    "<p><b>Background.</b> PNG supports transparency, so the default is a " +
    "transparent background. Pick a colour to fill behind the graphic instead.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Nothing is uploaded " +
    "or stored.</p>";

  TK.mount("svg-png", render);
})();
