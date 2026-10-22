/* ==========================================================================
   Toolbench — Palette Generator
   One seed colour in, a usable palette out. Six classic harmony sets, and a
   tonal ramp that walks OKLCH lightness so every step is an even visual
   jump. Exports as CSS custom properties, JSON and a Tailwind config.
   ========================================================================== */

(function () {
  "use strict";

  var WHITE = { r: 255, g: 255, b: 255, a: 1 };
  var BLACK = { r: 0, g: 0, b: 0, a: 1 };

  var SCHEMES = [
    { id: "complementary", label: "Complementary" },
    { id: "analogous", label: "Analogous" },
    { id: "triadic", label: "Triadic" },
    { id: "splitComplementary", label: "Split complementary" },
    { id: "tetradic", label: "Tetradic" },
    { id: "monochromatic", label: "Monochromatic" }
  ];

  /* The tonal ramp lives in lib/ramp.js, the same one the site theme is
     solved with, so the scale this tool offers and the scale the site
     uses are the same scale. */

  /* ------------------------------------------------------------- helpers */

  function slug(s) {
    var out = String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return out || "palette";
  }

  function bestText(c) {
    return TCL.bestText(c);
  }

  /* --------------------------------------------------------------- view */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Seed</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="palette-gen-seed-text"><span>colour</span>' +
      '<b id="palette-gen-seed-hex">—</b></label>' +
      '<input class="inp" id="palette-gen-seed-text" type="text" value="#2f6f4f" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="#2f6f4f or oklch(...)">' +
      '<label class="lbl" for="palette-gen-seed-pick" style="margin-top:8px"><span>picker</span></label>' +
      '<input class="inp" id="palette-gen-seed-pick" type="color" value="#2f6f4f" ' +
      'style="height:38px;padding:3px;cursor:pointer">' +
      '<p class="hint">Any notation the colour engine understands.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>mode</span></div>' +
      '<div class="seg" id="palette-gen-mode" role="group" aria-label="Palette mode">' +
      '<button type="button" data-mode="harmony" aria-pressed="true">harmony</button>' +
      '<button type="button" data-mode="scale" aria-pressed="false">scale</button>' +
      "</div>" +
      "</div>" +
      '<div class="field" id="palette-gen-scheme-field">' +
      '<label class="lbl" for="palette-gen-scheme"><span>scheme</span></label>' +
      '<select class="sel" id="palette-gen-scheme"></select>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="palette-gen-name"><span>name</span></label>' +
      '<input class="inp" id="palette-gen-name" type="text" value="palette" autocomplete="off" ' +
      'spellcheck="false" placeholder="palette">' +
      '<p class="hint">Used for the CSS variable prefix and the Tailwind key.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="palette-gen-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b id="palette-gen-title">Palette</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="palette-gen-copy-all">copy hexes</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div id="palette-gen-swatches" style="display:grid;grid-template-columns:' +
      'repeat(auto-fit,minmax(118px,1fr));gap:10px"></div>' +
      '<div class="tbl-wrap" style="margin-top:14px"><table class="tbl"><thead><tr>' +
      "<th>swatch</th><th>hex</th><th class=\"num\">on white</th><th class=\"num\">on black</th>" +
      "<th>readable text</th>" +
      "</tr></thead><tbody id=\"palette-gen-table\"></tbody></table></div>" +
      "</div>" +
      '<div class="pane-h"><b>Export</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="palette-gen-css"><span>CSS custom properties</span>' +
      '<button class="copy" type="button" id="palette-gen-copy-css">copy</button></label>' +
      '<div class="out" id="palette-gen-css">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="palette-gen-json"><span>JSON</span>' +
      '<button class="copy" type="button" id="palette-gen-copy-json">copy</button></label>' +
      '<div class="out" id="palette-gen-json">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="palette-gen-tailwind"><span>Tailwind config</span>' +
      '<button class="copy" type="button" id="palette-gen-copy-tailwind">copy</button></label>' +
      '<div class="out" id="palette-gen-tailwind">—</div>' +
      "</div>" +
      '<ul class="fb" id="palette-gen-messages" style="margin-top:14px"></ul>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      seedText: root.querySelector("#palette-gen-seed-text"),
      seedPick: root.querySelector("#palette-gen-seed-pick"),
      seedHex: root.querySelector("#palette-gen-seed-hex"),
      mode: root.querySelector("#palette-gen-mode"),
      schemeField: root.querySelector("#palette-gen-scheme-field"),
      scheme: root.querySelector("#palette-gen-scheme"),
      name: root.querySelector("#palette-gen-name"),
      samples: root.querySelector("#palette-gen-samples"),
      title: root.querySelector("#palette-gen-title"),
      swatches: root.querySelector("#palette-gen-swatches"),
      table: root.querySelector("#palette-gen-table"),
      css: root.querySelector("#palette-gen-css"),
      json: root.querySelector("#palette-gen-json"),
      tailwind: root.querySelector("#palette-gen-tailwind"),
      messages: root.querySelector("#palette-gen-messages")
    };

    var SAMPLES = ["#2f6f4f", "#f77f00", "#1a73e8", "#b3261e", "#6b4ea8", "#111827"];

    el.samples.innerHTML = SAMPLES.map(function (s) {
      return (
        '<button type="button" data-seed="' + TK.esc(s) + '" style="background:' +
        TK.esc(s) + ';color:' + TK.esc(TCL.bestText(TCL.parse(s))) + '">Aa</button>'
      );
    }).join("");

    el.scheme.innerHTML = SCHEMES.map(function (s) {
      return '<option value="' + TK.esc(s.id) + '">' + TK.esc(s.label) + "</option>";
    }).join("");

    var mode = "harmony";
    var seed = null;

    function schemeLabel(id) {
      for (var i = 0; i < SCHEMES.length; i++) {
        if (SCHEMES[i].id === id) return SCHEMES[i].label;
      }
      return id;
    }

    /* The palette as a list of {key, label, colour}. */
    function build() {
      if (!seed) return [];
      if (mode === "scale") {
        var out = TR.scale(seed);
        for (var i = 0; i < out.length; i++) {
          out[i].colour = out[i].colour || seed;
        }
        return out;
      }
      var h = TCL.harmonies(seed);
      var list = h[el.scheme.value] || h.complementary;
      var res = [];
      for (var j = 0; j < list.length; j++) {
        var letter = String.fromCharCode(97 + j);
        res.push({
          key: letter,
          label: letter.toUpperCase(),
          colour: list[j]
        });
      }
      return res;
    }

    function exports(list) {
      var name = slug(el.name.value);
      var label = schemeLabel(el.scheme.value);
      var css = [":root {"];
      for (var i = 0; i < list.length; i++) {
        css.push("  --" + name + "-" + list[i].key + ": " + TCL.hex(list[i].colour) + ";");
      }
      css.push("}");

      var json;
      if (mode === "scale") {
        var obj = {};
        for (var j = 0; j < list.length; j++) obj[list[j].key] = TCL.hex(list[j].colour);
        json = JSON.stringify(obj, null, 2);
      } else {
        var arr = [];
        for (var k = 0; k < list.length; k++) arr.push(TCL.hex(list[k].colour));
        var obj2 = {};
        obj2[el.scheme.value] = arr;
        json = JSON.stringify(obj2, null, 2);
      }

      var tw;
      var twLines = [];
      for (var m = 0; m < list.length; m++) {
        var k2 = mode === "scale" ? '"' + list[m].key + '"' : list[m].key;
        twLines.push("          " + k2 + ': "' + TCL.hex(list[m].colour) + '"');
      }
      tw =
        "// tailwind.config.js\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n" +
        "        " + name + ": {\n" + twLines.join(",\n") + "\n        }\n      }\n    }\n  }\n};";

      return { css: css.join("\n"), json: json, tailwind: tw, label: label, name: name };
    }

    function paint() {
      seed = TCL.parse(el.seedText.value);
      if (!seed) {
        el.messages.innerHTML =
          '<li data-tone="bad">That seed is not a colour I can read. Try ' +
          "<code>#2f6f4f</code>, <code>oklch(55% 0.1 150)</code> or a colour name.</li>";
        el.seedHex.textContent = "—";
        el.swatches.innerHTML = "";
        el.table.innerHTML = "";
        el.css.textContent = el.json.textContent = el.tailwind.textContent = "—";
        el.title.textContent = "Palette";
        return;
      }

      var hex = TCL.hex(seed);
      el.seedHex.textContent = hex.toUpperCase();
      if (!el.seedPick.matches(":focus")) el.seedPick.value = hex;

      var list = build();
      var ex = exports(list);

      el.title.textContent = mode === "scale" ? "Tonal scale" : ex.label;

      /* Swatches. */
      el.swatches.innerHTML = list
        .map(function (item) {
          var c = item.colour;
          var hx = TCL.hex(c);
          var cw = TCL.contrast(c, WHITE);
          var cb = TCL.contrast(c, BLACK);
          return (
            '<button type="button" data-copy="' + TK.esc(hx) + '" title="copy ' + TK.esc(hx) + '" ' +
            'style="border:var(--hairline);border-radius:var(--radius);overflow:hidden;padding:0;' +
            'cursor:pointer;background:var(--panel);text-align:left;min-width:0">' +
            '<span style="display:block;height:62px;background:' + TK.esc(hx) + '"></span>' +
            '<span style="display:block;padding:7px 9px;font-family:var(--ff-mono);' +
            'font-size:var(--step--2);color:var(--ink);min-width:0">' +
            '<b style="display:block">' + TK.esc(hx.toUpperCase()) + "</b>" +
            '<span style="display:block;color:var(--ink-faint);margin-top:2px">' +
            (mode === "scale" ? "step " + TK.esc(item.key) : TK.esc(item.label)) +
            "</span></span></button>"
          );
        })
        .join("");

      /* Detail table. */
      el.table.innerHTML = list
        .map(function (item) {
          var c = item.colour;
          var hx = TCL.hex(c);
          var cw = TCL.contrast(c, WHITE);
          var cb = TCL.contrast(c, BLACK);
          var text = bestText(c);
          var cwGrade = TCL.wcag(cw);
          var cbGrade = TCL.wcag(cb);
          return (
            "<tr>" +
            '<td><span style="display:inline-block;width:14px;height:14px;border-radius:3px;' +
            "vertical-align:-2px;background:" + TK.esc(hx) + '"></span> ' +
            (mode === "scale" ? TK.esc(item.key) : TK.esc(item.label)) + "</td>" +
            "<td>" + TK.esc(hx.toUpperCase()) + "</td>" +
            '<td class="num">' + cw.toFixed(2) + ":1 " +
            '<span class="' + (cwGrade.aa ? "ok" : "faint") + '">' + TK.esc(cwGrade.label) + "</span></td>" +
            '<td class="num">' + cb.toFixed(2) + ":1 " +
            '<span class="' + (cbGrade.aa ? "ok" : "faint") + '">' + TK.esc(cbGrade.label) + "</span></td>" +
            '<td><span style="display:inline-block;padding:1px 6px;border-radius:3px;' +
            "background:" + TK.esc(text === "#ffffff" ? "#ffffff" : "#000000") + ";" +
            "color:" + TK.esc(text === "#ffffff" ? "#000000" : "#ffffff") + '">' +
            TK.esc(text === "#ffffff" ? "white" : "black") + "</span></td>" +
            "</tr>"
          );
        })
        .join("");

      el.css.textContent = ex.css;
      el.json.textContent = ex.json;
      el.tailwind.textContent = ex.tailwind;

      /* Notes that matter for this particular palette. */
      var notes = [];
      var lowContrast = list.filter(function (item) {
        var c = item.colour;
        return Math.max(TCL.contrast(c, WHITE), TCL.contrast(c, BLACK)) < 4.5;
      });
      if (lowContrast.length) {
        notes.push(
          '<li data-tone="warn">' + lowContrast.length + " of " + list.length +
          " swatches cannot carry body text on white or black. Use them for " +
          "fills, borders or large type only.</li>"
        );
      }
      if (mode === "harmony") {
        notes.push(
          '<li data-tone="warn">Harmonies rotate the hue at constant HSL ' +
          "saturation and lightness. Perceived brightness still swings across " +
          "the set. The scale mode keeps lightness steady instead.</li>"
        );
      } else {
        notes.push(
          '<li data-tone="ok">Every step keeps the hue. Where a step cannot ' +
          "hold the chroma inside sRGB it is pulled in until it fits, so the " +
          "ramp never leaves the gamut.</li>"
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
    el.name.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 120)
    );
    el.scheme.addEventListener("change", paint);
    el.mode.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      mode = btn.getAttribute("data-mode");
      var kids = el.mode.querySelectorAll("[data-mode]");
      for (var i = 0; i < kids.length; i++) {
        kids[i].setAttribute("aria-pressed", kids[i] === btn ? "true" : "false");
      }
      el.schemeField.style.display = mode === "scale" ? "none" : "";
      paint();
    });
    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-seed]");
      if (!btn) return;
      el.seedText.value = btn.getAttribute("data-seed");
      paint();
    });

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      TK.copyFrom(btn, btn.getAttribute("data-copy"));
    });

    function copyOut(btn, el2) {
      TK.copy(el2.textContent).then(
        function () {
          TK.toast("Copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    }
    root.querySelector("#palette-gen-copy-css").addEventListener("click", function () {
      copyOut(this, el.css);
    });
    root.querySelector("#palette-gen-copy-json").addEventListener("click", function () {
      copyOut(this, el.json);
    });
    root.querySelector("#palette-gen-copy-tailwind").addEventListener("click", function () {
      copyOut(this, el.tailwind);
    });
    root.querySelector("#palette-gen-copy-all").addEventListener("click", function () {
      var list = build();
      if (!list.length) return TK.toast("Nothing to copy yet");
      copyOut(this, {
        textContent: list
          .map(function (i) {
            return TCL.hex(i.colour);
          })
          .join(", ")
      });
    });

    paint();
  }

  render.about =
    "<p><b>Harmonies.</b> The six sets are classic hue rotations of the seed: " +
    "complementary is 180 degrees away, triadic is 120 and 240, split " +
    "complementary is 150 and 210, tetradic is 90, 180 and 270, analogous is " +
    "30 either side and monochromatic is 20 either side. Saturation and HSL " +
    "lightness are held constant. That is how the sets have always been built, " +
    "and it is worth knowing the limit: HSL lightness is not perceptual " +
    "lightness, so a yellow and a blue at the same HSL lightness do not look " +
    "equally bright.</p>" +
    "<p><b>The tonal scale.</b> The scale mode takes the seed's OKLCH " +
    "lightness and moves it to ten fixed offsets, keeping hue and chroma. " +
    "OKLCH lightness tracks perceived lightness, so 100 to 900 is an even " +
    "visual ramp rather than an even arithmetic one. Where a step cannot hold " +
    "the chroma inside sRGB, the colour is pulled in until it fits, which is " +
    "the CSS Color 4 gamut mapping rule.</p>" +
    "<p><b>Reading the table.</b> The two contrast columns give the ratio of " +
    "each swatch against white and against black, with the WCAG grade beside " +
    "it. The last column names the text colour that reads better on that " +
    "swatch. A swatch that clears 4.5:1 against one of them is fine for body " +
    "text on that background and nothing else.</p>" +
    "<p><b>Privacy.</b> Everything runs in this tab. Nothing is uploaded.</p>";

  TK.mount("palette-gen", render);
})();
