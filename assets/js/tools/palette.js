/* ==========================================================================
   DevstackIO Tools — Palette Extractor
   Quantise a photo and cluster it with k-means in OKLab, then hand back the
   dominant colours with their share of the picture.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLE_MAX = 160; /* the long side of the sampling canvas */
  var SEED = 0x9e3779b9;

  /* ---------------------------------------------------------- colour maths */

  function srgbToLinear(c) {
    c = c / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function linearToSrgb(c) {
    var v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
    return Math.round(TK.clamp(v * 255, 0, 255));
  }

  function rgbToOklab(r, g, b) {
    var lr = srgbToLinear(r);
    var lg = srgbToLinear(g);
    var lb = srgbToLinear(b);
    var l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
    var m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
    var s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;
    var l_ = Math.cbrt(l);
    var m_ = Math.cbrt(m);
    var s_ = Math.cbrt(s);
    return {
      L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
      A: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
      B: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_
    };
  }

  function oklabToRgb(L, A, B) {
    var l_ = L + 0.3963377774 * A + 0.2158037573 * B;
    var m_ = L - 0.1055613458 * A - 0.0638541728 * B;
    var s_ = L - 0.0894841775 * A - 1.291485548 * B;
    var l = l_ * l_ * l_;
    var m = m_ * m_ * m_;
    var s = s_ * s_ * s_;
    return [
      linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
      linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
      linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
    ];
  }

  function hex2(n) {
    var v = Math.round(TK.clamp(n, 0, 255));
    return (v < 16 ? "0" : "") + v.toString(16);
  }

  function toHex(r, g, b) {
    return ("#" + hex2(r) + hex2(g) + hex2(b)).toUpperCase();
  }

  function luminance(r, g, b) {
    return (
      0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b)
    );
  }

  function contrast(rgb, other) {
    var a = luminance(rgb.r, rgb.g, rgb.b);
    var b = luminance(other.r, other.g, other.b);
    var hi = Math.max(a, b);
    var lo = Math.min(a, b);
    return (hi + 0.05) / (lo + 0.05);
  }

  /* ------------------------------------------------------------- the random */

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------------------------------------------------- the algorithm */

  /* bucket the pixels, then cluster the buckets */
  function extract(pixels, k, skipExtremes) {
    var buckets = {};
    var order = [];
    var total = 0;
    var kept = 0;
    for (var i = 0; i < pixels.length; i += 4) {
      var r = pixels[i];
      var g = pixels[i + 1];
      var b = pixels[i + 2];
      var a = pixels[i + 3];
      total++;
      if (a < 8) continue;
      if (skipExtremes) {
        var lum = luminance(r, g, b);
        if (lum > 0.93 || lum < 0.008) continue;
      }
      kept++;
      var key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      var bk = buckets[key];
      if (!bk) {
        bk = { r: 0, g: 0, b: 0, n: 0, L: 0, A: 0, B: 0 };
        buckets[key] = bk;
        order.push(bk);
      }
      bk.r += r;
      bk.g += g;
      bk.b += b;
      bk.n++;
    }
    if (!order.length) return { swatches: [], buckets: 0, total: total, kept: 0 };

    for (var j = 0; j < order.length; j++) {
      var b2 = order[j];
      var mr = b2.r / b2.n;
      var mg = b2.g / b2.n;
      var mb = b2.b / b2.n;
      var lab = rgbToOklab(mr, mg, mb);
      b2.r = mr;
      b2.g = mg;
      b2.b = mb;
      b2.L = lab.L;
      b2.A = lab.A;
      b2.B = lab.B;
    }

    var n = Math.min(k, order.length);

    /* k-means++ seeding: the first centre is picked at random, the rest are
       picked with a probability weighted by the squared distance to the
       nearest centre chosen so far. The random source is seeded, so the same
       picture always gives the same palette. */
    var rand = rng(SEED);
    var centres = [];
    var chosen = {};
    var first = Math.floor(rand() * order.length) % order.length;
    centres.push({ L: order[first].L, A: order[first].A, B: order[first].B });
    chosen[first] = true;
    var d2 = new Float64Array(order.length);
    for (var m = 1; m < n; m++) {
      var sum = 0;
      for (var t = 0; t < order.length; t++) {
        var d = dist2(order[t], centres);
        if (d2[t] === 0 || d < d2[t]) d2[t] = d;
        if (chosen[t]) d2[t] = 0;
        sum += d2[t];
      }
      var pick = 0;
      if (sum > 0) {
        var target = rand() * sum;
        var acc = 0;
        for (var u = 0; u < order.length; u++) {
          acc += d2[u];
          if (acc >= target) {
            pick = u;
            break;
          }
        }
      } else {
        /* every remaining point is already a centre: take the first free one */
        pick = -1;
        for (var v = 0; v < order.length; v++) {
          if (!chosen[v]) {
            pick = v;
            break;
          }
        }
        if (pick < 0) break;
      }
      chosen[pick] = true;
      centres.push({ L: order[pick].L, A: order[pick].A, B: order[pick].B });
    }

    /* Lloyd iterations */
    var assign = new Int32Array(order.length);
    for (var it = 0; it < 40; it++) {
      var moved = 0;
      for (var p = 0; p < order.length; p++) {
        var best = 0;
        var bestD = Infinity;
        for (var c = 0; c < centres.length; c++) {
          var dd = dist2(order[p], centres, c);
          if (dd < bestD) {
            bestD = dd;
            best = c;
          }
        }
        if (assign[p] !== best) {
          assign[p] = best;
          moved++;
        }
      }
      var sums = [];
      for (var q = 0; q < centres.length; q++) {
        sums.push({ L: 0, A: 0, B: 0, n: 0 });
      }
      for (var z = 0; z < order.length; z++) {
        var s = sums[assign[z]];
        s.L += order[z].L * order[z].n;
        s.A += order[z].A * order[z].n;
        s.B += order[z].B * order[z].n;
        s.n += order[z].n;
      }
      for (var w = 0; w < centres.length; w++) {
        if (sums[w].n > 0) {
          centres[w].L = sums[w].L / sums[w].n;
          centres[w].A = sums[w].A / sums[w].n;
          centres[w].B = sums[w].B / sums[w].n;
        }
      }
      if (moved === 0) break;
    }

    /* final counts */
    var counts = [];
    for (var ci = 0; ci < centres.length; ci++) counts.push(0);
    for (var zi = 0; zi < order.length; zi++) counts[assign[zi]] += order[zi].n;

    var swatches = [];
    for (var si = 0; si < centres.length; si++) {
      if (!counts[si]) continue;
      var rgb = oklabToRgb(centres[si].L, centres[si].A, centres[si].B);
      swatches.push({
        hex: toHex(rgb[0], rgb[1], rgb[2]),
        rgb: rgb,
        count: counts[si],
        share: counts[si] / kept
      });
    }
    swatches.sort(function (a, b) {
      return b.count - a.count;
    });

    return {
      swatches: swatches,
      buckets: order.length,
      total: total,
      kept: kept
    };
  }

  function dist2(p, centres, only) {
    var best = Infinity;
    var from = only == null ? 0 : only;
    var to = only == null ? centres.length : only + 1;
    for (var i = from; i < to; i++) {
      var dL = p.L - centres[i].L;
      var dA = p.A - centres[i].A;
      var dB = p.B - centres[i].B;
      var d = dL * dL + dA * dA + dB * dB;
      if (d < best) best = d;
    }
    return best;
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
      '<div class="pane-h"><b>Source</b><span id="palette-src" class="dat">no file</span></div>' +
      '<div class="pane-b">' +
      '<label class="drop" id="palette-drop" for="palette-file">' +
      "<b>Drop a photo here</b>" +
      "<span>or click to choose one &middot; nothing leaves this tab</span>" +
      '<input type="file" id="palette-file" accept="image/*">' +
      "</label>" +
      '<div class="field">' +
      '<label class="lbl" for="palette-count"><span>swatches</span><b id="palette-count-value">6</b></label>' +
      '<input class="rng" id="palette-count" type="range" min="5" max="12" step="1" value="6">' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk" for="palette-extremes"><input type="checkbox" id="palette-extremes">' +
      "<span>Skip near white and near black</span></label>" +
      '<p class="hint">Use this on a photo with a white border or a black bar.</p>' +
      "</div>" +
      '<div class="statgrid">' +
      '<div class="stat"><span>pixels read</span><b id="palette-pixels">—</b></div>' +
      '<div class="stat"><span>quantised</span><b id="palette-buckets">—</b></div>' +
      '<div class="stat"><span>swatches</span><b id="palette-found">—</b></div>' +
      '<div class="stat"><span>top share</span><b id="palette-top">—</b></div>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="palette-clear">clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Palette</b><span id="palette-out" class="dat">waiting</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="palette-empty">No photo yet. Drop a file on the left to pull a palette out of it.</div>' +
      '<div id="palette-work" style="display:none">' +
      '<div id="palette-swatches"></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Export</b><span class="dat">copy what you need</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="palette-prefix"><span>custom property prefix</span></label>' +
      '<input class="inp inp--sm" id="palette-prefix" type="text" value="brand">' +
      "</div>" +
      '<div class="out-line" style="margin-bottom:8px"><span>CSS custom properties</span>' +
      '<button class="copy" type="button" id="palette-copy-css">copy</button></div>' +
      '<pre class="out" id="palette-css">—</pre>' +
      '<div class="out-line" style="margin:12px 0 8px"><span>JSON array</span>' +
      '<button class="copy" type="button" id="palette-copy-json">copy</button></div>' +
      '<pre class="out" id="palette-json">—</pre>' +
      '<div class="out-line" style="margin:12px 0 8px"><span>text list</span>' +
      '<button class="copy" type="button" id="palette-copy-text">copy</button></div>' +
      '<pre class="out" id="palette-text">—</pre>' +
      '<div class="btn-row">' +
      '<button class="btn" type="button" id="palette-download">download JSON</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      file: root.querySelector("#palette-file"),
      drop: root.querySelector("#palette-drop"),
      src: root.querySelector("#palette-src"),
      count: root.querySelector("#palette-count"),
      countValue: root.querySelector("#palette-count-value"),
      extremes: root.querySelector("#palette-extremes"),
      pixels: root.querySelector("#palette-pixels"),
      buckets: root.querySelector("#palette-buckets"),
      found: root.querySelector("#palette-found"),
      top: root.querySelector("#palette-top"),
      clear: root.querySelector("#palette-clear"),
      empty: root.querySelector("#palette-empty"),
      work: root.querySelector("#palette-work"),
      swatches: root.querySelector("#palette-swatches"),
      prefix: root.querySelector("#palette-prefix"),
      css: root.querySelector("#palette-css"),
      json: root.querySelector("#palette-json"),
      text: root.querySelector("#palette-text"),
      copyCss: root.querySelector("#palette-copy-css"),
      copyJson: root.querySelector("#palette-copy-json"),
      copyText: root.querySelector("#palette-copy-text"),
      download: root.querySelector("#palette-download"),
      out: root.querySelector("#palette-out")
    };

    var state = { file: null, img: null, url: null, swatches: [], result: null };

    function prefix() {
      var p = String(el.prefix.value || "brand")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      return p || "brand";
    }

    function exportsFor(list) {
      var pre = prefix();
      var css = ":root {\n";
      list.forEach(function (s, i) {
        css += "  --" + pre + "-" + (i + 1) + ": " + s.hex.toLowerCase() + ";\n";
      });
      css += "}";
      var json = JSON.stringify(
        list.map(function (s) {
          return {
            hex: s.hex,
            rgb: s.rgb,
            share: Math.round(s.share * 10000) / 10000,
            contrastWhite: Math.round(s.cw * 100) / 100,
            contrastBlack: Math.round(s.cb * 100) / 100
          };
        }),
        null,
        2
      );
      var text = list
        .map(function (s) {
          return s.hex + "  " + (s.share * 100).toFixed(1) + "%";
        })
        .join("\n");
      return { css: css, json: json, text: text };
    }

    function paint() {
      var list = state.swatches;
      el.empty.style.display = list.length ? "none" : "";
      el.work.style.display = list.length ? "" : "none";
      if (!list.length) {
        el.out.textContent = "nothing found";
        el.css.textContent = "—";
        el.json.textContent = "—";
        el.text.textContent = "—";
        return;
      }
      el.out.textContent = list.length + " swatches";
      el.swatches.innerHTML = list
        .map(function (s, i) {
          return (
            '<div class="out-line" style="align-items:stretch;padding:0;overflow:hidden" data-share="' +
            (s.share * 100).toFixed(2) +
            '" data-contrast="' +
            s.cw.toFixed(2) +
            ":" +
            s.cb.toFixed(2) +
            '">' +
            '<span style="display:flex;align-items:center;gap:10px;padding:8px 10px;flex:1;min-width:0">' +
            '<i style="display:block;width:34px;height:34px;border-radius:var(--radius);border:1px solid var(--rule);background:' +
            s.hex +
            ';flex:none"></i>' +
            '<b class="mono" style="font-weight:500;color:var(--ink)">' +
            TK.esc(s.hex) +
            "</b>" +
            '<span class="faint" style="font-size:var(--step--2)">' +
            (s.share * 100).toFixed(1) +
            "%</span>" +
            '<span class="faint" style="font-size:var(--step--2)">' +
            s.cw.toFixed(1) +
            ":1 / " +
            s.cb.toFixed(1) +
            ":1</span>" +
            "</span>" +
            '<button class="copy" type="button" data-copy="' +
            TK.esc(s.hex) +
            '" style="align-self:center;margin-right:8px">copy</button>' +
            "</div>"
          );
        })
        .join("");
      var ex = exportsFor(list);
      el.css.textContent = ex.css;
      el.json.textContent = ex.json;
      el.text.textContent = ex.text;
    }

    function run() {
      if (!state.img) return;
      var img = state.img;
      var sw = img.naturalWidth || img.width;
      var sh = img.naturalHeight || img.height;
      var s = 1;
      if (sw > SAMPLE_MAX) s = SAMPLE_MAX / sw;
      if (sh > SAMPLE_MAX) s = Math.min(s, SAMPLE_MAX / sh);
      var w = Math.max(1, Math.round(sw * s));
      var h = Math.max(1, Math.round(sh * s));
      var c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      var ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, h);
      var data = ctx.getImageData(0, 0, w, h).data;
      var k = Math.round(TK.num(el.count.value, 6));
      var res = extract(data, k, el.extremes.checked);
      state.result = res;
      var list = res.swatches.map(function (s) {
        return {
          hex: s.hex,
          rgb: s.rgb,
          share: s.share,
          cw: contrast({ r: s.rgb[0], g: s.rgb[1], b: s.rgb[2] }, { r: 255, g: 255, b: 255 }),
          cb: contrast({ r: s.rgb[0], g: s.rgb[1], b: s.rgb[2] }, { r: 0, g: 0, b: 0 })
        };
      });
      state.swatches = list;
      el.pixels.textContent = TK.fmt(res.total);
      el.buckets.textContent = TK.fmt(res.buckets);
      el.found.textContent = String(list.length);
      el.top.textContent = list.length ? (list[0].share * 100).toFixed(1) + "%" : "—";
      paint();
    }

    el.count.addEventListener("input", function () {
      el.countValue.textContent = String(Math.round(TK.num(el.count.value, 6)));
      run();
    });
    el.extremes.addEventListener("change", run);
    el.prefix.addEventListener("input", function () {
      if (state.swatches.length) paint();
    });

    el.swatches.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-copy]");
      if (!b) return;
      TK.copyFrom(b, b.getAttribute("data-copy"));
    });

    function copyTo(btn, text) {
      TK.copy(text).then(
        function () {
          TK.toast("Copied to clipboard");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    }

    el.copyCss.addEventListener("click", function () {
      if (!state.swatches.length) return TK.toast("Nothing to copy yet");
      copyTo(el.copyCss, exportsFor(state.swatches).css);
    });
    el.copyJson.addEventListener("click", function () {
      if (!state.swatches.length) return TK.toast("Nothing to copy yet");
      copyTo(el.copyJson, exportsFor(state.swatches).json);
    });
    el.copyText.addEventListener("click", function () {
      if (!state.swatches.length) return TK.toast("Nothing to copy yet");
      copyTo(el.copyText, exportsFor(state.swatches).text);
    });

    el.download.addEventListener("click", function () {
      if (!state.swatches.length) {
        TK.toast("Nothing to download yet");
        return;
      }
      TK.download(
        "palette.json",
        exportsFor(state.swatches).json,
        "application/json"
      );
    });

    el.clear.addEventListener("click", function () {
      if (state.url) URL.revokeObjectURL(state.url);
      state.file = null;
      state.img = null;
      state.url = null;
      state.swatches = [];
      state.result = null;
      el.file.value = "";
      el.src.textContent = "no file";
      el.out.textContent = "waiting";
      el.pixels.textContent = "—";
      el.buckets.textContent = "—";
      el.found.textContent = "—";
      el.top.textContent = "—";
      el.empty.style.display = "";
      el.empty.className = "callout";
      el.empty.textContent = "No photo yet. Drop a file on the left to pull a palette out of it.";
      el.work.style.display = "none";
      el.css.textContent = "—";
      el.json.textContent = "—";
      el.text.textContent = "—";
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
    "<p><b>What it does.</b> The photo is scaled down to at most 160 pixels on the " +
    "long side and every pixel is read. Each pixel is quantised into a 5-bit " +
    "bucket per channel, which gives a few thousand colour cells instead of a few " +
    "million pixels. Those cells are then clustered with k-means in OKLab, so the " +
    "distance between two colours is the distance your eye would judge, not the " +
    "distance on a cube.</p>" +
    "<p><b>The clustering.</b> The centres are seeded with k-means++: the first one " +
    "is picked at random and each later one is picked in proportion to how far it " +
    "is from the centres already chosen. Then the cells are reassigned to the " +
    "nearest centre and the centres are moved to the average of their cells, over " +
    "and over until nothing moves. The random source is seeded with a fixed " +
    "number, so the same picture always returns the same palette.</p>" +
    "<p><b>The numbers.</b> The share is the count of pixels in a cluster over the " +
    "number of pixels read. The contrast figures are the WCAG ratio of the " +
    "swatch against white and against black, which tells you whether text on that " +
    "colour will be readable.</p>" +
    "<p><b>Privacy.</b> The picture is read in this tab. Nothing is uploaded.</p>";

  TK.mount("palette", render);
})();
