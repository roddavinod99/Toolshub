/* Dev only: generate the tool inventory table for AGENTS.md. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "assets/js/registry.js"), "utf8"),
  sandbox
);
const TB = sandbox.window.TB;

const specDir = path.join(root, ".shots/specs");
const scriptDir = path.join(root, "assets/js/tools");

const CATEGORY_NOTE = {
  calculators: "everyday arithmetic and finance",
  networking: "addressing, reachability and radio",
  security: "digests, tokens and credential hygiene",
  text: "counting, cleaning and reshaping text",
  character: "code points, glyphs and invisible marks",
  image: "resize, compress, inspect and convert",
  developer: "formats, schedules and references",
  color: "conversions, contrast and palette work",
  converters: "numbers, dates, units and formats",
  generators: "random data, fake records, vCards, QR codes and CSS",
  web: "search snippets, meta tags and SEO headers",
  productivity: "timers, planning and focus"
};

let out = "";
let total = 0;

TB.categories.forEach(function (cat) {
  out += "### " + cat.name + " (" + cat.id + ") — " + (CATEGORY_NOTE[cat.id] || "tools") + "\n\n";
  out += "| Tool | What it does | Libs | QA |\n";
  out += "|---|---|---|---|\n";

  TB.byCat[cat.id].forEach(function (t) {
    const hasScript = fs.existsSync(path.join(scriptDir, t.id + ".js"));
    const hasSpec = fs.existsSync(path.join(specDir, t.id + ".js"));
    const libs = (t.libs || []).length ? t.libs.join(", ") : "—";
    const qa = hasSpec ? "spec" : hasScript ? "script only" : "—";
    out += "| `" + t.id + "` | " + t.desc.replace(/\|/g, "\\|") + " | " + libs + " | " + qa + " |\n";
    total++;
  });
  out += "\n";
});

out += "Total tools in the registry: " + total + ", across " +
  TB.categories.length + " categories.\n";

const marker = "<!-- TOOL INVENTORY -->";
const target = path.join(root, "AGENTS.md");
let doc = fs.readFileSync(target, "utf8");
if (doc.indexOf(marker) > -1) {
  const head = doc.slice(0, doc.indexOf(marker));
  doc = head + marker + "\n\n" + out;
} else {
  doc = doc.replace(/\n## Work state[\s\S]*$/, "\n## Work state\n\n" + marker + "\n\n" + out);
}
fs.writeFileSync(target, doc);
console.log("inventory written: " + total + " tools");
