/* ==========================================================================
   DevstackIO Tools — electrical maths library  (global: TEM)
   Ohm's law, the power law, SI prefix formatting and decibel conversion,
   shared by the electrical calculators. Plain script, no modules, so tool
   pages work from file:// too.

   References
   - Ohm's law: V = I × R. Power law: P = V × I = I²R = V²/R.
     These two identities fix every pair (V,I), (V,R), (V,P), (I,R), (I,P),
     (R,P); the six forms below are the algebraic rearrangement of each.
   - SI prefixes: IEC 60027-2 / BIPM SI brochure, powers of ten in steps of
     three from pico (10⁻¹²) to tera (10¹²).
   - Decibel: dB = 10·log10(P2/P1) for power, 20·log10(V2/V1) for amplitude.
     dBm is power relative to 1 mW, so 0 dBm = 1 mW and 30 dBm = 1 W.
   ========================================================================== */

(function () {
  "use strict";

  var TEM = {};

  var PREFIXES = [
    ["p", -12], ["n", -9], ["µ", -6], ["m", -3], ["" , 0],
    ["k", 3], ["M", 6], ["G", 9], ["T", 12]
  ];

  var KEYS = ["v", "i", "r", "p"];

  function isNumber(n) {
    return typeof n === "number" && isFinite(n);
  }

  /* Trim the padding a fixed-point format leaves behind: "1.500" → "1.5",
     "100.0" → "100", "-0.0" → "0". */
  function trimZeros(s) {
    if (s.indexOf(".") === -1) return s === "-0" ? "0" : s;
    s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s === "-0" ? "0" : s;
  }

  /* Four significant digits, fixed point, no exponent. Used for display
     values that already sit in a comfortable range. */
  function sig4(n) {
    if (n === 0) return "0";
    var abs = Math.abs(n);
    var digits = 3 - Math.floor(Math.log10(abs));
    if (digits < 0) digits = 0;
    if (digits > 12) digits = 12;
    return trimZeros(n.toFixed(digits));
  }

  /* A value with the SI prefix that keeps the number between 1 and 1000.
     "0.012 A" becomes "12 mA"; "1234567 W" becomes "1.235 MW". */
  TEM.eng = function (value, unit) {
    var suffix = unit ? " " + unit : "";
    if (!isNumber(value)) return "—";
    if (value === 0) return "0" + suffix;

    var exp = Math.floor(Math.log10(Math.abs(value)) / 3) * 3;
    if (exp < -12) exp = -12;
    if (exp > 12) exp = 12;

    var prefix = "";
    for (var i = 0; i < PREFIXES.length; i++) {
      if (PREFIXES[i][1] === exp) {
        prefix = PREFIXES[i][0];
        break;
      }
    }

    var scaled = value / Math.pow(10, exp);
    var text = sig4(scaled);

    /* Rounding can push 999.99 up to 1000. Move one prefix step instead of
       printing four digits of a number that no longer fits the band. */
    if (Math.abs(Number(text)) >= 1000 && exp < 12) {
      exp += 3;
      for (var j = 0; j < PREFIXES.length; j++) {
        if (PREFIXES[j][1] === exp) {
          prefix = PREFIXES[j][0];
          break;
        }
      }
      text = sig4(value / Math.pow(10, exp));
    }

    return text + " " + prefix + (unit || "");
  };

  /* Four significant digits, no prefix. Used where the unit must not move,
     such as a resistance the reader typed in kΩ. */
  TEM.sig4 = sig4;

  /* ---------------------------------------------------------------------
     Ohm's law. Pass exactly two of { v, i, r, p } as canonical SI numbers:
     volts, amps, ohms, watts. Returns the full set or a named reason.
     ------------------------------------------------------------------- */
  TEM.solve = function (input) {
    input = input || {};
    var given = [];
    for (var k = 0; k < KEYS.length; k++) {
      if (input[KEYS[k]] !== undefined) given.push(KEYS[k]);
    }

    if (given.length < 2) return { ok: false, reason: "need_two" };
    if (given.length > 2) return { ok: false, reason: "too_many" };

    for (var g = 0; g < given.length; g++) {
      var raw = input[given[g]];
      if (!isNumber(raw)) return { ok: false, reason: "not_finite" };
      if (raw <= 0) return { ok: false, reason: "non_positive" };
    }

    var v, i, r, p;
    var key = given.slice().sort().join(",");

    switch (key) {
      case "i,v":
        v = input.v; i = input.i;
        r = v / i;
        p = v * i;
        break;
      case "r,v":
        v = input.v; r = input.r;
        i = v / r;
        p = (v * v) / r;
        break;
      case "p,v":
        v = input.v; p = input.p;
        i = p / v;
        r = (v * v) / p;
        break;
      case "i,r":
        i = input.i; r = input.r;
        v = i * r;
        p = i * i * r;
        break;
      case "i,p":
        i = input.i; p = input.p;
        v = p / i;
        r = p / (i * i);
        break;
      case "p,r":
        r = input.r; p = input.p;
        v = Math.sqrt(p * r);
        i = Math.sqrt(p / r);
        break;
      default:
        return { ok: false, reason: "need_two" };
    }

    var values = { v: v, i: i, r: r, p: p };
    for (var m = 0; m < KEYS.length; m++) {
      if (!isNumber(values[KEYS[m]])) return { ok: false, reason: "uncomputable" };
    }

    return { ok: true, values: values, via: given.join(",") };
  };

  /* ---------------------------------------------------------- decibels */

  TEM.wattsFromDbm = function (dbm) {
    if (dbm === -Infinity) return 0;
    if (!isNumber(dbm)) return null;
    return Math.pow(10, dbm / 10) / 1000;
  };

  TEM.dbmFromWatts = function (watts) {
    if (!isNumber(watts) || watts <= 0) return null;
    return 10 * Math.log10(watts / 0.001);
  };

  TEM.dbFromRatio = function (ratio) {
    if (!isNumber(ratio) || ratio <= 0) return null;
    return 10 * Math.log10(ratio);
  };

  TEM.dbVoltageFromRatio = function (ratio) {
    if (!isNumber(ratio) || ratio <= 0) return null;
    return 20 * Math.log10(ratio);
  };

  TEM.ratioFromDb = function (db) {
    if (!isNumber(db)) return null;
    return Math.pow(10, db / 10);
  };

  TEM.voltageRatioFromDb = function (db) {
    if (!isNumber(db)) return null;
    return Math.pow(10, db / 20);
  };

  window.TEM = TEM;
})();
