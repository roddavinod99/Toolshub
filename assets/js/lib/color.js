/* ==========================================================================
   DevstackIO Tools — colour library  (global: TCL)
   A small convenience layer over the vendored colorjs.io engine (MIT), which
   implements CSS Color 4 exactly: sRGB, HSL, HSV, HWB, Lab, LCH, OKLab,
   OKLCH, Display P3, plus WCAG and APCA contrast.

   The facade keeps a plain { r, g, b, a } shape so the tools stay simple.
   Plain script, no modules, so tool pages work from file:// too.
   ========================================================================== */

(function () {
  "use strict";

  var TCL = {};

  function engine() {
    return window.Color || null;
  }

  function clamp(n, lo, hi) {
    return n < lo ? lo : n > hi ? hi : n;
  }

  function clamp01(n) {
    return clamp(n, 0, 1);
  }

  function round(n, dp) {
    var p = Math.pow(10, dp == null ? 0 : dp);
    return Math.round(n * p) / p;
  }

  TCL.round = round;
  TCL.clamp = clamp;

  function hex2(n) {
    var v = Math.round(clamp(n, 0, 255));
    return (v < 16 ? "0" : "") + v.toString(16);
  }

  /* Standard HSV to RGB, used for the one notation CSS does not define. */
  function hsvToRgb(h, s, v) {
    h = ((h % 360) + 360) % 360;
    s = clamp01(s / 100);
    v = clamp01(v / 100);
    var r, g, b;
    if (s === 0) {
      r = g = b = v;
    } else {
      var i = Math.floor(h / 60) % 6;
      var f = h / 60 - Math.floor(h / 60);
      var p = v * (1 - s);
      var q = v * (1 - s * f);
      var t = v * (1 - s * (1 - f));
      if (i === 0) { r = v; g = t; b = p; }
      else if (i === 1) { r = q; g = v; b = p; }
      else if (i === 2) { r = p; g = v; b = t; }
      else if (i === 3) { r = p; g = q; b = v; }
      else if (i === 4) { r = t; g = p; b = v; }
      else { r = v; g = p; b = q; }
    }
    return { r: r * 255, g: g * 255, b: b * 255 };
  }

  TCL.hsvToRgb = hsvToRgb;

  /* ------------------------------------------------------------- conversion */

  function toColor(c) {
    var E = engine();
    if (!E) return null;
    if (c instanceof E) return c;
    if (typeof c === "string") {
      var parsed = E.parse(c);
      return parsed ? new E(parsed) : null;
    }
    return new E({
      space: "srgb",
      coords: [c.r / 255, c.g / 255, c.b / 255],
      alpha: c.a == null ? 1 : c.a
    });
  }

  function fromColor(color) {
    var coords = color.to("srgb").coords;
    return {
      r: coords[0] * 255,
      g: coords[1] * 255,
      b: coords[2] * 255,
      a: color.alpha
    };
  }

  TCL.parse = function (input) {
    if (input == null) return null;
    var s = String(input).trim();
    if (!s) return null;

    /* HSV and CMYK are not CSS colour syntaxes, so colorjs cannot read
       them. Handle those two shapes ourselves before handing the rest over. */
    var m = s.match(/^hsva?\(\s*([\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%\s*(?:[,/]\s*([\d.]+)\s*)?\)$/i);
    if (m) {
      var hsv = hsvToRgb(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
      hsv.a = m[4] === undefined ? 1 : clamp01(parseFloat(m[4]));
      return hsv;
    }
    m = s.match(/^cmyk\(\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%\s*\)$/i);
    if (m) {
      var cmyk = TCL.cmykToRgb(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), parseFloat(m[4]));
      cmyk.a = 1;
      return cmyk;
    }

    var E = engine();
    if (!E) return null;
    try {
      var parsed = E.parse(s);
      if (!parsed) return null;
      var c = new E(parsed);
      return fromColor(c);
    } catch (e) {
      return null;
    }
  };

  TCL.toColor = toColor;
  TCL.fromColor = fromColor;

  /* ---------------------------------------------------------------- output */

  TCL.hex = function (c) {
    return "#" + hex2(c.r) + hex2(c.g) + hex2(c.b);
  };

  TCL.hex8 = function (c) {
    return "#" + hex2(c.r) + hex2(c.g) + hex2(c.b) + hex2(c.a * 255);
  };

  TCL.rgb = function (c) {
    if (c.a < 1) {
      return (
        "rgba(" + Math.round(c.r) + ", " + Math.round(c.g) + ", " +
        Math.round(c.b) + ", " + round(c.a, 3) + ")"
      );
    }
    return "rgb(" + Math.round(c.r) + ", " + Math.round(c.g) + ", " + Math.round(c.b) + ")";
  };

  TCL.css = function (c, space) {
    var E = engine();
    if (!E) return TCL.hex(c);
    try {
      return toColor(c).toString({ format: space || "hex" });
    } catch (e) {
      return TCL.hex(c);
    }
  };

  function coords(c, space) {
    var E = engine();
    if (!E) return null;
    return toColor(c).to(space).coords;
  }

  /* Convert a colour into another space. Accepts a Color instance or the
     plain { r, g, b, a } shape the tools use. */
  TCL.toSpace = function (color, space) {
    var E = engine();
    if (!E) return null;
    return toColor(color).to(space).coords;
  };

  /* Greys have no meaningful hue or saturation; the engine reports NaN, so
     normalise to zero to keep every downstream string parseable. */
  function sane(v, fallback) {
    return isNaN(v) ? fallback : v;
  }

  TCL.rgbToHsl = function (r, g, b) {
    var v = coords({ r: r, g: g, b: b, a: 1 }, "hsl");
    return { h: sane(v[0], 0), s: sane(v[1], 0), l: sane(v[2], 0) };
  };

  TCL.rgbToHsv = function (r, g, b) {
    var v = coords({ r: r, g: g, b: b, a: 1 }, "hsv");
    return { h: sane(v[0], 0), s: sane(v[1], 0), v: sane(v[2], 0) };
  };

  TCL.rgbToOklab = function (r, g, b) {
    var v = coords({ r: r, g: g, b: b, a: 1 }, "oklab");
    return { L: v[0], a: v[1], b: v[2] };
  };

  TCL.rgbToOklch = function (r, g, b) {
    var v = coords({ r: r, g: g, b: b, a: 1 }, "oklch");
    return { L: v[0], C: v[1], h: isNaN(v[2]) ? 0 : v[2] };
  };

  TCL.rgbToLab = function (r, g, b) {
    var v = coords({ r: r, g: g, b: b, a: 1 }, "lab");
    return { l: v[0], a: v[1], b: v[2] };
  };

  /* CMYK is a device space with no colour-managed definition; the standard
     naive conversion is what printers and design tools expect. */
  TCL.rgbToCmyk = function (r, g, b) {
    var rr = r / 255, gg = g / 255, bb = b / 255;
    var k = 1 - Math.max(rr, gg, bb);
    if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
    return {
      c: ((1 - rr - k) / (1 - k)) * 100,
      m: ((1 - gg - k) / (1 - k)) * 100,
      y: ((1 - bb - k) / (1 - k)) * 100,
      k: k * 100
    };
  };

  TCL.cmykToRgb = function (c, m, y, k) {
    c = clamp01(c / 100);
    m = clamp01(m / 100);
    y = clamp01(y / 100);
    k = clamp01(k / 100);
    return {
      r: 255 * (1 - Math.min(1, c * (1 - k) + k)),
      g: 255 * (1 - Math.min(1, m * (1 - k) + k)),
      b: 255 * (1 - Math.min(1, y * (1 - k) + k)),
      a: 1
    };
  };

  TCL.hsl = function (c) {
    var h = TCL.rgbToHsl(c.r, c.g, c.b);
    return "hsl(" + round(h.h, 2) + ", " + round(h.s, 2) + "%, " + round(h.l, 2) + "%)";
  };

  TCL.hsv = function (c) {
    var h = TCL.rgbToHsv(c.r, c.g, c.b);
    return "hsv(" + round(h.h, 2) + ", " + round(h.s, 2) + "%, " + round(h.v, 2) + "%)";
  };

  TCL.cmyk = function (c) {
    var k = TCL.rgbToCmyk(c.r, c.g, c.b);
    return (
      "cmyk(" + round(k.c) + "%, " + round(k.m) + "%, " +
      round(k.y) + "%, " + round(k.k) + "%)"
    );
  };

  TCL.oklab = function (c) {
    var v = TCL.rgbToOklab(c.r, c.g, c.b);
    return (
      "oklab(" + round(v.L * 100, 2) + "% " + round(v.a, 4) + " " + round(v.b, 4) + ")"
    );
  };

  TCL.oklch = function (c) {
    var v = TCL.rgbToOklch(c.r, c.g, c.b);
    return (
      "oklch(" + round(v.L * 100, 2) + "% " + round(v.C, 4) + " " + round(v.h, 2) + ")"
    );
  };

  TCL.lab = function (c) {
    var v = TCL.rgbToLab(c.r, c.g, c.b);
    return "lab(" + round(v.l, 2) + "% " + round(v.a, 3) + " " + round(v.b, 3) + ")";
  };

  /* The CSS keyword for a colour, when there is one. */
  var KEYWORDS = (function () {
    var map = {};
    var list = [
      "black", "silver", "gray", "white", "maroon", "red", "purple", "fuchsia",
      "green", "lime", "olive", "yellow", "navy", "blue", "teal", "aqua",
      "orange", "rebeccapurple", "transparent"
    ];
    list.forEach(function (name) {
      var c = TCL.parse(name);
      if (c) map[TCL.hex(c)] = name;
    });
    return map;
  })();

  TCL.name = function (c) {
    return KEYWORDS[TCL.hex(c)] || null;
  };

  /* -------------------------------------------------------------- contrast */

  TCL.luminance = function (c) {
    var E = engine();
    if (!E) return 0;
    return toColor(c).luminance;
  };

  TCL.contrast = function (a, b) {
    var E = engine();
    if (!E) return 1;
    return toColor(a).contrast(toColor(b), { algorithm: "WCAG21" });
  };

  /* WCAG 2.1 grade for a foreground / background pair. */
  TCL.wcag = function (ratio) {
    if (ratio >= 7) return { tone: "ok", label: "AAA", aa: true, aaa: true };
    if (ratio >= 4.5) return { tone: "ok", label: "AA", aa: true, aaa: false };
    if (ratio >= 3) return { tone: "warn", label: "AA large only", aa: false, aaa: false };
    return { tone: "bad", label: "fails AA", aa: false, aaa: false };
  };

  /* WCAG luminance contrast is what the spec uses; a luminance ratio of
     0.1791 is the 4.5:1 threshold, so a simple cut works for "is this
     legible on white". */
  TCL.bestText = function (bg) {
    return TCL.contrast(bg, { r: 255, g: 255, b: 255, a: 1 }) >=
      TCL.contrast(bg, { r: 0, g: 0, b: 0, a: 1 })
      ? "#ffffff"
      : "#000000";
  };

  TCL.isDark = function (c) {
    return TCL.luminance(c) < 0.35;
  };

  /* Perceptual distance between two colours (CIEDE2000), 0 to 100. */
  TCL.deltaE = function (a, b) {
    var E = engine();
    if (!E) return 0;
    return toColor(a).deltaE(toColor(b), "2000");
  };

  /* ----------------------------------------------------------------- mixes */

  TCL.mix = function (a, b, t) {
    t = clamp01(t);
    return {
      r: a.r + (b.r - a.r) * t,
      g: a.g + (b.g - a.g) * t,
      b: a.b + (b.b - a.b) * t,
      a: a.a + (b.a - a.a) * t
    };
  };

  /* Mix in the OKLab space so blends keep their perceived lightness. */
  TCL.mixPerceptual = function (a, b, t) {
    var E = engine();
    if (!E) return TCL.mix(a, b, t);
    t = clamp01(t);
    var mixed = E.mix(toColor(a), toColor(b), { space: "oklab" });
    return fromColor(mixed);
  };

  TCL.shade = function (c, amt) {
    return TCL.mixPerceptual(c, { r: 0, g: 0, b: 0, a: 1 }, amt);
  };

  TCL.tint = function (c, amt) {
    return TCL.mixPerceptual(c, { r: 255, g: 255, b: 255, a: 1 }, amt);
  };

  /* A ladder of tints and shades at fixed steps. */
  TCL.ladder = function (c, count) {
    var out = [];
    var n = count || 9;
    var mid = Math.floor((n - 1) / 2);
    for (var i = 0; i < n; i++) {
      if (i < mid) {
        out.push({ step: i - mid, color: TCL.tint(c, ((mid - i) / mid) * 0.8) });
      } else if (i === mid) {
        out.push({ step: 0, color: { r: c.r, g: c.g, b: c.b, a: c.a } });
      } else {
        out.push({
          step: i - mid,
          color: TCL.shade(c, ((i - mid) / (n - 1 - mid)) * 0.8)
        });
      }
    }
    return out;
  };

  /* --------------------------------------------------------------- harmony */

  TCL.rotate = function (c, deg) {
    var hsl = TCL.rgbToHsl(c.r, c.g, c.b);
    var rgb = TCL.hslToRgb(hsl.h + deg, hsl.s, hsl.l);
    rgb.a = c.a;
    return rgb;
  };

  TCL.hslToRgb = function (h, s, l) {
    var E = engine();
    if (!E) return { r: 0, g: 0, b: 0 };
    var color = new E({ space: "hsl", coords: [h, s, l], alpha: 1 });
    var v = color.to("srgb").coords;
    return { r: v[0] * 255, g: v[1] * 255, b: v[2] * 255 };
  };

  TCL.harmonies = function (c) {
    var hsl = TCL.rgbToHsl(c.r, c.g, c.b);
    var h = hsl.h, s = hsl.s, l = hsl.l;
    function at(deg) {
      var rgb = TCL.hslToRgb(deg, s, l);
      rgb.a = c.a;
      return rgb;
    }
    return {
      complementary: [c, at(h + 180)],
      analogous: [at(h - 30), c, at(h + 30)],
      triadic: [c, at(h + 120), at(h + 240)],
      splitComplementary: [c, at(h + 150), at(h + 210)],
      tetradic: [c, at(h + 90), at(h + 180), at(h + 270)],
      monochromatic: [at(h - 20), c, at(h + 20)]
    };
  };

  /* -------------------------------------------------- colour blindness sim */

  /* Linear approximations of the dichromacy matrices, used by the
     colour-blindness simulator. */
  var CVD = {
    protanopia: [
      0.170556992, 0.829443014, 0,
      0.170556991, 0.829443008, 0,
      -0.004517144, 0.004517144, 1
    ],
    deuteranopia: [
      0.33066007, 0.66933993, 0,
      0.33066007, 0.66933993, 0,
      -0.02785538, 0.02785538, 1
    ],
    tritanopia: [
      1, 0.1273989, -0.1273989,
      0, 0.8735133, 0.1264867,
      0, 0.8735133, 0.1264867
    ],
    achromatopsia: [
      0.2126, 0.7152, 0.0722,
      0.2126, 0.7152, 0.0722,
      0.2126, 0.7152, 0.0722
    ]
  };

  TCL.cvd = function (c, kind) {
    var m = CVD[kind];
    if (!m) return c;
    var r = c.r / 255, g = c.g / 255, b = c.b / 255;
    return {
      r: clamp((m[0] * r + m[1] * g + m[2] * b) * 255, 0, 255),
      g: clamp((m[3] * r + m[4] * g + m[5] * b) * 255, 0, 255),
      b: clamp((m[6] * r + m[7] * g + m[8] * b) * 255, 0, 255),
      a: c.a
    };
  };

  TCL.cvdKinds = ["protanopia", "deuteranopia", "tritanopia", "achromatopsia"];

  /* ------------------------------------------------------------- utilities */

  /* Clamp a colour into the sRGB gamut, keeping its hue. */
  TCL.gamutMap = function (c) {
    var E = engine();
    if (!E) return c;
    try {
      return fromColor(toColor(c).toGamut({ space: "srgb" }));
    } catch (e) {
      return c;
    }
  };

  TCL.cssVars = function (colors, prefix) {
    return colors
      .map(function (c, i) {
        return "  --" + (prefix || "c") + (i + 1) + ": " + TCL.hex(c) + ";";
      })
      .join("\n");
  };

  window.TCL = TCL;
})();
