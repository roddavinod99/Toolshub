/* Dev only: is base.css the original token set plus the changes we signed
   off, and nothing else?

   node .shots/original-check.js

   The recorded set in .shots/original-tokens.js is history and is never
   rewritten: it is what shipped before this work. Every intentional change
   is listed in APPROVED below with the reason, so this check still catches
   an accidental or unrecorded drift in any token, in either theme. A token
   that is missing from APPROVED must match the original exactly.

   A new token cannot be compared with an origin it never had, so it is not
   a diff; token-contract.js is what proves the two themes define it.
*/
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const css = fs.readFileSync(path.join(root, "assets/css/base.css"), "utf8");
const want = require(path.join(root, ".shots/original-tokens.js"));

function tokens(re) {
  const m = css.match(re);
  const out = {};
  if (!m) return out;
  m[1].replace(/(--[\w-]+)\s*:\s*([^;]+);/g, function (all, name, value) {
    out[name] = value.trim();
    return all;
  });
  return out;
}

const have = {
  dark: tokens(/:root\s*\{([\s\S]*?)\n\}/),
  light: tokens(/html\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/)
};

/* Every intentional departure from the recorded set, with why.

   D10 is the light primary deepening: #F77F00 carries the mint label at
   only 2.5:1, so the light primary, its tint and its line were walked
   along the same hue until the label and the tinted label cleared 4.5:1.
   D11 is the readability and contrast pass: the dark quiet tier moved up
   to 5.5:1, because #858d83 was the thinnest text on the site. */
const APPROVED = {
  dark: {
    "--ink-faint": {
      value: "#939b90",
      why: "D11 readability: the quiet tier now clears 5.5:1 on the raised surface, not 4.6"
    }
  },
  light: {
    "--signal": {
      value: "#a24a00",
      why: "D10 the light primary is deepened so its own label clears 4.5:1"
    },
    "--signal-soft": {
      value: "rgba(162, 74, 0, 0.1)",
      why: "D10 the tint follows the deepened light primary"
    },
    "--signal-line": {
      value: "rgba(162, 74, 0, 0.34)",
      why: "D10 the line follows the deepened light primary"
    }
  }
};

let bad = 0;
["dark", "light"].forEach(function (mode) {
  Object.keys(want[mode]).forEach(function (token) {
    const mine = String(have[mode][token]).toLowerCase();
    const theirs = String(want[mode][token]).toLowerCase();
    const approved = APPROVED[mode][token];
    if (approved) {
      const target = approved.value.toLowerCase();
      if (mine !== target) {
        bad++;
        console.log(
          "  FAIL " + mode + " " + token + ": approved as " + target +
          " (" + approved.why + ") but base.css has " + mine
        );
      } else if (mine === theirs) {
        bad++;
        console.log(
          "  FAIL " + mode + " " + token + ": the approved change is not in force; " +
          "it is back at the original " + theirs
        );
      } else {
        console.log("  ok   " + mode + " " + token + ": " + theirs + " -> " + mine + " (approved)");
      }
      return;
    }
    if (mine !== theirs) {
      bad++;
      console.log("  DIFF " + mode + " " + token + ": " + theirs + " -> " + mine + " (not approved)");
    }
  });
});

const approvedCount = Object.keys(APPROVED.dark).length + Object.keys(APPROVED.light).length;
console.log(
  bad
    ? bad + " token(s) differ from the recorded set without approval"
    : "both themes are the recorded original set plus the " + approvedCount + " approved change(s)"
);
process.exit(bad ? 1 : 0);
