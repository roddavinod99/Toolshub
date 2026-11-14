/* Dev only: the token solver, shared by the CLI and the candidate preview.

   The site's colour code does the work. This file loads
   assets/js/vendor/colorjs.global.min.js, assets/js/lib/color.js and
   assets/js/lib/ramp.js into Node, exactly as .shots/lib-test.js loads
   them, and derives every token from a handful of role colours with the
   site's own OKLCH ramp. The browser files and the theme cannot drift
   apart, because there is only one implementation of the ramp.

   The role colours live in .shots/palette.json. There is no network call
   anywhere in here: the palette is the source of truth, and the solver
   only walks it.

   The rules it follows, from how design systems pair a light theme with
   a dark one:

     1. A role keeps its hue across the two themes. Only its lightness
        and chroma move. Material 3, Primer and the DTCG three-layer
        model all work this way: the brand hue is the same in light and
        dark, so the two themes read as one product.

     2. The neutral ramp is inverted, not redrawn. Primer calls this
        out explicitly: "the light and dark scale directions are
        inverted, with the light scale starting with white and the dark
        scale starting with black". So the light ground is the light end
        of the same hue the dark ground sits on.

     3. A derived value stays as close to its seed as the contrast
        target allows. The solver walks the OKLCH lightness from the
        seed and stops at the first value that clears the target.

   Every pairing the solver produces clears its target:

     the third surface, three more ink tiers, two rule weights, the two
     status colours and the tint alphas.

     require("./theme-tokens.js").build(roles)
*/
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");

/* ------------------------------------------------------ the site's code */

