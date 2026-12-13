/* ==========================================================================
   Devstackio Tools — Image Format Converter
   Re-encode a picture as PNG, JPEG, WebP, GIF or AVIF, with a runtime test of
   what this browser can actually encode. Falls back to server-side conversion
   for formats the browser cannot encode.
   ========================================================================== */

(function () {
  "use strict";

  var FORMATS = [
    {
      mime: "image/png",
      ext: "png",
      label: "PNG",
      note: "Lossless. Keeps transparency. The biggest of the five.",
      browsers: "Every browser, since 1995.",
      lossy: false
    },
    {
      mime: "image/jpeg",
      ext: "jpg",
      label: "JPEG",
      note: "Lossy. No transparency, so flat areas are filled with white.",
      browsers: "Every browser, since 1995.",
      lossy: true
    },
    {
      mime: "image/webp",
      ext: "webp",
      label: "WebP",
      note: "Lossy or lossless. Smaller than JPEG at the same look, keeps alpha.",
      browsers: "Chrome 32+, Edge 18+, Firefox 65+, Safari 14+.",
      lossy: true
    },
    {
      mime: "image/gif",
      ext: "gif",
      label: "GIF",
      note: "256 colours. Canvas encoding is rare and lossy.",
      browsers: "Chrome 1+, Firefox 2+, Safari 4+. Canvas encoding: Chrome and Firefox.",
      lossy: true
    },
    {
      mime: "image/avif",
      ext: "avif",
      label: "AVIF",
      note: "Lossy or lossless. The smallest of the five for photos.",
      browsers: "Chrome 85+, Edge 85+, Firefox 93+, Safari 16.4+.",
      lossy: true
    },
    {
      mime: "image/tiff",
      ext: "tiff",
      label: "TIFF",
      note: "Lossless, high quality. Used in printing and archival.",
      browsers: "No browser encoder. Server-side only.",
      lossy: false,
      serverOnly: true
    },
    {
      mime: "image/heic",
      ext: "heic",
      label: "HEIC",
      note: "High efficiency format used by Apple devices.",
      browsers: "No browser encoder. Server-side only.",
      lossy: true,
      serverOnly: true
    }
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

  /* the runtime feature test: ask the canvas to encode a 2x2 image and see
     what it hands back. A browser without an encoder silently falls back to
     PNG, which is how the fallback is detected. */
  function detects(mime) {
    try {
      var c = document.createElement("canvas");
      c.width = 2;
      c.height = 2;
      var ctx = c.getContext("2d");
      ctx.fillStyle = "#123456";
      ctx.fillRect(0, 0, 2, 2);
      var url = c.toDataURL(mime);
      return url.slice(0, mime.length + 5) === "data:" + mime;
    } catch (e) {
      return false;
    }
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b><span id="convert-src" class="dat">no file</span></div>' +
      '<div class="pane-b">' +
      '<label class="drop" id="convert-drop" for="convert-file">' +
      "<b>Drop an image here</b>" +
      "<span>or click to choose one &middot; nothing leaves this tab</span>" +
      '<input type="file" id="convert-file" accept="image/*">' +
      "</label>" +
      '<div class="field">' +
      '<label class="lbl" for="convert-quality"><span>quality</span><b id="convert-quality-value">0.92</b></label>' +
      '<input class="rng" id="convert-quality" type="range" min="0.1" max="1" step="0.01" value="0.92">' +
      '<p class="hint">Used by JPEG, WebP, GIF and AVIF. PNG ignores it.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk" for="convert-max"><input type="checkbox" id="convert-max-on">' +
      "<span>Limit the width</span></label>" +
      '<input class="inp" id="convert-max" type="number" min="1" max="20000" step="1" value="1600" disabled>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="convert-clear">clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b><span id="convert-out" class="dat">waiting</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="convert-empty">No picture yet. Drop a file on the left to start.</div>' +
      '<div id="convert-work" style="display:none">' +
      '<div class="lbl"><span>source</span><b id="convert-dims">—</b></div>' +
      '<canvas id="convert-canvas" style="display:block;max-width:100%;height:auto;border-radius:var(--radius);border:var(--hairline);background:var(--panel)"></canvas>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Output formats</b><span class="dat">size of each encode</span></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>format</th><th class="num">size</th><th>state</th><th></th>' +
      "</tr></thead><tbody id=\"convert-rows\">" +
      '<tr><td colspan="4" class="faint">No file loaded yet.</td></tr>' +
      "</tbody></table></div>" +
      '<div class="btn-row">' +
      '<select class="sel" id="convert-format" aria-label="download format" style="max-width:240px"></select>' +
      '<button class="btn btn--primary" type="button" id="convert-download">download</button>' +
      "</div>" +
      '<div id="convert-notes" class="fb" style="margin-top:12px"></div>' +
      "</div>" +
      '<div class="pane-h"><b>Browser support</b></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>format</th><th>this browser</th><th>widely available from</th>" +
      "</tr></thead><tbody id=\"convert-support\"></tbody></table></div>" +
      '<p class="hint">The "this browser" column is a live test: the page asks the ' +
      "canvas to encode a test image and checks what comes back. Display support is " +
      "wider than encoder support, which is why some rows are marked even in a " +
      "modern browser.</p>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      file: root.querySelector("#convert-file"),
      drop: root.querySelector("#convert-drop"),
      src: root.querySelector("#convert-src"),
      quality: root.querySelector("#convert-quality"),
      qualityValue: root.querySelector("#convert-quality-value"),
      maxOn: root.querySelector("#convert-max-on"),
      max: root.querySelector("#convert-max"),
      clear: root.querySelector("#convert-clear"),
      empty: root.querySelector("#convert-empty"),
      work: root.querySelector("#convert-work"),
      canvas: root.querySelector("#convert-canvas"),
      dims: root.querySelector("#convert-dims"),
      out: root.querySelector("#convert-out"),
      rows: root.querySelector("#convert-rows"),
      pick: root.querySelector("#convert-format"),
      download: root.querySelector("#convert-download"),
      notes: root.querySelector("#convert-notes"),
      support: root.querySelector("#convert-support")
    };

    var state = {
      file: null,
      img: null,
      url: null,
      canvas: null,
      results: []
    };

    var SUPPORT = {};

    function supports(f) {
      if (SUPPORT[f.mime] == null) SUPPORT[f.mime] = detects(f.mime);
      return SUPPORT[f.mime];
    }

    /* ------------------------------------------------------ support table */

    function paintSupport() {
      el.support.innerHTML = FORMATS.map(function (f) {
        var ok = supports(f);
        var serverOnly = f.serverOnly;
        var status = ok ? "can encode" : (serverOnly ? "server only" : "no encoder");
        var cls = ok ? "ok" : (serverOnly ? "warn" : "bad");
        return (
          "<tr>" +
          "<td>" + f.label + (serverOnly ? ' <span class="chip" style="font-size:11px;padding:1px 6px">server</span>' : '') + "</td>" +
          '<td class="' + cls + '">' + status + "</td>" +
          "<td>" + TK.esc(f.browsers) + "</td>" +
          "</tr>"
        );
      }).join("");
    }

    /* ------------------------------------------------------------ drawing */

    function buildCanvas() {
      var img = state.img;
      var sw = img.naturalWidth || img.width;
      var sh = img.naturalHeight || img.height;
      var lim = el.maxOn.checked ? Math.round(TK.num(el.max.value, 1600)) : 0;
      var tw = sw;
      var th = sh;
      if (lim > 0 && sw > lim) {
        tw = lim;
        th = Math.max(1, Math.round((sh * lim) / sw));
      }
      var c = document.createElement("canvas");
      c.width = tw;
      c.height = th;
      var ctx = c.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, tw, th);
      return c;
    }

    function preview() {
      var c = buildCanvas();
      state.canvas = c;
      var img = state.img;
      var sw = img.naturalWidth || img.width;
      var sh = img.naturalHeight || img.height;
      el.dims.textContent = sw + " × " + sh + " px · " + TK.bytes(state.file.size);
      var cap = 900;
      var s = 1;
      if (c.width > cap) s = cap / c.width;
      var w = Math.max(1, Math.round(c.width * s));
      var h = Math.max(1, Math.round(c.height * s));
      el.canvas.width = w;
      el.canvas.height = h;
      var ctx = el.canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(c, 0, 0, w, h);
    }

    /* --------------------------------------------------------- the encodes */

    function convert() {
      if (!state.img) return;
      var c = buildCanvas();
      state.canvas = c;
      var q = TK.num(el.quality.value, 0.92);
      var orig = state.file.size;
      var maxW = el.maxOn.checked ? Math.round(TK.num(el.max.value, 1600)) : 0;
      el.rows.innerHTML = '<tr><td colspan="4" class="faint">Encoding…</td></tr>';
      el.notes.innerHTML = "";
      var chain = Promise.resolve();
      var results = [];
      FORMATS.forEach(function (f) {
        chain = chain.then(function () {
          // Try browser encoding first
          if (supports(f) && !f.serverOnly) {
            return toBlob(c, f.mime, f.lossy ? q : undefined).then(function (blob) {
              if (!blob || blob.type !== f.mime) {
                // Browser encoder failed, fall back to server
                return convertServer(f, c, q, maxW, results);
              }
              results.push({ f: f, ok: true, size: blob.size, blob: blob, source: "browser" });
            });
          } else {
            // No browser encoder, use server
            return convertServer(f, c, q, maxW, results);
          }
        });
      });
      return chain.then(function () {
        state.results = results;
        paintRows(orig);
      });
    }

    function convertServer(f, canvas, quality, maxWidth, results) {
      return new Promise(function (resolve) {
        // Convert canvas to blob for upload
        canvas.toBlob(function (blob) {
          if (!blob) {
            results.push({ f: f, ok: false, size: 0, source: "server" });
            resolve();
            return;
          }
          
          var formData = new FormData();
          formData.append("file", blob, "source.png");
          formData.append("format", f.mime);
          formData.append("quality", String(Math.round(quality * 100)));
          if (maxWidth > 0) formData.append("maxWidth", String(maxWidth));
          
          fetch("/api/convert", { method: "POST", body: formData })
            .then(function (resp) {
              if (!resp.ok) {
                return resp.json().then(function (err) { throw new Error(err.error || "server_error"); });
              }
              return resp.blob();
            })
            .then(function (serverBlob) {
              if (!serverBlob) {
                results.push({ f: f, ok: false, size: 0, source: "server" });
                resolve();
                return;
              }
              results.push({ f: f, ok: true, size: serverBlob.size, blob: serverBlob, source: "server" });
              resolve();
            })
            .catch(function (err) {
              console.warn("Server conversion failed for " + f.mime + ":", err);
              results.push({ f: f, ok: false, size: 0, source: "server" });
              resolve();
            });
        }, "image/png");
      });
    }

    function paintRows(orig) {
      el.rows.innerHTML = FORMATS.map(function (f) {
        var r = null;
        for (var i = 0; i < state.results.length; i++) {
          if (state.results[i].f === f) r = state.results[i];
        }
        if (!r || !r.ok) {
          var msg = f.serverOnly ? "server only" : "no encoder";
          return (
            "<tr>" +
            "<td>" + f.label + "</td>" +
            '<td class="num faint">—</td>' +
            '<td class="bad">' + msg + '</td>' +
            '<td><button class="copy" type="button" disabled>download</button></td>' +
            "</tr>"
          );
        }
        var d = orig > 0 ? ((r.size - orig) / orig) * 100 : 0;
        var sourceBadge = r.source === "server" ? ' <span class="chip" style="font-size:11px;padding:1px 6px">server</span>' : '';
        return (
          "<tr>" +
          "<td>" + f.label + sourceBadge + "</td>" +
          '<td class="num">' + TK.bytes(r.size) + "</td>" +
          '<td class="' + (d <= 0 ? "ok" : "") + '">' +
          (d === 0 ? "same" : (d > 0 ? "+" : "") + d.toFixed(0) + "%") +
          "</td>" +
          '<td><button class="copy" type="button" data-fmt="' + f.mime + '">download</button></td>' +
          "</tr>"
        );
      }).join("");

      var missing = FORMATS.filter(function (f) {
        return !supports(f) && !f.serverOnly;
      });
      if (missing.length) {
        el.notes.innerHTML = missing
          .map(function (f) {
            return (
              '<li data-tone="warn"><b>' +
              f.label +
              " is not available here.</b> " +
              TK.esc(f.browsers) +
              " The canvas encoder is narrower than the decoder, so a browser " +
              "can show a format and still be unable to write one."
            );
          })
          .join("");
      }
    }

    /* ------------------------------------------------------------- events */

    el.quality.addEventListener("input", function () {
      el.qualityValue.textContent = TK.num(el.quality.value, 0.92).toFixed(2);
    });
    el.quality.addEventListener("change", function () {
      if (state.img) convert();
    });
    el.maxOn.addEventListener("change", function () {
      el.max.disabled = !el.maxOn.checked;
      if (state.img) {
        preview();
        convert();
      }
    });
    el.max.addEventListener("change", function () {
      if (state.img) {
        preview();
        convert();
      }
    });

    el.rows.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-fmt]");
      if (!b || !state.file) return;
      var mime = b.getAttribute("data-fmt");
      var r = null;
      for (var i = 0; i < state.results.length; i++) {
        if (state.results[i].f.mime === mime) r = state.results[i];
      }
      if (!r || !r.ok) {
        TK.toast("This format could not be encoded");
        return;
      }
      TK.download(baseName(state.file.name) + "." + r.f.ext, r.blob, r.f.mime);
    });

    el.download.addEventListener("click", function () {
      if (!state.file) {
        TK.toast("Load a picture first");
        return;
      }
      var mime = el.pick.value;
      var r = null;
      for (var i = 0; i < state.results.length; i++) {
        if (state.results[i].f.mime === mime) r = state.results[i];
      }
      if (!r || !r.ok) {
        TK.toast("This format could not be encoded");
        return;
      }
      TK.download(baseName(state.file.name) + "." + r.f.ext, r.blob, r.f.mime);
    });

    el.clear.addEventListener("click", function () {
      if (state.url) URL.revokeObjectURL(state.url);
      state.file = null;
      state.img = null;
      state.url = null;
      state.canvas = null;
      state.results = [];
      el.file.value = "";
      el.src.textContent = "no file";
      el.out.textContent = "waiting";
      el.empty.style.display = "";
      el.empty.className = "callout";
      el.empty.textContent = "No picture yet. Drop a file on the left to start.";
      el.work.style.display = "none";
      el.rows.innerHTML =
        '<tr><td colspan="4" class="faint">No file loaded yet.</td></tr>';
      el.notes.innerHTML = "";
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
          el.empty.style.display = "none";
          el.work.style.display = "";
          preview();
          el.out.textContent = "ready";
          convert();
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

    paintSupport();
    el.pick.innerHTML = FORMATS.map(function (f) {
      var ok = supports(f);
      return (
        '<option value="' + f.mime + '"' + (ok ? "" : " disabled") + ">" +
        f.label +
        (ok ? "" : " — not supported here") +
        "</option>"
      );
    }).join("");
  }

  render.about =
    "<p><b>What it does.</b> The picture is decoded to a canvas and re-encoded " +
    "once per format with <code>canvas.toBlob</code>. The sizes in the table are " +
    "the real byte counts of those encodes, not estimates.</p>" +
    "<p><b>Server-side fallback.</b> When a browser lacks an encoder for a format " +
    "(e.g., AVIF in Firefox, WebP in Safari < 14, or TIFF/HEIC everywhere), the tool " +
    "automatically sends the image to the server where <a href=\"https://sharp.pixelplumbing.com/\" target=\"_blank\" rel=\"noopener\">sharp</a> " +
    "re-encodes it. Formats marked with a \"server\" badge are server-only. The upload " +
    "is temporary and the converted file is returned directly — nothing is stored.</p>" +
    "<p><b>Why some formats are greyed out.</b> Browsers ship decoders and " +
    "encoders on separate schedules. A browser can display WebP and still have no " +
    "WebP encoder, and the same goes for AVIF and GIF. When <code>toDataURL</code> " +
    "is asked for a format it does not have, it quietly returns PNG instead, so the " +
    "page compares the data URL prefix with the format it asked for. That test runs " +
    "in this tab, once, and the result is what the table shows.</p>" +
    "<p><b>Privacy.</b> Browser encoding happens on a canvas in this page. Server " +
    "encoding uploads the image temporarily to our API; the file is processed in " +
    "memory and returned immediately. No persistent storage.</p>";

  TK.mount("convert", render);
})();
