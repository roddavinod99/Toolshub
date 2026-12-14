/* ==========================================================================
   DevstackIO Tools — Favicon Generator
   Turn one square picture into every icon size a site needs, build the .ico
   container by hand, and hand over the HTML and the web manifest.
   ========================================================================== */

(function () {
  "use strict";

  var PNG_SIZES = [
    { size: 16, name: "favicon-16.png", label: "favicon 16x16", where: "browser tab" },
    { size: 32, name: "favicon-32.png", label: "favicon 32x32", where: "browser tab, high dpi" },
    { size: 48, name: "favicon-48.png", label: "favicon 48x48", where: "Windows shortcut" },
    { size: 180, name: "apple-touch-icon.png", label: "apple touch 180x180", where: "iOS home screen" },
    { size: 192, name: "icon-192.png", label: "pwa 192x192", where: "Android home screen" },
    { size: 512, name: "icon-512.png", label: "pwa 512x512", where: "PWA splash, store listing" }
  ];

  var ICO_SIZES = [32, 16];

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

  function canvasBlob(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (!blob) reject(new Error("The browser could not encode the PNG."));
        else resolve(blob);
      }, "image/png");
    });
  }

  function blobBytes(blob) {
    return blob.arrayBuffer().then(function (buf) {
      return new Uint8Array(buf);
    });
  }

  /* --------------------------------------------------------- the ico file */

  /* The ICO container: a six byte header, one sixteen byte directory entry
     per picture, then the picture data itself. The entries here are PNG
     payloads, which every browser from Windows Vista onwards reads. */
  function buildIco(images) {
    var n = images.length;
    var dirBytes = 16 * n;
    var offset = 6 + dirBytes;
    var head = new Uint8Array(6 + dirBytes);
    var dv = new DataView(head.buffer);
    dv.setUint16(0, 0, true); /* reserved */
    dv.setUint16(2, 1, true); /* 1 = icon */
    dv.setUint16(4, n, true); /* how many pictures */
    for (var i = 0; i < n; i++) {
      var p = 6 + 16 * i;
      var size = images[i].size;
      dv.setUint8(p, size >= 256 ? 0 : size); /* 0 means 256 */
      dv.setUint8(p + 1, size >= 256 ? 0 : size);
      dv.setUint8(p + 2, 0); /* 0 = truecolour */
      dv.setUint8(p + 3, 0); /* reserved */
      dv.setUint16(p + 4, 1, true); /* colour planes */
      dv.setUint16(p + 6, 32, true); /* bits per pixel */
      dv.setUint32(p + 8, images[i].data.length, true);
      dv.setUint32(p + 12, offset, true);
      offset += images[i].data.length;
    }
    var out = new Uint8Array(offset);
    out.set(head, 0);
    var pos = 6 + dirBytes;
    for (var j = 0; j < images.length; j++) {
      out.set(images[j].data, pos);
      pos += images[j].data.length;
    }
    return out;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b><span id="favicon-src" class="dat">no file</span></div>' +
      '<div class="pane-b">' +
      '<label class="drop" id="favicon-drop" for="favicon-file">' +
      "<b>Drop a square image here</b>" +
      "<span>or click to choose one &middot; nothing leaves this tab</span>" +
      '<input type="file" id="favicon-file" accept="image/*">' +
      "</label>" +
      '<div class="field">' +
      '<label class="lbl" for="favicon-site"><span>site name</span></label>' +
      '<input class="inp inp--sm" id="favicon-site" type="text" value="My Site">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="favicon-path"><span>file path</span></label>' +
      '<input class="inp inp--sm" id="favicon-path" type="text" value="/">' +
      '<p class="hint">Where the icons will live on the server. The snippets use it.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="favicon-pad"><span>padding for the pwa icons</span><b id="favicon-pad-value">10%</b></label>' +
      '<input class="rng" id="favicon-pad" type="range" min="0" max="25" step="1" value="10">' +
      '<p class="hint">Maskable icons are cropped by the operating system, so the ' +
      "safe zone is the middle 80 percent.</p>" +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="favicon-clear">clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Icons</b><span id="favicon-out" class="dat">waiting</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="favicon-empty">No picture yet. Drop a square image on the left to build the set.</div>' +
      '<div id="favicon-work" style="display:none">' +
      '<div id="favicon-note" class="hint" style="margin-bottom:10px"></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>icon</th><th>used by</th><th class=\"num\">bytes</th><th>view</th><th></th>" +
      "</tr></thead><tbody id=\"favicon-rows\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>HTML</b><span class="dat">paste in the head</span></div>' +
      '<div class="pane-b">' +
      '<div class="out-line" style="margin-bottom:8px"><span>link tags</span>' +
      '<button class="copy" type="button" id="favicon-copy-html">copy</button></div>' +
      '<pre class="out" id="favicon-html">—</pre>' +
      '<div class="out-line" style="margin:12px 0 8px"><span>web manifest</span>' +
      '<button class="copy" type="button" id="favicon-copy-manifest">copy</button></div>' +
      '<pre class="out" id="favicon-manifest">—</pre>' +
      '<div class="btn-row">' +
      '<button class="btn" type="button" id="favicon-download-manifest">download manifest</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      file: root.querySelector("#favicon-file"),
      drop: root.querySelector("#favicon-drop"),
      src: root.querySelector("#favicon-src"),
      site: root.querySelector("#favicon-site"),
      path: root.querySelector("#favicon-path"),
      pad: root.querySelector("#favicon-pad"),
      padValue: root.querySelector("#favicon-pad-value"),
      clear: root.querySelector("#favicon-clear"),
      empty: root.querySelector("#favicon-empty"),
      work: root.querySelector("#favicon-work"),
      note: root.querySelector("#favicon-note"),
      rows: root.querySelector("#favicon-rows"),
      html: root.querySelector("#favicon-html"),
      manifest: root.querySelector("#favicon-manifest"),
      copyHtml: root.querySelector("#favicon-copy-html"),
      copyManifest: root.querySelector("#favicon-copy-manifest"),
      downloadManifest: root.querySelector("#favicon-download-manifest"),
      out: root.querySelector("#favicon-out")
    };

    var state = { file: null, img: null, url: null, icons: [], ico: null };

    function base() {
      var p = String(el.path.value || "/").trim();
      if (!p) p = "/";
      if (p.charAt(p.length - 1) !== "/") p += "/";
      return p;
    }

    function siteName() {
      var n = String(el.site.value || "").trim();
      return n || "My Site";
    }

    /* ------------------------------------------------------- the drawing */

    function drawIcon(size, padPct) {
      var img = state.img;
      var c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      var ctx = c.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      var sw = img.naturalWidth || img.width;
      var sh = img.naturalHeight || img.height;
      var pad = (size * padPct) / 100;
      var box = size - pad * 2;
      var scale = Math.max(box / sw, box / sh);
      var w = sw * scale;
      var h = sh * scale;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      return c;
    }

    function snippets() {
      var b = base();
      var html = [
        '<link rel="icon" href="' + b + 'favicon.ico" sizes="any">',
        '<link rel="icon" type="image/png" sizes="32x32" href="' + b + 'favicon-32.png">',
        '<link rel="icon" type="image/png" sizes="16x16" href="' + b + 'favicon-16.png">',
        '<link rel="apple-touch-icon" sizes="180x180" href="' + b + 'apple-touch-icon.png">',
        '<link rel="manifest" href="' + b + 'site.webmanifest">'
      ].join("\n");
      var manifest = JSON.stringify(
        {
          name: siteName(),
          short_name: siteName(),
          icons: [
            {
              src: b + "icon-192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any"
            },
            {
              src: b + "icon-512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any maskable"
            }
          ],
          theme_color: "#111111",
          background_color: "#111111",
          display: "standalone",
          start_url: b
        },
        null,
        2
      );
      return { html: html, manifest: manifest };
    }

    function paintSnippets() {
      var s = snippets();
      el.html.textContent = s.html;
      el.manifest.textContent = s.manifest;
    }

    /* ------------------------------------------------------------- build */

    function build() {
      if (!state.img) return;
      var pad = TK.num(el.pad.value, 10);
      el.out.textContent = "building…";
      var chain = Promise.resolve();
      var icons = [];
      PNG_SIZES.forEach(function (spec) {
        chain = chain.then(function () {
          var isPwa = spec.size === 192 || spec.size === 512;
          var canvas = drawIcon(spec.size, isPwa ? pad : 0);
          return canvasBlob(canvas).then(function (blob) {
            return blobBytes(blob).then(function (bytes) {
              icons.push({
                key: "png:" + spec.size,
                size: spec.size,
                name: spec.name,
                label: spec.label,
                where: spec.where,
                blob: blob,
                data: bytes,
                bytes: bytes.length,
                url: URL.createObjectURL(blob)
              });
            });
          });
        });
      });
      chain
        .then(function () {
          var icoImages = [];
          ICO_SIZES.forEach(function (size) {
            for (var i = 0; i < icons.length; i++) {
              if (icons[i].key === "png:" + size) {
                icoImages.push({ size: size, data: icons[i].data });
              }
            }
          });
          var bytes = buildIco(icoImages);
          state.icons = icons;
          state.ico = bytes;
          state.icoUrl = URL.createObjectURL(new Blob([bytes], { type: "image/x-icon" }));
          paint();
        })
        .catch(function (err) {
          el.out.textContent = "failed";
          el.note.textContent =
            err && err.message ? err.message : "The icons could not be built.";
        });
    }

    function paint() {
      var sw = state.img.naturalWidth || state.img.width;
      var sh = state.img.naturalHeight || state.img.height;
      var square = sw === sh;
      el.empty.style.display = "none";
      el.work.style.display = "";
      el.out.textContent = state.icons.length + " icons";
      el.note.innerHTML = square
        ? "Source is " + sw + " × " + sh + ". Every icon is a fresh downscale of the original."
        : "Source is " + sw + " × " + sh + ", not square. Each icon takes the middle square of the picture, so the edges are cut off.";

      var rows =
        state.icons
          .map(function (ic) {
            return (
              "<tr>" +
              "<td>" + TK.esc(ic.label) + "</td>" +
              '<td class="faint">' + TK.esc(ic.where) + "</td>" +
              '<td class="num">' + ic.bytes.toLocaleString("en-US") + "</td>" +
              '<td><img src="' + ic.url + '" width="' + (ic.size > 64 ? 48 : ic.size) +
              '" height="' + (ic.size > 64 ? 48 : ic.size) + '" alt="' +
              TK.esc(ic.label) + '" style="image-rendering:auto;border:1px solid var(--rule);border-radius:3px;background:var(--panel-2)"></td>' +
              '<td><button class="copy" type="button" data-file="' + TK.esc(ic.name) + '">download</button></td>' +
              "</tr>"
            );
          })
          .join("") +
        '<tr>' +
        '<td>favicon.ico</td>' +
        '<td class="faint">fallback for every browser</td>' +
        '<td class="num">' + (state.ico ? state.ico.length.toLocaleString("en-US") : "—") + "</td>" +
        '<td><img src="' + (state.icoUrl || "") + '" width="32" height="32" alt="favicon.ico" style="border:1px solid var(--rule);border-radius:3px;background:var(--panel-2)"></td>' +
        '<td><button class="copy" type="button" data-file="favicon.ico">download</button></td>' +
        "</tr>";
      el.rows.innerHTML = rows;
      paintSnippets();
    }

    /* ------------------------------------------------------------ events */

    el.rows.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-file]");
      if (!b) return;
      var name = b.getAttribute("data-file");
      if (name === "favicon.ico") {
        if (!state.ico) return;
        TK.download(name, new Blob([state.ico], { type: "image/x-icon" }), "image/x-icon");
        return;
      }
      for (var i = 0; i < state.icons.length; i++) {
        if (state.icons[i].name === name) {
          TK.download(name, state.icons[i].blob, "image/png");
          return;
        }
      }
    });

    el.pad.addEventListener("input", function () {
      el.padValue.textContent = TK.num(el.pad.value, 10) + "%";
    });
    el.pad.addEventListener("change", build);
    el.site.addEventListener("input", paintSnippets);
    el.path.addEventListener("input", paintSnippets);

    function copyTo(text) {
      TK.copy(text).then(
        function () {
          TK.toast("Copied to clipboard");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    }
    el.copyHtml.addEventListener("click", function () {
      copyTo(snippets().html);
    });
    el.copyManifest.addEventListener("click", function () {
      copyTo(snippets().manifest);
    });
    el.downloadManifest.addEventListener("click", function () {
      TK.download("site.webmanifest", snippets().manifest, "application/manifest+json");
    });

    el.clear.addEventListener("click", function () {
      if (state.url) URL.revokeObjectURL(state.url);
      state = { file: null, img: null, url: null, icons: [], ico: null };
      el.file.value = "";
      el.src.textContent = "no file";
      el.out.textContent = "waiting";
      el.empty.style.display = "";
      el.empty.className = "callout";
      el.empty.textContent = "No picture yet. Drop a square image on the left to build the set.";
      el.work.style.display = "none";
      el.html.textContent = "—";
      el.manifest.textContent = "—";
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
          build();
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
    "<p><b>What it does.</b> One square picture is redrawn at every size a site " +
    "is asked for: 16, 32 and 48 pixels for the browser, 180 for the iOS home " +
    "screen, and 192 and 512 for an installed web app. Each one is a fresh " +
    "downscale of the original, not a resample of a smaller version, so the small " +
    "icons keep their detail.</p>" +
    "<p><b>The ico file.</b> The container is written by hand. It starts with a " +
    "six byte header: two reserved bytes, the type (1 for an icon) and the number " +
    "of pictures. Then comes one sixteen byte directory entry per picture, with " +
    "the width and height, the colour count, the planes, the bit depth, the size " +
    "of the picture data and where that data starts. A width of zero means 256. " +
    "The 32 and 16 pixel pictures are stored as PNG, which every current browser " +
    "reads inside an ico file.</p>" +
    "<p><b>Maskable icons.</b> An installed web app icon is cropped to whatever " +
    "shape the operating system wants, so the 192 and 512 versions are padded. The " +
    "slider changes that padding. The safe zone is the middle 80 percent of the " +
    "icon.</p>" +
    "<p><b>Privacy.</b> The picture is read and redrawn in this tab. Nothing is " +
    "uploaded.</p>";

  TK.mount("favicon", render);
})();