function loadLibs() {
  const sandbox = {
    console, TextEncoder, TextDecoder, Uint8Array, Uint32Array, Int32Array, Uint16Array, Int16Array,
    Uint8ClampedArray, Int8Array, Float32Array, Float64Array, DataView, ArrayBuffer, Array, Object,
    Math, Date, JSON, Promise, Error, TypeError, RangeError, Symbol, Map, Set, WeakMap, RegExp, String, Number, Boolean,
    parseInt, parseFloat, isNaN, isFinite, setTimeout, clearTimeout, setInterval, clearInterval, BigInt
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  function load(rel) {
    vm.runInContext(fs.readFileSync(path.join(root, rel), "utf8"), sandbox, { filename: rel });
  }

  load("assets/js/vendor/colorjs.global.min.js");
  load("assets/js/lib/color.js");
  load("assets/js/lib/ramp.js");

  return { TCL: sandbox.window.TCL, TR: sandbox.window.TR };
}

/* --------------------------------------------------------- the themes --- */

const THEMES = {
  dark: {
    inkDir: -1,          /* the ink is light, so the tiers walk darker */
    statusDir: 1,        /* the status colours walk lighter */
    ruleDir: 1,          /* the rules on a dark card walk lighter */
    raisedDir: 1,
    ruleTarget: 1.4,
    ruleStrongTarget: 1.9,
    raisedTarget: 1.1,
    inkTargets: { faint: 5.5, dim: 7.0, mid: 10.0 },
    signalSoftA: 0.1,
    signalLineA: 0.38,
    accentSoftA: 0.12,
    accentLineA: 0.38,
    okSoftA: 0.14,
    okSoftStrongA: 0.22,
    okLineA: 0.42,
    badSoftA: 0.09,
    badSoftStrongA: 0.14,
    badLineA: 0.5,
    shadow: "rgba(0, 0, 0, 0.6)",
    inset: "inset 0 1px 0 rgba(255, 255, 255, 0.055)"
  },
  light: {
    inkDir: 1,
    statusDir: -1,
    ruleDir: -1,
    raisedDir: -1,
    ruleTarget: 1.3,
    ruleStrongTarget: 1.6,
    raisedTarget: 1.12,
    inkTargets: { faint: 4.6, dim: 7.0, mid: 10.0 },
    signalSoftA: 0.1,
    signalLineA: 0.34,
    accentSoftA: 0.12,
    accentLineA: 0.34,
    okSoftA: 0.1,
    okSoftStrongA: 0.16,
    okLineA: 0.38,
    badSoftA: 0.09,
    badSoftStrongA: 0.14,
    badLineA: 0.5,
    shadow: "rgba(17, 17, 17, 0.18)",
    inset: "inset 0 1px 0 rgba(17, 17, 17, 0.05)"
  }
};

/* the ink tiers, weakest first. Every one clears its target on the worst
   surface, so nothing quiet in the interface fails WCAG AA. The quietest
   tier's target belongs to the theme, not to this list: on a dark ground
   the faint tier needs the extra step to stay readable, and on a light
   ground the same step would flatten the hierarchy. */
const INK = [["--ink-faint", "faint"], ["--ink-dim", "dim"], ["--ink-mid", "mid"]];

/* the status colours. The palette has no green and no red, so they are
   seeded in OKLCH and walked to their target like everything else. The
   green hue is kept well away from the accent so a "live" pip and an
   "in build" pip never read as the same colour. */
const STATUS = {
  ok: { L: 0.6, C: 0.12, h: 150 },
  bad: { L: 0.6, C: 0.14, h: 28 }
};

/* the six roles each theme has to name, plus the three optional ones.
   primary-text is the text-safe step of the primary; a theme that omits
   it uses the primary for text too. */
const ROLES = ["canvas", "surface", "ink", "primary", "on-primary", "accent"];
const OPTIONAL_ROLES = ["primary-text", "ok", "bad"];

/* --------------------------------------------------------- the helpers --- */

function rgba(TCL, c, a) {
  var p = [c.r, c.g, c.b].map(function (v) { return Math.round(v); });
  return "rgba(" + p.join(", ") + ", " + a + ")";
}

/* an alpha tint of a colour, composited over a background */
function tintOver(c, a, over) {
  return {
    r: c.r * a + over.r * (1 - a),
    g: c.g * a + over.g * (1 - a),
    b: c.b * a + over.b * (1 - a),
    a: 1
  };
}

/* --------------------------------------------------------------- build --- */

/* roles: { dark: {canvas, surface, ink, primary, on-primary, accent},
            light: { ... } }
   Each value is a colour string. Returns { dark: tokens, light: tokens }. */
function build(roles, opts) {
  opts = opts || {};
  var lib = opts.lib || loadLibs();
  var TCL = lib.TCL;
  var TR = lib.TR;

  function hex(c) { return TCL.hex(c); }
  function contrast(a, b) { return TCL.contrast(a, b); }

  var OUT = {};

  ["dark", "light"].forEach(function (name) {
    var t = THEMES[name];
    var mine = roles[name];
    if (!mine) throw new Error("no roles for the " + name + " theme");

    ROLES.forEach(function (r) {
      if (!mine[r]) throw new Error("the " + name + " theme has no " + r + " role");
    });

    var panel = TCL.parse(mine.canvas);
    var card = TCL.parse(mine.surface);
    var ink = TCL.parse(mine.ink);
    var signal = TCL.parse(mine.primary);
    var onSignal = TCL.parse(mine["on-primary"]);
    var accent = TCL.parse(mine.accent);

    /* The raised strip is a step off the card, in the direction the card
       sits from the page. */
    var raisedSeed = name === "dark" ? card : panel;
    var raised = TR.walk(raisedSeed, t.raisedDir, function (c) {
      return contrast(c, card) >= t.raisedTarget;
    }) || raisedSeed;

    /* The worst surface is the one the ink has the least contrast on.
       In the dark theme that is the lightest surface, because the ink is
       light; in the light theme it is the darkest, because the ink is
       dark. Measuring against the right one is what keeps the quiet ink
       tiers above their target on the surface they actually land on. */
    var worst = [panel, card, raised].reduce(function (a, b) {
      return contrast(ink, b) < contrast(ink, a) ? b : a;
    });

    /* The rules are the same idea at two weights, off the card. They are
       walked from the card, so both weights carry the hue of the surface
       they sit on. */
    var ruleSeed = card;
    var rule = TR.walk(ruleSeed, t.ruleDir, function (c) {
      return contrast(c, card) >= t.ruleTarget;
    }) || card;
    var ruleStrong = TR.walk(ruleSeed, t.ruleDir, function (c) {
      return contrast(c, card) >= t.ruleStrongTarget;
    }) || card;

    /* the ink tiers: the quietest one that still clears its target */
    var inks = { "--ink": ink };
    INK.forEach(function (row) {
      inks[row[0]] = TR.weakest(ink, t.inkDir, function (c) {
        return contrast(c, worst) >= t.inkTargets[row[1]];
      }) || ink;
    });

    /* The primary has to work in three places: as the label colour on
       itself, as text on the raised surface, and as text on its own
       tint. If it cannot, it is deepened along its own hue until it
       can. The tint is fixed at the theme's alpha and the ink colour
       is moved, never the other way round: a tint thin enough to pass
       is a tint nobody can see. */
    var signalSoftA = t.signalSoftA;
    function signalOk(c) {
      /* The tint is the candidate's own tint, so the test and the
         printed number can never disagree. It is composited over the
         worst surface, not the card: a translucent tint lands on the
         page and the raised strip as well, and those are darker in the
         light theme, so the card is not the worst place it can sit. */
      var soft = tintOver(c, signalSoftA, worst);
      return (
        contrast(c, onSignal) >= 4.55 &&
        contrast(c, worst) >= 4.55 &&
        contrast(c, soft) >= 4.55
      );
    }
    if (!signalOk(signal)) {
      var deepened = TR.walk(signal, -1, signalOk);
      if (deepened) {
        if (opts.log) {
          console.log(
            "  " + name + ": the primary " + hex(signal) + " carries the on-primary " +
            hex(onSignal) + " at only " + contrast(signal, onSignal).toFixed(2) +
            ":1, so it is deepened to " + hex(deepened) +
            " (" + contrast(deepened, onSignal).toFixed(2) + ":1 on its label)"
          );
        }
        signal = deepened;
      }
    }
    var signalSoft = tintOver(signal, signalSoftA, worst);

    /* The primary has two jobs that pull in different directions. As a
       fill it is the brand colour at full strength; as a label it is text,
       and the dark theme's #f77f00 is thin at 13 px even though it is
       legible as a button. The palette can name a text step of the same
       hue: the solver takes it as given, and only walks it along that hue
       if it misses the target on the worst surface or on the signal tint
       it sits on. The light theme names no text step, because its primary
       is already deep enough, so the text step is the primary itself. */
    var signalText = mine["primary-text"] ? TCL.parse(mine["primary-text"]) : signal;
    var textDir = t.inkDir === 1 ? -1 : 1;
    function signalTextOk(c) {
      return contrast(c, worst) >= 4.55 && contrast(c, signalSoft) >= 4.55;
    }
    if (!signalTextOk(signalText)) {
      var saferText = TR.walk(signalText, textDir, signalTextOk);
      if (saferText) signalText = saferText;
    }

    /* The accent is for graphics, so it only needs 3:1 against the worst
       surface; accent-ink is the text safe version of the same hue.
       Both are walked along the accent's own hue and no other, so the
       accent keeps its colour across the two themes and only its tone
       moves. That is the whole point of the pairing: the same gold in
       both, bright on black and deep on white. */
    var accentDir = t.inkDir === 1 ? -1 : 1;
    if (contrast(accent, worst) < 3) {
      var graphicAccent = TR.walk(accent, accentDir, function (c) {
        return contrast(c, worst) >= 3;
      });
      if (graphicAccent) accent = graphicAccent;
    }
    var accentSoftA = t.accentSoftA;
    var accentSoft = tintOver(accent, accentSoftA, worst);
    var accentInk = accent;
    function accentOk(c) {
      return contrast(c, worst) >= 4.55 && contrast(c, accentSoft) >= 4.55;
    }
    if (!accentOk(accentInk)) {
      var deepenedAccent = TR.walk(accent, accentDir, accentOk);
      if (deepenedAccent) accentInk = deepenedAccent;
    }

    /* the status green and the error red. When the palette names them,
       they are used as they are and only walked along their own hue if
       they miss their target on the worst surface. The palette has no
       green and no red in the five brand colours, so without a role
       they are seeded in OKLCH and walked like everything else. The
       green hue is kept well away from the accent so a "live" pip and an
       "in build" pip never read as the same colour. */
    function statusColour(role, seed, dir, target) {
      var start = role ? TCL.parse(role) : TR.seed(seed.L, seed.C, seed.h);
      return TR.walk(start, dir, function (c) {
        return contrast(c, worst) >= target;
      }) || start;
    }
    var ok = statusColour(mine.ok, STATUS.ok, t.statusDir, 5.5);
    var bad = statusColour(mine.bad, STATUS.bad, t.statusDir, 4.6);

    if (opts.log) {
      console.log("\n=== " + name + " ===");
      console.log("  --panel       " + hex(panel));
      console.log("  --panel-2     " + hex(card));
      console.log("  --panel-3     " + hex(raised) + "   " + contrast(raised, card).toFixed(3) + " off the card");
      console.log("  --rule        " + hex(rule) + "   on card " + contrast(rule, card).toFixed(2));
      console.log("  --rule-strong " + hex(ruleStrong) + "   on card " + contrast(ruleStrong, card).toFixed(2));
      Object.keys(inks).forEach(function (k) {
        console.log("  " + k.padEnd(13) + hex(inks[k]) + "   on panel-3 " + contrast(inks[k], worst).toFixed(2));
      });
      console.log("  --signal      " + hex(signal) + "   on panel-3 " + contrast(signal, worst).toFixed(2) + "   label " + contrast(signal, onSignal).toFixed(2));
      console.log("  --signal-soft " + rgba(TCL, signal, signalSoftA) + "   signal on it " + contrast(signal, signalSoft).toFixed(2));
      console.log("  --signal-text " + hex(signalText) + "   on panel-3 " + contrast(signalText, worst).toFixed(2) + "   on the signal tint " + contrast(signalText, signalSoft).toFixed(2));
      console.log("  --on-signal   " + hex(onSignal) + "   on signal " + contrast(onSignal, signal).toFixed(2));
      console.log("  --accent      " + hex(accent) + "   on panel-3 " + contrast(accent, worst).toFixed(2));
      console.log("  --accent-ink  " + hex(accentInk) + "   on panel-3 " + contrast(accentInk, worst).toFixed(2) + "   on its tint " + contrast(accentInk, accentSoft).toFixed(2));
      console.log("  --ok          " + hex(ok) + "   on panel-3 " + contrast(ok, worst).toFixed(2) + "   vs accent " + contrast(ok, accent).toFixed(2));
      console.log("  --bad         " + hex(bad) + "   on panel-3 " + contrast(bad, worst).toFixed(2));
    }

    OUT[name] = {
      panel: hex(panel), panel2: hex(card), panel3: hex(raised),
      rule: hex(rule), ruleStrong: hex(ruleStrong),
      ink: hex(inks["--ink"]), inkMid: hex(inks["--ink-mid"]),
      inkDim: hex(inks["--ink-dim"]), inkFaint: hex(inks["--ink-faint"]),
      signal: hex(signal), signalSoft: rgba(TCL, signal, signalSoftA),
      signalLine: rgba(TCL, signal, t.signalLineA), onSignal: hex(onSignal),
      signalText: hex(signalText),
      accent: hex(accent), accentInk: hex(accentInk),
      accentSoft: rgba(TCL, accent, accentSoftA), accentLine: rgba(TCL, accent, t.accentLineA),
      ok: hex(ok), okSoft: rgba(TCL, ok, t.okSoftA),
      okSoftStrong: rgba(TCL, ok, t.okSoftStrongA), okLine: rgba(TCL, ok, t.okLineA),
      bad: hex(bad), badSoft: rgba(TCL, bad, t.badSoftA),
      badSoftStrong: rgba(TCL, bad, t.badSoftStrongA), badLine: rgba(TCL, bad, t.badLineA),
      shadow: t.shadow, inset: t.inset
    };
  });

  return OUT;
}

/* the CSS token each derived value lands in */
const TOKEN_NAMES = {
  panel: "--panel", panel2: "--panel-2", panel3: "--panel-3",
  rule: "--rule", ruleStrong: "--rule-strong",
  ink: "--ink", inkMid: "--ink-mid", inkDim: "--ink-dim", inkFaint: "--ink-faint",
  signal: "--signal", signalSoft: "--signal-soft", signalLine: "--signal-line",
  signalText: "--signal-text",
  onSignal: "--on-signal",
  accent: "--accent", accentInk: "--accent-ink", accentSoft: "--accent-soft",
  accentLine: "--accent-line",
  ok: "--ok", okSoft: "--ok-soft", okSoftStrong: "--ok-soft-strong", okLine: "--ok-line",
  bad: "--bad", badSoft: "--bad-soft", badSoftStrong: "--bad-soft-strong", badLine: "--bad-line",
  shadow: "--shadow", inset: "--display-inset"
};

/* the token block that goes into assets/css/base.css */
function block(b, indent) {
  indent = indent || "  ";
  var lines = [
    "/* surfaces */",
    "--panel: " + b.panel + ";",
    "--panel-2: " + b.panel2 + ";",
    "--panel-3: " + b.panel3 + ";",
    "--rule: " + b.rule + ";",
    "--rule-strong: " + b.ruleStrong + ";",
    "",
    "/* ink */",
    "--ink: " + b.ink + ";",
    "--ink-mid: " + b.inkMid + ";",
    "--ink-dim: " + b.inkDim + ";",
    "--ink-faint: " + b.inkFaint + ";",
    "",
    "/* the brand colour: links, focus and primary actions */",
    "--signal: " + b.signal + ";",
    "--signal-soft: " + b.signalSoft + ";",
    "--signal-line: " + b.signalLine + ";",
    "--signal-text: " + b.signalText + ";",
    "--on-signal: " + b.onSignal + ";",
    "",
    "/* the secondary highlight: illustration and emphasis */",
    "--accent: " + b.accent + ";",
    "--accent-ink: " + b.accentInk + ";",
    "--accent-soft: " + b.accentSoft + ";",
    "--accent-line: " + b.accentLine + ";",
    "",
    "/* status */",
    "--ok: " + b.ok + ";",
    "--ok-soft: " + b.okSoft + ";",
    "--ok-soft-strong: " + b.okSoftStrong + ";",
    "--ok-line: " + b.okLine + ";",
    "--bad: " + b.bad + ";",
    "--bad-soft: " + b.badSoft + ";",
    "--bad-soft-strong: " + b.badSoftStrong + ";",
    "--bad-line: " + b.badLine + ";",
    "--wait: var(--ink-dim);",
    "",
    "/* depth */",
    "--shadow: " + b.shadow + ";",
    "--display-inset: " + b.inset + ";"
  ];
  return lines.map(function (l) { return l ? indent + l : ""; }).join("\n");
}

module.exports = {
  loadLibs, build, block,
  THEMES, INK, STATUS, ROLES, TOKEN_NAMES,
  root
};
