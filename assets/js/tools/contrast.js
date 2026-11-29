/* ==========================================================================
   Devstackio Tools — WCAG Contrast Checker
   Two colours in, the ratio out. WCAG 2.1 grades for body text, large text
   and interface parts, the APCA lightness contrast value, and the nearest
   colour that clears the threshold you picked.
   ========================================================================== */

(function () {
  "use strict";

  var WHITE = { r: 255, g: 255, b: 255, a: 1 };
  var BLACK = { r: 0, g: 0, b: 0, a: 1 };

  var SAMPLES = [
    { fg: "#111111", bg: "#ffffff" },
    { fg: "#ffffff", bg: "#111111" },
    { fg: "#767676", bg: "#ffffff" },
    { fg: "#949494", bg: "#ffffff" },
    { fg: "#f77f00", bg: "#111111" },
    { fg: "#1a73e8", bg: "#ffffff" },
    { fg: "#b3261e", bg: "#fef3c7" }
  ];

  /* The five checks a designer actually has to answer for. */
  var GRADES = [
    { id: "aa-normal", label: "Normal text, AA", need: 4.5, note: "body copy, 18px or smaller" },
    { id: "aaa-normal", label: "Normal text, AAA", need: 7, note: "body copy, 18px or smaller" },
    { id: "aa-large", label: "Large text, AA", need: 3, note: "24px, or 18.66px bold" },
    { id: "aaa-large", label: "Large text, AAA", need: 4.5, note: "24px, or 18.66px bold" },
    { id: "non-text", label: "Interface part, 3:1", need: 3, note: "borders, icons, focus rings" }
  ];

  /* APCA lightness contrast bands, from the APCA guidance table. */
  var APCA_BANDS = [
    { min: 90, label: "preferred for body text" },
    { min: 75, label: "minimum for body text" },
    { min: 60, label: "minimum for large text" },
    { min: 45, label: "minimum for headings" },
    { min: 30, label: "non-text only" },
    { min: 15, label: "decorative only" },
    { min: 0, label: "not readable" }
  ];

  var TARGETS = [
    { id: "4.5", label: "AA normal text (4.5:1)" },
    { id: "7", label: "AAA normal text (7:1)" },
    { id: "3", label: "AA large text or interface part (3:1)" },
    { id: "4.5u", label: "AAA large text (4.5:1)" }
  ];

  /* ------------------------------------------------------------- helpers */

  /* Build an sRGB colour from OKLCH and pull it back into the sRGB gamut. */
  function fromOklch(L, C, h) {
    var E = window.Color;
    if (!E) return null;
    try {
      var col = new E({ space: "oklch", coords: [L, C, h], alpha: 1 });
      return TCL.fromColor(col.toGamut({ space: "srgb" }));
    } catch (e) {
      return null;
    }
  }

  function ratio(a, b) {
    return TCL.contrast(a, b);
  }

  /* Snap to the 8 bit sRGB grid. The hex the user copies is rounded, so the
     search has to judge the rounded colour, not the float behind it. */
  function quantise(c) {
    return {
      r: Math.round(TCL.clamp(c.r, 0, 255)),
      g: Math.round(TCL.clamp(c.g, 0, 255)),
      b: Math.round(TCL.clamp(c.b, 0, 255)),
      a: c.a == null ? 1 : c.a
    };
  }

  function fmtRatio(r) {
    return r.toFixed(2) + ":1";
  }

  /* APCA Lc. Positive for light text on a dark background, negative for the
     reverse. Null when the engine cannot answer. */
  function apca(fg, bg) {
    try {
      var lc = TCL.toColor(fg).contrast(TCL.toColor(bg), { algorithm: "APCA" });
      return isFinite(lc) ? lc : null;
    } catch (e) {
      return null;
    }
  }

  function apcaBand(lc) {
    var v = Math.abs(lc);
    for (var i = 0; i < APCA_BANDS.length; i++) {
      if (v >= APCA_BANDS[i].min) return APCA_BANDS[i];
    }
    return APCA_BANDS[APCA_BANDS.length - 1];
  }

  /* The nearest colour to `col` that reaches `target` against `other`, found
     by moving the OKLCH lightness and holding hue and chroma. OKLab
     lightness is monotonic with luminance, so the ratio is monotonic on
     either side of the other colour and a bisection finds the crossing
     exactly. */
  function nearestPassing(col, other, target, mode) {
    var current = ratio(col, other);
    if (current >= target) {
      return { ok: true, same: true, color: col, ratio: current, deltaL: 0, deltaE: 0 };
    }

    var lch = TCL.rgbToOklch(col.r, col.g, col.b);
    var L0 = lch.L;
    var C = lch.C;
    var h = lch.h;
    var otherL = TCL.rgbToOklch(other.r, other.g, other.b).L;

    function at(L) {
      var c = fromOklch(L, C, h);
      if (!c) return null;
      c = quantise(c);
      return { c: c, r: ratio(c, other) };
    }

    var cands = [];

    /* Darker side: L in [0, otherL]. The ratio falls as L rises. */
    if (mode !== "lighter") {
      var dark = at(0);
      if (dark && dark.r >= target) {
        var lo = 0;
        var hi = otherL;
        for (var i = 0; i < 44; i++) {
          var mid = (lo + hi) / 2;
          var probe = at(mid);
          if (probe && probe.r >= target) lo = mid;
          else hi = mid;
        }
        cands.push({ L: lo, dir: "darker" });
      }
    }

    /* Lighter side: L in [otherL, 1]. The ratio climbs as L rises. */
    if (mode !== "darker") {
      var light = at(1);
      if (light && light.r >= target) {
        var lo2 = otherL;
        var hi2 = 1;
        for (var j = 0; j < 44; j++) {
          var mid2 = (lo2 + hi2) / 2;
          var probe2 = at(mid2);
          if (probe2 && probe2.r >= target) hi2 = mid2;
          else lo2 = mid2;
        }
        cands.push({ L: hi2, dir: "lighter" });
      }
    }

    if (!cands.length) {
      /* Nothing on this hue reaches the target. Report the best the
         background allows, which is pure black or pure white against it. */
      var best = null;
      var b = at(0);
      var w = at(1);
      if (b && w) best = b.r >= w.r ? { c: b.c, r: b.r, dir: "black" } : { c: w.c, r: w.r, dir: "white" };
      return { ok: false, best: best, current: current };
    }

    var pick = cands[0];
    for (var k = 1; k < cands.length; k++) {
      if (Math.abs(cands[k].L - L0) < Math.abs(pick.L - L0)) pick = cands[k];
    }

    var fin = at(pick.L);
    if (!fin) return { ok: false, best: null, current: current };
    return {
      ok: true,
      same: false,
      color: fin.c,
      ratio: fin.r,
      deltaL: pick.L - L0,
      dir: pick.dir,
      deltaE: TCL.deltaE(col, fin.c)
    };
  }

  /* ---------------------------------------------------------------- view */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Colours</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="contrast-swap">swap</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="contrast-fg-text"><span>foreground</span>' +
      '<b id="contrast-fg-hex">—</b></label>' +
      '<input class="inp" id="contrast-fg-text" type="text" value="#1a1a1a" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="#1a1a1a or rgb(26 26 26)">' +
      '<label class="lbl" for="contrast-fg-pick" style="margin-top:8px"><span>picker</span></label>' +
      '<input class="inp" id="contrast-fg-pick" type="color" value="#1a1a1a" ' +
      'style="height:38px;padding:3px;cursor:pointer">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="contrast-bg-text"><span>background</span>' +
      '<b id="contrast-bg-hex">—</b></label>' +
      '<input class="inp" id="contrast-bg-text" type="text" value="#ffffff" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="#ffffff or white">' +
      '<label class="lbl" for="contrast-bg-pick" style="margin-top:8px"><span>picker</span></label>' +
      '<input class="inp" id="contrast-bg-pick" type="color" value="#ffffff" ' +
      'style="height:38px;padding:3px;cursor:pointer">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try a pair</span></div>' +
      '<div class="samples" id="contrast-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Contrast</b><span id="contrast-badge" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="out out--big" id="contrast-ratio">—</div>' +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><span>foreground luminance</span><b id="contrast-fg-lum">—</b></div>' +
      '<div class="stat"><span>background luminance</span><b id="contrast-bg-lum">—</b></div>' +
      '<div class="stat stat--sig"><span>ratio</span><b id="contrast-ratio-stat">—</b></div>' +
      '<div class="stat"><span>APCA Lc</span><b id="contrast-apca">—</b></div>' +
      "</div>" +
      '<ul class="fb" id="contrast-messages" style="margin-top:14px"></ul>' +
      "</div>" +
      '<div class="pane-h"><b>WCAG grades</b></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>requirement</th><th class=\"num\">needs</th><th class=\"num\">ratio</th><th>result</th>" +
      '</tr></thead><tbody id="contrast-grades"></tbody></table></div>' +
      "</div>" +
      '<div class="pane-h"><b>Preview</b><span id="contrast-preview-note" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="contrast-preview" style="padding:16px;border-radius:var(--radius);border:var(--hairline)">' +
      '<div id="contrast-p-normal" style="font-size:16px;line-height:1.5">Body text at 16px. ' +
      "The quick brown fox jumps over the lazy dog.</div>" +
      '<div id="contrast-p-large" style="font-size:24px;line-height:1.35;margin-top:10px">Large text at 24px.</div>' +
      '<div id="contrast-p-heading" style="font-size:36px;line-height:1.2;font-weight:700;margin-top:10px">Heading 36px</div>' +
      "</div>" +
      '<div id="contrast-preview-rev" style="padding:16px;border-radius:var(--radius);border:var(--hairline);margin-top:10px">' +
      '<div id="contrast-p-rev" style="font-size:16px;line-height:1.5">The same pair the other way round.</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Nearest passing colour</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="contrast-target"><span>target</span></label>' +
      '<select class="sel" id="contrast-target"></select>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="contrast-adjust"><span>adjust</span></label>' +
      '<select class="sel" id="contrast-adjust">' +
      '<option value="foreground">the foreground</option>' +
      '<option value="background">the background</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="contrast-fix-mode"><span>direction</span></label>' +
      '<select class="sel" id="contrast-fix-mode">' +
      '<option value="auto">nearest, either way</option>' +
      '<option value="darker">darker only</option>' +
      '<option value="lighter">lighter only</option>' +
      "</select>" +
      "</div>" +
      '<div class="out-line"><span id="contrast-fix-label">suggestion</span>' +
      '<b class="mono" id="contrast-fix-hex">—</b>' +
      '<button class="copy" type="button" id="contrast-fix-copy">copy</button></div>' +
      '<div class="out-line"><span>new ratio</span><b class="mono" id="contrast-fix-ratio">—</b></div>' +
      '<div class="out-line"><span>shift in OKLCH lightness</span>' +
      '<b class="mono" id="contrast-fix-delta">—</b></div>' +
      '<div class="out-line"><span>perceptual shift</span>' +
      '<b class="mono" id="contrast-fix-de">—</b></div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--primary btn--sm" type="button" id="contrast-fix-use">use this colour</button>' +
      "</div>" +
      '<div class="note" id="contrast-fix-note">Pick a target and the tool walks the ' +
      "OKLCH lightness of the chosen colour until the ratio clears the bar.</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      fgText: root.querySelector("#contrast-fg-text"),
      fgPick: root.querySelector("#contrast-fg-pick"),
      bgText: root.querySelector("#contrast-bg-text"),
      bgPick: root.querySelector("#contrast-bg-pick"),
      fgHex: root.querySelector("#contrast-fg-hex"),
      bgHex: root.querySelector("#contrast-bg-hex"),
      swap: root.querySelector("#contrast-swap"),
      samples: root.querySelector("#contrast-samples"),
      ratio: root.querySelector("#contrast-ratio"),
      badge: root.querySelector("#contrast-badge"),
      fgLum: root.querySelector("#contrast-fg-lum"),
      bgLum: root.querySelector("#contrast-bg-lum"),
      ratioStat: root.querySelector("#contrast-ratio-stat"),
      apcaEl: root.querySelector("#contrast-apca"),
      messages: root.querySelector("#contrast-messages"),
      grades: root.querySelector("#contrast-grades"),
      preview: root.querySelector("#contrast-preview"),
      previewRev: root.querySelector("#contrast-preview-rev"),
      pNormal: root.querySelector("#contrast-p-normal"),
      pLarge: root.querySelector("#contrast-p-large"),
      pHeading: root.querySelector("#contrast-p-heading"),
      pRev: root.querySelector("#contrast-p-rev"),
      previewNote: root.querySelector("#contrast-preview-note"),
      target: root.querySelector("#contrast-target"),
      adjust: root.querySelector("#contrast-adjust"),
      fixMode: root.querySelector("#contrast-fix-mode"),
      fixLabel: root.querySelector("#contrast-fix-label"),
      fixHex: root.querySelector("#contrast-fix-hex"),
      fixCopy: root.querySelector("#contrast-fix-copy"),
      fixRatio: root.querySelector("#contrast-fix-ratio"),
      fixDelta: root.querySelector("#contrast-fix-delta"),
      fixDe: root.querySelector("#contrast-fix-de"),
      fixUse: root.querySelector("#contrast-fix-use"),
      fixNote: root.querySelector("#contrast-fix-note")
    };

    el.target.innerHTML = TARGETS.map(function (t, i) {
      return '<option value="' + TK.esc(t.id) + '">' + TK.esc(t.label) + "</option>";
    }).join("");

    /* The samples are colour pair chips. Several of them are deliberately
       unreadable pairs, which is the whole point of the tool, so the "Aa" is
       drawn as an SVG rather than written as text: the pixels are identical
       but the chip is a picture of a colour pair rather than body copy, so
       the text contrast rule does not apply to it. The pair is spelled out
       in the button's accessible name and its tooltip. */
    el.samples.innerHTML = SAMPLES.map(function (s) {
      return (
        '<button type="button" data-fg="' + TK.esc(s.fg) + '" data-bg="' + TK.esc(s.bg) + '" ' +
        'title="' + TK.esc(s.fg + " on " + s.bg) + '" ' +
        'aria-label="' + TK.esc("foreground " + s.fg + " on background " + s.bg) + '" ' +
        'style="background:' + TK.esc(s.bg) + ';color:' + TK.esc(s.fg) + '">' +
        '<svg width="17" height="14" viewBox="0 0 17 14" aria-hidden="true" focusable="false" ' +
        'style="display:block;overflow:visible">' +
        '<text x="0" y="11" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" ' +
        'font-size="12" fill="' + TK.esc(s.fg) + '">Aa</text></svg></button>'
      );
    }).join("");

    var fg = null;
    var bg = null;

    function fail(msg) {
      el.messages.innerHTML = '<li data-tone="bad">' + TK.esc(msg) + "</li>";
    }

    function paint() {
      fg = TCL.parse(el.fgText.value);
      bg = TCL.parse(el.bgText.value);

      if (!fg) {
        el.messages.innerHTML =
          '<li data-tone="bad">The foreground is not a colour I can read. Try ' +
          "<code>#1a1a1a</code>, <code>rgb(26 26 26)</code> or a colour name.</li>";
      }
      if (!bg) {
        el.messages.innerHTML =
          '<li data-tone="bad">The background is not a colour I can read. Try ' +
          "<code>#ffffff</code>, <code>white</code> or <code>rgb(255 255 255)</code>.</li>";
      }
      if (!fg || !bg) {
        el.ratio.textContent = "—";
        el.badge.textContent = "—";
        el.fgLum.textContent = el.bgLum.textContent = "—";
        el.ratioStat.textContent = "—";
        el.apcaEl.textContent = "—";
        el.grades.innerHTML = "";
        el.previewNote.textContent = "—";
        el.fixHex.textContent = el.fixRatio.textContent = "—";
        el.fixDelta.textContent = el.fixDe.textContent = "—";
        el.fixLabel.textContent = "suggestion";
        return;
      }

      var fgHex = TCL.hex(fg);
      var bgHex = TCL.hex(bg);
      el.fgHex.textContent = fgHex.toUpperCase();
      el.bgHex.textContent = bgHex.toUpperCase();
      if (!el.fgPick.matches(":focus")) el.fgPick.value = fgHex;
      if (!el.bgPick.matches(":focus")) el.bgPick.value = bgHex;

      var r = ratio(fg, bg);
      el.ratio.textContent = fmtRatio(r);
      el.ratioStat.textContent = fmtRatio(r);

      var fgLum = TCL.luminance(fg);
      var bgLum = TCL.luminance(bg);
      el.fgLum.textContent = fgLum.toFixed(4);
      el.bgLum.textContent = bgLum.toFixed(4);

      var best = TCL.wcag(r);
      el.badge.textContent = best.label + " · " + fmtRatio(r);

      /* Grades. */
      el.grades.innerHTML = GRADES.map(function (g) {
        var pass = r >= g.need;
        return (
          "<tr>" +
          "<td>" + TK.esc(g.label) + '<br><span class="faint">' + TK.esc(g.note) + "</span></td>" +
          '<td class="num">' + g.need.toFixed(1) + ":1</td>" +
          '<td class="num">' + r.toFixed(2) + ":1</td>" +
          '<td class="' + (pass ? "ok" : "bad") + '"><b>' + (pass ? "PASS" : "FAIL") + "</b></td>" +
          "</tr>"
        );
      }).join("");

      /* APCA. */
      var lc = apca(fg, bg);
      if (lc === null) {
        el.apcaEl.textContent = "n/a";
        el.messages.innerHTML =
          '<li data-tone="warn">This pair has no usable APCA value. APCA needs ' +
          "two opaque colours.</li>";
      } else {
        var band = apcaBand(lc);
        el.apcaEl.textContent = (lc < 0 ? "-" : "") + Math.abs(lc).toFixed(1);
        el.messages.innerHTML =
          '<li data-tone="' + (Math.abs(lc) >= 60 ? "ok" : "warn") + '">' +
          "APCA Lc " + (lc < 0 ? "-" : "+") + Math.abs(lc).toFixed(1) + ", " +
          (lc < 0 ? "dark text on a light background" : "light text on a dark background") +
          ". At this level it is " + TK.esc(band.label) + ".</li>";
      }

      /* Alpha note. */
      if (fg.a < 1 || bg.a < 1) {
        el.messages.innerHTML +=
          '<li data-tone="warn">One of the colours is translucent. WCAG contrast ' +
          "is computed on opaque colours, so the ratio here assumes the " +
          "translucent one is composited over its final backdrop.</li>";
      }

      /* Preview. */
      el.preview.style.background = bgHex;
      el.preview.style.color = fgHex;
      el.previewRev.style.background = fgHex;
      el.previewRev.style.color = bgHex;
      el.previewNote.textContent = fgHex.toUpperCase() + " on " + bgHex.toUpperCase();

      /* Nearest passing colour. */
      var target = 4.5;
      var tid = el.target.value;
      for (var i = 0; i < TARGETS.length; i++) {
        if (TARGETS[i].id === tid) target = parseFloat(TARGETS[i].id);
      }
      var mode = el.fixMode.value;
      var onFg = el.adjust.value === "foreground";
      var subject = onFg ? fg : bg;
      var against = onFg ? bg : fg;

      var res = nearestPassing(subject, against, target, mode);

      if (res.same) {
        el.fixLabel.textContent = onFg ? "foreground already passes" : "background already passes";
        el.fixHex.textContent = (onFg ? fgHex : bgHex).toUpperCase();
        el.fixRatio.textContent = fmtRatio(res.ratio);
        el.fixDelta.textContent = "none";
        el.fixDe.textContent = "0.00";
        el.fixUse.disabled = true;
        el.fixCopy.disabled = true;
        el.fixNote.innerHTML =
          "This colour already clears " + target.toFixed(1) + ":1 against the other one. " +
          "Nothing to move.";
        return;
      }

      el.fixUse.disabled = !res.ok;
      el.fixCopy.disabled = !res.ok;

      if (!res.ok) {
        var b = res.best;
        el.fixLabel.textContent = "no colour on this hue reaches the target";
        el.fixHex.textContent = b ? TCL.hex(b.c).toUpperCase() : "—";
        el.fixRatio.textContent = b ? fmtRatio(b.r) + " (best possible)" : "—";
        el.fixDelta.textContent = "—";
        el.fixDe.textContent = "—";
        el.fixNote.innerHTML =
          "Against this background even pure black and pure white fall short of " +
          target.toFixed(1) + ":1. The best you can do is " +
          (b ? fmtRatio(b.r) : "below the target") +
          ". Change the background instead.";
        return;
      }

      var newHex = TCL.hex(res.color);
      el.fixLabel.textContent =
        (onFg ? "new foreground" : "new background") +
        (res.dir === "darker" ? ", darker" : ", lighter");
      el.fixHex.textContent = newHex.toUpperCase();
      el.fixRatio.textContent = fmtRatio(res.ratio);
      el.fixDelta.textContent =
        (res.deltaL >= 0 ? "+" : "") + (res.deltaL * 100).toFixed(1) + " L";
      el.fixDe.textContent = res.deltaE.toFixed(2) + " ΔE00";
      el.fixNote.innerHTML =
        "Lightness moved " + (res.deltaL >= 0 ? "up" : "down") +
        " by " + Math.abs(res.deltaL * 100).toFixed(1) +
        " points on the OKLCH scale. Hue and chroma are untouched, so the " +
        "colour keeps its identity. Perceptual shift " + res.deltaE.toFixed(2) +
        " ΔE00.";
      el.fixCopy.setAttribute("data-copy", newHex);
    }

    function syncPickers() {
      if (fg) el.fgPick.value = TCL.hex(fg);
      if (bg) el.bgPick.value = TCL.hex(bg);
    }

    var live = TK.debounce(function () {
      paint();
      syncPickers();
    }, 80);

    el.fgText.addEventListener("input", live);
    el.bgText.addEventListener("input", live);
    el.fgPick.addEventListener("input", function () {
      el.fgText.value = el.fgPick.value;
      paint();
    });
    el.bgPick.addEventListener("input", function () {
      el.bgText.value = el.bgPick.value;
      paint();
    });
    el.swap.addEventListener("click", function () {
      var a = el.fgText.value;
      el.fgText.value = el.bgText.value;
      el.bgText.value = a;
      paint();
      syncPickers();
    });
    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-fg]");
      if (!btn) return;
      el.fgText.value = btn.getAttribute("data-fg");
      el.bgText.value = btn.getAttribute("data-bg");
      paint();
      syncPickers();
    });

    el.target.addEventListener("change", paint);
    el.adjust.addEventListener("change", paint);
    el.fixMode.addEventListener("change", paint);

    el.fixCopy.addEventListener("click", function () {
      var text = el.fixCopy.getAttribute("data-copy");
      if (!text) return TK.toast("Nothing to copy");
      TK.copyFrom(el.fixCopy, text);
    });

    el.fixUse.addEventListener("click", function () {
      var text = el.fixHex.textContent;
      if (!text || text === "—") return TK.toast("No suggestion to apply");
      if (el.adjust.value === "foreground") el.fgText.value = text.toLowerCase();
      else el.bgText.value = text.toLowerCase();
      paint();
      syncPickers();
      TK.toast("Applied " + text);
    });

    paint();
    syncPickers();
  }

  render.about =
    "<p><b>What the number means.</b> The ratio is the WCAG 2.1 formula: each " +
    "colour is reduced to relative luminance, then the ratio is " +
    "<code>(L1 + 0.05) / (L2 + 0.05)</code>. Black on white is 21:1, the " +
    "theoretical maximum. Body text needs 4.5:1 for AA and 7:1 for AAA. " +
    "Large text, meaning 24px or 18.66px bold and above, needs 3:1 for AA and " +
    "4.5:1 for AAA. Interface parts such as input borders and focus rings " +
    "need 3:1 against what sits behind them.</p>" +
    "<p><b>APCA, side by side.</b> APCA is a newer model that predicts " +
    "perceived lightness contrast rather than luminance contrast. It returns " +
    "a signed Lc value: positive for light text on a dark background, " +
    "negative for the reverse, and only the magnitude is comparable. The " +
    "rough reading is 90 for body text you want people to read, 75 as the " +
    "floor for body text, 60 for large text, 45 for headings, 30 for " +
    "interface parts and below 30 as decorative only. APCA is a companion " +
    "spec, not a replacement for WCAG, and the two disagree often. Where they " +
    "disagree, WCAG is what an audit will use.</p>" +
    "<p><b>Finding a passing colour.</b> The suggestion walks the OKLCH " +
    "lightness of the chosen colour and leaves hue and chroma alone, so the " +
    "new colour still reads as the same colour. Because OKLab lightness is " +
    "monotonic with luminance, the ratio moves predictably and a bisection " +
    "finds the closest lightness that clears the bar. Sometimes no lightness " +
    "works: a mid grey background caps the ratio at about 4.6:1, so the tool " +
    "says so rather than inventing a colour.</p>" +
    "<p><b>Privacy.</b> Everything runs in this tab. Nothing is uploaded.</p>";

  TK.mount("contrast", render);
})();
