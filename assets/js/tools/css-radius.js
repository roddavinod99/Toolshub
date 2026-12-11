/* ==========================================================================
   DevstackIO Tools — CSS Border Radius
   Set one radius, four corner radii, or the full elliptical form with the
   horizontal and vertical radii separated by a slash.
   ========================================================================== */

(function () {
  "use strict";

  var LABELS = ["top left", "top right", "bottom right", "bottom left"];

  var PRESETS = {
    rounded: { mode: "corners", unit: "px", corners: [[12, 12], [12, 12], [12, 12], [12, 12]] },
    pill: { mode: "uniform", unit: "px", corners: [[100, 100], [100, 100], [100, 100], [100, 100]] },
    circle: { mode: "uniform", unit: "%", corners: [[50, 50], [50, 50], [50, 50], [50, 50]] },
    leaf: { mode: "corners", unit: "px", corners: [[0, 0], [40, 40], [0, 0], [40, 40]] },
    ticket: { mode: "corners", unit: "px", corners: [[0, 0], [24, 24], [0, 0], [24, 24]] },
    blob: {
      mode: "elliptical", unit: "%",
      corners: [[60, 45], [40, 55], [55, 40], [45, 60]]
    }
  };

  function clonePreset(p) {
    return p.corners.map(function (c) { return [c[0], c[1]]; });
  }

  function valueText(mode, unit, corners) {
    if (mode === "uniform") {
      return corners[0][0] + unit;
    }
    if (mode === "corners") {
      var h = corners.map(function (c) { return c[0]; });
      if (h[0] === h[1] && h[1] === h[2] && h[2] === h[3]) return h[0] + unit;
      return h.join(unit + " ") + unit;
    }
    var hs = corners.map(function (c) { return c[0]; });
    var vs = corners.map(function (c) { return c[1]; });
    /* Collapse each axis the same way the corner form does. Eight identical
       numbers are valid CSS but they are not the value a person would write. */
    var hEqual = hs[0] === hs[1] && hs[1] === hs[2] && hs[2] === hs[3];
    var vEqual = vs[0] === vs[1] && vs[1] === vs[2] && vs[2] === vs[3];
    var h = hEqual ? hs[0] + unit : hs.join(unit + " ") + unit;
    var v = vEqual ? vs[0] + unit : vs.join(unit + " ") + unit;
    return h + " / " + v;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Radius</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<div class="lbl"><span>mode</span></div>' +
      '<div class="seg" role="group" aria-label="Border radius mode">' +
      '<button type="button" id="radius-mode-uniform" aria-pressed="false">uniform</button>' +
      '<button type="button" id="radius-mode-corners" aria-pressed="true">per corner</button>' +
      '<button type="button" id="radius-mode-elliptical" aria-pressed="false">elliptical</button>' +
      "</div>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="radius-unit"><span>unit</span></label>' +
      '<select class="sel" id="radius-unit">' +
      '<option value="px">pixels</option>' +
      '<option value="%">percent</option>' +
      "</select>" +
      "</div>" +

      '<div id="radius-controls"></div>' +

      '<div class="samples" style="margin-top:14px">' +
      '<button class="chip" type="button" data-radius-preset="rounded">rounded</button>' +
      '<button class="chip" type="button" data-radius-preset="pill">pill</button>' +
      '<button class="chip" type="button" data-radius-preset="circle">circle</button>' +
      '<button class="chip" type="button" data-radius-preset="leaf">leaf</button>' +
      '<button class="chip" type="button" data-radius-preset="ticket">ticket</button>' +
      '<button class="chip" type="button" data-radius-preset="blob">blob</button>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Preview and CSS</b><span id="radius-mode-out" class="dat">per corner</span></div>' +
      '<div class="pane-b">' +
      '<div style="display:grid;place-items:center;padding:24px 18px;border-radius:var(--radius);background:var(--panel-3)">' +
      '<div id="radius-preview" style="width:min(100%,240px);height:160px;display:grid;place-items:center;border:1px solid var(--signal-line);background:linear-gradient(135deg,var(--signal-soft),var(--accent-soft));color:var(--ink-dim);font-family:var(--ff-mono);font-size:12px;letter-spacing:.04em;text-transform:uppercase">preview</div>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="radius-stat-mode">—</b><span>mode</span></div>' +
      '<div class="stat"><b id="radius-stat-unit">—</b><span>unit</span></div>' +
      '<div class="stat"><b id="radius-stat-max">—</b><span>largest</span></div>' +
      '<div class="stat"><b id="radius-stat-chars">—</b><span>CSS characters</span></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span id="radius-value-title">border-radius</span><button class="copy" type="button" id="radius-copy-value">copy</button></div>' +
      '<pre class="out" id="radius-value" aria-labelledby="radius-value-title" style="white-space:pre-wrap;overflow-wrap:anywhere;margin:0">—</pre>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span id="radius-css-title">full rule</span><button class="copy" type="button" id="radius-copy-css">copy</button></div>' +
      '<pre class="out" id="radius-css" aria-labelledby="radius-css-title" style="white-space:pre-wrap;margin:0">—</pre>' +
      "</div>" +
      '<div class="note">A percentage radius is measured against the box, so 50% on a square gives a circle. The slash separates the horizontal radii from the vertical ones.</div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      modeUniform: root.querySelector("#radius-mode-uniform"),
      modeCorners: root.querySelector("#radius-mode-corners"),
      modeElliptical: root.querySelector("#radius-mode-elliptical"),
      unit: root.querySelector("#radius-unit"),
      controls: root.querySelector("#radius-controls"),
      preview: root.querySelector("#radius-preview"),
      modeOut: root.querySelector("#radius-mode-out"),
      statMode: root.querySelector("#radius-stat-mode"),
      statUnit: root.querySelector("#radius-stat-unit"),
      statMax: root.querySelector("#radius-stat-max"),
      statChars: root.querySelector("#radius-stat-chars"),
      value: root.querySelector("#radius-value"),
      css: root.querySelector("#radius-css"),
      copyValue: root.querySelector("#radius-copy-value"),
      copyCss: root.querySelector("#radius-copy-css")
    };

    var mode = "corners";
    var unit = "px";
    var corners = [[24, 24], [24, 24], [24, 24], [24, 24]];

    function maxForUnit() {
      return unit === "%" ? 100 : 200;
    }

    function slider(id, label, value, corner, axis) {
      return '<div>' +
        '<label class="lbl" for="' + id + '"><span>' + label + "</span><b id=\"" + id + '-v">' +
        value + unit + "</b></label>" +
        '<input class="rng" id="' + id + '" type="range" min="0" max="' + maxForUnit() +
        '" step="1" value="' + value + '" data-corner="' + corner + '" data-axis="' + axis + '">' +
        "</div>";
    }

    function renderControls() {
      var html = "";
      if (mode === "uniform") {
        html =
          '<div class="field">' +
          slider("radius-all", "all corners", corners[0][0], 0, "h") +
          "</div>";
      } else if (mode === "corners") {
        html = '<div class="field"><div class="lbl"><span>corners</span></div>';
        for (var i = 0; i < 4; i++) {
          html += slider("radius-h-" + i, LABELS[i], corners[i][0], i, "h");
        }
        html += "</div>";
      } else {
        html = '<div class="field"><div class="lbl"><span>horizontal / vertical</span></div>';
        for (var j = 0; j < 4; j++) {
          html += '<div class="grid2">' +
            slider("radius-h-" + j, LABELS[j] + " h", corners[j][0], j, "h") +
            slider("radius-v-" + j, LABELS[j] + " v", corners[j][1], j, "v") +
            "</div>";
        }
        html += "</div>";
      }
      el.controls.innerHTML = html;
    }

    function setMode(next) {
      mode = next;
      el.modeUniform.setAttribute("aria-pressed", next === "uniform" ? "true" : "false");
      el.modeCorners.setAttribute("aria-pressed", next === "corners" ? "true" : "false");
      el.modeElliptical.setAttribute("aria-pressed", next === "elliptical" ? "true" : "false");
      el.modeOut.textContent = next === "uniform" ? "uniform" : next === "corners" ? "per corner" : "elliptical";
      renderControls();
      paint();
    }

    function paint() {
      var value = valueText(mode, unit, corners);
      var css = ".shape {\n  border-radius: " + value + ";\n}";
      el.preview.style.borderRadius = value;
      el.value.textContent = value;
      el.css.textContent = css;
      el.statMode.textContent = mode === "uniform" ? "uniform" : mode === "corners" ? "per corner" : "elliptical";
      el.statUnit.textContent = unit === "%" ? "percent" : "pixels";
      var max = 0;
      corners.forEach(function (c) {
        max = Math.max(max, c[0], c[1]);
      });
      el.statMax.textContent = max + unit;
      el.statChars.textContent = String(css.length);
    }

    function updateControl(input) {
      var i = Number(input.getAttribute("data-corner"));
      var axis = input.getAttribute("data-axis");
      var n = Number(input.value);
      if (mode === "uniform") {
        corners = [[n, n], [n, n], [n, n], [n, n]];
      } else if (mode === "corners") {
        corners[i][0] = n;
        corners[i][1] = n;
      } else {
        corners[i][axis === "v" ? 1 : 0] = n;
      }
      var label = root.querySelector("#" + input.id + "-v");
      if (label) label.textContent = n + unit;
      paint();
    }

    el.controls.addEventListener("input", function (e) {
      if (e.target && e.target.getAttribute("data-corner") != null) updateControl(e.target);
    });

    el.unit.addEventListener("change", function () {
      unit = el.unit.value;
      /* A range input clamps a value above its max, so carry the clamped
         number into the state as well. Otherwise the slider would show 100
         while the output still claimed 200. */
      var cap = maxForUnit();
      corners = corners.map(function (c) {
        return [Math.min(cap, c[0]), Math.min(cap, c[1])];
      });
      renderControls();
      paint();
    });

    el.modeUniform.addEventListener("click", function () { setMode("uniform"); });
    el.modeCorners.addEventListener("click", function () { setMode("corners"); });
    el.modeElliptical.addEventListener("click", function () { setMode("elliptical"); });

    TK.$$("[data-radius-preset]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var name = btn.getAttribute("data-radius-preset");
        var p = PRESETS[name];
        if (!p) return;
        mode = p.mode;
        unit = p.unit;
        corners = clonePreset(p);
        el.unit.value = unit;
        el.modeUniform.setAttribute("aria-pressed", mode === "uniform" ? "true" : "false");
        el.modeCorners.setAttribute("aria-pressed", mode === "corners" ? "true" : "false");
        el.modeElliptical.setAttribute("aria-pressed", mode === "elliptical" ? "true" : "false");
        el.modeOut.textContent = mode === "uniform" ? "uniform" : mode === "corners" ? "per corner" : "elliptical";
        renderControls();
        paint();
      });
    });

    el.copyValue.addEventListener("click", function () {
      TK.copyFrom(el.copyValue, el.value.textContent);
    });
    el.copyCss.addEventListener("click", function () {
      TK.copyFrom(el.copyCss, el.css.textContent);
    });

    renderControls();
    paint();
  }

  render.about =
    "<p><b>The four values.</b> The long form of <code>border-radius</code> " +
    "takes the top left, top right, bottom right and bottom left corner in " +
    "that order, clockwise. One value applies to all four; two values repeat " +
    "top left and bottom right, then top right and bottom left; four values " +
    "are used as written. The elliptical form adds a slash and a second set of " +
    "radii for the vertical axis, so each corner can be a different quarter " +
    "ellipse.</p>" +
    "<p><b>Pixels or percent.</b> A pixel radius is absolute. A percentage is " +
    "resolved against the box: the horizontal radius against the width and the " +
    "vertical radius against the height. That is why <code>50%</code> on a " +
    "square is a circle, and why a percentage on a wide box gives an ellipse.</p>" +
    "<p><b>Privacy.</b> The CSS is generated in this tab. Nothing is uploaded " +
    "or stored.</p>";

  TK.mount("css-radius", render);
})();
