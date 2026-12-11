/* ==========================================================================
   DevstackIO Tools — Gradient Maker
   Linear, radial and conic gradients with real stop control: a list of
   colours with positions, the geometry, the CSS to copy, a fallback for
   browsers without conic-gradient, and the repeating form.
   ========================================================================== */

(function () {
  "use strict";

  var WHITE = { r: 255, g: 255, b: 255, a: 1 };
  var BLACK = { r: 0, g: 0, b: 0, a: 1 };

  var SIZES_CIRCLE = ["closest-side", "farthest-side"];
  var SIZES_ELLIPSE = ["closest-side", "farthest-side", "closest-corner", "farthest-corner"];

  /* ------------------------------------------------------------- helpers */

  function clampPos(v) {
    var n = parseFloat(v);
    if (!isFinite(n)) return 0;
    return TK.clamp(n, 0, 100);
  }

  /* A number field may be empty while the user is typing. Fall back to a
     sane default rather than snapping the value to zero. */
  function numOr(v, fallback) {
    var n = parseFloat(v);
    return isFinite(n) ? n : fallback;
  }

  function hexOf(c) {
    return TCL.hex(c);
  }

  function sorted(stops) {
    return stops.slice().sort(function (a, b) {
      return a.pos - b.pos;
    });
  }

  function stopList(stops) {
    return sorted(stops)
      .map(function (s) {
        return s.colour + " " + (Math.round(s.pos * 100) / 100) + "%";
      })
      .join(", ");
  }

  /* --------------------------------------------------------------- view */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Gradient</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>type</span></div>' +
      '<div class="seg" id="gradient-type" role="group" aria-label="Gradient type">' +
      '<button type="button" data-type="linear" aria-pressed="true">linear</button>' +
      '<button type="button" data-type="radial" aria-pressed="false">radial</button>' +
      '<button type="button" data-type="conic" aria-pressed="false">conic</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="gradient-stop-0-hex"><span>stops</span>' +
      '<b id="gradient-stop-count">2 stops</b></label>' +
      '<div id="gradient-stops"></div>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="gradient-add">add stop</button></div>' +
      "</div>" +
      '<div class="field" id="gradient-f-linear">' +
      '<label class="lbl" for="gradient-angle"><span>angle</span>' +
      '<b id="gradient-angle-val">90°</b></label>' +
      '<input class="rng" id="gradient-angle" type="range" min="0" max="360" step="1" value="90">' +
      '<p class="hint">0° points up, 90° points right.</p>' +
      "</div>" +
      '<div class="field" id="gradient-f-radial" style="display:none">' +
      '<label class="lbl" for="gradient-shape"><span>shape</span></label>' +
      '<select class="sel" id="gradient-shape">' +
      '<option value="circle">circle</option>' +
      '<option value="ellipse" selected>ellipse</option>' +
      "</select>" +
      '<label class="lbl" for="gradient-size" style="margin-top:12px"><span>size</span></label>' +
      '<select class="sel" id="gradient-size"></select>' +
      '<label class="lbl" for="gradient-x" style="margin-top:12px"><span>position</span>' +
      '<b id="gradient-pos-val">50% 50%</b></label>' +
      '<div class="grid2">' +
      '<input class="inp inp--sm" id="gradient-x" type="number" min="0" max="100" step="1" value="50">' +
      '<input class="inp inp--sm" id="gradient-y" type="number" min="0" max="100" step="1" value="50" aria-label="vertical position">' +
      "</div>" +
      "</div>" +
      '<div class="field" id="gradient-f-conic" style="display:none">' +
      '<label class="lbl" for="gradient-from"><span>start angle</span>' +
      '<b id="gradient-from-val">0°</b></label>' +
      '<input class="rng" id="gradient-from" type="range" min="0" max="360" step="1" value="0">' +
      '<label class="lbl" for="gradient-cx" style="margin-top:12px"><span>centre</span>' +
      '<b id="gradient-cpos-val">50% 50%</b></label>' +
      '<div class="grid2">' +
      '<input class="inp inp--sm" id="gradient-cx" type="number" min="0" max="100" step="1" value="50">' +
      '<input class="inp inp--sm" id="gradient-cy" type="number" min="0" max="100" step="1" value="50" aria-label="centre vertical position">' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b><span id="gradient-state" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="gradient-preview" style="height:220px;border-radius:var(--radius);border:var(--hairline);' +
      'display:grid;place-items:center;font-family:var(--ff-mono);font-size:var(--step--2);padding:12px">' +
      "<span id=\"gradient-preview-text\" style=\"max-width:100%;text-align:center;overflow-wrap:anywhere\"></span>" +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat stat--sig"><span>first to last stop</span><b id="gradient-contrast">—</b></div>' +
      '<div class="stat"><span>grade</span><b id="gradient-grade">—</b></div>' +
      '<div class="stat"><span>stops</span><b id="gradient-nstops">—</b></div>' +
      "</div>" +
      '<ul class="fb" id="gradient-messages" style="margin-top:14px"></ul>' +
      "</div>" +
      '<div class="pane-h"><b>CSS</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>gradient</span>' +
      '<button class="copy" type="button" id="gradient-copy-css">copy</button></div>' +
      '<div class="out" id="gradient-css">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>fallback</span>' +
      '<button class="copy" type="button" id="gradient-copy-fallback">copy</button></div>' +
      '<div class="out" id="gradient-fallback">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>repeating</span>' +
      '<button class="copy" type="button" id="gradient-copy-repeating">copy</button></div>' +
      '<div class="out" id="gradient-repeating">—</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Stops</b></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>stop</th><th>colour</th><th class=\"num\">position</th>" +
      "<th class=\"num\">on white</th><th class=\"num\">on black</th>" +
      "</tr></thead><tbody id=\"gradient-table\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      type: root.querySelector("#gradient-type"),
      stops: root.querySelector("#gradient-stops"),
      count: root.querySelector("#gradient-stop-count"),
      add: root.querySelector("#gradient-add"),
      fLinear: root.querySelector("#gradient-f-linear"),
      fRadial: root.querySelector("#gradient-f-radial"),
      fConic: root.querySelector("#gradient-f-conic"),
      angle: root.querySelector("#gradient-angle"),
      angleVal: root.querySelector("#gradient-angle-val"),
      from: root.querySelector("#gradient-from"),
      fromVal: root.querySelector("#gradient-from-val"),
      shape: root.querySelector("#gradient-shape"),
      size: root.querySelector("#gradient-size"),
      x: root.querySelector("#gradient-x"),
      y: root.querySelector("#gradient-y"),
      posVal: root.querySelector("#gradient-pos-val"),
      cx: root.querySelector("#gradient-cx"),
      cy: root.querySelector("#gradient-cy"),
      cposVal: root.querySelector("#gradient-cpos-val"),
      preview: root.querySelector("#gradient-preview"),
      previewText: root.querySelector("#gradient-preview-text"),
      state: root.querySelector("#gradient-state"),
      contrast: root.querySelector("#gradient-contrast"),
      grade: root.querySelector("#gradient-grade"),
      nstops: root.querySelector("#gradient-nstops"),
      messages: root.querySelector("#gradient-messages"),
      css: root.querySelector("#gradient-css"),
      fallback: root.querySelector("#gradient-fallback"),
      repeating: root.querySelector("#gradient-repeating"),
      table: root.querySelector("#gradient-table")
    };

    var type = "linear";
    var stops = [
      { colour: "#f77f00", pos: 0 },
      { colour: "#3d82e8", pos: 100 }
    ];

    function fillSizes() {
      var list = el.shape.value === "circle" ? SIZES_CIRCLE : SIZES_ELLIPSE;
      var keep = el.size.value;
      el.size.innerHTML = list
        .map(function (s) {
          return '<option value="' + s + '">' + s + "</option>";
        })
        .join("");
      if (list.indexOf(keep) > -1) el.size.value = keep;
    }
    fillSizes();
    el.shape.addEventListener("change", fillSizes);

    /* --- stop list ---------------------------------------------------- */

    function renderStops() {
      el.stops.innerHTML = stops
        .map(function (s, i) {
          var c = TCL.parse(s.colour) || { r: 0, g: 0, b: 0, a: 1 };
          return (
            '<div style="display:grid;grid-template-columns:34px minmax(0,1fr) 66px 26px;' +
            'gap:6px;align-items:center;margin-bottom:6px" data-idx="' + i + '">' +
            '<input type="color" id="gradient-stop-' + i + '-pick" data-field="pick" ' +
            'aria-label="stop ' + (i + 1) + ' colour" ' +
            'value="' + TK.esc(hexOf(c)) + '" style="width:34px;height:30px;padding:2px;' +
            'border:var(--hairline);border-radius:var(--radius);background:var(--panel);cursor:pointer">' +
            '<input class="inp inp--sm" id="gradient-stop-' + i + '-hex" data-field="hex" ' +
            'aria-label="stop ' + (i + 1) + ' colour value" ' +
            'value="' + TK.esc(s.colour) + '" spellcheck="false" autocomplete="off" ' +
            'style="margin:0;min-width:0">' +
            '<input class="inp inp--sm" id="gradient-stop-' + i + '-pos" data-field="pos" ' +
            'aria-label="stop ' + (i + 1) + ' position" ' +
            'type="number" min="0" max="100" step="1" value="' + s.pos + '" ' +
            'style="margin:0;min-width:0">' +
            '<button class="btn btn--quiet btn--sm" type="button" data-action="remove" ' +
            'id="gradient-stop-' + i + '-del" title="remove stop" ' +
            'style="padding:4px 6px"' + (stops.length < 2 ? " disabled" : "") + ">x</button>" +
            "</div>"
          );
        })
        .join("");
      el.count.textContent = stops.length + (stops.length === 1 ? " stop" : " stops");
    }

    el.stops.addEventListener("input", function (e) {
      var row = e.target.closest("[data-idx]");
      if (!row) return;
      var i = parseInt(row.getAttribute("data-idx"), 10);
      if (isNaN(i) || !stops[i]) return;
      var field = e.target.getAttribute("data-field");
      if (field === "pick") {
        stops[i].colour = e.target.value;
        var hexField = row.querySelector('[data-field="hex"]');
        if (hexField) hexField.value = e.target.value;
      } else if (field === "hex") {
        var c = TCL.parse(e.target.value);
        if (!c) return;
        stops[i].colour = hexOf(c);
        var pick = row.querySelector('[data-field="pick"]');
        if (pick) pick.value = hexOf(c);
      } else if (field === "pos") {
        if (String(e.target.value).trim() === "") return;
        var p = clampPos(e.target.value);
        stops[i].pos = p;
        e.target.value = p;
      }
      paint();
    });

    el.stops.addEventListener("click", function (e) {
      var btn = e.target.closest('[data-action="remove"]');
      if (!btn) return;
      var row = btn.closest("[data-idx]");
      var i = parseInt(row.getAttribute("data-idx"), 10);
      if (stops.length < 2) {
        TK.toast("A gradient needs at least one stop");
        return;
      }
      stops.splice(i, 1);
      renderStops();
      paint();
    });

    el.add.addEventListener("click", function () {
      var last = stops[stops.length - 1];
      var pos = 100;
      if (last && last.pos >= 100) pos = Math.max(0, Math.round(last.pos * 0.75));
      stops.push({ colour: last ? last.colour : "#888888", pos: pos });
      renderStops();
      paint();
    });

    /* --- geometry ----------------------------------------------------- */

    el.angle.addEventListener("input", function () {
      el.angleVal.textContent = el.angle.value + "°";
      paint();
    });
    el.from.addEventListener("input", function () {
      el.fromVal.textContent = el.from.value + "°";
      paint();
    });
    ["x", "y", "cx", "cy", "size", "shape"].forEach(function (k) {
      el[k].addEventListener("input", function () {
        el.posVal.textContent = numOr(el.x.value, 50) + "% " + numOr(el.y.value, 50) + "%";
        el.cposVal.textContent = numOr(el.cx.value, 50) + "% " + numOr(el.cy.value, 50) + "%";
        paint();
      });
      el[k].addEventListener("change", function () {
        el.posVal.textContent = numOr(el.x.value, 50) + "% " + numOr(el.y.value, 50) + "%";
        el.cposVal.textContent = numOr(el.cx.value, 50) + "% " + numOr(el.cy.value, 50) + "%";
        paint();
      });
    });

    el.type.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-type]");
      if (!btn) return;
      type = btn.getAttribute("data-type");
      var kids = el.type.querySelectorAll("[data-type]");
      for (var i = 0; i < kids.length; i++) {
        kids[i].setAttribute("aria-pressed", kids[i] === btn ? "true" : "false");
      }
      el.fLinear.style.display = type === "linear" ? "" : "none";
      el.fRadial.style.display = type === "radial" ? "" : "none";
      el.fConic.style.display = type === "conic" ? "" : "none";
      paint();
    });

    /* --- output -------------------------------------------------------- */

    function gradientCss() {
      var list = stopList(stops);
      if (type === "radial") {
        return (
          "radial-gradient(" + el.shape.value + " " + el.size.value + " at " +
          numOr(el.x.value, 50) + "% " + numOr(el.y.value, 50) + "%, " + list + ")"
        );
      }
      if (type === "conic") {
        return (
          "conic-gradient(from " + el.from.value + "deg at " +
          numOr(el.cx.value, 50) + "% " + numOr(el.cy.value, 50) + "%, " + list + ")"
        );
      }
      return "linear-gradient(" + el.angle.value + "deg, " + list + ")";
    }

    function repeatingCss() {
      var list = sorted(stops);
      var first = list[0].pos;
      var last = list[list.length - 1].pos;
      var period = last - first;
      if (!(period > 0)) period = 100;
      var parts = list.map(function (s, i) {
        var q = i === 0 ? 0 : ((s.pos - first) / period) * 100;
        return s.colour + " " + (Math.round(q * 100) / 100) + "%";
      });
      var body = parts.join(", ");
      if (type === "radial") {
        return (
          "repeating-radial-gradient(" + el.shape.value + " " + el.size.value +
          " at " + numOr(el.x.value, 50) + "% " + numOr(el.y.value, 50) + "%, " + body + ")"
        );
      }
      if (type === "conic") {
        return (
          "repeating-conic-gradient(from " + el.from.value + "deg at " +
          numOr(el.cx.value, 50) + "% " + numOr(el.cy.value, 50) + "%, " + body + ")"
        );
      }
      return "repeating-linear-gradient(" + el.angle.value + "deg, " + body + ")";
    }

    function fallbackCss() {
      var list = sorted(stops);
      if (type === "conic") {
        return (
          "background: " + list[0].colour + ";\n" +
          "@supports not (background: conic-gradient(#000, #fff)) {\n" +
          "  background: radial-gradient(circle at " + numOr(el.cx.value, 50) + "% " +
          numOr(el.cy.value, 50) + "%, " + list[0].colour + ", " +
          list[list.length - 1].colour + ");\n" +
          "}"
        );
      }
      var mid = list[Math.floor((list.length - 1) / 2)];
      return "background: " + mid.colour + ";";
    }

    function paint() {
      var list = sorted(stops);
      var css = gradientCss();
      el.css.textContent = "background: " + css + ";";
      el.fallback.textContent = fallbackCss();
      el.repeating.textContent = "background: " + repeatingCss() + ";";

      el.preview.style.background = css;
      var first = TCL.parse(list[0].colour) || WHITE;
      var last = TCL.parse(list[list.length - 1].colour) || BLACK;
      var mid = TCL.parse(list[Math.floor((list.length - 1) / 2)].colour) || WHITE;
      el.previewText.style.color = TCL.bestText(mid);
      el.previewText.textContent = css;

      el.nstops.textContent = String(stops.length);

      var r = TCL.contrast(first, last);
      el.contrast.textContent = r.toFixed(2) + ":1";
      var g = TCL.wcag(r);
      el.grade.textContent = g.label;
      el.grade.className = g.aa ? "ok" : "bad";

      el.state.textContent = type + " · " + stops.length + " stops";

      el.table.innerHTML = list
        .map(function (s, i) {
          var c = TCL.parse(s.colour) || WHITE;
          var cw = TCL.contrast(c, WHITE);
          var cb = TCL.contrast(c, BLACK);
          return (
            "<tr>" +
            "<td>" + (i + 1) + "</td>" +
            "<td>" + TK.esc(s.colour.toUpperCase()) + "</td>" +
            '<td class="num">' + s.pos + "%</td>" +
            '<td class="num">' + cw.toFixed(2) + ":1</td>" +
            '<td class="num">' + cb.toFixed(2) + ":1</td>" +
            "</tr>"
          );
        })
        .join("");

      var notes = [];
      if (r < 4.5) {
        notes.push(
          '<li data-tone="warn">The two end stops are only ' + r.toFixed(2) +
          ":1 apart. Text laid over the gradient has to clear 4.5:1 against " +
          "every part of it, so put the text on a solid panel or add a scrim.</li>"
        );
      } else {
        notes.push(
          '<li data-tone="ok">The two end stops are ' + r.toFixed(2) +
          ":1 apart. The middle of the gradient can still be closer than either " +
          "end, so check the text where it lands.</li>"
        );
      }
      if (type === "conic") {
        var supported = false;
        try {
          supported = !!(window.CSS && CSS.supports && CSS.supports("background", "conic-gradient(#000, #fff)"));
        } catch (e) {
          supported = false;
        }
        notes.push(
          '<li data-tone="' + (supported ? "ok" : "warn") + '">' +
          (supported
            ? "This browser understands conic-gradient. The fallback block is still there for older clients."
            : "This browser does not understand conic-gradient. Use the fallback block.") +
          "</li>"
        );
      }
      el.messages.innerHTML = notes.join("");
    }

    function copyOut(btn, box) {
      TK.copy(box.textContent).then(
        function () {
          TK.toast("Copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    }
    root.querySelector("#gradient-copy-css").addEventListener("click", function () {
      copyOut(this, el.css);
    });
    root.querySelector("#gradient-copy-fallback").addEventListener("click", function () {
      copyOut(this, el.fallback);
    });
    root.querySelector("#gradient-copy-repeating").addEventListener("click", function () {
      copyOut(this, el.repeating);
    });

    renderStops();
    paint();
  }

  render.about =
    "<p><b>What the CSS says.</b> A linear gradient runs along a line at " +
    "the given angle, 0 degrees pointing up and 90 degrees pointing right. A " +
    "radial gradient runs outwards from a centre, and the size keyword " +
    "decides how far it reaches. A conic gradient sweeps around a centre " +
    "instead, which is why it needs a start angle.</p>" +
    "<p><b>Stops.</b> Every stop is a colour and a position along the " +
    "gradient line, 0 percent at the start and 100 percent at the end. Stops " +
    "are written in the order you set them, and the browser clamps positions " +
    "so they never go backwards. The repeating form takes the distance from " +
    "the first stop to the last as the period and maps the stops into it, so " +
    "the pattern tiles without a seam.</p>" +
    "<p><b>Fallbacks.</b> conic-gradient is recent. The fallback block gives " +
    "a flat colour first and then a radial gradient inside an " +
    "<code>@supports not</code> rule, so browsers that cannot read a conic " +
    "gradient still get a gradient rather than a blank box.</p>" +
    "<p><b>Contrast.</b> The ratio shown is between the first and the last " +
    "stop. It is a warning, not a clearance: text over a gradient has to " +
    "clear 4.5:1 against every colour it lands on, and the middle of the " +
    "ramp is often the worst part.</p>" +
    "<p><b>Privacy.</b> Everything runs in this tab. Nothing is uploaded.</p>";

  TK.mount("gradient", render);
})();
