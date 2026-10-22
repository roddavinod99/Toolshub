/* Dev only: is the light theme in base.css exactly the original one?

   node .shots/original-check.js

   The revert has to land on the original values, not on values that are
   close to them. This reads the tokens straight out of base.css and
   compares them with the recorded original set.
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

let bad = 0;
["dark", "light"].forEach(function (mode) {
  Object.keys(want[mode]).forEach(function (token) {
    const mine = String(have[mode][token]).toLowerCase();
    const theirs = String(want[mode][token]).toLowerCase();
    if (mine !== theirs) {
      bad++;
      console.log("  DIFF " + mode + " " + token + ": " + theirs + " -> " + mine);
    }
  });
});

console.log(
  bad
    ? bad + " token(s) differ from the original"
    : "both themes in base.css are exactly the original tokens"
);
process.exit(bad ? 1 : 0);
