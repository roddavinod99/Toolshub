/* Dev only: the token contract, checked statically (no browser).
   The same checks .shots/theme-audit.js makes, minus axe-core. */
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "..");

const css = ["base.css", "home.css", "tool.css", "tools.css"]
  .map((f) => fs.readFileSync(path.join(root, "assets/css", f), "utf8"))
  .join("\n");

function names(block) {
  const out = {};
  if (!block) return out;
  block[1].replace(/(--[\w-]+)\s*:/g, function (m, name) {
    out[name] = true;
    return m;
  });
  return out;
}

const base = names(css.match(/:root\s*\{([\s\S]*?)\n\}/));
const light = names(css.match(/html\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/));

const COLOURISH = /^(--(ink|signal|ok|panel|rule|on-signal|wait|bad|good|warn|accent))/;
const colourTokens = (map) => Object.keys(map).filter((k) => COLOURISH.test(k));

const baseColours = colourTokens(base);
const lightColours = colourTokens(light);
const missingInLight = baseColours.filter((k) => !light[k]);
const onlyInLight = lightColours.filter((k) => !base[k]);

const used = {};
css.replace(/var\(\s*(--[\w-]+)\s*(,|\))/g, function (m, name, sep) {
  if (sep === ",") return m;
  used[name] = true;
  return m;
});
const missingEverywhere = Object.keys(used).filter((k) => !base[k] && !light[k]);

let bad = 0;
if (missingInLight.length) {
  bad++;
  console.log("FAIL colour tokens in dark but not light: " + missingInLight.join(", "));
} else {
  console.log("ok   every dark colour token is redefined in light (" + baseColours.length + " colour tokens)");
}
if (onlyInLight.length) {
  bad++;
  console.log("FAIL colour tokens in light but not dark: " + onlyInLight.join(", "));
} else {
  console.log("ok   both themes define the same colour token set");
}
if (missingEverywhere.length) {
  bad++;
  console.log("FAIL tokens used but never defined: " + missingEverywhere.join(", "));
} else {
  console.log("ok   every var() reference resolves");
}

/* the colour tokens must be in the same order in both blocks, so a reader
   can compare them line by line. The light block only overrides the
   colour tokens, so the geometry and type tokens are not part of it. */
function order(block) {
  const out = [];
  block[1].replace(/(--[\w-]+)\s*:/g, function (m, name) {
    if (COLOURISH.test(name)) out.push(name);
    return m;
  });
  return out;
}
const darkOrder = order(css.match(/:root\s*\{([\s\S]*?)\n\}/));
const lightOrder = order(css.match(/html\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/));
if (darkOrder.join(",") === lightOrder.join(",")) {
  console.log("ok   both themes list the same colour tokens in the same order");
} else {
  bad++;
  console.log("FAIL the colour tokens are not in the same order");
  console.log("  dark : " + darkOrder.join(" "));
  console.log("  light: " + lightOrder.join(" "));
}

console.log(bad ? "\n" + bad + " token contract problem(s)" : "\ntoken contract clean");
process.exit(bad ? 1 : 0);
