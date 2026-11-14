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

/* the theme-only snippet that shipped before high contrast existed */
const PREV = `<script>
  /* Dark is the default on every device. The reader can choose light or
     dark, and the choice is remembered. Only the two known themes are
     ever applied, so a stale or edited value cannot break the page. */
  try {
    var t = localStorage.getItem("tb-theme");
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
  } catch (e) {}
</script>`;

const NEW = `<script>
  /* Dark is the default on every device. The reader can choose light or
     dark, and high contrast or normal. Only known values are applied, so a
     stale or edited value cannot break the page. With no stored contrast
     the stylesheet's prefers-contrast query decides. */
  try {
    var t = localStorage.getItem("tb-theme");
    if (t === "light" || t === "dark")
      document.documentElement.setAttribute("data-theme", t);
    var c = localStorage.getItem("tb-contrast");
    if (c === "high" || c === "normal")
      document.documentElement.setAttribute("data-contrast", c);
  } catch (e) {}
</script>`;

/* every page that carries the snippet */
function pages() {
  const out = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".shots" || entry.name === "shots" || entry.name === ".agents") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.html$/.test(entry.name)) out.push(full);
    }
  })(root);
  return out.sort();
}

function state(text) {
  if (text.indexOf(NEW) > -1) return "ok";
  if (text.indexOf(PREV) > -1 || text.indexOf(OLD) > -1) return "drift";
  return "missing";
}

/* count the pages (and the generator template) that are not current */
function checkAll() {
  let bad = 0;
  for (const file of pages()) {
    const s = state(fs.readFileSync(file, "utf8"));
    if (s === "ok") continue;
    console.log((s === "missing" ? "  NO SNIPPET  " : "  DRIFT       ") + path.relative(root, file));
    bad++;
  }

  const tpl = path.join(root, ".shots/gen-pages.js");
  if (fs.readFileSync(tpl, "utf8").indexOf(NEW) < 0) {
    console.log("  DRIFT       .shots/gen-pages.js");
    bad++;
  }
  return bad;
}

/* replace the old snippet with the current one, in every page that has it */
function writeAll() {
  for (const file of pages()) {
    const text = fs.readFileSync(file, "utf8");
    const s = state(text);
    if (s === "ok") continue;
    if (s === "missing") {
      console.log("  NO SNIPPET  " + path.relative(root, file));
      continue;
    }
    fs.writeFileSync(file, text.split(PREV).join(NEW).split(OLD).join(NEW));
    console.log("  written     " + path.relative(root, file));
  }

  const tpl = path.join(root, ".shots/gen-pages.js");
  const tplText = fs.readFileSync(tpl, "utf8");
  if (tplText.indexOf(NEW) < 0) {
    fs.writeFileSync(tpl, tplText.split(PREV).join(NEW).split(OLD).join(NEW));
    console.log("  written     .shots/gen-pages.js");
  }
}

if (require.main === module) {
  const check = process.argv.indexOf("--check") > -1;
  if (check) {
    const bad = checkAll();
    console.log(
      bad
        ? bad + " page(s) have drifted from the snippet"
        : "every page carries the same theme snippet"
    );
    process.exit(bad ? 1 : 0);
  } else {
    writeAll();
    console.log("the snippet is the same on every page");
  }
}

module.exports = { pages, checkAll, writeAll, NEW, PREV };
