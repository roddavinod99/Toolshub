/* ==========================================================================
   DevstackIO Tools — Colour Picker from Image
   Read the exact colour of any pixel: hex, RGB, HSL and OKLCH, with a
   magnifier lens that follows the pointer.
   ========================================================================== */

(function () {
  "use strict";

  var LENS = 132; /* lens size in pixels */
  var ZOOMS = [
    { id: "4", win: 33, label: "4x" },
    { id: "8", win: 17, label: "8x" },
    { id: "16", win: 9, label: "16x" }
  ];

  /* ---------------------------------------------------------- colour maths */

  function hex2(n) {
    var v = Math.round(TK.clamp(n, 0, 255));
    return (v < 16 ? "0" : "") + v.toString(16);
  }

  function toHex(r, g, b) {
    return ("#" + hex2(r) + hex2(g) + hex2(b)).toUpperCase();
  }

  function rgbToHsl(r, g, b) {
    r = r / 255;
    g = g / 255;
    b = b / 255;
    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var l = (max + min) / 2;
    var h = 0;
    var s = 0;
    var d = max - min;
    if (d > 0) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: h, s: s * 100, l: l * 100 };
  }

  function srgbToLinear(c) {
    c = c / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function rgbToOklch(r, g, b) {
    var lr = srgbToLinear(r);
    var lg = srgbToLinear(g);
    var lb = srgbToLinear(b);
    var l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
    var m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
    var s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;
    var l_ = Math.cbrt(l);
    var m_ = Math.cbrt(m);
    var s_ = Math.cbrt(s);
    var L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
    var A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
    var B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
    var c = Math.sqrt(A * A + B * B);
    var h = (Math.atan2(B, A) * 180) / Math.PI;
    if (h < 0) h += 360;
    return { l: L, c: c, h: h };
  }

  function luminance(r, g, b) {
    return (
      0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b)
    );
  }

  function contrast(a, b) {
    var la = luminance(a.r, a.g, a.b);
    var lb = luminance(b.r, b.g, b.b);
    var hi = Math.max(la, lb);
    var lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }

  function grade(ratio) {
    if (ratio >= 7) return "AAA";
    if (ratio >= 4.5) return "AA";
    if (ratio >= 3) return "AA large";
    return "fails";
  }

  /* ------------------------------------------------------------------ file */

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
      '<div class="pane-h"><b>Image</b><span id="picker-src" class="dat">no file</span></div>' +
      '<div class="pane-b">' +
      '<label class="drop" id="picker-drop" for="picker-file">' +
      "<b>Drop an image here</b>" +
      "<span>or click to choose one &middot; nothing leaves this tab</span>" +
      '<input type="file" id="picker-file" accept="image/*">' +
      "</label>" +
      '<div class="field">' +
      '<label class="lbl" for="picker-zoom"><span>lens zoom</span></label>' +
      '<select class="sel" id="picker-zoom">' +
      ZOOMS.map(function (z, i) {
        return (
          '<option value="' + z.id + '"' + (i === 1 ? " selected" : "") + ">" +
          z.label +
          " magnification</option>"
        );
      }).join("") +
      "</select>" +
      '<label class="chk" for="picker-lens-on"><input type="checkbox" id="picker-lens-on" checked>' +
      "<span>Show the lens</span></label>" +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="picker-clear">clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Sample</b><span id="picker-pos" class="dat">no pixel yet</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="picker-empty">No picture yet. Drop a file on the left, then hover over the picture.</div>' +
      '<div id="picker-work" style="display:none">' +
      '<div id="picker-stage" style="position:relative;display:inline-block;max-width:100%">' +
      '<canvas id="picker-canvas" style="display:block;max-width:100%;height:auto;border-radius:var(--radius);border:var(--hairline);background:var(--panel);cursor:crosshair"></canvas>' +
      '<canvas id="picker-lens" width="132" height="132" style="position:absolute;left:0;top:0;width:132px;height:132px;pointer-events:none;border:1px solid var(--signal);border-radius:var(--radius);box-shadow:0 6px 22px rgba(0,0,0,.45);display:none"></canvas>' +
      "</div>" +
      '<div class="grid2" style="margin-top:14px">' +
      '<div id="picker-swatch" style="height:96px;border-radius:var(--radius);border:var(--hairline);background:var(--panel)"></div>' +
      '<div>' +
      '<div class="out-line"><span>hex</span><b class="mono" id="picker-hex">—</b>' +
      '<button class="copy" type="button" id="picker-copy">copy</button></div>' +
      '<div class="out-line"><span>rgb</span><b class="mono" id="picker-rgb">—</b></div>' +
      '<div class="out-line"><span>hsl</span><b class="mono" id="picker-hsl">—</b></div>' +
      '<div class="out-line"><span>oklch</span><b class="mono" id="picker-oklch">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><span>vs white</span><b id="picker-cw">—</b></div>' +
      '<div class="stat"><span>vs black</span><b id="picker-cb">—</b></div>' +
      '<div class="stat"><span>best text</span><b id="picker-best">—</b></div>' +
      '<div class="stat"><span>pixel</span><b id="picker-xy">—</b></div>' +
      "</div>" +
      '<p class="hint">The lens shows the real pixels around the pointer, magnified ' +
      "without smoothing. Click a pixel to copy its hex value.</p>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      file: root.querySelector("#picker-file"),
      drop: root.querySelector("#picker-drop"),
      src: root.querySelector("#picker-src"),
      zoom: root.querySelector("#picker-zoom"),
      lensOn: root.querySelector("#picker-lens-on"),
      clear: root.querySelector("#picker-clear"),
      empty: root.querySelector("#picker-empty"),
      work: root.querySelector("#picker-work"),
      stage: root.querySelector("#picker-stage"),
      canvas: root.querySelector("#picker-canvas"),
      lens: root.querySelector("#picker-lens"),
      pos: root.querySelector("#picker-pos"),
      swatch: root.querySelector("#picker-swatch"),
      hex: root.querySelector("#picker-hex"),
      rgb: root.querySelector("#picker-rgb"),
      hsl: root.querySelector("#picker-hsl"),
      oklch: root.querySelector("#picker-oklch"),
      cw: root.querySelector("#picker-cw"),
      cb: root.querySelector("#picker-cb"),
      best: root.querySelector("#picker-best"),
      xy: root.querySelector("#picker-xy"),
      copy: root.querySelector("#picker-copy")
    };

    var state = { file: null, img: null, url: null, colour: null, px: 0, py: 0 };
    var edge = { l: 0, t: 0, r: 0, b: 0 };

    /* the canvas carries a hairline border, which sits outside the pixel
       grid, so the pointer has to be measured from the content edge */
    function measureEdge() {
      var cs = window.getComputedStyle(el.canvas);
      edge.l = parseFloat(cs.borderLeftWidth) || 0;
      edge.r = parseFloat(cs.borderRightWidth) || 0;
      edge.t = parseFloat(cs.borderTopWidth) || 0;
      edge.b = parseFloat(cs.borderBottomWidth) || 0;
    }

    function zoomWin() {
      var z = ZOOMS.filter(function (o) {
        return o.id === el.zoom.value;
      });
      return (z[0] || ZOOMS[1]).win;
    }

    function sample(ix, iy) {
      var ctx = el.canvas.getContext("2d", { willReadFrequently: true });
      var d = ctx.getImageData(ix, iy, 1, 1).data;
      return { r: d[0], g: d[1], b: d[2], a: d[3] };
    }

    function paintLens() {
      if (!el.lensOn.checked || !state.img) return;
      var win = zoomWin();
      var w = el.canvas.width;
      var h = el.canvas.height;
      var sx = TK.clamp(state.px - Math.floor(win / 2), 0, Math.max(0, w - win));
      var sy = TK.clamp(state.py - Math.floor(win / 2), 0, Math.max(0, h - win));
      var ctx = el.canvas.getContext("2d", { willReadFrequently: true });
      var data = ctx.getImageData(sx, sy, win, win);
      var tmp = document.createElement("canvas");
      tmp.width = win;
      tmp.height = win;
      tmp.getContext("2d").putImageData(data, 0, 0);

      var lctx = el.lens.getContext("2d");
      lctx.imageSmoothingEnabled = false;
      lctx.clearRect(0, 0, LENS, LENS);
      lctx.drawImage(tmp, 0, 0, win, win, 0, 0, LENS, LENS);

      var scale = LENS / win;
      var cx = (state.px - sx + 0.5) * scale;
      var cy = (state.py - sy + 0.5) * scale;
      lctx.lineWidth = 1;
      lctx.strokeStyle = "rgba(0,0,0,0.85)";
      lctx.beginPath();
      lctx.moveTo(cx - 6, cy);
      lctx.lineTo(cx + 6, cy);
      lctx.moveTo(cx, cy - 6);
      lctx.lineTo(cx, cy + 6);
      lctx.stroke();
      lctx.strokeStyle = "#ffffff";
      lctx.beginPath();
      lctx.moveTo(cx - 5, cy);
      lctx.lineTo(cx + 5, cy);
      lctx.moveTo(cx, cy - 5);
      lctx.lineTo(cx, cy + 5);
      lctx.stroke();
    }

    function show(rgb, ix, iy) {
      state.colour = rgb;
      state.px = ix;
      state.py = iy;
      var hex = toHex(rgb.r, rgb.g, rgb.b);
      var hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      var ok = rgbToOklch(rgb.r, rgb.g, rgb.b);
      el.hex.textContent = hex;
      el.rgb.textContent = rgb.r + ", " + rgb.g + ", " + rgb.b;
      el.hsl.textContent =
        Math.round(hsl.h) + "°, " + Math.round(hsl.s) + "%, " + Math.round(hsl.l) + "%";
      el.oklch.textContent =
        "L " + ok.l.toFixed(3) + " C " + ok.c.toFixed(3) + " H " + Math.round(ok.h) + "°";
      el.swatch.style.background = hex;
      var white = contrast(rgb, { r: 255, g: 255, b: 255 });
      var black = contrast(rgb, { r: 0, g: 0, b: 0 });
      el.cw.textContent = white.toFixed(2) + ":1";
      el.cb.textContent = black.toFixed(2) + ":1";
      el.best.textContent = white >= black ? "white" : "black";
      el.xy.textContent = ix + ", " + iy;
      el.pos.textContent = hex + " · " + ix + ", " + iy;
      paintLens();
    }

    function pointerTo(e) {
      var rect = el.canvas.getBoundingClientRect();
      var w = rect.width - edge.l - edge.r;
      var h = rect.height - edge.t - edge.b;
      if (w <= 0) w = rect.width;
      if (h <= 0) h = rect.height;
      var x = (e.clientX - rect.left - edge.l) * (el.canvas.width / w);
      var y = (e.clientY - rect.top - edge.t) * (el.canvas.height / h);
      return {
        ix: TK.clamp(Math.floor(x), 0, el.canvas.width - 1),
        iy: TK.clamp(Math.floor(y), 0, el.canvas.height - 1),
        cx: e.clientX - rect.left - edge.l,
        cy: e.clientY - rect.top - edge.t
      };
    }

    function moveLens(cx, cy) {
      if (!el.lensOn.checked || !state.img) {
        el.lens.style.display = "none";
        return;
      }
      el.lens.style.display = "block";
      var w = el.lens.offsetWidth || LENS;
      var h = el.lens.offsetHeight || LENS;
      var left = cx + 18;
      var top = cy + 18;
      if (left + w > el.stage.clientWidth) left = cx - w - 18;
      if (top + h > el.stage.clientHeight) top = cy - h - 18;
      el.lens.style.left = Math.max(0, left) + "px";
      el.lens.style.top = Math.max(0, top) + "px";
    }

    el.canvas.addEventListener("pointermove", function (e) {
      if (!state.img) return;
      var p = pointerTo(e);
      try {
        show(sample(p.ix, p.iy), p.ix, p.iy);
      } catch (err) {
        return;
      }
      moveLens(p.cx, p.cy);
    });

    el.canvas.addEventListener("pointerleave", function () {
      el.lens.style.display = "none";
      el.pos.textContent = state.colour ? toHex(state.colour.r, state.colour.g, state.colour.b) : "no pixel yet";
    });

    el.canvas.addEventListener("click", function (e) {
      if (!state.img) return;
      var p = pointerTo(e);
      var rgb = sample(p.ix, p.iy);
      show(rgb, p.ix, p.iy);
      var hex = toHex(rgb.r, rgb.g, rgb.b);
      TK.copy(hex).then(
        function () {
          TK.toast(hex + " copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    el.copy.addEventListener("click", function () {
      if (!state.colour) {
        TK.toast("Hover over the picture first");
        return;
      }
      var hex = toHex(state.colour.r, state.colour.g, state.colour.b);
      TK.copyFrom(el.copy, hex);
    });

    el.zoom.addEventListener("change", paintLens);
    el.lensOn.addEventListener("change", function () {
      if (!el.lensOn.checked) el.lens.style.display = "none";
      else paintLens();
    });
    window.addEventListener("resize", function () {
      measureEdge();
      paintLens();
    });

    el.clear.addEventListener("click", function () {
      if (state.url) URL.revokeObjectURL(state.url);
      state.file = null;
      state.img = null;
      state.url = null;
      state.colour = null;
      el.file.value = "";
      el.src.textContent = "no file";
      el.pos.textContent = "no pixel yet";
      el.empty.style.display = "";
      el.work.style.display = "none";
      el.lens.style.display = "none";
    });

    function takeFile(file) {
      if (!file) return;
      loadImage(file).then(
        function (res) {
          if (state.url) URL.revokeObjectURL(state.url);
          state.file = file;
          state.img = res.img;
          state.url = res.url;
          el.src.textContent = file.name;
          el.canvas.width = res.img.naturalWidth;
          el.canvas.height = res.img.naturalHeight;
          measureEdge();
          var ctx = el.canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(res.img, 0, 0);
          el.empty.style.display = "none";
          el.work.style.display = "";
          var mid = {
            ix: Math.floor(el.canvas.width / 2),
            iy: Math.floor(el.canvas.height / 2)
          };
          try {
            show(sample(mid.ix, mid.iy), mid.ix, mid.iy);
          } catch (e) {
            /* the canvas could not be read */
          }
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
    "<p><b>What it does.</b> The picture is drawn on a canvas at its natural size " +
    "and the pixel under the pointer is read straight out of the canvas with " +
    "<code>getImageData</code>. That is the exact stored value, not an average of " +
    "a scaled copy, so the hex you get is the hex in the file.</p>" +
    "<p><b>The maths.</b> HSL is the usual hue, saturation and lightness. OKLCH is " +
    "the perceptual space: the sRGB values are converted to linear light, then to " +
    "the LMS cone responses, then to Oklab, and from there to a lightness, a chroma " +
    "and a hue angle. Contrast is the WCAG 2.1 ratio, (L1 + 0.05) divided by " +
    "(L2 + 0.05).</p>" +
    "<p><b>The lens.</b> It reads a small window of real pixels around the pointer " +
    "and scales it up with smoothing switched off, so every block is one pixel of " +
    "the original. The crosshair marks the pixel you are about to read.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Nothing is uploaded.</p>";

  TK.mount("picker", render);
})();
