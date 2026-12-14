/* ==========================================================================
   DevstackIO Tools — HEX / RGB / HSL converter
   Convert between every notation a designer meets: HEX, RGB, HSL, HSV, CMYK,
   OKLab, OKLCH and Lab, with contrast readouts and a tint/shade ladder.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLES = [
    "#f77f00",
    "#3498db",
    "rebeccapurple",
    "oklch(70% 0.15 200)",
    "hsl(340 70% 55%)",
    "rgb(38 208 124)"
  ];

  function hex2(n) {
    var v = Math.round(TCL.clamp(n, 0, 255));
    return (v < 16 ? "0" : "") + v.toString(16);
  }

  function rows(c) {
    var hsl = TCL.rgbToHsl(c.r, c.g, c.b);
    var hsv = TCL.rgbToHsv(c.r, c.g, c.b);
    var cmyk = TCL.rgbToCmyk(c.r, c.g, c.b);
    var oklab = TCL.rgbToOklab(c.r, c.g, c.b);
    var oklch = TCL.rgbToOklch(c.r, c.g, c.b);
    var lab = TCL.rgbToLab(c.r, c.g, c.b);
    return [
      { id: "hex", label: "HEX", value: TCL.hex(c) },
      { id: "hex8", label: "HEX + alpha", value: TCL.hex8(c) },
      { id: "rgb", label: "RGB", value: TCL.rgb(c) },
      { id: "hsl", label: "HSL", value: TCL.hsl(c) },
      { id: "hsv", label: "HSV", value: TCL.hsv(c) },
      { id: "cmyk", label: "CMYK", value: TCL.cmyk(c) },
      { id: "oklab", label: "OKLab", value: TCL.oklab(c) },
      { id: "oklch", label: "OKLCH", value: TCL.oklch(c) },
      { id: "lab", label: "Lab", value: TCL.lab(c) }
    ];
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Colour</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="hx-copy-all">copy all</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="hx-in"><span>any notation</span>' +
      '<b id="hx-state">—</b></label>' +
      '<input class="inp" id="hx-in" type="text" value="#f77f00" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="#f77f00, rgb(247 127 0), hsl(31 100% 48%), oklch(...)">' +
      '<p class="hint">HEX (3, 4, 6 or 8 digits), RGB, HSL, HSV, CMYK, OKLCH, OKLab, Lab ' +
      "or a CSS colour name.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="hx-picker"><span>picker</span></label>' +
      '<input class="inp" id="hx-picker" type="color" value="#f77f00">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="hx-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b><span id="hx-name" class="dat"></span></div>' +
      '<div class="pane-b">' +
      '<div id="hx-swatch" style="height:120px;border-radius:var(--radius);border:var(--hairline);' +
      'display:grid;place-items:center;font-family:var(--ff-mono);font-size:var(--step--2);' +
      'color:#fff">—</div>' +
      '<div class="statgrid" id="hx-stats" style="margin-top:14px">' +
      '<div class="stat"><span>red</span><b id="hx-r">—</b></div>' +
      '<div class="stat"><span>green</span><b id="hx-g">—</b></div>' +
      '<div class="stat"><span>blue</span><b id="hx-b">—</b></div>' +
      '<div class="stat"><span>alpha</span><b id="hx-a">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Contrast</b><span id="hx-grade" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>against</th><th class=\"num\">ratio</th><th>grade</th>" +
      "</tr></thead><tbody id=\"hx-contrast\">" +
      '<tr><td>white</td><td class="num" id="hx-cw">—</td><td id="hx-cwg">—</td></tr>' +
      '<tr><td>black</td><td class="num" id="hx-cb">—</td><td id="hx-cbg">—</td></tr>' +
      "</tbody></table></div>" +
      "</div>" +
      '<div class="pane-h"><b>Notations</b></div>' +
      '<div class="pane-b">' +
      '<div id="hx-rows"></div>' +
      "</div>" +
      '<div class="pane-h"><b>Tints &amp; shades</b></div>' +
      '<div class="pane-b">' +
      '<div id="hx-ladder" class="chips"></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#hx-in"),
      picker: root.querySelector("#hx-picker"),
      state: root.querySelector("#hx-state"),
      swatch: root.querySelector("#hx-swatch"),
      name: root.querySelector("#hx-name"),
      rows: root.querySelector("#hx-rows"),
      ladder: root.querySelector("#hx-ladder"),
      samples: root.querySelector("#hx-samples"),
      r: root.querySelector("#hx-r"),
      g: root.querySelector("#hx-g"),
      b: root.querySelector("#hx-b"),
      a: root.querySelector("#hx-a"),
      cw: root.querySelector("#hx-cw"),
      cbg: root.querySelector("#hx-cbg"),
      cb: root.querySelector("#hx-cb"),
      cwg: root.querySelector("#hx-cwg"),
      cbg2: root.querySelector("#hx-cbg"),
      grade: root.querySelector("#hx-grade")
    };

    var current = null;

    el.samples.innerHTML = SAMPLES.map(function (s) {
      return '<button type="button" data-sample="' + TK.esc(s) + '">' + TK.esc(s) + "</button>";
    }).join("");

    function paint() {
      var text = el.input.value;
      var c = TCL.parse(text);

      if (!c) {
        current = null;
        el.state.textContent = "not a colour";
        el.state.style.color = "var(--bad)";
        el.swatch.style.background = "var(--panel)";
        el.swatch.style.color = "var(--ink-faint)";
        el.swatch.textContent = "—";
        el.name.textContent = "";
        el.rows.innerHTML =
          '<div class="callout" data-tone="bad">That is not a colour I can read. ' +
          "Try <code>#f77f00</code>, <code>rgb(247 127 0)</code>, " +
          "<code>hsl(31 100% 48%)</code> or a colour name.</div>";
        el.ladder.innerHTML = "";
        el.grade.textContent = "—";
        el.r.textContent = el.g.textContent = el.b.textContent = el.a.textContent = "—";
        el.cw.textContent = el.cb.textContent = "—";
        el.cwg.textContent = el.cbg.textContent = "—";
        return;
      }

      current = c;
      el.state.textContent = "ok";
      el.state.style.color = "var(--ok)";
      el.swatch.style.background = TCL.rgb(c);
      el.swatch.style.color = TCL.bestText(c);
      el.swatch.textContent = TCL.hex(c).toUpperCase();

      var nm = TCL.name(c);
      el.name.textContent = nm ? "css: " + nm : "";

      el.r.textContent = Math.round(c.r);
      el.g.textContent = Math.round(c.g);
      el.b.textContent = Math.round(c.b);
      el.a.textContent = c.a >= 1 ? "1" : TCL.round(c.a, 3);

      var white = TCL.contrast(c, { r: 255, g: 255, b: 255, a: 1 });
      var black = TCL.contrast(c, { r: 0, g: 0, b: 0, a: 1 });
      el.cw.textContent = TCL.round(white, 2) + ":1";
      el.cb.textContent = TCL.round(black, 2) + ":1";
      el.cwg.textContent = TCL.wcag(white).label;
      el.cbg.textContent = TCL.wcag(black).label;
      var best = white >= black ? white : black;
      var g = TCL.wcag(best);
      el.grade.textContent = g.label + " · " + TCL.round(best, 2) + ":1";

      el.rows.innerHTML = rows(c)
        .map(function (row) {
          return (
            '<div class="out-line"><span>' +
            TK.esc(row.label) +
            "</span><b class=\"mono\" style=\"color:var(--ink)\">" +
            TK.esc(row.value) +
            '</b><button class="copy" type="button" data-copy="' +
            TK.esc(row.value) +
            '">copy</button></div>'
          );
        })
        .join("");

      el.ladder.innerHTML = TCL.ladder(c, 9)
        .map(function (step) {
          var hex = TCL.hex(step.color);
          return (
            '<button class="chip" type="button" data-copy="' +
            TK.esc(hex) +
            '" title="' +
            TK.esc(hex) +
            '" style="border-color:' +
            hex +
            ';background:' +
            hex +
            ';width:34px;height:34px;padding:0;border-radius:var(--radius)"></button>'
          );
        })
        .join("");
    }

    el.input.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
        if (current) el.picker.value = TCL.hex(current);
      }, 90)
    );

    el.picker.addEventListener("input", function () {
      el.input.value = el.picker.value;
      paint();
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = btn.getAttribute("data-sample");
      paint();
      if (current) el.picker.value = TCL.hex(current);
    });

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      TK.copyFrom(btn, btn.getAttribute("data-copy"));
    });

    root.querySelector("#hx-copy-all").addEventListener("click", function () {
      if (!current) return TK.toast("Nothing to copy yet");
      var text = rows(current)
        .map(function (row) {
          return row.label + ": " + row.value;
        })
        .join("\n");
      TK.copy(text).then(
        function () {
          TK.toast("All notations copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>Every notation, one colour.</b> Type or paste a value in any of the " +
    "usual notations and the page converts it live. The conversions run on the " +
    "colour engine that implements CSS Color 4, so the numbers match what a " +
    "browser will actually render.</p>" +
    "<p><b>Why OKLCH matters.</b> HSL spreads lightness unevenly around the hue " +
    "wheel: <code>hsl(60 100% 50%)</code> looks far brighter than " +
    "<code>hsl(240 100% 50%)</code> at the same lightness value. OKLCH keeps " +
    "perceived lightness constant, which is why modern design systems build " +
    "their ramps on it. The tint and shade ladder at the bottom uses that same " +
    "space, so each step is an even visual jump.</p>" +
    "<p><b>Contrast.</b> The ratios are the WCAG 2.1 relative-luminance formula. " +
    "4.5:1 is the AA threshold for body text, 3:1 is the threshold for large " +
    "text and interface borders, and 7:1 is AAA. The grade shown is the better " +
    "of the two ratios, against white and against black.</p>";

  TK.mount("hex-rgb", render);
})();
