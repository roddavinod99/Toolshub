/* ==========================================================================
   Devstackio Tools — Colour Blindness Simulator
   Put a design through normal vision, protanopia, deuteranopia,
   tritanopia and achromatopsia, then find the pairs of colours that stop
   being distinguishable along the way.
   ========================================================================== */

(function () {
  "use strict";

  var KINDS = [
    { id: "normal", label: "Normal vision", short: "normal" },
    { id: "protanopia", label: "Protanopia", short: "protan" },
    { id: "deuteranopia", label: "Deuteranopia", short: "deut" },
    { id: "tritanopia", label: "Tritanopia", short: "trit" },
    { id: "achromatopsia", label: "Achromatopsia", short: "achroma" }
  ];

  /* The built-in design: a title, four bars and an accent rule. */
  var SAMPLE = [
    { label: "Q1", hex: "#f77f00" },
    { label: "Q2", hex: "#2f6f4f" },
    { label: "Q3", hex: "#3d82e8" },
    { label: "Q4", hex: "#b3261e" }
  ];
  var SAMPLE_TEXT = "#1f2937";
  var SAMPLE_ACCENT = "#6b4ea8";

  /* ------------------------------------------------------------- helpers */

  function hex(c) {
    return TCL.hex(c);
  }

  function simulate(c, kind) {
    return kind === "normal" ? c : TCL.cvd(c, kind);
  }

  /* Apply the simulation to every pixel of an image buffer. */
  function simulatePixels(imageData, kind) {
    var d = imageData.data;
    for (var i = 0; i < d.length; i += 4) {
      var c = TCL.cvd({ r: d[i], g: d[i + 1], b: d[i + 2], a: 1 }, kind);
      d[i] = c.r;
      d[i + 1] = c.g;
      d[i + 2] = c.b;
    }
    return imageData;
  }

  /* The most common colours in an image, averaged inside each 12 bit
     bucket so nearby shades collapse into one entry. */
  function dominant(imageData, want) {
    var buckets = {};
    var d = imageData.data;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 16) continue;
      var key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
      var b = buckets[key];
      if (!b) {
        b = buckets[key] = { n: 0, r: 0, g: 0, bb: 0 };
      }
      b.n++;
      b.r += d[i];
      b.g += d[i + 1];
      b.bb += d[i + 2];
    }
    var keys = [];
    for (var k in buckets) {
      if (Object.prototype.hasOwnProperty.call(buckets, k)) keys.push(k);
    }
    keys.sort(function (a, b) {
      return buckets[b].n - buckets[a].n;
    });
    var out = [];
    for (var j = 0; j < keys.length && out.length < (want || 8); j++) {
      var b2 = buckets[keys[j]];
      out.push({
        r: Math.round(b2.r / b2.n),
        g: Math.round(b2.g / b2.n),
        b: Math.round(b2.bb / b2.n),
        a: 1,
        n: b2.n
      });
    }
    return out;
  }

  /* The sample card, painted with the given colour map. */
  function cardHtml(map) {
    var bars = "";
    var labels = "";
    for (var i = 0; i < map.blocks.length; i++) {
      var h = 34 + i * 15;
      bars +=
        '<div style="flex:1;background:' + map.blocks[i] + ";height:" + h +
        'px;border-radius:3px 3px 0 0"></div>';
      labels +=
        '<div style="flex:1;color:' + map.text + '">' + map.labels[i] + "</div>";
    }
    return (
      '<div style="background:#ffffff;padding:12px;font-family:var(--ff-mono);font-size:11px">' +
      '<div style="color:' + map.text + ';font-weight:600;margin-bottom:10px">Quarterly revenue</div>' +
      '<div style="display:flex;gap:5px;align-items:flex-end;height:90px">' + bars + "</div>" +
      '<div style="display:flex;gap:5px;margin-top:4px">' + labels + "</div>" +
      '<div style="margin-top:10px;height:8px;border-radius:2px;background:' + map.accent + '"></div>' +
      "</div>"
    );
  }

  /* --------------------------------------------------------------- view */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Design</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>source</span></div>' +
      '<div class="seg" id="cb-sim-source" role="group" aria-label="Design source">' +
      '<button type="button" data-source="card" aria-pressed="true">sample card</button>' +
      '<button type="button" data-source="image" aria-pressed="false">your image</button>' +
      "</div>" +
      "</div>" +
      '<div class="field" id="cb-sim-card-fields">' +
      '<div class="lbl"><span>palette</span>' +
      '<button class="copy" type="button" id="cb-sim-copy-palette">copy</button></div>' +
      '<div id="cb-sim-palette" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(84px,1fr));gap:8px"></div>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="cb-sim-reset">reset sample</button></div>' +
      "</div>" +
      '<div class="field" id="cb-sim-image-fields" style="display:none">' +
      '<div class="lbl"><span>image</span></div>' +
      '<label class="drop" id="cb-sim-drop" for="cb-sim-file">' +
      "<b>Drop an image here, or click to choose</b>" +
      "<span>read in this tab, never uploaded</span>" +
      '<input type="file" id="cb-sim-file" accept="image/*" />' +
      "</label>" +
      '<div class="out-line" id="cb-sim-fileinfo" style="display:none">' +
      '<span id="cb-sim-filename">—</span><b id="cb-sim-filesize">—</b></div>' +
      '<p class="hint">The image is scaled to fit, then every pixel is pushed ' +
      "through the same matrix the swatches use.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="cb-sim-threshold"><span>confusable threshold</span>' +
      "<b>ΔE00</b></label>" +
      '<input class="inp inp--sm" id="cb-sim-threshold" type="number" min="0.1" max="60" ' +
      'step="0.5" value="5">' +
      '<p class="hint">A pair of colours closer than this reads as one colour.</p>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Side by side</b><span id="cb-sim-state" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="cb-sim-panels" style="display:grid;grid-template-columns:' +
      'repeat(auto-fit,minmax(168px,1fr));gap:10px"></div>' +
      '<ul class="fb" id="cb-sim-messages" style="margin-top:14px"></ul>' +
      "</div>" +
      '<div class="pane-h"><b>Colours under each vision</b></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>colour</th><th>normal</th><th>protan</th><th>deut</th>" +
      "<th>trit</th><th>achroma</th>" +
      "</tr></thead><tbody id=\"cb-sim-colors\"></tbody></table></div>" +
      "</div>" +
      '<div class="pane-h"><b>Pairs that collapse</b>' +
      '<button class="copy" type="button" id="cb-sim-copy-report">copy report</button></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>pair</th><th class=\"num\">normal</th><th class=\"num\">protan</th>" +
      "<th class=\"num\">deut</th><th class=\"num\">trit</th><th class=\"num\">achroma</th>" +
      "<th>verdict</th>" +
      "</tr></thead><tbody id=\"cb-sim-pairs\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      source: root.querySelector("#cb-sim-source"),
      cardFields: root.querySelector("#cb-sim-card-fields"),
      imageFields: root.querySelector("#cb-sim-image-fields"),
      palette: root.querySelector("#cb-sim-palette"),
      reset: root.querySelector("#cb-sim-reset"),
      drop: root.querySelector("#cb-sim-drop"),
      file: root.querySelector("#cb-sim-file"),
      fileInfo: root.querySelector("#cb-sim-fileinfo"),
      filename: root.querySelector("#cb-sim-filename"),
      filesize: root.querySelector("#cb-sim-filesize"),
      threshold: root.querySelector("#cb-sim-threshold"),
      panels: root.querySelector("#cb-sim-panels"),
      state: root.querySelector("#cb-sim-state"),
      messages: root.querySelector("#cb-sim-messages"),
      colors: root.querySelector("#cb-sim-colors"),
      pairs: root.querySelector("#cb-sim-pairs")
    };

    var source = "card";
    var palette = [
      SAMPLE[0].hex,
      SAMPLE[1].hex,
      SAMPLE[2].hex,
      SAMPLE[3].hex,
      SAMPLE_TEXT,
      SAMPLE_ACCENT
    ];
    var imageState = null;

    function paletteLabels() {
      return ["Q1", "Q2", "Q3", "Q4", "body", "rule"];
    }

    function renderPalette() {
      el.palette.innerHTML = palette
        .map(function (hx, i) {
          return (
            '<label style="display:block;min-width:0">' +
            '<span style="display:block;font-family:var(--ff-mono);font-size:var(--step--2);' +
            'color:var(--ink-faint);margin-bottom:3px">' + paletteLabels()[i] + "</span>" +
            '<input type="color" id="cb-sim-c' + i + '" data-idx="' + i + '" value="' +
            TK.esc(hx) + '" style="width:100%;height:32px;padding:2px;border:var(--hairline);' +
            'border-radius:var(--radius);background:var(--panel);cursor:pointer">' +
            '<span style="display:block;font-family:var(--ff-mono);font-size:var(--step--2);' +
            'color:var(--ink-faint);margin-top:3px">' + TK.esc(hx.toUpperCase()) + "</span>" +
            "</label>"
          );
        })
        .join("");
    }

    function threshold() {
      var v = parseFloat(el.threshold.value);
      if (!isFinite(v) || v <= 0) v = 5;
      return v;
    }

    /* The colours the tables talk about. */
    function designColours() {
      if (source === "image" && imageState && imageState.colours.length) {
        return imageState.colours;
      }
      var out = [];
      for (var i = 0; i < palette.length; i++) {
        var c = TCL.parse(palette[i]);
        if (c) out.push(c);
      }
      return out;
    }

    function paintPanels() {
      el.panels.innerHTML = KINDS.map(function (k) {
        return (
          "<div>" +
          '<div style="font-family:var(--ff-mono);font-size:var(--step--2);color:var(--ink-dim);' +
          'margin-bottom:4px">' + TK.esc(k.label) + "</div>" +
          '<div id="cb-sim-panel-' + TK.esc(k.id) + '" style="border:var(--hairline);' +
          'border-radius:var(--radius);overflow:hidden;background:#ffffff"></div>' +
          "</div>"
        );
      }).join("");

      if (source === "image") {
        if (!imageState) {
          for (var i = 0; i < KINDS.length; i++) {
            var host = root.querySelector("#cb-sim-panel-" + KINDS[i].id);
            if (host) {
              host.innerHTML =
                '<div style="padding:22px 10px;text-align:center;color:#6b7280;font-size:11px">' +
                "no image yet</div>";
            }
          }
          return;
        }
        drawImagePanels();
        return;
      }

      for (var j = 0; j < KINDS.length; j++) {
        var kind = KINDS[j].id;
        var host2 = root.querySelector("#cb-sim-panel-" + kind);
        if (!host2) continue;
        var map = {
          text: hex(simulate(TCL.parse(palette[4]) || { r: 0, g: 0, b: 0, a: 1 }, kind)),
          accent: hex(simulate(TCL.parse(palette[5]) || { r: 0, g: 0, b: 0, a: 1 }, kind)),
          blocks: [
            hex(simulate(TCL.parse(palette[0]) || { r: 0, g: 0, b: 0, a: 1 }, kind)),
            hex(simulate(TCL.parse(palette[1]) || { r: 0, g: 0, b: 0, a: 1 }, kind)),
            hex(simulate(TCL.parse(palette[2]) || { r: 0, g: 0, b: 0, a: 1 }, kind)),
            hex(simulate(TCL.parse(palette[3]) || { r: 0, g: 0, b: 0, a: 1 }, kind))
          ],
          labels: ["Q1", "Q2", "Q3", "Q4"]
        };
        host2.innerHTML = cardHtml(map);
      }
    }

    function drawImagePanels() {
      var img = imageState.img;
      var maxW = 420;
      var w = img.naturalWidth || img.width || 1;
      var h = img.naturalHeight || img.height || 1;
      var scale = Math.min(1, maxW / w);
      var cw = Math.max(1, Math.round(w * scale));
      var ch = Math.max(1, Math.round(h * scale));

      var base = document.createElement("canvas");
      base.width = cw;
      base.height = ch;
      var bctx = base.getContext("2d");
      bctx.drawImage(img, 0, 0, cw, ch);
      var src = bctx.getImageData(0, 0, cw, ch);

      for (var i = 0; i < KINDS.length; i++) {
        var kind = KINDS[i].id;
        var host = root.querySelector("#cb-sim-panel-" + kind);
        if (!host) continue;
        var canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        canvas.style.width = "100%";
        canvas.style.height = "auto";
        canvas.style.display = "block";
        var ctx = canvas.getContext("2d");
        if (kind === "normal") {
          ctx.putImageData(src, 0, 0);
        } else {
          var copy = new ImageData(new Uint8ClampedArray(src.data), cw, ch);
          simulatePixels(copy, kind);
          ctx.putImageData(copy, 0, 0);
        }
        host.innerHTML = "";
        host.appendChild(canvas);
      }
    }

    /* Every pair of design colours, measured under every kind of vision. */
    function pairData() {
      var list = designColours();
      var th = threshold();
      var out = [];
      for (var a = 0; a < list.length; a++) {
        for (var b = a + 1; b < list.length; b++) {
          var deltas = {};
          var bad = [];
          for (var k = 0; k < KINDS.length; k++) {
            var id = KINDS[k].id;
            var d = TCL.deltaE(simulate(list[a], id), simulate(list[b], id));
            deltas[id] = d;
            if (d < th && id !== "normal") bad.push(KINDS[k].short);
          }
          out.push({ a: list[a], b: list[b], deltas: deltas, bad: bad });
        }
      }
      return out;
    }

    function paintTables() {
      var list = designColours();
      var th = threshold();

      /* Colour table: the same colour under each kind of vision. */
      el.colors.innerHTML = list
        .map(function (c) {
          var cells = "";
          for (var i = 0; i < KINDS.length; i++) {
            var s = simulate(c, KINDS[i].id);
            cells +=
              '<td><span style="display:inline-block;width:11px;height:11px;border-radius:2px;' +
              "vertical-align:-1px;margin-right:5px;background:" + TK.esc(hex(s)) + '"></span>' +
              TK.esc(hex(s).toUpperCase()) + "</td>";
          }
          return "<tr><td>" + TK.esc(hex(c).toUpperCase()) + "</td>" + cells + "</tr>";
        })
        .join("");

      /* Pair table: how far apart two colours stay under each kind. */
      var rows = "";
      var collapses = 0;
      var pairs = pairData();
      for (var p = 0; p < pairs.length; p++) {
        var pair = pairs[p];
        var cells = "";
        for (var k = 0; k < KINDS.length; k++) {
          var kid = KINDS[k].id;
          var d = pair.deltas[kid];
          var under = d < th;
          cells +=
            '<td class="num' + (under ? " bad" : " ok") + '">' + d.toFixed(1) + "</td>";
        }
        if (pair.bad.length) collapses++;
        rows +=
          "<tr>" +
          "<td>" +
          '<span style="display:inline-block;width:11px;height:11px;border-radius:2px;' +
          "vertical-align:-1px;margin-right:4px;background:" + TK.esc(hex(pair.a)) + '"></span>' +
          '<span style="display:inline-block;width:11px;height:11px;border-radius:2px;' +
          "vertical-align:-1px;margin-right:6px;background:" + TK.esc(hex(pair.b)) + '"></span>' +
          TK.esc(hex(pair.a).toUpperCase()) + " / " + TK.esc(hex(pair.b).toUpperCase()) +
          "</td>" +
          cells +
          "<td>" +
          (pair.bad.length
            ? '<span class="bad">same under ' + TK.esc(pair.bad.join(", ")) + "</span>"
            : '<span class="ok">distinct</span>') +
          "</td>" +
          "</tr>";
      }
      el.pairs.innerHTML = rows;

      var msg = "";
      if (collapses) {
        msg =
          '<li data-tone="warn">' + collapses + " of the " +
          list.length + " colours cannot be told apart under at least one kind " +
          "of colour blindness, at a threshold of ΔE " + th +
          ". Give those pairs different lightness, or use a pattern or a label " +
          "as well as a colour.</li>";
      } else {
        msg =
          '<li data-tone="ok">Every pair stays further apart than ΔE ' + th +
          " under all four simulations. Nothing here collapses.</li>";
      }
      msg +=
        '<li data-tone="warn">The simulation uses linear approximations of the ' +
        "dichromacy matrices, applied to gamma encoded sRGB values. It is a " +
        "guide, not a diagnosis.</li>";
      el.messages.innerHTML = msg;
    }

    function paint() {
      paintPanels();
      paintTables();
      el.state.textContent = source === "image" ? "your image" : "sample card";
    }

    /* --- palette editing ------------------------------------------------ */

    el.palette.addEventListener("input", function (e) {
      var idx = e.target.getAttribute("data-idx");
      if (idx === null) return;
      palette[parseInt(idx, 10)] = e.target.value;
      var label = e.target.parentNode.querySelector("span:last-child");
      if (label) label.textContent = e.target.value.toUpperCase();
      paint();
    });

    el.reset.addEventListener("click", function () {
      palette = [
        SAMPLE[0].hex,
        SAMPLE[1].hex,
        SAMPLE[2].hex,
        SAMPLE[3].hex,
        SAMPLE_TEXT,
        SAMPLE_ACCENT
      ];
      renderPalette();
      paint();
    });

    /* --- image ----------------------------------------------------------- */

    el.file.addEventListener("change", function () {
      var file = el.file.files && el.file.files[0];
      if (!file) return;
      el.fileInfo.style.display = "";
      el.filename.textContent = file.name;
      el.filesize.textContent = TK.bytes(file.size);
      TK.readFile(file, "dataurl").then(
        function (dataUrl) {
          var img = new Image();
          img.onload = function () {
            var base = document.createElement("canvas");
            var w = img.naturalWidth || 1;
            var h = img.naturalHeight || 1;
            var scale = Math.min(1, 420 / w);
            base.width = Math.max(1, Math.round(w * scale));
            base.height = Math.max(1, Math.round(h * scale));
            var ctx = base.getContext("2d");
            ctx.drawImage(img, 0, 0, base.width, base.height);
            var data = ctx.getImageData(0, 0, base.width, base.height);
            imageState = { img: img, colours: dominant(data, 8) };
            paint();
            TK.toast("Image loaded");
          };
          img.onerror = function () {
            el.messages.innerHTML =
              '<li data-tone="bad">That file could not be read as an image.</li>';
          };
          img.src = dataUrl;
        },
        function () {
          el.messages.innerHTML =
            '<li data-tone="bad">That file could not be read in this tab.</li>';
        }
      );
    });

    el.threshold.addEventListener(
      "input",
      TK.debounce(function () {
        paintTables();
      }, 120)
    );

    /* --- copy ------------------------------------------------------------ */

    root.querySelector("#cb-sim-copy-palette").addEventListener("click", function () {
      var list = designColours();
      if (!list.length) return TK.toast("Nothing to copy");
      TK.copy(list.map(hex).join(", ")).then(
        function () {
          TK.toast("Palette copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    root.querySelector("#cb-sim-copy-report").addEventListener("click", function () {
      var pairs = pairData();
      if (!pairs.length) return TK.toast("Nothing to copy");
      var lines = ["pair\tnormal\tprotan\tdeut\ttrit\tachroma"];
      for (var i = 0; i < pairs.length; i++) {
        var p = pairs[i];
        lines.push(
          hex(p.a) + " / " + hex(p.b) + "\t" +
          p.deltas.normal.toFixed(1) + "\t" +
          p.deltas.protanopia.toFixed(1) + "\t" +
          p.deltas.deuteranopia.toFixed(1) + "\t" +
          p.deltas.tritanopia.toFixed(1) + "\t" +
          p.deltas.achromatopsia.toFixed(1) +
          (p.bad.length ? "\tsame under " + p.bad.join(", ") : "")
        );
      }
      TK.copy(lines.join("\n")).then(
        function () {
          TK.toast("Report copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    el.source.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-source]");
      if (!btn) return;
      source = btn.getAttribute("data-source");
      var kids = el.source.querySelectorAll("[data-source]");
      for (var i = 0; i < kids.length; i++) {
        kids[i].setAttribute("aria-pressed", kids[i] === btn ? "true" : "false");
      }
      el.cardFields.style.display = source === "card" ? "" : "none";
      el.imageFields.style.display = source === "image" ? "" : "none";
      paint();
    });

    renderPalette();
    paint();
  }

  render.about =
    "<p><b>What the simulation does.</b> Each panel is the same design pushed " +
    "through a 3 by 3 colour matrix and clipped back into sRGB. The " +
    "protanopia, deuteranopia and tritanopia matrices are linear " +
    "approximations of the way the long, medium and short cone channels are " +
    "weighted when one of them is missing or shifted. Achromatopsia is the " +
    "luminance-only matrix, which is what total colour blindness looks like.</p>" +
    "<p><b>How honest is it.</b> Reasonably, but not perfectly. Real " +
    "dichromacy is not a fixed matrix: it depends on the light level, on " +
    "which part of the retina you look at, and on how the two surviving " +
    "channels are used to separate lightness from colour. These matrices are " +
    "the widely used linear approximations, applied here to gamma encoded " +
    "sRGB values rather than to linear light, which makes them a little " +
    "harsher on saturated colours than a full simulation. Use this to catch " +
    "the obvious clashes, not to sign off an accessibility review.</p>" +
    "<p><b>Finding the clashes.</b> The pair table measures every pair of " +
    "colours in the design with CIEDE2000, once per kind of vision. A pair " +
    "whose distance drops below the threshold under one of the simulations " +
    "is flagged: to somebody with that kind of colour blindness the two " +
    "colours are the same colour. For an uploaded image the tool pulls the " +
    "most common colours out of the picture and runs the same test on " +
    "those.</p>" +
    "<p><b>Privacy.</b> The image is read with the browser file API and " +
    "processed in this tab. Nothing is uploaded.</p>";

  TK.mount("cb-sim", render);
})();
