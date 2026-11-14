/* Dev only: assemble the site's token set from the palette roles.

   The roles live in .shots/palette.json. There is no network call here
   and there is no second implementation of the colour maths: the
   solver in .shots/theme-tokens.js loads the site's own colour code
   (assets/js/lib/color.js and assets/js/lib/ramp.js) into Node, exactly
   as .shots/lib-test.js loads them, and derives every token with it.

   The rules it follows, and why:

     1. A role keeps its hue across the two themes; only its lightness
        and chroma move. Material 3, Primer and the DTCG three-layer
        model all work this way, and it is the reason the light theme
        and the dark theme read as one product.

     2. The neutral ramp is inverted, not redrawn. Primer: "the light
        and dark scale directions are inverted, with the light scale
        starting with white and the dark scale starting with black".

     3. A derived value stays as close to its seed as its contrast
        target allows. The solver walks the OKLCH lightness from the
        seed and stops at the first value that clears the target.

   Derived here, so every pairing clears its target:
     the third surface, three more ink tiers, two rule weights, the two
     status colours and the tint alphas.

     node .shots/light-theme-solve.js
     node .shots/light-theme-solve.js --check
*/
const fs = require("fs");
const path = require("path");
const { build, block, TOKEN_NAMES } = require("./theme-tokens.js");

const root = path.resolve(__dirname, "..");
const P = JSON.parse(fs.readFileSync(path.join(root, ".shots/palette.json"), "utf8"));

/* the six roles each theme names, plus the optional ones */
var ROLES = ["canvas", "surface", "ink", "primary", "on-primary", "accent"];
var OPTIONAL = ["primary-text", "ok", "bad"];

function roles() {
  var out = {};
  ["dark", "light"].forEach(function (mode) {
    out[mode] = {};
    ROLES.forEach(function (r) {
      var role = P[mode] && P[mode][r];
      if (!role || !role.$value) throw new Error("palette.json has no " + mode + "." + r);
      out[mode][r] = role.$value;
    });
    OPTIONAL.forEach(function (r) {
      var role = P[mode] && P[mode][r];
      if (role && role.$value) out[mode][r] = role.$value;
    });
  });
  return out;
}

/* The tokens the solver derived, compared with the ones in base.css.
   A mismatch means the stylesheet has drifted from the derivation. */
function drift(OUT) {
  var css = fs.readFileSync(path.join(root, "assets/css/base.css"), "utf8");
  var darkBlock = css.match(/:root\s*\{([\s\S]*?)\n\}/);
  var lightBlock = css.match(/html\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/);

  function tokens(match) {
    var out = {};
    if (!match) return out;
    match[1].replace(/(--[\w-]+)\s*:\s*([^;]+);/g, function (all, name, value) {
      out[name] = value.trim();
      return all;
    });
    return out;
  }

  var bad = 0;
  [["dark", tokens(darkBlock), OUT.dark], ["light", tokens(lightBlock), OUT.light]].forEach(function (row) {
    var name = row[0];
    var have = row[1];
    var want = row[2];
    Object.keys(want).forEach(function (key) {
      var token = TOKEN_NAMES[key];
      var mine = have[token];
      if (mine == null) {
        console.log("  MISSING " + name + " " + token + " (solver says " + want[key] + ")");
        bad++;
      } else if (mine.toLowerCase() !== String(want[key]).toLowerCase()) {
        console.log("  DRIFT   " + name + " " + token + ": base.css has " + mine + ", solver says " + want[key]);
        bad++;
      }
    });
  });
  if (!bad) console.log("base.css matches the derived tokens in both themes.");
  return bad;
}

/* Replace the body of a block, by index, so nothing in the file is
   reinterpreted as a replacement pattern. The head and the tail of the
   match are both kept: the tail carries the closing brace. */
