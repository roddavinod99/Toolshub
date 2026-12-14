/* ==========================================================================
   DevstackIO Tools — document photo engine
   One canvas pipeline behind the passport, PAN, SSC, RRB, NEET and JEE
   photo and signature tools, plus the checker. Each page supplies its own
   preset list; the geometry, the KB targeting and the download are here.

   Everything is decoded in the tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var MM_PER_INCH = 25.4;

  /* 1 mm at the print resolution, in whole pixels */
  function mmToPx(mm, dpi) {
    return Math.max(1, Math.round((mm / MM_PER_INCH) * dpi));
  }

  function baseName(name) {
    var n = String(name || "photo");
    var dot = n.lastIndexOf(".");
    if (dot > 0) n = n.slice(0, dot);
    return n.replace(/[^A-Za-z0-9._-]+/g, "-") || "photo";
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
        reject(new Error("That file is not an image this browser can decode. Use a JPEG or a PNG."));
      };
      img.src = url;
    });
  }

  function toBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(
        function (blob) {
          if (!blob) {
            reject(new Error("The browser could not encode this picture."));
            return;
          }
          resolve(blob);
        },
        type,
        quality
      );
    });
  }

  /* Draw the source into a canvas of exactly w × h.
     fit "cover" fills the box and crops the overflow; "contain" shows the
     whole picture and pads the rest with the background colour.
     offset moves the picture between -1 (top edge) and 1 (bottom edge),
     which is how the head is placed inside a passport frame. */
  function draw(img, w, h, fit, offset, bg) {
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    var ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }
    var iw = img.naturalWidth || img.width;
    var ih = img.naturalHeight || img.height;
    if (!iw || !ih) return c;
    var scale = fit === "contain" ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih);
    var dw = iw * scale;
    var dh = ih * scale;
    var slackY = h - dh; /* negative when the picture overflows the box */
    var dy = slackY * (0.5 + (offset || 0) * 0.5);
    ctx.drawImage(img, (w - dw) / 2, dy, dw, dh);
    return c;
  }

  /* Encode at the highest quality that still fits under maxKB.
     Returns { blob, quality, fits } — fits is false when even the lowest
     quality overshoots, so the caller can say so instead of pretending. */
  function encodeUnder(canvas, type, maxKB, minKB) {
    var minBytes = minKB ? minKB * 1024 : 0;
    var maxBytes = maxKB ? maxKB * 1024 : 0;

    if (!maxBytes) {
      return toBlob(canvas, type, type === "image/png" ? undefined : 0.92).then(function (blob) {
        return { blob: blob, quality: null, fits: true };
      });
    }

    if (type === "image/png") {
      return toBlob(canvas, type).then(function (blob) {
        return { blob: blob, quality: null, fits: blob.size <= maxBytes };
      });
    }

    var lo = 0.3;
    var hi = 0.95;
    var best = null;
    var rounds = 8;

    function step() {
      if (rounds-- <= 0 || hi - lo < 0.02) {
        if (!best) {
          return toBlob(canvas, type, lo).then(function (blob) {
            return finish(blob, lo);
          });
        }
        return finish(best.blob, best.quality);
      }
      var q = (lo + hi) / 2;
      return toBlob(canvas, type, q).then(function (blob) {
        if (blob.size <= maxBytes) {
          best = { blob: blob, quality: q };
          lo = q;
        } else {
          hi = q;
        }
        return step();
      });
    }

    function finish(blob, quality) {
      /* Under the floor is a real failure for portals that reject small
         files too, but there is nothing more this tool can do about it at
         a fixed pixel size, so it is reported rather than hidden. */
      var fits = blob.size <= maxBytes;
      var tooSmall = minBytes > 0 && blob.size < minBytes;
      return {
        blob: blob,
        quality: quality,
        fits: fits,
        tooSmall: tooSmall,
        bytes: blob.size
      };
    }

    return step();
  }

  /* ------------------------------------------------------------- the shell */

  var FIT_LABEL = { cover: "Fill the frame", contain: "Whole picture" };

  function mount(root, config) {
    var state = {
      file: null,
      img: null,
      url: null,
      preset: config.presets && config.presets[0] ? config.presets[0].id : "",
      w: 0,
      h: 0,
      dpi: 300,
      unit: "mm",
      maxKB: 0,
      minKB: 0,
      type: "image/jpeg",
      fit: "cover",
      offset: 0,
      out: null,
      result: null,
      seq: 0
    };

    var presetOptions = (config.presets || [])
      .map(function (p) {
        return '<option value="' + TK.esc(p.id) + '">' + TK.esc(p.label) + "</option>";
      })
      .join("");

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Your picture</b><span id="' + config.id + '-src" class="faint">no file</span></div>' +
      '<div class="pane-b">' +
      '<label class="drop" id="' + config.id + '-drop" for="' + config.id + '-file">' +
      "<b>Drop a photo or a scan here</b>" +
      "<span>or click to choose one &middot; it stays in this tab</span>" +
      '<input type="file" id="' + config.id + '-file" accept="image/*">' +
      "</label>" +
      (presetOptions
        ? '<div class="field">' +
          '<label class="lbl" for="' + config.id + '-preset"><span>size preset</span></label>' +
          '<select class="sel" id="' + config.id + '-preset">' + presetOptions + "</select>" +
          '<p class="hint" id="' + config.id + '-preset-note"></p>' +
          "</div>"
        : "") +
      '<div class="field">' +
      '<div class="grid2">' +
      '<div><label class="lbl" for="' + config.id + '-w"><span>width</span></label>' +
      '<input class="inp" id="' + config.id + '-w" type="number" min="1" max="6000" step="1"></div>' +
      '<div><label class="lbl" for="' + config.id + '-h"><span>height</span></label>' +
      '<input class="inp" id="' + config.id + '-h" type="number" min="1" max="6000" step="1"></div>' +
      "</div>" +
      '<div class="grid2" style="margin-top:12px">' +
      '<div><label class="lbl" for="' + config.id + '-unit"><span>units</span></label>' +
      '<select class="sel" id="' + config.id + '-unit">' +
      '<option value="mm">millimetres</option><option value="px">pixels</option>' +
      "</select></div>" +
      '<div><label class="lbl" for="' + config.id + '-dpi"><span>print resolution</span></label>' +
      '<select class="sel" id="' + config.id + '-dpi">' +
      '<option value="600">600 dpi</option><option value="300" selected>300 dpi</option>' +
      '<option value="200">200 dpi</option>' +
      "</select></div>" +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="grid2">' +
      '<div><label class="lbl" for="' + config.id + '-min"><span>smallest file (KB)</span></label>' +
      '<input class="inp" id="' + config.id + '-min" type="number" min="0" max="5000" step="1"></div>' +
      '<div><label class="lbl" for="' + config.id + '-max"><span>largest file (KB)</span></label>' +
      '<input class="inp" id="' + config.id + '-max" type="number" min="0" max="5000" step="1"></div>' +
      "</div>" +
      '<p class="hint">Leave a box at 0 for no limit. JPEG is squeezed to the largest file that fits; PNG ignores it.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="' + config.id + '-type"><span>format</span></label>' +
      '<select class="sel" id="' + config.id + '-type">' +
      '<option value="image/jpeg">JPEG &middot; what portals ask for</option>' +
      '<option value="image/png">PNG &middot; lossless, larger</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>how it sits in the frame</span></div>' +
      '<div class="seg" id="' + config.id + '-fit">' +
      '<button type="button" data-fit="cover" aria-pressed="true">' + FIT_LABEL.cover + "</button>" +
      '<button type="button" data-fit="contain" aria-pressed="false">' + FIT_LABEL.contain + "</button>" +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="' + config.id + '-offset"><span>move the picture up or down</span><b id="' + config.id + '-offset-value">centre</b></label>' +
      '<input class="rng" id="' + config.id + '-offset" type="range" min="-100" max="100" step="1" value="0">' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="' + config.id + '-clear">clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="' + config.id + '-status" class="faint">waiting</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="' + config.id + '-empty">No picture yet. Drop a file on the left to start.</div>' +
      '<div id="' + config.id + '-work" hidden>' +
      '<div class="lbl"><span>exact output</span><b id="' + config.id + '-dims">—</b></div>' +
      '<div style="display:flex;justify-content:center;padding:14px;background:var(--panel-3);border:var(--hairline);border-radius:var(--radius)">' +
      '<canvas id="' + config.id + '-preview" style="display:block;max-width:100%;height:auto;border:var(--hairline);background:#fff"></canvas>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><span>source</span><b id="' + config.id + '-stat-src">—</b></div>' +
      '<div class="stat stat--sig"><span>output</span><b id="' + config.id + '-stat-out">—</b></div>' +
      '<div class="stat"><span>file size</span><b id="' + config.id + '-stat-size">—</b></div>' +
      '<div class="stat"><span>print size</span><b id="' + config.id + '-stat-print">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="callout" id="' + config.id + '-verdict"></div>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="' + config.id + '-download" disabled>download</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      file: root.querySelector("#" + config.id + "-file"),
      drop: root.querySelector("#" + config.id + "-drop"),
      src: root.querySelector("#" + config.id + "-src"),
      preset: root.querySelector("#" + config.id + "-preset"),
      presetNote: root.querySelector("#" + config.id + "-preset-note"),
      w: root.querySelector("#" + config.id + "-w"),
      h: root.querySelector("#" + config.id + "-h"),
      unit: root.querySelector("#" + config.id + "-unit"),
      dpi: root.querySelector("#" + config.id + "-dpi"),
      min: root.querySelector("#" + config.id + "-min"),
      max: root.querySelector("#" + config.id + "-max"),
      type: root.querySelector("#" + config.id + "-type"),
      fit: root.querySelector("#" + config.id + "-fit"),
      offset: root.querySelector("#" + config.id + "-offset"),
      offsetValue: root.querySelector("#" + config.id + "-offset-value"),
      clear: root.querySelector("#" + config.id + "-clear"),
      empty: root.querySelector("#" + config.id + "-empty"),
      work: root.querySelector("#" + config.id + "-work"),
      dims: root.querySelector("#" + config.id + "-dims"),
      preview: root.querySelector("#" + config.id + "-preview"),
      statSrc: root.querySelector("#" + config.id + "-stat-src"),
      statOut: root.querySelector("#" + config.id + "-stat-out"),
      statSize: root.querySelector("#" + config.id + "-stat-size"),
      statPrint: root.querySelector("#" + config.id + "-stat-print"),
      verdict: root.querySelector("#" + config.id + "-verdict"),
      status: root.querySelector("#" + config.id + "-status"),
      download: root.querySelector("#" + config.id + "-download")
    };

    /* ---------------------------------------------------------- the specs */

    function findPreset(id) {
      var list = config.presets || [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === id) return list[i];
      }
      return null;
    }

    function applyPreset(p) {
      if (!p) return;
      state.unit = p.unit || "px";
      state.dpi = p.dpi || 300;
      state.w = p.w;
      state.h = p.h;
      state.minKB = p.minKB || 0;
      state.maxKB = p.maxKB || 0;
      state.type = p.type || "image/jpeg";
      el.unit.value = state.unit;
      el.dpi.value = String(state.dpi);
      el.w.value = String(state.w);
      el.h.value = String(state.h);
      el.min.value = String(state.minKB);
      el.max.value = String(state.maxKB);
      el.type.value = state.type;
      if (el.presetNote) {
        el.presetNote.textContent = p.note || "";
      }
    }

    function applyPresetById(id) {
      var p = findPreset(id);
      if (p) state.preset = id;
      applyPreset(p);
      refresh();
    }

    /* Pixel dimensions actually produced. Millimetres are converted at the
       chosen print resolution, which is what the portal measures. */
    function box() {
      var w = TK.clamp(Math.round(TK.num(el.w.value, 1)), 1, 6000);
      var h = TK.clamp(Math.round(TK.num(el.h.value, 1)), 1, 6000);
      if (el.unit.value === "mm") {
        var dpi = TK.num(el.dpi.value, 300);
        return { w: mmToPx(w, dpi), h: mmToPx(h, dpi) };
      }
      return { w: w, h: h };
    }

    /* ------------------------------------------------------------ drawing */

    function pad(n) {
      return (n < 10 ? "0" : "") + n;
    }

    function refresh() {
      state.seq++;
      var mine = state.seq;

      var b = box();
      var dimsText = b.w + " × " + b.h + " px";
      el.dims.textContent = dimsText;

      if (!state.img) {
        el.empty.hidden = false;
        el.work.hidden = true;
        el.status.textContent = "waiting";
        el.download.disabled = true;
        return;
      }

      el.empty.hidden = true;
      el.work.hidden = false;

      var canvas = draw(state.img, b.w, b.h, state.fit, state.offset, "#ffffff");
      el.preview.width = b.w;
      el.preview.height = b.h;
      var pctx = el.preview.getContext("2d");
      pctx.clearRect(0, 0, b.w, b.h);
      pctx.drawImage(canvas, 0, 0);
      /* the preview is a fixed-size canvas; on a phone it has to shrink */
      el.preview.style.width = Math.min(b.w, 320) + "px";

      var src = {
        w: state.img.naturalWidth,
        h: state.img.naturalHeight
      };
      el.statSrc.textContent = src.w + " × " + src.h;
      el.statOut.textContent = dimsText;

      var dpi = TK.num(el.dpi.value, 300);
      el.statPrint.textContent =
        (Math.round((b.w / dpi) * MM_PER_INCH * 10) / 10) + " × " +
        (Math.round((b.h / dpi) * MM_PER_INCH * 10) / 10) + " mm";

      var minKB = TK.num(el.min.value, 0);
      var maxKB = TK.num(el.max.value, 0);
      state.minKB = minKB;
      state.maxKB = maxKB;
      state.type = el.type.value;

      el.status.textContent = "measuring";
      el.statSize.textContent = "…";
      el.download.disabled = true;

      encodeUnder(canvas, state.type, maxKB, minKB).then(
        function (res) {
          if (mine !== state.seq) return; /* a newer change won */
          state.out = canvas;
          state.result = res;
          var kb = res.bytes ? res.bytes / 1024 : res.blob.size / 1024;
          el.statSize.textContent =
            (kb >= 100 ? Math.round(kb) : Math.round(kb * 10) / 10) + " KB";
          el.status.textContent = "ready";
          el.download.disabled = false;
          paintVerdict(b, kb, res);
        },
        function (err) {
          if (mine !== state.seq) return;
          el.statSize.textContent = "—";
          el.status.textContent = "failed";
          el.verdict.setAttribute("data-tone", "bad");
          el.verdict.textContent = err && err.message ? err.message : "The picture could not be encoded.";
        }
      );
    }

    function paintVerdict(b, kb, res) {
      var maxKB = state.maxKB;
      var minKB = state.minKB;
      var parts = [];

      if (maxKB && !res.fits) {
        parts.push(
          "This file is " + Math.round(kb) + " KB, over the " + maxKB +
          " KB limit, even at the lowest quality. Lower the width and height until it fits."
        );
      }
      if (minKB && res.tooSmall) {
        parts.push(
          "This file is " + Math.round(kb) + " KB, under the " + minKB +
          " KB floor. Use a sharp, detail-rich photo, or raise the pixel size."
        );
      }
      if (!parts.length) {
        if (maxKB || minKB) {
          parts.push(
            "Ready: " + b.w + " × " + b.h + " px, " + Math.round(kb) + " KB" +
            (maxKB ? " (limit " + maxKB + " KB)" : "") + "."
          );
        } else {
          parts.push("Ready: " + b.w + " × " + b.h + " px, " + Math.round(kb) + " KB.");
        }
      }

      var over = maxKB && !res.fits;
      var under = minKB && res.tooSmall;
      el.verdict.setAttribute("data-tone", over || under ? "bad" : "ok");
      el.verdict.textContent = parts.join(" ");
    }

    /* ------------------------------------------------------------- events */

    function takeFile(file) {
      if (!file) return;
      if (!/^image\//.test(file.type || "") && !/\.(jpe?g|png|webp|bmp)$/i.test(file.name || "")) {
        el.empty.hidden = false;
        el.empty.setAttribute("data-tone", "bad");
        el.empty.textContent = "That is not an image file. Choose a JPEG or a PNG.";
        return;
      }
      loadImage(file).then(
        function (res) {
          if (state.url) URL.revokeObjectURL(state.url);
          state.file = file;
          state.img = res.img;
          state.url = res.url;
          el.src.textContent = file.name;
          el.empty.removeAttribute("data-tone");
          refresh();
        },
        function (err) {
          el.empty.hidden = false;
          el.empty.setAttribute("data-tone", "bad");
          el.empty.textContent = err && err.message ? err.message : "That file could not be read.";
        }
      );
    }

    TK.on(el.file, "change", function () {
      takeFile(el.file.files && el.file.files[0]);
    });

    ["dragenter", "dragover"].forEach(function (ev) {
      TK.on(el.drop, ev, function (e) {
        e.preventDefault();
        el.drop.setAttribute("data-over", "true");
      });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      TK.on(el.drop, ev, function (e) {
        e.preventDefault();
        el.drop.removeAttribute("data-over");
      });
    });
    TK.on(el.drop, "drop", function (e) {
      var dt = e.dataTransfer;
      if (dt && dt.files && dt.files[0]) takeFile(dt.files[0]);
    });

    if (el.preset) {
      TK.on(el.preset, "change", function () {
        applyPresetById(el.preset.value);
      });
    }

    ["w", "h", "min", "max"].forEach(function (k) {
      TK.on(el[k], "input", refresh);
    });
    TK.on(el.unit, "change", function () {
      /* switching units keeps the same printed size: pixels are shown as
         the millimetres they occupy at the chosen resolution */
      var dpi = TK.num(el.dpi.value, 300);
      if (el.unit.value === "mm") {
        el.w.value = String(Math.round((TK.num(el.w.value, 0) / dpi) * MM_PER_INCH * 10) / 10);
        el.h.value = String(Math.round((TK.num(el.h.value, 0) / dpi) * MM_PER_INCH * 10) / 10);
      } else {
        el.w.value = String(mmToPx(TK.num(el.w.value, 35), dpi));
        el.h.value = String(mmToPx(TK.num(el.h.value, 45), dpi));
      }
      refresh();
    });
    TK.on(el.dpi, "change", refresh);
    TK.on(el.type, "change", refresh);
    TK.on(el.fit, "click", function (e) {
      var btn = e.target.closest("button[data-fit]");
      if (!btn) return;
      state.fit = btn.getAttribute("data-fit");
      TK.$$("button", el.fit).forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      refresh();
    });
    TK.on(el.offset, "input", function () {
      state.offset = TK.num(el.offset.value, 0) / 100;
      var v = state.offset;
      el.offsetValue.textContent =
        Math.abs(v) < 0.02 ? "centre" : v < 0 ? "towards the top" : "towards the bottom";
      refresh();
    });

    TK.on(el.clear, "click", function () {
      if (state.url) URL.revokeObjectURL(state.url);
      state.file = null;
      state.img = null;
      state.url = null;
      state.out = null;
      state.result = null;
      state.seq++;
      el.file.value = "";
      el.src.textContent = "no file";
      el.empty.hidden = false;
      el.empty.removeAttribute("data-tone");
      el.empty.textContent = "No picture yet. Drop a file on the left to start.";
      el.work.hidden = true;
      el.status.textContent = "waiting";
      el.download.disabled = true;
    });

    TK.on(el.download, "click", function () {
      if (!state.result || !state.out) {
        TK.toast("Nothing to download yet");
        return;
      }
      var b = box();
      var ext = state.type === "image/png" ? "png" : "jpg";
      TK.download(
        baseName(state.file && state.file.name) + "-" + b.w + "x" + b.h + "." + ext,
        state.result.blob,
        state.type
      );
      TK.toast("Saved " + b.w + " × " + b.h + " " + ext.toUpperCase());
    });

    /* the first preset is the page's subject */
    var all = config.presets || [];
    if (all.length) {
      if (config.lockPreset && el.preset) el.preset.value = all[0].id;
      applyPreset(all[0]);
    } else {
      state.w = 413;
      state.h = 531;
      el.w.value = "413";
      el.h.value = "531";
      el.unit.value = "px";
    }
    refresh();
  }

  /* ------------------------------------------------------------- the checker
     Same measurements, no download: the reader is told whether the file
     they already have will be accepted, and which rule it breaks. */

  function mountChecker(root, config) {
    var state = { file: null, img: null, url: null };

    var presetOptions = (config.presets || [])
      .map(function (p) {
        return '<option value="' + TK.esc(p.id) + '">' + TK.esc(p.label) + "</option>";
      })
      .join("");

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Check a file</b><span class="faint">nothing is uploaded</span></div>' +
      '<div class="pane-b">' +
      '<label class="drop" id="' + config.id + '-drop" for="' + config.id + '-file">' +
      "<b>Drop the photo or signature</b>" +
      "<span>or click to choose it &middot; it is measured in this tab</span>" +
      '<input type="file" id="' + config.id + '-file" accept="image/*">' +
      "</label>" +
      '<div class="field">' +
      '<label class="lbl" for="' + config.id + '-preset"><span>the form you are filling</span></label>' +
      '<select class="sel" id="' + config.id + '-preset">' + presetOptions + "</select>" +
      '<p class="hint" id="' + config.id + '-preset-note"></p>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Verdict</b><span id="' + config.id + '-status" class="faint">waiting</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="' + config.id + '-empty">Choose a file to check it against the current rules.</div>' +
      '<div id="' + config.id + '-work" hidden>' +
      '<div class="statgrid">' +
      '<div class="stat"><span>pixels</span><b id="' + config.id + '-stat-dims">—</b></div>' +
      '<div class="stat"><span>file size</span><b id="' + config.id + '-stat-size">—</b></div>' +
      '<div class="stat"><span>format</span><b id="' + config.id + '-stat-type">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="tbl-wrap"><table class="tbl">' +
      '<thead><tr><th>rule</th><th>needs</th><th>yours</th><th>result</th></tr></thead>' +
      '<tbody id="' + config.id + '-rows"></tbody>' +
      "</table></div>" +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="callout" id="' + config.id + '-verdict"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      file: root.querySelector("#" + config.id + "-file"),
      drop: root.querySelector("#" + config.id + "-drop"),
      preset: root.querySelector("#" + config.id + "-preset"),
      presetNote: root.querySelector("#" + config.id + "-preset-note"),
      empty: root.querySelector("#" + config.id + "-empty"),
      work: root.querySelector("#" + config.id + "-work"),
      status: root.querySelector("#" + config.id + "-status"),
      statDims: root.querySelector("#" + config.id + "-stat-dims"),
      statSize: root.querySelector("#" + config.id + "-stat-size"),
      statType: root.querySelector("#" + config.id + "-stat-type"),
      rows: root.querySelector("#" + config.id + "-rows"),
      verdict: root.querySelector("#" + config.id + "-verdict")
    };

    function findPreset(id) {
      var list = config.presets || [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === id) return list[i];
      }
      return list[0];
    }

    function row(rule, needs, yours, ok) {
      return (
        "<tr>" +
        "<td>" + TK.esc(rule) + "</td>" +
        "<td>" + TK.esc(needs) + "</td>" +
        "<td>" + TK.esc(yours) + "</td>" +
        "<td><span class=\"chip" + (ok ? "" : " sig") + "\">" + (ok ? "pass" : "fail") + "</span></td>" +
        "</tr>"
      );
    }

    function evaluate() {
      if (!state.img || !state.file) return;
      var p = findPreset(el.preset.value);
      el.presetNote.textContent = p && p.note ? p.note : "";
      if (!p) return;

      var w = state.img.naturalWidth;
      var h = state.img.naturalHeight;
      var kb = state.file.size / 1024;
      var wantW = p.unit === "mm" ? mmToPx(p.w, p.dpi || 300) : p.w;
      var wantH = p.unit === "mm" ? mmToPx(p.h, p.dpi || 300) : p.h;
      /* portals state a tolerance, usually ±10%; the preset carries it */
      var tol = p.tolerance == null ? 0 : p.tolerance;
      var loW = Math.round(wantW * (1 - tol));
      var hiW = Math.round(wantW * (1 + tol));
      var loH = Math.round(wantH * (1 - tol));
      var hiH = Math.round(wantH * (1 + tol));

      var dimsOk = w >= loW && w <= hiW && h >= loH && h <= hiH;
      var sizeOk = (!p.minKB || kb >= p.minKB) && (!p.maxKB || kb <= p.maxKB);
      var typeOk = !p.type || !state.file.type || state.file.type === p.type;

      el.statDims.textContent = w + " × " + h;
      el.statSize.textContent = Math.round(kb) + " KB";
      el.statType.textContent = (state.file.type || "unknown").replace("image/", "").replace("jpeg", "jpeg").toUpperCase();
      el.status.textContent = "checked";

      var html = "";
      html += row(
        "pixel size",
        tol
          ? loW + "–" + hiW + " × " + loH + "–" + hiH + " px"
          : wantW + " × " + wantH + " px",
        w + " × " + h + " px",
        dimsOk
      );
      html += row(
        "file size",
        (p.minKB ? p.minKB + " KB" : "no floor") + " – " + (p.maxKB ? p.maxKB + " KB" : "no ceiling"),
        Math.round(kb) + " KB",
        sizeOk
      );
      html += row(
        "format",
        p.type === "image/png" ? "PNG" : "JPEG",
        (state.file.type || "unknown").replace("image/", "").toUpperCase(),
        typeOk
      );
      el.rows.innerHTML = html;

      var fails = [];
      if (!dimsOk) fails.push("the pixel size");
      if (!sizeOk) fails.push("the file size");
      if (!typeOk) fails.push("the format");

      if (fails.length) {
        el.verdict.setAttribute("data-tone", "bad");
        el.verdict.textContent =
          "This file would be rejected: " + fails.join(", ") + " " +
          (fails.length === 1 ? "does" : "do") + " not match " + p.label + ".";
      } else {
        el.verdict.setAttribute("data-tone", "ok");
        el.verdict.textContent = "This file matches every rule for " + p.label + ".";
      }
    }

    function takeFile(file) {
      if (!file) return;
      loadImage(file).then(
        function (res) {
          if (state.url) URL.revokeObjectURL(state.url);
          state.img = res.img;
          state.file = file;
          state.url = res.url;
          el.empty.hidden = true;
          el.work.hidden = false;
          evaluate();
        },
        function (err) {
          el.empty.hidden = false;
          el.empty.setAttribute("data-tone", "bad");
          el.empty.textContent = err && err.message ? err.message : "That file could not be read.";
        }
      );
    }

    TK.on(el.file, "change", function () {
      takeFile(el.file.files && el.file.files[0]);
    });
    ["dragenter", "dragover"].forEach(function (ev) {
      TK.on(el.drop, ev, function (e) {
        e.preventDefault();
        el.drop.setAttribute("data-over", "true");
      });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      TK.on(el.drop, ev, function (e) {
        e.preventDefault();
        el.drop.removeAttribute("data-over");
      });
    });
    TK.on(el.drop, "drop", function (e) {
      var dt = e.dataTransfer;
      if (dt && dt.files && dt.files[0]) takeFile(dt.files[0]);
    });
    TK.on(el.preset, "change", evaluate);

    var list = config.presets || [];
    if (list.length) el.presetNote.textContent = list[0].note || "";
  }

  window.DevPhoto = {
    tool: function (config) {
      return function (root) {
        mount(root, config);
      };
    },
    checker: function (config) {
      return function (root) {
        mountChecker(root, config);
      };
    },
    mmToPx: mmToPx,
    encodeUnder: encodeUnder
  };
})();
