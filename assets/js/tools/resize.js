/* ==========================================================================
   DevstackIO Tools — Resize & Crop
   Set exact dimensions, scale by a percentage, fit inside a box or cover it,
   then crop the result to a rectangle, a circle or a rounded square.
   ========================================================================== */

(function () {
  "use strict";

  var MODES = [
    { id: "exact", label: "Exact" },
    { id: "percent", label: "Percent" },
    { id: "fit", label: "Fit" },
    { id: "cover", label: "Cover" },
    { id: "crop", label: "Crop" }
  ];

  var SHAPES = [
    { id: "rect", label: "Rectangle" },
    { id: "circle", label: "Circle" },
    { id: "rounded", label: "Rounded" }
  ];

  function baseName(name) {
    var n = String(name || "image");
    var dot = n.lastIndexOf(".");
    if (dot > 0) n = n.slice(0, dot);
    return n.replace(/[^A-Za-z0-9._-]+/g, "-") || "image";
  }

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

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b><span id="resize-src" class="dat">no file</span></div>' +
      '<div class="pane-b">' +
      '<label class="drop" id="resize-drop" for="resize-file">' +
      "<b>Drop an image here</b>" +
      "<span>or click to choose one &middot; nothing leaves this tab</span>" +
      '<input type="file" id="resize-file" accept="image/*">' +
      "</label>" +
      '<div class="field">' +
      '<div class="lbl"><span>mode</span></div>' +
      '<div class="seg" id="resize-mode">' +
      MODES.map(function (m) {
        return (
          '<button type="button" data-mode="' + m.id + '" aria-pressed="' +
          (m.id === "exact" ? "true" : "false") + '">' + m.label + "</button>"
        );
      }).join("") +
      "</div>" +
      '<p class="hint" id="resize-mode-hint">The output is exactly the width and height below.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="grid2">' +
      '<div><label class="lbl" for="resize-w"><span>width</span></label>' +
      '<input class="inp" id="resize-w" type="number" min="1" max="12000" step="1" value="800"></div>' +
      '<div><label class="lbl" for="resize-h"><span>height</span></label>' +
      '<input class="inp" id="resize-h" type="number" min="1" max="12000" step="1" value="600"></div>' +
      "</div>" +
      '<label class="chk" for="resize-lock"><input type="checkbox" id="resize-lock" checked>' +
      "<span>Lock the aspect ratio</span></label>" +
      '<p class="hint">With the lock on, changing one side sets the other from the source ratio.</p>' +
      "</div>" +
      '<div class="field" id="resize-pct-field" style="display:none">' +
      '<label class="lbl" for="resize-pct"><span>scale</span><b id="resize-pct-value">50%</b></label>' +
      '<input class="rng" id="resize-pct" type="range" min="1" max="400" step="1" value="50">' +
      '<p class="hint">A percentage of the source pixels. The aspect ratio is kept exactly.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="resize-shape"><span>crop shape</span></label>' +
      '<select class="sel" id="resize-shape">' +
      SHAPES.map(function (s) {
        return '<option value="' + s.id + '">' + s.label + "</option>";
      }).join("") +
      "</select>" +
      "</div>" +
      '<div class="field" id="resize-radius-field" style="display:none">' +
      '<label class="lbl" for="resize-radius"><span>corner radius</span><b id="resize-radius-value">16</b></label>' +
      '<input class="rng" id="resize-radius" type="range" min="0" max="100" step="1" value="16">' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="resize-reset-crop">reset crop</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="resize-clear">clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b><span id="resize-out" class="dat">waiting</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="resize-empty">No picture yet. Drop a file on the left to start.</div>' +
      '<div id="resize-work" style="display:none">' +
      '<div id="resize-source-wrap" style="position:relative;display:inline-block;max-width:100%">' +
      '<canvas id="resize-source" style="display:block;max-width:100%;height:auto;border-radius:var(--radius);border:var(--hairline);background:var(--panel);touch-action:none"></canvas>' +
      "</div>" +
      '<p class="hint" id="resize-crop-hint">Switch to Crop mode and drag on the picture to choose the part you keep.</p>' +
      '<div class="lbl" style="margin-top:14px"><span>output</span><b id="resize-preview-dims">—</b></div>' +
      '<canvas id="resize-preview" style="display:block;max-width:100%;height:auto;border-radius:var(--radius);border:var(--hairline);background:var(--panel)"></canvas>' +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><span>source</span><b id="resize-stat-src">—</b></div>' +
      '<div class="stat"><span>output</span><b id="resize-stat-out">—</b></div>' +
      '<div class="stat stat--sig"><span>scale</span><b id="resize-stat-scale">—</b></div>' +
      '<div class="stat"><span>crop area</span><b id="resize-stat-crop">—</b></div>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="resize-download">download PNG</button>' +
      '<button class="btn" type="button" id="resize-copy">copy size</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      file: root.querySelector("#resize-file"),
      drop: root.querySelector("#resize-drop"),
      src: root.querySelector("#resize-src"),
      mode: root.querySelector("#resize-mode"),
      modeHint: root.querySelector("#resize-mode-hint"),
      pctField: root.querySelector("#resize-pct-field"),
      pct: root.querySelector("#resize-pct"),
      pctValue: root.querySelector("#resize-pct-value"),
      w: root.querySelector("#resize-w"),
      h: root.querySelector("#resize-h"),
      lock: root.querySelector("#resize-lock"),
      shape: root.querySelector("#resize-shape"),
      radiusField: root.querySelector("#resize-radius-field"),
      radius: root.querySelector("#resize-radius"),
      radiusValue: root.querySelector("#resize-radius-value"),
      resetCrop: root.querySelector("#resize-reset-crop"),
      clear: root.querySelector("#resize-clear"),
      empty: root.querySelector("#resize-empty"),
      work: root.querySelector("#resize-work"),
      source: root.querySelector("#resize-source"),
      preview: root.querySelector("#resize-preview"),
      previewDims: root.querySelector("#resize-preview-dims"),
      statSrc: root.querySelector("#resize-stat-src"),
      statOut: root.querySelector("#resize-stat-out"),
      statScale: root.querySelector("#resize-stat-scale"),
      statCrop: root.querySelector("#resize-stat-crop"),
      cropHint: root.querySelector("#resize-crop-hint"),
      out: root.querySelector("#resize-out"),
      download: root.querySelector("#resize-download"),
      copy: root.querySelector("#resize-copy")
    };

    var state = {
      file: null,
      img: null,
      url: null,
      mode: "exact",
      shape: "rect",
      crop: null, /* {x, y, w, h} in source pixels */
      out: null, /* {w, h, canvas} */
      scale: 1,
      drag: null
    };

    var SRC_MAX = 640; /* backing width of the crop canvas */
    var edge = { l: 0, t: 0, r: 0, b: 0 };

    /* the canvas has a hairline border outside the pixel grid */
    function measureEdge() {
      var cs = window.getComputedStyle(el.source);
      edge.l = parseFloat(cs.borderLeftWidth) || 0;
      edge.r = parseFloat(cs.borderRightWidth) || 0;
      edge.t = parseFloat(cs.borderTopWidth) || 0;
      edge.b = parseFloat(cs.borderBottomWidth) || 0;
    }

    /* ------------------------------------------------------------ geometry */

    function srcSize() {
      if (!state.img) return { w: 0, h: 0 };
      return {
        w: state.img.naturalWidth || state.img.width,
        h: state.img.naturalHeight || state.img.height
      };
    }

    function dispScale() {
      var s = srcSize();
      return s.w ? el.source.width / s.w : 1;
    }

    function mode() {
      return state.mode;
    }

    /* the source rectangle that feeds the output */
    function sourceRect() {
      var s = srcSize();
      var m = mode();
      if (m === "crop" && state.crop) {
        return { x: state.crop.x, y: state.crop.y, w: state.crop.w, h: state.crop.h };
      }
      return { x: 0, y: 0, w: s.w, h: s.h };
    }

    function targetBox() {
      var w = Math.max(1, Math.min(12000, Math.round(TK.num(el.w.value, 800))));
      var h = Math.max(1, Math.min(12000, Math.round(TK.num(el.h.value, 600))));
      return { w: w, h: h };
    }

    /* the output geometry for the current mode */
    function geometry() {
      var s = srcSize();
      var r = sourceRect();
      var m = mode();
      var box = targetBox();
      var outW, outH, sx, sy, sw, sh, scale, dx, dy;

      if (m === "percent") {
        var p = TK.num(el.pct.value, 50) / 100;
        outW = Math.max(1, Math.round(s.w * p));
        outH = Math.max(1, Math.round(s.h * p));
        sx = 0;
        sy = 0;
        sw = s.w;
        sh = s.h;
        scale = p;
        dx = 0;
        dy = 0;
      } else if (m === "fit") {
        scale = Math.min(box.w / r.w, box.h / r.h);
        outW = Math.max(1, Math.round(r.w * scale));
        outH = Math.max(1, Math.round(r.h * scale));
        sx = r.x;
        sy = r.y;
        sw = r.w;
        sh = r.h;
        dx = 0;
        dy = 0;
      } else if (m === "crop") {
        outW = box.w;
        outH = box.h;
        scale = Math.max(box.w / r.w, box.h / r.h);
        sx = r.x + (r.w - box.w / scale) / 2;
        sy = r.y + (r.h - box.h / scale) / 2;
        sw = box.w / scale;
        sh = box.h / scale;
        dx = 0;
        dy = 0;
      } else if (m === "cover") {
        /* the whole picture fills the box, the overflow is cropped at the centre */
        outW = box.w;
        outH = box.h;
        scale = Math.max(box.w / s.w, box.h / s.h);
        sx = (s.w - box.w / scale) / 2;
        sy = (s.h - box.h / scale) / 2;
        sw = box.w / scale;
        sh = box.h / scale;
        dx = 0;
        dy = 0;
      } else {
        /* exact: the box is the canvas, the picture sits inside it whole */
        outW = box.w;
        outH = box.h;
        scale = Math.min(box.w / r.w, box.h / r.h);
        sw = r.w;
        sh = r.h;
        sx = r.x;
        sy = r.y;
        dx = (box.w - r.w * scale) / 2;
        dy = (box.h - r.h * scale) / 2;
      }
      var dw = outW;
      var dh = outH;
      if (m === "exact") {
        dw = r.w * scale;
        dh = r.h * scale;
      }
      return {
        w: outW,
        h: outH,
        sx: sx,
        sy: sy,
        sw: sw,
        sh: sh,
        dx: dx,
        dy: dy,
        dw: dw,
        dh: dh,
        scale: scale,
        rect: r
      };
    }

    /* ------------------------------------------------------------ drawing */

    function drawSource() {
      var s = srcSize();
      if (!s.w) return;
      var w = SRC_MAX;
      var h = Math.max(1, Math.round((s.h * w) / s.w));
      if (h > 900) {
        h = 900;
        w = Math.max(1, Math.round((s.w * h) / s.h));
      }
      el.source.width = w;
      el.source.height = h;
      measureEdge();
      var ctx = el.source.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(state.img, 0, 0, w, h);
      paintCrop();
    }

    function paintCrop() {
      var ctx = el.source.getContext("2d");
      var s = srcSize();
      var d = dispScale();
      ctx.clearRect(0, 0, el.source.width, el.source.height);
      if (!state.img) return;
      ctx.drawImage(state.img, 0, 0, el.source.width, el.source.height);

      if (mode() !== "crop") return;
      var c = state.crop;
      if (!c) return;
      var x = c.x * d;
      var y = c.y * d;
      var w = c.w * d;
      var h = c.h * d;

      ctx.save();
      ctx.fillStyle = "rgba(6, 8, 10, 0.62)";
      ctx.beginPath();
      ctx.rect(0, 0, el.source.width, el.source.height);
      ctx.rect(x, y, w, h);
      ctx.fill("evenodd");
      ctx.restore();

      ctx.strokeStyle = TK.cssVar("--signal", "#f77f00");
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = TK.cssVar("--signal", "#f77f00");
      var hs = 5;
      var corners = [
        [x, y],
        [x + w, y],
        [x, y + h],
        [x + w, y + h]
      ];
      for (var i = 0; i < corners.length; i++) {
        ctx.fillRect(corners[i][0] - hs, corners[i][1] - hs, hs * 2, hs * 2);
      }
    }

    function maskShape(canvas, shape, radiusPct) {
      if (shape === "rect") return;
      var ctx = canvas.getContext("2d");
      var w = canvas.width;
      var h = canvas.height;
      ctx.save();
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = "#000";
      ctx.beginPath();
      if (shape === "circle") {
        var r = Math.min(w, h) / 2;
        ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      } else {
        var rad = Math.min(w, h) * (radiusPct / 100);
        if (ctx.roundRect) {
          ctx.roundRect(0, 0, w, h, rad);
        } else {
          ctx.moveTo(rad, 0);
          ctx.lineTo(w - rad, 0);
          ctx.quadraticCurveTo(w, 0, w, rad);
          ctx.lineTo(w, h - rad);
          ctx.quadraticCurveTo(w, h, w - rad, h);
          ctx.lineTo(rad, h);
          ctx.quadraticCurveTo(0, h, 0, h - rad);
          ctx.lineTo(0, rad);
          ctx.quadraticCurveTo(0, 0, rad, 0);
          ctx.closePath();
        }
      }
      ctx.fill();
      ctx.restore();
    }

    function build() {
      var g = geometry();
      var c = document.createElement("canvas");
      c.width = g.w;
      c.height = g.h;
      var ctx = c.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(state.img, g.sx, g.sy, g.sw, g.sh, g.dx, g.dy, g.dw, g.dh);
      maskShape(c, state.shape, TK.num(el.radius.value, 16));
      state.out = { w: g.w, h: g.h, canvas: c, scale: g.scale, rect: g.rect };

      el.preview.width = g.w;
      el.preview.height = g.h;
      var pctx = el.preview.getContext("2d");
      pctx.clearRect(0, 0, g.w, g.h);
      pctx.drawImage(c, 0, 0);

      var s = srcSize();
      el.previewDims.textContent = g.w + " × " + g.h;
      el.statSrc.textContent = s.w + " × " + s.h;
      el.statOut.textContent = g.w + " × " + g.h;
      el.statScale.textContent = (g.scale * 100).toFixed(1) + "%";
      el.statCrop.textContent =
        Math.round(g.rect.w) + " × " + Math.round(g.rect.h) + " px";
      el.out.textContent = "ready";
    }

    function refresh() {
      if (!state.img) return;
      build();
      paintCrop();
    }

    /* ------------------------------------------------------- the crop drag */

    function pointerPos(e) {
      var rect = el.source.getBoundingClientRect();
      var w = rect.width - edge.l - edge.r;
      var h = rect.height - edge.t - edge.b;
      if (w <= 0) w = rect.width;
      if (h <= 0) h = rect.height;
      return {
        x: ((e.clientX - rect.left - edge.l) * el.source.width) / w,
        y: ((e.clientY - rect.top - edge.t) * el.source.height) / h
      };
    }

    function cropDisplay() {
      if (!state.crop) return null;
      var d = dispScale();
      return { x: state.crop.x * d, y: state.crop.y * d, w: state.crop.w * d, h: state.crop.h * d };
    }

    function cornerAt(p) {
      var c = cropDisplay();
      if (!c) return -1;
      var r = 9;
      var pts = [
        [c.x, c.y],
        [c.x + c.w, c.y],
        [c.x, c.y + c.h],
        [c.x + c.w, c.y + c.h]
      ];
      for (var i = 0; i < pts.length; i++) {
        if (Math.abs(p.x - pts[i][0]) <= r && Math.abs(p.y - pts[i][1]) <= r) return i;
      }
      return -1;
    }

    function setCrop(x, y, w, h) {
      var s = srcSize();
      var d = dispScale();
      var minSrc = 8 / d;
      w = Math.max(minSrc, w);
      h = Math.max(minSrc, h);
      if (x < 0) {
        w += x;
        x = 0;
      }
      if (y < 0) {
        h += y;
        y = 0;
      }
      if (x + w > s.w) w = s.w - x;
      if (y + h > s.h) h = s.h - y;
      w = Math.max(minSrc, Math.min(w, s.w - x));
      h = Math.max(minSrc, Math.min(h, s.h - y));
      state.crop = { x: x, y: y, w: w, h: h };
    }

    el.source.addEventListener("pointerdown", function (e) {
      if (mode() !== "crop" || !state.img) return;
      e.preventDefault();
      var p = pointerPos(e);
      var d = dispScale();
      var corner = cornerAt(p);
      if (corner >= 0) {
        state.drag = { kind: "resize", corner: corner, start: p, crop: { x: state.crop.x, y: state.crop.y, w: state.crop.w, h: state.crop.h } };
      } else {
        var c = cropDisplay();
        var s = srcSize();
        var coversAll =
          c && c.x <= 1 && c.y <= 1 && c.w >= s.w * d - 1 && c.h >= s.h * d - 1;
        if (c && !coversAll && p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) {
          state.drag = { kind: "move", start: p, crop: { x: state.crop.x, y: state.crop.y, w: state.crop.w, h: state.crop.h } };
        } else {
          state.drag = { kind: "new", start: p, ox: (p.x / d), oy: (p.y / d) };
          setCrop(p.x / d, p.y / d, 1, 1);
        }
      }
      el.source.setPointerCapture && el.source.setPointerCapture(e.pointerId);
    });

    el.source.addEventListener("pointermove", function (e) {
      if (!state.drag || mode() !== "crop") return;
      var p = pointerPos(e);
      var d = dispScale();
      var s = srcSize();
      var dr = state.drag;
      if (dr.kind === "move") {
        var dx = (p.x - dr.start.x) / d;
        var dy = (p.y - dr.start.y) / d;
        var nx = TK.clamp(dr.crop.x + dx, 0, s.w - dr.crop.w);
        var ny = TK.clamp(dr.crop.y + dy, 0, s.h - dr.crop.h);
        setCrop(nx, ny, dr.crop.w, dr.crop.h);
      } else if (dr.kind === "resize") {
        var c = dr.crop;
        var x0 = c.x;
        var y0 = c.y;
        var x1 = c.x + c.w;
        var y1 = c.y + c.h;
        if (dr.corner === 0) {
          x0 = Math.min(p.x / d, x1 - 8 / d);
          y0 = Math.min(p.y / d, y1 - 8 / d);
        } else if (dr.corner === 1) {
          x1 = Math.max(p.x / d, x0 + 8 / d);
          y0 = Math.min(p.y / d, y1 - 8 / d);
        } else if (dr.corner === 2) {
          x0 = Math.min(p.x / d, x1 - 8 / d);
          y1 = Math.max(p.y / d, y0 + 8 / d);
        } else {
          x1 = Math.max(p.x / d, x0 + 8 / d);
          y1 = Math.max(p.y / d, y0 + 8 / d);
        }
        setCrop(x0, y0, x1 - x0, y1 - y0);
      } else {
        var w = Math.abs(p.x / d - dr.ox);
        var h = Math.abs(p.y / d - dr.oy);
        var x = Math.min(p.x / d, dr.ox);
        var y = Math.min(p.y / d, dr.oy);
        setCrop(x, y, w, h);
      }
      refresh();
    });

    function endDrag() {
      state.drag = null;
    }
    el.source.addEventListener("pointerup", endDrag);
    el.source.addEventListener("pointercancel", endDrag);
    el.source.addEventListener("pointerleave", function () {
      if (!state.drag) return;
    });

    /* ------------------------------------------------------------- events */

    function setMode(m) {
      state.mode = m;
      TK.$$("#resize-mode button", el.mode).forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-mode") === m ? "true" : "false");
      });
      el.pctField.style.display = m === "percent" ? "" : "none";
      el.modeHint.textContent =
        m === "exact"
          ? "The output is exactly the width and height below. The whole picture sits inside it, with the rest left transparent."
          : m === "percent"
          ? "The output is a percentage of the source pixels. The aspect ratio is kept exactly."
          : m === "fit"
          ? "The whole source is scaled down to sit inside the box. The output is the fitted size, not the box."
          : m === "cover"
          ? "The whole source is scaled until it fills the box, and the overflow is cropped at the centre."
          : "Choose the part of the source to keep by dragging on the picture below.";
      el.cropHint.textContent =
        m === "crop"
          ? "Drag inside the frame to move it, or drag a corner handle to resize it."
          : "Switch to Crop mode and drag on the picture to choose the part you keep.";
      if (state.img) refresh();
    }

    el.mode.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-mode]");
      if (!b) return;
      setMode(b.getAttribute("data-mode"));
    });

    el.pct.addEventListener("input", function () {
      var p = TK.num(el.pct.value, 50);
      el.pctValue.textContent = p + "%";
      if (state.img) refresh();
    });

    el.radius.addEventListener("input", function () {
      el.radiusValue.textContent = TK.num(el.radius.value, 16);
      if (state.img) refresh();
    });

    el.shape.addEventListener("change", function () {
      state.shape = el.shape.value;
      el.radiusField.style.display = state.shape === "rounded" ? "" : "none";
      if (state.img) refresh();
    });

    function ratio() {
      var s = srcSize();
      if (!s.w || !s.h) return 1;
      return s.w / s.h;
    }

    el.w.addEventListener("input", function () {
      if (el.lock.checked) {
        var w = Math.max(1, Math.round(TK.num(el.w.value, 800)));
        el.h.value = String(Math.max(1, Math.round(w / ratio())));
      }
      if (state.img) refresh();
    });
    el.h.addEventListener("input", function () {
      if (el.lock.checked) {
        var h = Math.max(1, Math.round(TK.num(el.h.value, 600)));
        el.w.value = String(Math.max(1, Math.round(h * ratio())));
      }
      if (state.img) refresh();
    });

    el.resetCrop.addEventListener("click", function () {
      var s = srcSize();
      if (!s.w) return;
      state.crop = { x: 0, y: 0, w: s.w, h: s.h };
      refresh();
    });

    el.clear.addEventListener("click", function () {
      if (state.url) URL.revokeObjectURL(state.url);
      state.file = null;
      state.img = null;
      state.url = null;
      state.crop = null;
      state.out = null;
      el.file.value = "";
      el.src.textContent = "no file";
      el.out.textContent = "waiting";
      el.empty.style.display = "";
      el.work.style.display = "none";
    });

    el.download.addEventListener("click", function () {
      if (!state.out || !state.file) {
        TK.toast("Nothing to download yet");
        return;
      }
      var c = document.createElement("canvas");
      c.width = state.out.w;
      c.height = state.out.h;
      c.getContext("2d").drawImage(state.out.canvas, 0, 0);
      c.toBlob(function (blob) {
        if (!blob) {
          TK.toast("The browser could not encode the PNG");
          return;
        }
        TK.download(baseName(state.file.name) + "-" + state.out.w + "x" + state.out.h + ".png", blob, "image/png");
      }, "image/png");
    });

    el.copy.addEventListener("click", function () {
      if (!state.out) {
        TK.toast("Nothing to copy yet");
        return;
      }
      TK.copy(state.out.w + " × " + state.out.h).then(
        function () {
          TK.toast("Size copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    /* ------------------------------------------------------------ the file */

    function takeFile(file) {
      if (!file) return;
      loadImage(file).then(
        function (res) {
          if (state.url) URL.revokeObjectURL(state.url);
          state.file = file;
          state.img = res.img;
          state.url = res.url;
          var s = srcSize();
          state.crop = { x: 0, y: 0, w: s.w, h: s.h };
          el.src.textContent = file.name + " · " + s.w + "×" + s.h;
          el.empty.style.display = "none";
          el.work.style.display = "";
          if (el.lock.checked) {
            el.h.value = String(Math.max(1, Math.round(s.h * (TK.num(el.w.value, 800) / s.w))));
          }
          drawSource();
          refresh();
        },
        function (err) {
          el.src.textContent = "failed";
          el.empty.style.display = "";
          el.empty.className = "callout";
          el.empty.textContent = err && err.message ? err.message : "That file could not be decoded.";
        }
      );
    }

    el.file.addEventListener("change", function () {
      takeFile(el.file.files && el.file.files[0]);
    });
    ["dragenter", "dragover"].forEach(function (ev) {
      el.drop.addEventListener(ev, function (e) {
        e.preventDefault();
        el.drop.setAttribute("data-over", "true");
      });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      el.drop.addEventListener(ev, function (e) {
        e.preventDefault();
        el.drop.removeAttribute("data-over");
      });
    });
    el.drop.addEventListener("drop", function (e) {
      var dt = e.dataTransfer;
      if (dt && dt.files && dt.files[0]) takeFile(dt.files[0]);
    });
  }

  render.about =
    "<p><b>What it does.</b> Five ways to size a picture. <b>Exact</b> makes the " +
    "canvas exactly the width and height you set and puts the whole picture " +
    "inside it, leaving the rest transparent. <b>Percent</b> is a plain scale of " +
    "the source pixels. <b>Fit</b> shrinks the whole picture until it sits inside " +
    "the box, and the output is the fitted size rather than the box size. " +
    "<b>Cover</b> scales the picture until it fills the box and crops the " +
    "overflow at the centre. <b>Crop</b> lets you drag the part you want to keep, " +
    "then scales that region into the box.</p>" +
    "<p><b>Shapes.</b> The rectangle, circle and rounded options are applied after " +
    "the resize by masking the canvas with a destination-in composite, so the " +
    "transparent corners are real transparency rather than a painted colour. " +
    "The circle is inscribed in the shorter side of the output.</p>" +
    "<p><b>Privacy.</b> The picture is decoded in this tab and painted on a canvas. " +
    "No upload, no network request.</p>";

  TK.mount("resize", render);
})();
