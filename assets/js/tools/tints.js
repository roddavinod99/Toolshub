/* ==========================================================================
   Toolbench — Tints & Shades
   A ladder of lighter and darker steps from one colour. The steps can be
   spaced evenly in OKLCH lightness, where each jump looks the same, or
   evenly in sRGB, where each step moves the same distance in the channel
   values.
   ========================================================================== */

(function () {
  "use strict";

  var WHITE = { r: 255, g: 255, b: 255, a: 1 };
  var BLACK = { r: 0, g: 0, b: 0, a: 1 };

  /* How far the ladder reaches either side of the seed, as a fraction of
     the OKLCH lightness scale. */
  var SPAN = 0.38;
  var L_TOP = 0.98;
  var L_BOTTOM = 0.04;

  /* ------------------------------------------------------------- helpers */

  function fromOklch(L, C, h) {
    var E = window.Color;
    if (!E) return null;
    try {
      var col = new E({ space: "oklch", coords: [L, C, h], alpha: 1 });
      var g = col.toGamut({ space: "srgb" });
      var c = TCL.fromColor(g);
      return {
        r: Math.round(TCL.clamp(c.r, 0, 255)),
        g: Math.round(TCL.clamp(c.g, 0, 255)),
        b: Math.round(TCL.clamp(c.b, 0, 255)),
        a: 1
      };
    } catch (e) {
      return null;
    }
  }

  function slug(s) {
    var out = String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return out || "brand";
  }

  /* Move a colour towards white by t, in encoded sRGB. */
  function towardWhite(c, t) {
    return {
      r: c.r + (255 - c.r) * t,
      g: c.g + (255 - c.g) * t,
      b: c.b + (255 - c.b) * t,
      a: c.a == null ? 1 : c.a
    };
  }

  /* Move a colour towards black by t, in encoded sRGB. */
  function towardBlack(c, t) {
    return {
      r: c.r * (1 - t),
      g: c.g * (1 - t),
      b: c.b * (1 - t),
      a: c.a == null ? 1 : c.a
    };
  }

  function round8(c) {
    return {
      r: Math.round(TCL.clamp(c.r, 0, 255)),
      g: Math.round(TCL.clamp(c.g, 0, 255)),
      b: Math.round(TCL.clamp(c.b, 0, 255)),
      a: c.a == null ? 1 : c.a
    };
  }

  /* --------------------------------------------------------------- view */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Base colour</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="tints-seed-text"><span>colour</span>' +
      '<b id="tints-seed-hex">—</b></label>' +
      '<input class="inp" id="tints-seed-text" type="text" value="#2f6f4f" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="#2f6f4f or oklch(...)">' +
      '<label class="lbl" for="tints-seed-pick" style="margin-top:8px"><span>picker</span></label>' +
      '<input class="inp" id="tints-seed-pick" type="color" value="#2f6f4f" ' +
      'style="height:38px;padding:3px;cursor:pointer">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="tints-steps"><span>steps</span>' +
      '<b id="tints-steps-val">7</b></label>' +
      '<input class="inp inp--sm" id="tints-steps" type="number" min="2" max="15" step="1" value="7">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>spacing</span></div>' +
      '<div class="seg" id="tints-spacing" role="group" aria-label="Spacing">' +
      '<button type="button" data-space="oklch" aria-pressed="true">OKLCH lightness</button>' +
      '<button type="button" data-space="srgb" aria-pressed="false">sRGB</button>' +
      "</div>" +
      '<p class="hint" id="tints-space-hint">Each step moves the same distance on the ' +
      "perceptual lightness scale, so the jumps look even.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>direction</span></div>' +
      '<div class="seg" id="tints-direction" role="group" aria-label="Direction">' +
      '<button type="button" data-dir="tints" aria-pressed="false">tints</button>' +
      '<button type="button" data-dir="shades" aria-pressed="false">shades</button>' +
      '<button type="button" data-dir="both" aria-pressed="true">both</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="tints-name"><span>name</span></label>' +
      '<input class="inp" id="tints-name" type="text" value="brand" autocomplete="off" ' +
      'spellcheck="false" placeholder="brand">' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Ladder</b><span id="tints-state" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="tints-ladder" style="display:grid;grid-template-columns:' +
      'repeat(auto-fit,minmax(112px,1fr));gap:10px"></div>' +
      '<div class="tbl-wrap" style="margin-top:14px"><table class="tbl"><thead><tr>' +
      "<th>step</th><th>hex</th><th class=\"num\">on white</th><th class=\"num\">on black</th>" +
      "<th>readable text</th>" +
      "</tr></thead><tbody id=\"tints-table\"></tbody></table></div>" +
      '<ul class="fb" id="tints-messages" style="margin-top:14px"></ul>' +
      "</div>" +
      '<div class="pane-h"><b>Export</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="tints-css"><span>CSS custom properties</span>' +
      '<button class="copy" type="button" id="tints-copy-css">copy</button></label>' +
      '<div class="out" id="tints-css">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="tints-json"><span>JSON array</span>' +
      '<button class="copy" type="button" id="tints-copy-json">copy</button></label>' +
      '<div class="out" id="tints-json">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="tints-scss"><span>SCSS map</span>' +
      '<button class="copy" type="button" id="tints-copy-scss">copy</button></label>' +
      '<div class="out" id="tints-scss">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      seedText: root.querySelector("#tints-seed-text"),
      seedPick: root.querySelector("#tints-seed-pick"),
      seedHex: root.querySelector("#tints-seed-hex"),
      steps: root.querySelector("#tints-steps"),
      stepsVal: root.querySelector("#tints-steps-val"),
      spacing: root.querySelector("#tints-spacing"),
      spaceHint: root.querySelector("#tints-space-hint"),
      direction: root.querySelector("#tints-direction"),
      name: root.querySelector("#tints-name"),
      ladder: root.querySelector("#tints-ladder"),
      table: root.querySelector("#tints-table"),
      state: root.querySelector("#tints-state"),
      messages: root.querySelector("#tints-messages"),
      css: root.querySelector("#tints-css"),
      json: root.querySelector("#tints-json"),
      scss: root.querySelector("#tints-scss")
    };

    var space = "oklch";
    var dir = "both";
    var seed = null;

    function stepCount() {
      var n = parseInt(el.steps.value, 10);
      if (!isFinite(n)) n = 7;
      return TK.clamp(n, 2, 15);
    }

    /* Build the ladder, lightest step first. */
    function build() {
      if (!seed) return [];
      var n = stepCount();
      var lighter = 0;
      var darker = 0;
      if (dir === "tints") lighter = n - 1;
      else if (dir === "shades") darker = n - 1;
      else {
        lighter = Math.floor((n - 1) / 2);
        darker = n - 1 - lighter;
      }

      var lch = TCL.rgbToOklch(seed.r, seed.g, seed.b);
      var L0 = lch.L;
      var C = lch.C;
      var h = lch.h;
      var lTop = Math.min(L_TOP, L0 + SPAN);
      var lBottom = Math.max(L_BOTTOM, L0 - SPAN);

      var out = [];

      /* Tints: the ladder walks up from the base colour. */
      for (var j = lighter; j >= 1; j--) {
        var t = lighter ? j / lighter : 0;
        var c;
        if (space === "oklch") {
          c = fromOklch(L0 + (lTop - L0) * t, C, h);
        } else {
          c = round8(towardWhite(seed, t));
        }
        if (c) out.push({ colour: c, seed: false, key: 500 - tintStep(lighter) * j });
      }

      out.push({ colour: round8(seed), seed: true, key: 500 });

      /* Shades: the ladder walks down from the base colour. */
      for (var k = 1; k <= darker; k++) {
        var t2 = darker ? k / darker : 0;
        var c2;
        if (space === "oklch") {
          c2 = fromOklch(L0 + (lBottom - L0) * t2, C, h);
        } else {
          c2 = round8(towardBlack(seed, t2));
        }
        if (c2) out.push({ colour: c2, seed: false, key: 500 + shadeStep(darker) * k });
      }

      return out;
    }

    /* The base colour is always 500. Steps away from it are numbered in
       steps of 100, 50 or 25 so the tokens stay short and never collide. */
    function tintStep(count) {
      if (count <= 4) return 100;
      if (count <= 8) return 50;
      return 25;
    }

    function shadeStep(count) {
      if (count <= 4) return 100;
      if (count <= 8) return 50;
      return 25;
    }

    function exports(list) {
      var name = slug(el.name.value);
      var css = [":root {"];
      var arr = [];
      var scss = ["$" + name + ": ("];
      for (var i = 0; i < list.length; i++) {
        var hx = TCL.hex(list[i].colour);
        css.push("  --" + name + "-" + list[i].key + ": " + hx + ";");
        arr.push(hx);
        scss.push("  " + list[i].key + ": " + hx + (i < list.length - 1 ? "," : ""));
      }
      css.push("}");
      scss.push(");");
      return {
        css: css.join("\n"),
        json: JSON.stringify(arr, null, 2),
        scss: scss.join("\n")
      };
    }

    function paint() {
      seed = TCL.parse(el.seedText.value);
      if (!seed) {
        el.messages.innerHTML =
          '<li data-tone="bad">That colour is not one I can read. Try ' +
          "<code>#2f6f4f</code>, <code>oklch(55% 0.1 150)</code> or a colour name.</li>";
        el.seedHex.textContent = "—";
        el.ladder.innerHTML = "";
        el.table.innerHTML = "";
        el.css.textContent = el.json.textContent = el.scss.textContent = "—";
        el.state.textContent = "—";
        return;
      }

      var hex = TCL.hex(seed);
      el.seedHex.textContent = hex.toUpperCase();
      if (!el.seedPick.matches(":focus")) el.seedPick.value = hex;
      el.stepsVal.textContent = String(stepCount());

      var list = build();
      var ex = exports(list);

      el.ladder.innerHTML = list
        .map(function (item) {
          var hx = TCL.hex(item.colour);
          var text = TCL.bestText(item.colour);
          return (
            '<div style="border:var(--hairline);border-radius:var(--radius);overflow:hidden;' +
            'background:var(--panel);min-width:0;">' +
            '<div style="height:70px;background:' + TK.esc(hx) + ";color:" + TK.esc(text) + ";" +
            'display:grid;place-items:center;font-family:var(--ff-mono);font-size:var(--step--2)">' +
            TK.esc(String(item.key)) + "</div>" +
            '<div style="padding:7px 9px;font-family:var(--ff-mono);font-size:var(--step--2);' +
            'color:var(--ink);min-width:0;">' +
            '<b style="display:block">' + TK.esc(hx.toUpperCase()) + "</b>" +
            '<span style="display:block;color:var(--ink-faint);margin-top:2px;">' +
            (item.seed ? "base colour" : "step " + TK.esc(String(item.key))) +
            "</span></div></div>"
          );
        })
        .join("");

      el.table.innerHTML = list
        .map(function (item) {
          var c = item.colour;
          var hx = TCL.hex(c);
          var cw = TCL.contrast(c, WHITE);
          var cb = TCL.contrast(c, BLACK);
          var text = TCL.bestText(c);
          return (
            "<tr>" +
            "<td>" + item.key + (item.seed ? ' <span class="faint">base</span>' : "") + "</td>" +
            "<td>" + TK.esc(hx.toUpperCase()) + "</td>" +
            '<td class="num">' + cw.toFixed(2) + ":1</td>" +
            '<td class="num">' + cb.toFixed(2) + ":1</td>" +
            "<td>" + (text === "#ffffff" ? "white" : "black") + "</td>" +
            "</tr>"
          );
        })
        .join("");

      el.css.textContent = ex.css;
      el.json.textContent = ex.json;
      el.scss.textContent = ex.scss;
      el.state.textContent = list.length + " steps · " + space;

      var notes = [];
      var bodySafe = list.filter(function (item) {
        var c = item.colour;
        return Math.max(TCL.contrast(c, WHITE), TCL.contrast(c, BLACK)) >= 4.5;
      }).length;
      notes.push(
        '<li data-tone="' + (bodySafe === list.length ? "ok" : "warn") + '">' +
        bodySafe + " of " + list.length +
        " steps can carry body text on white or black. The others are for " +
        "fills, borders or large type.</li>"
      );
      if (space === "oklch") {
        notes.push(
          '<li data-tone="warn">The steps are spaced in OKLCH lightness, so ' +
          "each jump looks the same size. Hue and chroma are held where the " +
          "gamut allows and pulled in where it does not.</li>"
        );
      } else {
        notes.push(
          '<li data-tone="warn">The steps are spaced in encoded sRGB, so each ' +
          "one moves the same distance in the channel values. That is the old " +
          "tint and shade maths, and it does not look even.</li>"
        );
      }
      el.messages.innerHTML = notes.join("");
    }

    el.seedText.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 90)
    );
    el.seedPick.addEventListener("input", function () {
      el.seedText.value = el.seedPick.value;
      paint();
    });
    el.steps.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 90)
    );
    el.name.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 120)
    );

    el.spacing.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-space]");
      if (!btn) return;
      space = btn.getAttribute("data-space");
      var kids = el.spacing.querySelectorAll("[data-space]");
      for (var i = 0; i < kids.length; i++) {
        kids[i].setAttribute("aria-pressed", kids[i] === btn ? "true" : "false");
      }
      el.spaceHint.textContent =
        space === "oklch"
          ? "Each step moves the same distance on the perceptual lightness scale, so the jumps look even."
          : "Each step moves the same distance in the encoded channel values, towards white or black.";
      paint();
    });

    el.direction.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-dir]");
      if (!btn) return;
      dir = btn.getAttribute("data-dir");
      var kids = el.direction.querySelectorAll("[data-dir]");
      for (var i = 0; i < kids.length; i++) {
        kids[i].setAttribute("aria-pressed", kids[i] === btn ? "true" : "false");
      }
      paint();
    });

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
    root.querySelector("#tints-copy-css").addEventListener("click", function () {
      copyOut(this, el.css);
    });
    root.querySelector("#tints-copy-json").addEventListener("click", function () {
      copyOut(this, el.json);
    });
    root.querySelector("#tints-copy-scss").addEventListener("click", function () {
      copyOut(this, el.scss);
    });

    paint();
  }

  render.about =
    "<p><b>Two ways to space a ladder.</b> In OKLCH mode the steps are " +
    "evenly spaced on the perceptual lightness scale, so every jump looks " +
    "the same size. Hue and chroma are held and pulled back into the sRGB " +
    "gamut only where they no longer fit. In sRGB mode the channel values " +
    "are interpolated straight towards white or black, which is the tint and " +
    "shade maths every drawing program still uses. It is arithmetic rather " +
    "than perception, so the steps bunch up in the middle of the range.</p>" +
    "<p><b>Direction.</b> Tints walks up from the base colour, shades walks " +
    "down, and both spreads either side of it. The base colour always stays " +
    "in the ladder and is numbered 500, so the tokens read like a scale.</p>" +
    "<p><b>Reading the table.</b> The two contrast columns give the ratio of " +
    "each step against white and against black. A step that clears 4.5:1 " +
    "against one of them can carry body text on that background. The last " +
    "column names the text colour that reads better on the step.</p>" +
    "<p><b>Privacy.</b> Everything runs in this tab. Nothing is uploaded.</p>";

  TK.mount("tints", render);
})();