function replaceBlock(css, re, body) {
  var m = css.match(re);
  if (!m || typeof m[1] !== "string" || !m[1].length) return null;
  var idx = css.indexOf(m[0]);
  if (idx < 0) return null;
  var at = m[0].indexOf(m[1]);
  if (at < 0) return null;
  var head = m[0].slice(0, at);
  var tail = m[0].slice(at + m[1].length);
  return css.slice(0, idx) + head + body + tail + css.slice(idx + m[0].length);
}

/* Write the derived values into base.css, token by token, so the
   comments in the stylesheet survive and no value is ever hand edited.
   Only the tokens the solver owns are touched, and only inside the
   block that belongs to that theme. */
function write(OUT) {
  var file = path.join(root, "assets/css/base.css");
  var css = fs.readFileSync(file, "utf8");
  var changed = 0;

  var blocks = [
    ["dark", /:root\s*\{([\s\S]*?)\n\}/],
    ["light", /html\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/]
  ];

  blocks.forEach(function (row) {
    var name = row[0];
    var re = row[1];
    var m = css.match(re);
    if (!m || !m[1]) throw new Error("no " + name + " block in base.css");
    var body = m[1];
    var want = OUT[name];

    Object.keys(TOKEN_NAMES).forEach(function (key) {
      var token = TOKEN_NAMES[key];
      var value = want[key];
      var tre = new RegExp("(" + token + "\\s*:\\s*)([^;]+)(;)");
      if (!tre.test(body)) {
        console.log("  MISSING " + name + " " + token + " in base.css");
        return;
      }
      body = body.replace(tre, function (all, head, old, tail) {
        if (old.trim().toLowerCase() === String(value).toLowerCase()) return all;
        changed++;
        console.log("  " + name + " " + token + ": " + old.trim() + " -> " + value);
        return head + value + tail;
      });
    });

    var next = replaceBlock(css, re, body);
    if (next == null) throw new Error("could not rewrite the " + name + " block");
    css = next;
  });

  /* never write a file that has lost its shape */
  var before = fs.readFileSync(file, "utf8");
  var linesBefore = before.split("\n").length;
  var linesAfter = css.split("\n").length;
  if (Math.abs(linesAfter - linesBefore) > 4) {
    throw new Error("refusing to write: the file would change shape");
  }
  if (css.indexOf("html[data-theme=\"light\"]") < 0 || css.indexOf(":root {") < 0) {
    throw new Error("refusing to write: a theme block went missing");
  }
  var braces = function (s) {
    return (s.match(/\{/g) || []).length + "|" + (s.match(/\}/g) || []).length;
  };
  if (braces(css) !== braces(before)) {
    throw new Error("refusing to write: the braces would not balance");
  }
  /* the braces have to nest all the way back to zero, not just match
     in number. A block that swallows the rest of the file still has as
     many braces as it started with once it has eaten three others. */
  function depth(s) {
    var d = 0;
    for (var i = 0; i < s.length; i++) {
      if (s.charAt(i) === "{") d++;
      else if (s.charAt(i) === "}") d--;
    }
    return d;
  }
  if (depth(css) !== 0 || depth(before) !== 0) {
    throw new Error("refusing to write: the file would not close");
  }

  fs.writeFileSync(file, css);
  console.log(changed + " token(s) written into assets/css/base.css");
  return changed;
}

console.log("palette: .shots/palette.json");
console.log("solved with assets/js/lib/ramp.js and assets/js/lib/color.js");

var OUT = build(roles(), { log: true });

console.log("\n\n=== base.css ===");

if (process.argv.indexOf("--write") > -1) {
  write(OUT);
  console.log("");
  drift(build(roles()));
  process.exit(0);
}

var bad = drift(OUT);

if (process.argv.indexOf("--check") > -1) {
  console.log("\n" + (bad ? bad + " token(s) out of sync" : "tokens in sync"));
  process.exit(bad ? 1 : 0);
}

console.log("\n\n================ CSS ================");
console.log(":root {\n" + block(OUT.dark, "  ") + "\n}");
console.log("\nhtml[data-theme=\"light\"] {\n" + block(OUT.light, "  ") + "\n}");
