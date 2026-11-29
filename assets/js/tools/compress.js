/* ==========================================================================
   Devstackio Tools — Image Compressor
   Re-encode a picture at a chosen quality and width, compare the byte
   counts against the original, and keep the smaller file.
   ========================================================================== */

(function () {
  "use strict";

  var FORMATS = [
    { mime: "image/jpeg", ext: "jpg", label: "JPEG", alpha: false },
    { mime: "image/webp", ext: "webp", label: "WebP", alpha: true },
    { mime: "image/png", ext: "png", label: "PNG", alpha: true }
  ];

  /* the quality sweep shown in the comparison table */
  var SWEEP = [0.1, 0.25, 0.4, 0.6, 0.8, 0.95];

  var SUPPORT = {};

  function supports(mime) {
    if (SUPPORT[mime] != null) return SUPPORT[mime];
    var ok = false;
    try {
      var c = document.createElement("canvas");
      c.width = 2;
      c.height = 2;
      var url = c.toDataURL(mime);
      ok = url.slice(0, mime.length + 5) === "data:" + mime;
    } catch (e) {
      ok = false;
    }
    SUPPORT[mime] = ok;
    return ok;
  }

  function fmtFor(mime) {
    for (var i = 0; i < FORMATS.length; i++) {
      if (FORMATS[i].mime === mime) return FORMATS[i];
    }
    return FORMATS[0];
  }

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

  function toBlob(canvas, mime, quality) {
    return new Promise(function (resolve, reject) {
      try {
        canvas.toBlob(
          function (blob) {
            if (!blob) reject(new Error("The browser could not encode " + mime + "."));
            else resolve(blob);
          },
          mime,
          quality
        );
      } catch (e) {
        reject(e);
      }
    });
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b><span id="compress-src" class="dat">no file</span></div>' +
      '<div class="pane-b">' +
      '<label class="drop" id="compress-drop" for="compress-file">' +
      "<b>Drop an image here</b>" +
      "<span>or click to choose one &middot; nothing leaves this tab</span>" +
      '<input type="file" id="compress-file" accept="image/*">' +
      "</label>" +
      '<div class="field">' +
      '<label class="lbl" for="compress-format"><span>output format</span><b id="compress-format-note">—</b></label>' +
      '<select class="sel" id="compress-format"></select>' +
      '<p class="hint">JPEG and WebP are re-encoded at the quality below. PNG is lossless, ' +
      "so the quality slider does not apply to it.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="compress-quality"><span>quality</span><b id="compress-quality-value">0.80</b></label>' +
      '<input class="rng" id="compress-quality" type="range" min="0.05" max="1" step="0.01" value="0.8">' +
      '<p class="hint" id="compress-quality-hint">Lower quality means a smaller file and more artefacts.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk" for="compress-limit"><input type="checkbox" id="compress-limit">' +
      "<span>Limit the width</span></label>" +
      '<input class="inp" id="compress-max" type="number" min="1" max="20000" step="1" value="1600" disabled aria-label="maximum width in pixels">' +
      '<p class="hint">Pixels are never enlarged. Leave the width above the source size to keep the original dimensions.</p>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="compress-clear">clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="compress-out" class="dat">waiting</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="compress-empty">No picture yet. Drop a file on the left to start.</div>' +
      '<div id="compress-work" style="display:none">' +
      '<div class="grid2">' +
      '<div><div class="lbl"><span>original</span><b id="compress-orig-dims">—</b></div>' +
      '<canvas id="compress-orig" style="width:100%;height:auto;border-radius:var(--radius);border:var(--hairline);background:var(--panel)"></canvas></div>' +
      '<div><div class="lbl"><span>compressed</span><b id="compress-new-dims">—</b></div>' +
      '<canvas id="compress-new" style="width:100%;height:auto;border-radius:var(--radius);border:var(--hairline);background:var(--panel)"></canvas></div>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><span>original</span><b id="compress-size-in">—</b></div>' +
      '<div class="stat"><span>compressed</span><b id="compress-size-out">—</b></div>' +
      '<div class="stat stat--sig"><span>saved</span><b id="compress-saved">—</b></div>' +
      '<div class="stat"><span>new size</span><b id="compress-dims">—</b></div>' +
      "</div>" +
      '<div class="meter" id="compress-meter" data-tone="ok" style="margin-top:12px"><i id="compress-meter-fill" style="width:0"></i></div>' +
      '<div class="meter-legend"><span>original</span><span id="compress-meter-note">—</span></div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="compress-download">download</button>' +
      '<button class="btn" type="button" id="compress-copy">copy sizes</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Quality sweep</b><span class="dat">click a row to use it</span></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>quality</th><th class="num">size</th><th class="num">saved</th><th class="num">vs now</th>' +
      "</tr></thead><tbody id=\"compress-compare\">" +
      '<tr><td colspan="4" class="faint">No file loaded yet.</td></tr>' +
      "</tbody></table></div>" +
      '<p class="hint">Every row is a real encode of the same pixels at that quality.</p>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      file: root.querySelector("#compress-file"),
      drop: root.querySelector("#compress-drop"),
      src: root.querySelector("#compress-src"),
      format: root.querySelector("#compress-format"),
      formatNote: root.querySelector("#compress-format-note"),
      quality: root.querySelector("#compress-quality"),
      qualityValue: root.querySelector("#compress-quality-value"),
      qualityHint: root.querySelector("#compress-quality-hint"),
      limit: root.querySelector("#compress-limit"),
      max: root.querySelector("#compress-max"),
      clear: root.querySelector("#compress-clear"),
      empty: root.querySelector("#compress-empty"),
      work: root.querySelector("#compress-work"),
      orig: root.querySelector("#compress-orig"),
      neu: root.querySelector("#compress-new"),
      origDims: root.querySelector("#compress-orig-dims"),
      newDims: root.querySelector("#compress-new-dims"),
      sizeIn: root.querySelector("#compress-size-in"),
      sizeOut: root.querySelector("#compress-size-out"),
      saved: root.querySelector("#compress-saved"),
      dims: root.querySelector("#compress-dims"),
      meter: root.querySelector("#compress-meter"),
      meterFill: root.querySelector("#compress-meter-fill"),
      meterNote: root.querySelector("#compress-meter-note"),
      out: root.querySelector("#compress-out"),
      download: root.querySelector("#compress-download"),
      copy: root.querySelector("#compress-copy"),
      compare: root.querySelector("#compress-compare")
    };

    var state = {
      file: null,
      img: null,
      url: null,
      blob: null,
      canvas: null,
      outW: 0,
      outH: 0,
      busy: false
    };

    /* ------------------------------------------------------------ formats */

    el.format.innerHTML = FORMATS.map(function (f) {
      var ok = supports(f.mime);
      return (
        '<option value="' + f.mime + '"' + (ok ? "" : " disabled") + ">" +
        f.label +
        (ok ? "" : " — not supported by this browser") +
        "</option>"
      );
    }).join("");
    if (!supports("image/jpeg")) {
      el.format.value = "image/webp";
    }

    function currentFormat() {
      return fmtFor(el.format.value);
    }

    /* ------------------------------------------------------------ drawing */

    function maxWidth() {
      if (!el.limit.checked) return null;
      var w = TK.num(el.max.value, 0);
      if (!w || w < 1) return null;
      return Math.min(Math.round(w), 20000);
    }

    function drawOutput() {
      var img = state.img;
      var sw = img.naturalWidth || img.width;
      var sh = img.naturalHeight || img.height;
      var lim = maxWidth();
      var tw = sw;
      var th = sh;
      if (lim && sw > lim) {
        tw = lim;
        th = Math.max(1, Math.round((sh * lim) / sw));
      }
      var c = document.createElement("canvas");
      c.width = tw;
      c.height = th;
      var ctx = c.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      var f = currentFormat();
      if (!f.alpha) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, tw, th);
      }
      ctx.drawImage(img, 0, 0, tw, th);
      return c;
    }

    function drawOriginal() {
      var img = state.img;
      var sw = img.naturalWidth || img.width;
      var sh = img.naturalHeight || img.height;
      var cap = 1400;
      var s = 1;
      if (sw > cap) s = cap / sw;
      var w = Math.max(1, Math.round(sw * s));
      var h = Math.max(1, Math.round(sh * s));
      el.orig.width = w;
      el.orig.height = h;
      var ctx = el.orig.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
    }

    /* --------------------------------------------------------- the encode */

    function quality() {
      return TK.num(el.quality.value, 0.8);
    }

    function run() {
      if (!state.img) return;
      var f = currentFormat();
      if (!supports(f.mime)) {
        el.out.textContent = "not supported";
        return;
      }
      state.busy = true;
      el.out.textContent = "encoding…";
      var canvas = drawOutput();
      var q = quality();
      toBlob(canvas, f.mime, q)
        .then(function (blob) {
          state.blob = blob;
          state.canvas = canvas;
          state.outW = canvas.width;
          state.outH = canvas.height;
          state.busy = false;
          showResult();
          return sweep();
        })
        .catch(function (err) {
          state.busy = false;
          el.out.textContent = "failed";
          el.empty.style.display = "";
          el.empty.className = "callout";
          el.empty.textContent = err && err.message ? err.message : "The encode failed.";
        });
    }

    function showResult() {
      var blob = state.blob;
      var origSize = state.file ? state.file.size : 0;
      el.empty.style.display = "none";
      el.work.style.display = "";
      el.out.textContent = "ready";

      el.sizeIn.textContent = TK.bytes(origSize);
      el.sizeOut.textContent = TK.bytes(blob.size);
      var savedPct = origSize > 0 ? ((origSize - blob.size) / origSize) * 100 : 0;
      el.saved.textContent = (savedPct >= 0 ? "+" : "") + savedPct.toFixed(1) + "%";
      el.saved.style.color = savedPct >= 0 ? "var(--ok)" : "var(--bad)";
      el.dims.textContent = state.outW + " × " + state.outH;
      el.newDims.textContent = state.outW + " × " + state.outH;

      var img = state.img;
      el.origDims.textContent = (img.naturalWidth || img.width) + " × " + (img.naturalHeight || img.height);

      var frac = origSize > 0 ? blob.size / origSize : 1;
      el.meterFill.style.width = TK.clamp(frac * 100, 0, 100) + "%";
      el.meter.setAttribute(
        "data-tone",
        savedPct >= 20 ? "ok" : savedPct > 0 ? "warn" : "bad"
      );
      el.meterNote.textContent =
        (savedPct >= 0 ? "saved " : "grew by ") +
        Math.abs(savedPct).toFixed(1) +
        "% · " +
        TK.bytes(Math.abs(origSize - blob.size));

      el.neu.width = state.outW;
      el.neu.height = state.outH;
      var ctx = el.neu.getContext("2d");
      ctx.clearRect(0, 0, state.outW, state.outH);
      ctx.drawImage(state.canvas, 0, 0);
    }

    /* --------------------------------------------------- the quality sweep */

    function sweep() {
      var f = currentFormat();
      if (!state.img || !supports(f.mime)) {
        el.compare.innerHTML = '<tr><td colspan="4" class="faint">Nothing to compare.</td></tr>';
        return Promise.resolve();
      }
      el.compare.innerHTML =
        '<tr><td colspan="4" class="faint">Measuring…</td></tr>';
      var canvas = drawOutput();
      var origSize = state.file ? state.file.size : 0;
      var chain = Promise.resolve();
      var rows = [];
      SWEEP.forEach(function (q) {
        chain = chain.then(function () {
          return toBlob(canvas, f.mime, q).then(function (b) {
            rows.push({ q: q, size: b.size });
          });
        });
      });
      return chain.then(function () {
        var cur = state.blob ? state.blob.size : 0;
        el.compare.innerHTML = rows
          .map(function (r) {
            var s = origSize > 0 ? ((origSize - r.size) / origSize) * 100 : 0;
            var d = cur > 0 ? ((r.size - cur) / cur) * 100 : 0;
            var tone = d < -1 ? "ok" : d > 1 ? "bad" : "";
            return (
              '<tr data-q="' + r.q + '" style="cursor:pointer" title="use this quality">' +
              "<td>" + r.q.toFixed(2) + "</td>" +
              '<td class="num">' + TK.bytes(r.size) + "</td>" +
              '<td class="num">' + (s >= 0 ? "" : "+") + Math.abs(s).toFixed(1) + "%</td>" +
              '<td class="num ' + tone + '">' +
              (d === 0 ? "same" : (d > 0 ? "+" : "") + d.toFixed(1) + "%") +
              "</td></tr>"
            );
          })
          .join("");
      });
    }

    /* ---------------------------------------------------------- the file */

    function takeFile(file) {
      if (!file) return;
      if (!/^image\//.test(file.type) && !/\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i.test(file.name)) {
        el.src.textContent = "not an image";
        el.empty.style.display = "";
        el.empty.className = "callout";
        el.empty.textContent = "That file is not an image. Pick a PNG, JPEG, WebP, GIF or AVIF.";
        return;
      }
      loadImage(file).then(
        function (res) {
          if (state.url) URL.revokeObjectURL(state.url);
          state.file = file;
          state.img = res.img;
          state.url = res.url;
          el.src.textContent = file.name;
          drawOriginal();
          run();
        },
        function (err) {
          el.src.textContent = "failed";
          el.empty.style.display = "";
          el.empty.className = "callout";
          el.empty.textContent = err && err.message ? err.message : "That file could not be decoded.";
        }
      );
    }

    /* ------------------------------------------------------------ events */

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
      if (!dt) return;
      var f = dt.files && dt.files[0];
      if (f) takeFile(f);
    });

    el.format.addEventListener("change", function () {
      var f = currentFormat();
      el.formatNote.textContent = f.alpha ? "lossy" : "no alpha";
      if (f.alpha === false) {
        el.qualityHint.textContent =
          "JPEG has no alpha channel, so transparent areas are flattened onto white.";
      } else {
        el.qualityHint.textContent =
          f.mime === "image/png"
            ? "PNG is lossless: the file size follows the pixel count, not the slider."
            : "Lower quality means a smaller file and more artefacts.";
      }
      if (state.img) run();
    });

    el.quality.addEventListener("input", function () {
      el.qualityValue.textContent = TK.num(el.quality.value, 0.8).toFixed(2);
    });
    el.quality.addEventListener("change", function () {
      if (state.img) run();
    });

    el.limit.addEventListener("change", function () {
      el.max.disabled = !el.limit.checked;
      if (state.img) run();
    });
    el.max.addEventListener("change", function () {
      if (state.img) run();
    });

    el.clear.addEventListener("click", function () {
      if (state.url) URL.revokeObjectURL(state.url);
      state = { file: null, img: null, url: null, blob: null, canvas: null, outW: 0, outH: 0, busy: false };
      el.file.value = "";
      el.src.textContent = "no file";
      el.out.textContent = "waiting";
      el.empty.style.display = "";
      el.empty.className = "callout";
      el.empty.textContent = "No picture yet. Drop a file on the left to start.";
      el.work.style.display = "none";
      el.compare.innerHTML =
        '<tr><td colspan="4" class="faint">No file loaded yet.</td></tr>';
    });

    el.compare.addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-q]");
      if (!tr) return;
      var q = TK.num(tr.getAttribute("data-q"), 0.8);
      el.quality.value = String(q);
      el.qualityValue.textContent = q.toFixed(2);
      if (state.img) run();
    });

    el.download.addEventListener("click", function () {
      if (!state.blob || !state.file) {
        TK.toast("Nothing to download yet");
        return;
      }
      var f = currentFormat();
      TK.download(baseName(state.file.name) + "-min." + f.ext, state.blob, f.mime);
    });

    el.copy.addEventListener("click", function () {
      if (!state.blob || !state.file) {
        TK.toast("Nothing to copy yet");
        return;
      }
      var f = currentFormat();
      var text =
        "original: " +
        TK.bytes(state.file.size) +
        " (" +
        (state.img.naturalWidth || state.img.width) +
        " × " +
        (state.img.naturalHeight || state.img.height) +
        ")\n" +
        f.label +
        " q" +
        TK.num(el.quality.value, 0.8).toFixed(2) +
        ": " +
        TK.bytes(state.blob.size) +
        " (" +
        state.outW +
        " × " +
        state.outH +
        ")";
      TK.copy(text).then(
        function () {
          TK.toast("Sizes copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });
  }

  render.about =
    "<p><b>What it does.</b> The picture is decoded into a canvas, optionally " +
    "resized, and re-encoded with <code>canvas.toBlob</code> at the quality you " +
    "pick. The byte count that comes back is the real size of the file you will " +
    "get, not an estimate. The sweep at the bottom encodes the same pixels at six " +
    "qualities so you can see where the size curve flattens.</p>" +
    "<p><b>The trade-off.</b> JPEG and WebP are lossy: the encoder throws away " +
    "detail the eye does not need, and the more you throw away the smaller the " +
    "file. PNG is lossless, so its size follows the pixel count and the quality " +
    "slider does nothing. JPEG has no alpha channel, so transparent pixels are " +
    "flattened onto white before encoding.</p>" +
    "<p><b>Privacy.</b> The file is read with the FileReader API and painted on a " +
    "canvas in this tab. Nothing is uploaded and no network request is made.</p>";

  TK.mount("compress", render);
})();
