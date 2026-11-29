/* ==========================================================================
   Devstackio Tools — Colour Mixer
   Blend two colours and read the result properly. Three blend spaces, every
   notation, the perceptual distance from each end, and a strip of the
   whole ramp between the two.
   ========================================================================== */

(function () {
  "use strict";

  var WHITE = { r: 255, g: 255, b: 255, a: 1 };
  var BLACK = { r: 0, g: 0, b: 0, a: 1 };

  var MODES = [
    { id: "srgb", label: "sRGB" },
    { id: "linear", label: "linear" },
    { id: "oklab", label: "OKLab" }
  ];

  var NOTATIONS = [
    { id: "hex", label: "HEX", fn: TCL.hex },
    { id: "hex8", label: "HEX + alpha", fn: TCL.hex8 },
    { id: "rgb", label: "RGB", fn: TCL.rgb },
    { id: "hsl", label: "HSL", fn: TCL.hsl },
    { id: "hsv", label: "HSV", fn: TCL.hsv },
    { id: "cmyk", label: "CMYK", fn: TCL.cmyk },
    { id: "oklab", label: "OKLab", fn: TCL.oklab },
    { id: "oklch", label: "OKLCH", fn: TCL.oklch },
    { id: "lab", label: "Lab", fn: TCL.lab }
  ];

  /* ------------------------------------------------------------- helpers */

  /* The sRGB transfer function, the one the CSS spec uses. */
  function toLinear(v) {
    var c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function fromLinear(v) {
    var c = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    return c * 255;
  }

  /* Blend in linear light, which is the physical way to mix two lights. */
  function mixLinear(a, b, t) {
    var ar = toLinear(a.r);
    var ag = toLinear(a.g);
    var ab = toLinear(a.b);
    var br = toLinear(b.r);
    var bg = toLinear(b.g);
    var bb = toLinear(b.b);
    return {
      r: fromLinear(ar + (br - ar) * t),
      g: fromLinear(ag + (bg - ag) * t),
      b: fromLinear(ab + (bb - ab) * t),
      a: a.a + (b.a - a.a) * t
    };
  }

  function blend(a, b, t, mode) {
    if (mode === "linear") return mixLinear(a, b, t);
    if (mode === "oklab") return TCL.mixPerceptual(a, b, t);
    return TCL.mix(a, b, t);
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
      '<div class="pane-h"><b>Colours</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mix-swap">swap</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="mix-a-text"><span>A</span>' +
      '<b id="mix-a-hex">—</b></label>' +
      '<input class="inp" id="mix-a-text" type="text" value="#f77f00" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="#f77f00">' +
      '<label class="lbl" for="mix-a-pick" style="margin-top:8px"><span>picker</span></label>' +
      '<input class="inp" id="mix-a-pick" type="color" value="#f77f00" ' +
      'style="height:38px;padding:3px;cursor:pointer">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="mix-b-text"><span>B</span>' +
      '<b id="mix-b-hex">—</b></label>' +
      '<input class="inp" id="mix-b-text" type="text" value="#3d82e8" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="#3d82e8">' +
      '<label class="lbl" for="mix-b-pick" style="margin-top:8px"><span>picker</span></label>' +
      '<input class="inp" id="mix-b-pick" type="color" value="#3d82e8" ' +
      'style="height:38px;padding:3px;cursor:pointer">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="mix-ratio"><span>ratio</span>' +
      '<b id="mix-ratio-val">50% B</b></label>' +
      '<input class="rng" id="mix-ratio" type="range" min="0" max="100" step="1" value="50">' +
      '<p class="hint">0% is all A, 100% is all B.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>blend in</span></div>' +
      '<div class="seg" id="mix-mode" role="group" aria-label="Blend space">' +
      '<button type="button" data-mode="srgb" aria-pressed="true">sRGB</button>' +
      '<button type="button" data-mode="linear" aria-pressed="false">linear</button>' +
      '<button type="button" data-mode="oklab" aria-pressed="false">OKLab</button>' +
      "</div>" +
      '<p class="hint" id="mix-mode-hint">Channel values are averaged as they are ' +
      "stored, which is what a design tool does.</p>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="mix-state" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="mix-result" style="height:120px;border-radius:var(--radius);border:var(--hairline);' +
      'display:grid;place-items:center;font-family:var(--ff-mono);font-size:var(--step--1)">' +
      "<span id=\"mix-result-text\">—</span></div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat stat--sig"><span>mix</span><b id="mix-out-hex">—</b></div>' +
      '<div class="stat"><span>A to B gap</span><b id="mix-delta">—</b></div>' +
      '<div class="stat"><span>mix to A</span><b id="mix-dist-a">—</b></div>' +
      '<div class="stat"><span>mix to B</span><b id="mix-dist-b">—</b></div>' +
      '<div class="stat"><span>on white</span><b id="mix-white">—</b></div>' +
      '<div class="stat"><span>on black</span><b id="mix-black">—</b></div>' +
      "</div>" +
      '<ul class="fb" id="mix-messages" style="margin-top:14px"></ul>' +
      "</div>" +
      '<div class="pane-h"><b>The ramp between them</b>' +
      '<button class="copy" type="button" id="mix-copy-strip">copy</button></div>' +
      '<div class="pane-b">' +
      '<div id="mix-strip" style="display:grid;grid-template-columns:' +
      'repeat(auto-fit,minmax(44px,1fr));gap:4px"></div>' +
      '<p class="hint">Click any step to move the ratio there.</p>' +
      "</div>" +
      '<div class="pane-h"><b>Notations</b></div>' +
      '<div class="pane-b">' +
      '<div id="mix-notations"></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      aText: root.querySelector("#mix-a-text"),
      aPick: root.querySelector("#mix-a-pick"),
      aHex: root.querySelector("#mix-a-hex"),
      bText: root.querySelector("#mix-b-text"),
      bPick: root.querySelector("#mix-b-pick"),
      bHex: root.querySelector("#mix-b-hex"),
      swap: root.querySelector("#mix-swap"),
      ratio: root.querySelector("#mix-ratio"),
      ratioVal: root.querySelector("#mix-ratio-val"),
      mode: root.querySelector("#mix-mode"),
      modeHint: root.querySelector("#mix-mode-hint"),
      result: root.querySelector("#mix-result"),
      resultText: root.querySelector("#mix-result-text"),
      state: root.querySelector("#mix-state"),
      outHex: root.querySelector("#mix-out-hex"),
      delta: root.querySelector("#mix-delta"),
      distA: root.querySelector("#mix-dist-a"),
      distB: root.querySelector("#mix-dist-b"),
      white: root.querySelector("#mix-white"),
      black: root.querySelector("#mix-black"),
      messages: root.querySelector("#mix-messages"),
      strip: root.querySelector("#mix-strip"),
      notations: root.querySelector("#mix-notations")
    };

    var mode = "srgb";
    var a = null;
    var b = null;

    function ratioValue() {
      var v = parseFloat(el.ratio.value);
      if (!isFinite(v)) v = 50;
      return TK.clamp(v, 0, 100);
    }

    function paint() {
      a = TCL.parse(el.aText.value);
      b = TCL.parse(el.bText.value);

      if (!a || !b) {
        var bad = [];
        if (!a) bad.push("A is not a colour I can read.");
        if (!b) bad.push("B is not a colour I can read.");
        el.messages.innerHTML = '<li data-tone="bad">' + TK.esc(bad.join(" ")) + "</li>";
        el.aHex.textContent = a ? TCL.hex(a).toUpperCase() : "—";
        el.bHex.textContent = b ? TCL.hex(b).toUpperCase() : "—";
        el.resultText.textContent = "—";
        el.outHex.textContent = "—";
        el.delta.textContent = el.distA.textContent = el.distB.textContent = "—";
        el.white.textContent = el.black.textContent = "—";
        el.notations.innerHTML = "";
        el.strip.innerHTML = "";
        el.state.textContent = "—";
        return;
      }

      var aHex = TCL.hex(a);
      var bHex = TCL.hex(b);
      el.aHex.textContent = aHex.toUpperCase();
      el.bHex.textContent = bHex.toUpperCase();
      if (!el.aPick.matches(":focus")) el.aPick.value = aHex;
      if (!el.bPick.matches(":focus")) el.bPick.value = bHex;

      var pct = ratioValue();
      var t = pct / 100;
      el.ratioVal.textContent = pct + "% B · " + (100 - pct) + "% A";

      var out = round8(blend(a, b, t, mode));
      var outHex = TCL.hex(out);

      el.result.style.background = outHex;
      el.result.style.color = TCL.bestText(out);
      el.resultText.textContent = aHex.toUpperCase() + " + " + bHex.toUpperCase();
      el.outHex.textContent = outHex.toUpperCase();
      el.state.textContent = pct + "% B in " + mode;

      var dAB = TCL.deltaE(a, b);
      var dA = TCL.deltaE(out, a);
      var dB = TCL.deltaE(out, b);
      el.delta.textContent = dAB.toFixed(2);
      el.distA.textContent = dA.toFixed(2);
      el.distB.textContent = dB.toFixed(2);

      var cw = TCL.contrast(out, WHITE);
      var cb = TCL.contrast(out, BLACK);
      el.white.textContent = cw.toFixed(2) + ":1";
      el.black.textContent = cb.toFixed(2) + ":1";

      /* The ramp. */
      var strip = [];
      var cells = "";
      for (var i = 0; i <= 10; i++) {
        var st = i / 10;
        var c = round8(blend(a, b, st, mode));
        var hx = TCL.hex(c);
        strip.push(hx);
        var active = Math.abs(st * 100 - pct) < 0.5;
        cells +=
          '<button type="button" data-pct="' + i * 10 + '" title="' + TK.esc(hx) + '" ' +
          'style="border:' + (active ? "2px solid var(--signal)" : "var(--hairline)") +
          ";border-radius:var(--radius);overflow:hidden;padding:0;cursor:pointer;" +
          'background:var(--panel);min-width:0;">' +
          '<span style="display:block;height:34px;background:' + TK.esc(hx) + '"></span>' +
          '<span style="display:block;font-family:var(--ff-mono);font-size:var(--step--2);' +
          'color:var(--ink-faint);padding:2px 0">' + i * 10 + "%</span></button>";
      }
      el.strip.innerHTML = cells;
      el.strip.setAttribute("data-values", strip.join(","));

      /* Notations. */
      el.notations.innerHTML = NOTATIONS.map(function (n) {
        var value = n.fn(out);
        return (
          '<div class="out-line"><span>' + TK.esc(n.label) + "</span>" +
          '<b class="mono" style="color:var(--ink)">' + TK.esc(value) + "</b>" +
          '<button class="copy" type="button" data-copy="' + TK.esc(value) + '">copy</button></div>'
        );
      }).join("");

      var notes = [];
      var gw = TCL.wcag(cw);
      var gb = TCL.wcag(cb);
      notes.push(
        '<li data-tone="' + (gw.aa || gb.aa ? "ok" : "warn") + '">On white the mix is ' +
        cw.toFixed(2) + ":1 (" + gw.label + "), on black " + cb.toFixed(2) + ":1 (" +
        gb.label + ").</li>"
      );
      if (mode === "srgb") {
        notes.push(
          '<li data-tone="warn">Averaging encoded sRGB values darkens the ' +
          "middle of the ramp. That is what a design tool does, and it is why " +
          "a 50 percent grey of two bright colours looks darker than expected.</li>"
        );
      } else if (mode === "linear") {
        notes.push(
          '<li data-tone="ok">Linear light is how two projectors add up. The ' +
          "middle of the ramp keeps the brightness of the two ends.</li>"
        );
      } else {
        notes.push(
          '<li data-tone="ok">OKLab mixes in a perceptually even space, so the ' +
          "ramp has no dark or bright patch in the middle.</li>"
        );
      }
      el.messages.innerHTML = notes.join("");
    }

    var live = TK.debounce(function () {
      paint();
    }, 90);

    el.aText.addEventListener("input", live);
    el.bText.addEventListener("input", live);
    el.aPick.addEventListener("input", function () {
      el.aText.value = el.aPick.value;
      paint();
    });
    el.bPick.addEventListener("input", function () {
      el.bText.value = el.bPick.value;
      paint();
    });
    el.ratio.addEventListener("input", function () {
      el.ratio.value = ratioValue();
      paint();
    });
    el.swap.addEventListener("click", function () {
      var tmp = el.aText.value;
      el.aText.value = el.bText.value;
      el.bText.value = tmp;
      paint();
    });

    el.mode.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      mode = btn.getAttribute("data-mode");
      var kids = el.mode.querySelectorAll("[data-mode]");
      for (var i = 0; i < kids.length; i++) {
        kids[i].setAttribute("aria-pressed", kids[i] === btn ? "true" : "false");
      }
      el.modeHint.textContent =
        mode === "srgb"
          ? "Channel values are averaged as they are stored, which is what a design tool does."
          : mode === "linear"
            ? "The channels are decoded to linear light, averaged, then encoded back."
            : "The colours are converted to OKLab, averaged there, then converted back.";
      paint();
    });

    el.strip.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-pct]");
      if (!btn) return;
      el.ratio.value = btn.getAttribute("data-pct");
      paint();
    });

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      TK.copyFrom(btn, btn.getAttribute("data-copy"));
    });

    root.querySelector("#mix-copy-strip").addEventListener("click", function () {
      var values = el.strip.getAttribute("data-values");
      if (!values) return TK.toast("Nothing to copy");
      TK.copy(values.split(",").join("\n")).then(
        function () {
          TK.toast("Ramp copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>Three blend spaces.</b> In sRGB mode the stored channel values " +
    "are averaged, which is what a design tool does. The result is a bit " +
    "darker than you expect in the middle of the ramp, because averaging " +
    "gamma encoded numbers is not averaging light. In linear mode the " +
    "channels are decoded with the sRGB transfer function, averaged as light " +
    "and encoded back, so the middle keeps the brightness of the two ends. " +
    "In OKLab mode the colours are converted to a perceptually even space " +
    "first, so the ramp has no bright or dark patch in the middle.</p>" +
    "<p><b>Reading the distances.</b> The distances are CIEDE2000 colour " +
    "difference values, the same measure the palette tools use. Zero is an " +
    "exact match, and under about 2.3 the difference is at the edge of what " +
    "most people can see. The distance from A to B is how far apart the two " +
    "inputs are. The distances from the mix to A and to B tell you how much " +
    "of each colour is left in the result.</p>" +
    "<p><b>Contrast.</b> The two figures are the WCAG ratios of the mixed " +
    "colour against white and against black. A mix usually lands between " +
    "its parents on that scale, and often in the middle where neither " +
    "works for text.</p>" +
    "<p><b>Privacy.</b> Everything runs in this tab. Nothing is uploaded.</p>";

  TK.mount("mix", render);
})();
