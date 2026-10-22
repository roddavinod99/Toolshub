/* Dev only: put the theme snippet in every page, identically.

   node .shots/theme-snippet.js [--check]

   The snippet has to run in the head, before the first paint, or the
   page flashes the wrong theme. That means it cannot live in an
   external file, so it is copied into every page by hand. This script
   makes sure every copy is the same copy: it writes the one true
   snippet, and --check says if any page has drifted from it.

   The tool pages are generated, so .shots/gen-pages.js carries the same
   snippet in its template. Check that one too.
*/
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");

const OLD = `<script>
  try {
    var t = localStorage.getItem("tb-theme");
    if (t) document.documentElement.setAttribute("data-theme", t);
  } catch (e) {}
</script>`;

const NEW = `<script>
  /* Dark is the default on every device. The reader can choose light or
     dark, and the choice is remembered. Only the two known themes are
     ever applied, so a stale or edited value cannot break the page. */
  try {
    var t = localStorage.getItem("tb-theme");
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
  } catch (e) {}
</script>`;

/* every page that carries the snippet */
function pages() {
  const out = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".shots" || entry.name === "shots") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.html$/.test(entry.name)) out.push(full);
    }
  })(root);
  return out.sort();
}

const check = process.argv.indexOf("--check") > -1;
let bad = 0;

for (const file of pages()) {
  const text = fs.readFileSync(file, "utf8");
  if (text.indexOf(NEW) > -1) continue;
  if (text.indexOf(OLD) < 0) {
    console.log("  NO SNIPPET  " + path.relative(root, file));
    bad++;
    continue;
  }
  if (check) {
    console.log("  DRIFT       " + path.relative(root, file));
    bad++;
  } else {
    fs.writeFileSync(file, text.split(OLD).join(NEW));
    console.log("  written     " + path.relative(root, file));
  }
}

/* the template the tool pages are generated from */
const tpl = path.join(root, ".shots/gen-pages.js");
const tplText = fs.readFileSync(tpl, "utf8");
if (tplText.indexOf(NEW) < 0) {
  if (check) {
    console.log("  DRIFT       .shots/gen-pages.js");
    bad++;
  } else {
    fs.writeFileSync(tpl, tplText.split(OLD).join(NEW));
    console.log("  written     .shots/gen-pages.js");
  }
}

console.log(
  check
    ? bad
      ? bad + " page(s) have drifted from the snippet"
      : "every page carries the same theme snippet"
    : "the snippet is the same on every page"
);
process.exit(check && bad ? 1 : 0);
