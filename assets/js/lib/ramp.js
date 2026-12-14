/* ==========================================================================
   DevstackIO Tools — tonal ramp  (global: TR)
   The ramp the Palette Generator tool is built on, pulled out of the tool
   so the site theme and the tool walk colour the same way: OKLCH
   lightness, the seed's own hue and chroma, gamut mapped to sRGB.

   Two ways to use it:

     TR.scale(seed)     the 50 to 900 tonal scale, the seed sitting at 500
     TR.walk(seed, ...)  walk the OKLCH lightness until a test passes,
                        which is how the theme solves a colour that has
                        to clear a contrast target without moving off
                        its hue

   Plain script, no modules, so it works from the file system too.
   ========================================================================== */

(function () {
  "use strict";

  var TR = {};
  window.TR = TR;

  /* The scale. Every step is the seed's lightness moved by a fixed
     amount on the OKLCH scale, so the steps are even visual jumps. */
  TR.SCALE = [
    { step: 50, d: 0.34 },
    { step: 100, d: 0.26 },
    { step: 200, d: 0.18 },
    { step: 300, d: 0.1 },
    { step: 400, d: 0.04 },
    { step: 500, d: 0 },
    { step: 600, d: -0.05 },
    { step: 700, d: -0.12 },
    { step: 800, d: -0.2 },
    { step: 900, d: -0.3 }
  ];

  /* How fine the lightness walks. Small enough to land within a
     hundredth of a contrast ratio of the target. */
  var STEP = 0.004;

  function oklch(L, C, h) {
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

  /* One step of the ramp: the seed moved by d on the OKLCH lightness,
     keeping its hue and chroma. */
  TR.at = function (seed, d) {
    var lch = TCL.rgbToOklch(seed.r, seed.g, seed.b);
    var L = TCL.clamp(lch.L + d, 0.03, 0.99);
    return oklch(L, lch.C, lch.h) || seed;
  };

  /* The whole scale, the seed at 500. */
  TR.scale = function (seed) {
    return TR.SCALE.map(function (s) {
      return {
        key: String(s.step),
        label: String(s.step),
        colour: TR.at(seed, s.d)
      };
    });
  };

  /* The step of the ramp nearest a given OKLCH lightness. */
  TR.nearest = function (seed, L) {
    var lch = TCL.rgbToOklch(seed.r, seed.g, seed.b);
    var best = null;
    var bestD = 99;
    for (var i = 0; i <= 250; i++) {
      var l = TCL.clamp(lch.L + (i * STEP - 0.5), 0.03, 0.99);
      var d = Math.abs(l - L);
      if (d < bestD) {
        bestD = d;
        best = oklch(l, lch.C, lch.h) || seed;
      }
    }
    return best;
  };

  /* Walk the OKLCH lightness from the seed until the test passes.
     dir is +1 to walk lighter and -1 to walk darker. Returns the first
     colour that passes, so the result stays as close to the seed as the
     target allows. Returns null if the whole range fails. */
  TR.walk = function (seed, dir, test) {
    var lch = TCL.rgbToOklch(seed.r, seed.g, seed.b);
    var start = TCL.clamp(lch.L, 0.03, 0.99);
    for (var i = 0; i <= 250; i++) {
      var raw = start + dir * i * STEP;
      if (raw < 0.03 || raw > 0.99) break;
      var c = oklch(raw, lch.C, lch.h) || seed;
      if (test(c)) return c;
    }
    return null;
  };

  /* The same walk, but it keeps going and returns the last colour that
     passes: the most subdued value that still clears the target. */
  TR.weakest = function (seed, dir, test) {
    var lch = TCL.rgbToOklch(seed.r, seed.g, seed.b);
    var start = TCL.clamp(lch.L, 0.03, 0.99);
    var best = null;
    for (var i = 0; i <= 250; i++) {
      var raw = start + dir * i * STEP;
      if (raw < 0.03 || raw > 0.99) break;
      var c = oklch(raw, lch.C, lch.h) || seed;
      if (!test(c)) break;
      best = c;
    }
    return best;
  };

  /* A seed at a given OKLCH lightness, hue and chroma. Used to start a
     ramp somewhere the palette does not name a colour. */
  TR.seed = function (L, C, h) {
    return oklch(L, C, h) || { r: 0, g: 0, b: 0, a: 1 };
  };

  /* The harmony sets, the same ones the Palette Generator offers. */
  TR.harmonies = function (seed) {
    return TCL.harmonies(seed);
  };
})();
