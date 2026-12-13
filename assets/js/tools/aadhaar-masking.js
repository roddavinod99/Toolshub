/* ==========================================================================
   Devstackio Tools — Aadhaar Masking Tool
   Paints solid rectangles over the parts of an identity document that should
   not travel: the 12-digit number, the QR code, the address. The rectangles
   are burned into the pixels of the exported file, so the hidden text is not
   recoverable by selecting it or removing a layer.

   Pointer or keyboard: drag to draw, arrow keys move the last box,
   Delete removes it.
   ========================================================================== */

(function () {
  "use strict";

  function baseName(name) {
    var n = String(name || "document");
    var dot = n.lastIndexOf(".");
    if (dot > 0) n = n.slice(0, dot);
    return n.replace(/[^A-Za-z0-9._-]+/g, "-") || "document";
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
      '<div class="pane-h"><b>Document</b><span id="am-src" class="faint">no file</span></div>' +
      '<div class="pane-b">' +
      '<label class="drop" id="am-drop" for="am-file">' +
      "<b>Drop the Aadhaar image here</b>" +
      "<span>or click to choose &middot; a screenshot, a scan or a photo</span>" +
      '<input type="file" id="am-file" accept="image/*">' +
      "</label>" +
      '<div class="field">' +
      '<div class="lbl"><span>cover with</span></div>' +
      '<div class="seg" id="am-tone">' +
      '<button type="button" data-tone="black" aria-pressed="true">black</button>' +
      '<button type="button" data-tone="white" aria-pressed="false">white</button>' +
      "</div>" +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="am-undo" disabled>undo box</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="am-clear" disabled>clear boxes</button>' +
      "</div>" +
      '<p class="hint">Drag on the document to draw a box. Press <b>Tab</b> to reach the ' +
      "document, then use the arrow keys to move the last box and Delete to remove it.</p>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Masked copy</b><span id="am-status" class="faint">waiting</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="am-empty">No document yet. Nothing is uploaded: the ' +
      "picture is read from your device and written back to it.</div>" +
      '<div id="am-work" hidden>' +
      '<div class="statgrid">' +
      '<div class="stat"><span>document</span><b id="am-stat-size">—</b></div>' +
      '<div class="stat stat--sig"><span>boxes</span><b id="am-stat-count">0</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>press and drag to cover a field</span><b id="am-dims">—</b></div>' +
      '<canvas id="am-canvas" tabindex="0" role="img" ' +
      'aria-label="Document preview. Drag to draw a masking box, arrow keys move it, Delete removes it." ' +
      'style="display:block;width:100%;height:auto;border:var(--hairline);border-radius:var(--radius);background:#fff;touch-action:none"></canvas>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="am-download">download masked PNG</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      file: root.querySelector("#am-file"),
      drop: root.querySelector("#am-drop"),
      src: root.querySelector("#am-src"),
      tone: root.querySelector("#am-tone"),
      undo: root.querySelector("#am-undo"),
      clear: root.querySelector("#am-clear"),
      empty: root.querySelector("#am-empty"),
      work: root.querySelector("#am-work"),
      statSize: root.querySelector("#am-stat-size"),
      statCount: root.querySelector("#am-stat-count"),
      dims: root.querySelector("#am-dims"),
      canvas: root.querySelector("#am-canvas"),
      status: root.querySelector("#am-status"),
      download: root.querySelector("#am-download")
    };

    var state = {
      file: null,
      img: null,
      url: null,
      tone: "black",
      boxes: [],
      drag: null,
      scale: 1
    };

    /* ----------------------------------------------------------- drawing */

    function paint() {
      var ctx = el.canvas.getContext("2d");
      ctx.clearRect(0, 0, el.canvas.width, el.canvas.height);
      if (state.img) {
        ctx.drawImage(state.img, 0, 0, el.canvas.width, el.canvas.height);
      }
      ctx.fillStyle = state.tone === "white" ? "#ffffff" : "#000000";
      for (var i = 0; i < state.boxes.length; i++) {
        var b = state.boxes[i];
        ctx.fillRect(
          b.x * state.scale,
          b.y * state.scale,
          b.w * state.scale,
          b.h * state.scale
        );
      }
      el.statCount.textContent = String(state.boxes.length);
      el.undo.disabled = !state.boxes.length;
      el.clear.disabled = !state.boxes.length;
    }

    /* the display canvas is a scaled copy; every box is stored in source
       pixels so the export is always full resolution */
    function sizeCanvas() {
      if (!state.img) return;
      var iw = state.img.naturalWidth;
      var ih = state.img.naturalHeight;
      var max = 760;
      state.scale = iw > max ? max / iw : 1;
      el.canvas.width = Math.round(iw * state.scale);
      el.canvas.height = Math.round(ih * state.scale);
      el.dims.textContent = iw + " × " + ih + " px";
      paint();
    }

    function pointerPos(e) {
      var rect = el.canvas.getBoundingClientRect();
      var w = rect.width || 1;
      var h = rect.height || 1;
      return {
        x: TK.clamp(((e.clientX - rect.left) * el.canvas.width) / w / state.scale, 0, state.img.naturalWidth),
        y: TK.clamp(((e.clientY - rect.top) * el.canvas.height) / h / state.scale, 0, state.img.naturalHeight)
      };
    }

    function normalise(a, b) {
      var x = Math.min(a.x, b.x);
      var y = Math.min(a.y, b.y);
      return {
        x: x,
        y: y,
        w: Math.abs(b.x - a.x),
        h: Math.abs(b.y - a.y)
      };
    }

    TK.on(el.canvas, "pointerdown", function (e) {
      if (!state.img) return;
      e.preventDefault();
      el.canvas.focus();
      var p = pointerPos(e);
      state.drag = { ox: p.x, oy: p.y };
      state.boxes.push({ x: p.x, y: p.y, w: 0, h: 0 });
      paint();
      el.canvas.setPointerCapture && el.canvas.setPointerCapture(e.pointerId);
    });

    TK.on(el.canvas, "pointermove", function (e) {
      if (!state.drag || !state.img) return;
      var p = pointerPos(e);
      var box = normalise({ x: state.drag.ox, y: state.drag.oy }, p);
      state.boxes[state.boxes.length - 1] = box;
      paint();
    });

    function endDrag() {
      if (!state.drag) return;
      state.drag = null;
      /* a click with no drag leaves a zero box behind; drop it */
      var last = state.boxes[state.boxes.length - 1];
      if (last && (last.w < 3 || last.h < 3)) {
        state.boxes.pop();
        if (!state.boxes.length) TK.toast("Drag to draw a box");
      }
      paint();
    }
    TK.on(el.canvas, "pointerup", endDrag);
    TK.on(el.canvas, "pointercancel", endDrag);

    /* keyboard: arrows move the last box, Delete removes it */
    TK.on(el.canvas, "keydown", function (e) {
      var box = state.boxes[state.boxes.length - 1];
      if (!box) return;
      var step = e.shiftKey ? 20 : 4;
      var moved = true;
      if (e.key === "ArrowLeft") box.x -= step;
      else if (e.key === "ArrowRight") box.x += step;
      else if (e.key === "ArrowUp") box.y -= step;
      else if (e.key === "ArrowDown") box.y += step;
      else if (e.key === "Delete" || e.key === "Backspace") {
        state.boxes.pop();
        paint();
        e.preventDefault();
        TK.announce("Box removed. " + state.boxes.length + " left.");
        return;
      } else moved = false;
      if (!moved) return;
      e.preventDefault();
      box.x = TK.clamp(box.x, 0, state.img.naturalWidth - box.w);
      box.y = TK.clamp(box.y, 0, state.img.naturalHeight - box.h);
      paint();
    });

    TK.on(el.tone, "click", function (e) {
      var btn = e.target.closest("button[data-tone]");
      if (!btn) return;
      state.tone = btn.getAttribute("data-tone");
      TK.$$("button", el.tone).forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      paint();
    });

    TK.on(el.undo, "click", function () {
      state.boxes.pop();
      paint();
    });

    TK.on(el.clear, "click", function () {
      state.boxes = [];
      paint();
    });

    /* ------------------------------------------------------------- output */

    TK.on(el.download, "click", function () {
      if (!state.img) return;
      if (!state.boxes.length) {
        TK.toast("Draw at least one box first");
        return;
      }
      var out = document.createElement("canvas");
      out.width = state.img.naturalWidth;
      out.height = state.img.naturalHeight;
      var ctx = out.getContext("2d");
      ctx.drawImage(state.img, 0, 0);
      ctx.fillStyle = state.tone === "white" ? "#ffffff" : "#000000";
      for (var i = 0; i < state.boxes.length; i++) {
        var b = state.boxes[i];
        /* full opacity: anything translucent or blurred can be reversed */
        ctx.fillRect(b.x, b.y, b.w, b.h);
      }
      out.toBlob(function (blob) {
        if (!blob) {
          TK.toast("The browser could not encode the PNG");
          return;
        }
        TK.download(baseName(state.file && state.file.name) + "-masked.png", blob, "image/png");
        el.status.textContent = "downloaded";
        TK.toast("Saved with " + state.boxes.length + " box(es) burned in");
      }, "image/png");
    });

    /* --------------------------------------------------------------- file */

    function takeFile(file) {
      if (!file) return;
      loadImage(file).then(
        function (res) {
          if (state.url) URL.revokeObjectURL(state.url);
          state.file = file;
          state.img = res.img;
          state.url = res.url;
          state.boxes = [];
          state.drag = null;
          el.src.textContent = file.name;
          el.empty.hidden = true;
          el.work.hidden = false;
          el.status.textContent = "ready";
          el.statSize.textContent =
            state.img.naturalWidth + " × " + state.img.naturalHeight;
          sizeCanvas();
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
  }

  render.about =
    "<p><b>What it does.</b> Covers the parts of an Aadhaar card that should " +
    "not be shared &mdash; the 12-digit number, the QR code, the address " +
    "&mdash; with solid black or white rectangles, then writes a new image " +
    "where those pixels are gone.</p>" +
    "<p><b>Why a solid box and not a blur.</b> Blurring and pixelating are " +
    "reversible: a blurred 12-digit number is recoverable from a high " +
    "resolution source, and a number printed at 300 dpi survives most " +
    "downsampling. A solid fill at full opacity destroys the pixels, which is " +
    "the only thing that actually protects the number.</p>" +
    "<p><b>What is not included.</b> No automatic detection of the Aadhaar " +
    "number. Reading it would need optical character recognition, and a " +
    "recogniser that misses one digit would leave the number on the page while " +
    "telling you it was masked. PDFs are not accepted either &mdash; export " +
    "the page as an image first, because a PDF keeps its own text layer.</p>" +
    "<p><b>Check the export, not the preview.</b> The preview is your audit " +
    "trail before you download. Open the downloaded file once and confirm the " +
    "number is unreadable before you send it anywhere.</p>" +
    "<p><b>Privacy.</b> The document is decoded and rewritten entirely in this " +
    "tab. No upload, no network request, no storage. That is deliberate: " +
    "analytics and advertising scripts must never see an identity document.</p>";

  TK.mount("aadhaar-masking", render);
})();
