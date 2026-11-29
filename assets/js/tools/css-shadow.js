/* ==========================================================================
   Devstackio Tools — CSS Box Shadow
   Stack several box-shadow layers, tune each one, and copy the CSS. The
   preview uses the same value that is written to the output.
   ========================================================================== */

(function () {
  "use strict";

  var PRESETS = {
    soft: [
      { x: 0, y: 12, blur: 28, spread: -6, color: "#000000", alpha: 0.4, inset: false }
    ],
    lifted: [
      { x: 0, y: 1, blur: 2, spread: 0, color: "#000000", alpha: 0.12, inset: false },
      { x: 0, y: 12, blur: 28, spread: -6, color: "#000000", alpha: 0.28, inset: false }
    ],
    hard: [
      { x: 6, y: 6, blur: 0, spread: 0, color: "#111111", alpha: 1, inset: false }
    ],
    glow: [
      { x: 0, y: 0, blur: 24, spread: 4, color: "#f77f00", alpha: 0.55, inset: false }
    ],
    inset: [
      { x: 0, y: 3, blur: 12, spread: 0, color: "#000000", alpha: 0.45, inset: true }
    ],
    layered: [
      { x: 0, y: 1, blur: 1, spread: 0, color: "#000000", alpha: 0.12, inset: false },
      { x: 0, y: 8, blur: 16, spread: -4, color: "#000000", alpha: 0.2, inset: false },
      { x: 0, y: 24, blur: 48, spread: -12, color: "#000000", alpha: 0.18, inset: false }
    ]
  };

  function clone(list) {
    return list.map(function (l) {
      return {
        x: l.x, y: l.y, blur: l.blur, spread: l.spread,
        color: l.color, alpha: l.alpha, inset: l.inset
      };
    });
  }

  function hexRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex));
    if (!m) return { r: 0, g: 0, b: 0 };
    var n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgba(hex, alpha) {
    var c = hexRgb(hex);
    var a = Math.round(alpha * 100) / 100;
    return "rgba(" + c.r + ", " + c.g + ", " + c.b + ", " + a + ")";
  }

  function layerCss(l) {
    return (l.inset ? "inset " : "") + l.x + "px " + l.y + "px " +
      l.blur + "px " + l.spread + "px " + rgba(l.color, l.alpha);
  }

  function shadowValue(layers) {
    return layers.map(layerCss).join(", ");
  }

  function range(id, label, value, min, max, layer, prop, unit) {
    return '<div>' +
      '<label class="lbl" for="' + id + '"><span>' + label + "</span><b id=\"" + id + '-v">' +
      value + unit + "</b></label>" +
      '<input class="rng" id="' + id + '" type="range" min="' + min + '" max="' + max +
      '" step="1" value="' + value + '" data-layer="' + layer + '" data-prop="' + prop + '">' +
      "</div>";
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Layers</b><span id="shadow-count" class="dat">1 layer</span></div>' +
      '<div class="pane-b">' +
      '<div class="samples" id="shadow-presets">' +
      '<button class="chip" type="button" data-shadow-preset="soft">soft</button>' +
      '<button class="chip" type="button" data-shadow-preset="lifted">lifted</button>' +
      '<button class="chip" type="button" data-shadow-preset="hard">hard</button>' +
      '<button class="chip" type="button" data-shadow-preset="glow">glow</button>' +
      '<button class="chip" type="button" data-shadow-preset="inset">inset</button>' +
      '<button class="chip" type="button" data-shadow-preset="layered">layered</button>' +
      "</div>" +
      '<div id="shadow-layers"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="shadow-add">add a layer</button>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="shadow-radius"><span>preview radius</span><b id="shadow-radius-v">24 px</b></label>' +
      '<input class="rng" id="shadow-radius" type="range" min="0" max="80" step="1" value="24">' +
      "</div>" +
      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Preview and CSS</b><span id="shadow-stat-layers" class="dat">1 layer</span></div>' +
      '<div class="pane-b">' +
      '<div style="display:grid;place-items:center;padding:30px 18px;border-radius:var(--radius);background:var(--ink-faint)">' +
      '<div id="shadow-preview" style="width:min(100%,230px);height:150px;background:var(--panel);border-radius:24px;display:grid;place-items:center;color:var(--ink-dim);font-family:var(--ff-mono);font-size:12px;letter-spacing:.04em;text-transform:uppercase">preview</div>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="shadow-stat-count">—</b><span>layers</span></div>' +
      '<div class="stat"><b id="shadow-stat-blur">—</b><span>total blur</span></div>' +
      '<div class="stat"><b id="shadow-stat-spread">—</b><span>total spread</span></div>' +
      '<div class="stat"><b id="shadow-stat-chars">—</b><span>CSS characters</span></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span id="shadow-value-title">box-shadow</span><button class="copy" type="button" id="shadow-copy-value">copy</button></div>' +
      '<pre class="out" id="shadow-value" aria-labelledby="shadow-value-title" style="white-space:pre-wrap;overflow-wrap:anywhere;margin:0">—</pre>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span id="shadow-css-title">full rule</span><button class="copy" type="button" id="shadow-copy-css">copy</button></div>' +
      '<pre class="out" id="shadow-css" aria-labelledby="shadow-css-title" style="white-space:pre-wrap;margin:0">—</pre>' +
      "</div>" +
      '<div class="note">Layers are written in order. The first shadow is painted on top, so a tight dark layer followed by a wide soft layer reads as a raised card.</div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      layers: root.querySelector("#shadow-layers"),
      count: root.querySelector("#shadow-count"),
      presets: root.querySelector("#shadow-presets"),
      add: root.querySelector("#shadow-add"),
      radius: root.querySelector("#shadow-radius"),
      radiusV: root.querySelector("#shadow-radius-v"),
      preview: root.querySelector("#shadow-preview"),
      statLayers: root.querySelector("#shadow-stat-layers"),
      statCount: root.querySelector("#shadow-stat-count"),
      statBlur: root.querySelector("#shadow-stat-blur"),
      statSpread: root.querySelector("#shadow-stat-spread"),
      statChars: root.querySelector("#shadow-stat-chars"),
      value: root.querySelector("#shadow-value"),
      css: root.querySelector("#shadow-css"),
      copyValue: root.querySelector("#shadow-copy-value"),
      copyCss: root.querySelector("#shadow-copy-css")
    };

    var layers = clone(PRESETS.soft);
    var radius = 24;

    function layerMarkup(l, i) {
      return '<div style="border:var(--hairline);border-radius:var(--radius);padding:10px;margin-top:10px">' +
        '<div class="lbl"><span>layer ' + (i + 1) + "</span>" +
        '<span style="display:flex;gap:6px">' +
        '<button class="btn btn--quiet btn--sm" type="button" data-shadow-up="' + i + '" aria-label="Move layer ' + (i + 1) + ' up">up</button>' +
        '<button class="btn btn--quiet btn--sm" type="button" data-shadow-down="' + i + '" aria-label="Move layer ' + (i + 1) + ' down">down</button>' +
        '<button class="btn btn--quiet btn--sm" type="button" data-shadow-remove="' + i + '" aria-label="Remove layer ' + (i + 1) + '">remove</button>' +
        "</span></div>" +
        '<div class="grid2">' +
        range("shadow-x-" + i, "x", l.x, -50, 50, i, "x", " px") +
        range("shadow-y-" + i, "y", l.y, -50, 50, i, "y", " px") +
        range("shadow-blur-" + i, "blur", l.blur, 0, 100, i, "blur", " px") +
        range("shadow-spread-" + i, "spread", l.spread, -50, 50, i, "spread", " px") +
        "</div>" +
        '<div class="grid2" style="margin-top:10px">' +
        '<div>' +
        '<label class="lbl" for="shadow-color-' + i + '"><span>colour</span><b id="shadow-color-v-' + i + '">' + l.color + "</b></label>" +
        '<input class="inp" id="shadow-color-' + i + '" type="color" value="' + l.color + '" data-layer="' + i + '" data-prop="color">' +
        "</div>" +
        '<div>' +
        '<label class="lbl" for="shadow-alpha-' + i + '"><span>opacity</span><b id="shadow-alpha-v-' + i + '">' + Math.round(l.alpha * 100) + "%</b></label>" +
        '<input class="rng" id="shadow-alpha-' + i + '" type="range" min="0" max="1" step="0.01" value="' + l.alpha + '" data-layer="' + i + '" data-prop="alpha">' +
        "</div>" +
        "</div>" +
        '<label class="chk" style="margin-top:8px"><input type="checkbox" id="shadow-inset-' + i + '" data-layer="' + i + '" data-prop="inset"' + (l.inset ? " checked" : "") + "> inset</label>" +
        "</div>";
    }

    function drawLayers() {
      el.layers.innerHTML = layers.map(layerMarkup).join("");
      el.count.textContent = layers.length + (layers.length === 1 ? " layer" : " layers");
    }

    function paint() {
      var value = shadowValue(layers);
      var css = ".card {\n  box-shadow: " + value + ";\n}";
      el.preview.style.boxShadow = value;
      el.preview.style.borderRadius = radius + "px";
      el.value.textContent = value;
      el.css.textContent = css;

      var blur = 0;
      var spread = 0;
      layers.forEach(function (l) {
        blur += l.blur;
        spread += l.spread;
      });
      el.statLayers.textContent = layers.length + (layers.length === 1 ? " layer" : " layers");
      el.statCount.textContent = String(layers.length);
      el.statBlur.textContent = blur + " px";
      el.statSpread.textContent = spread + " px";
      el.statChars.textContent = String(css.length);
    }

    function updateLayer(input) {
      var i = Number(input.getAttribute("data-layer"));
      var prop = input.getAttribute("data-prop");
      if (!layers[i] || !prop) return;
      if (prop === "inset") {
        layers[i].inset = input.checked;
      } else if (prop === "color") {
        layers[i].color = input.value;
        root.querySelector("#shadow-color-v-" + i).textContent = input.value;
      } else if (prop === "alpha") {
        layers[i].alpha = Number(input.value);
        root.querySelector("#shadow-alpha-v-" + i).textContent = Math.round(Number(input.value) * 100) + "%";
      } else {
        layers[i][prop] = Number(input.value);
        var out = root.querySelector("#" + input.id + "-v");
        if (out) out.textContent = input.value + " px";
      }
      paint();
    }

    el.layers.addEventListener("input", function (e) {
      if (e.target && e.target.getAttribute("data-layer") != null) updateLayer(e.target);
    });
    el.layers.addEventListener("change", function (e) {
      if (e.target && e.target.getAttribute("data-layer") != null) updateLayer(e.target);
    });

    el.layers.addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn) return;
      var up = btn.getAttribute("data-shadow-up");
      var down = btn.getAttribute("data-shadow-down");
      var remove = btn.getAttribute("data-shadow-remove");
      if (up != null) {
        var i = Number(up);
        if (i > 0) {
          var tmp = layers[i - 1];
          layers[i - 1] = layers[i];
          layers[i] = tmp;
          drawLayers();
          paint();
        }
      } else if (down != null) {
        var j = Number(down);
        if (j < layers.length - 1) {
          var tmp2 = layers[j + 1];
          layers[j + 1] = layers[j];
          layers[j] = tmp2;
          drawLayers();
          paint();
        }
      } else if (remove != null) {
        if (layers.length <= 1) {
          TK.toast("Keep at least one layer");
          return;
        }
        layers.splice(Number(remove), 1);
        drawLayers();
        paint();
      }
    });

    el.add.addEventListener("click", function () {
      if (layers.length >= 6) {
        TK.toast("Six layers is the limit");
        return;
      }
      layers.push({ x: 0, y: 6, blur: 16, spread: 0, color: "#000000", alpha: 0.2, inset: false });
      drawLayers();
      paint();
    });

    el.presets.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-shadow-preset]");
      if (!btn) return;
      var name = btn.getAttribute("data-shadow-preset");
      if (!PRESETS[name]) return;
      layers = clone(PRESETS[name]);
      drawLayers();
      paint();
    });

    el.radius.addEventListener("input", function () {
      radius = Number(el.radius.value);
      el.radiusV.textContent = radius + " px";
      paint();
    });

    el.copyValue.addEventListener("click", function () {
      TK.copyFrom(el.copyValue, el.value.textContent);
    });
    el.copyCss.addEventListener("click", function () {
      TK.copyFrom(el.copyCss, el.css.textContent);
    });

    drawLayers();
    paint();
  }

  render.about =
    "<p><b>How the value is read.</b> A box-shadow layer is an optional " +
    "<code>inset</code>, then the x and y offset, the blur radius, the spread " +
    "radius and a colour. A positive x moves the shadow right, a positive y " +
    "moves it down, a positive spread grows it and a blur of zero gives a hard " +
    "edge. Multiple layers are comma separated and the first one is painted on " +
    "top.</p>" +
    "<p><b>Why layer them.</b> A single shadow has to choose between a tight " +
    "contact edge and a wide ambient falloff. Two or three layers can do both: " +
    "a small dark layer close to the card, then a wider, softer, lighter one. " +
    "The opacity slider changes only the alpha channel, so the hue stays put.</p>" +
    "<p><b>Privacy.</b> The CSS is assembled in this tab and copied or read by " +
    "you. Nothing is uploaded or stored.</p>";

  TK.mount("css-shadow", render);
})();
