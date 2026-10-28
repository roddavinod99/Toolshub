/* Dev only: keep AGENTS.md honest.

   node .shots/agents-check.js

   AGENTS.md restates facts that already live in code: the tool inventory, the
   library bundles, the vendored files and the page count. Every one of those is
   a drift vector, and they drifted before. This check fails loudly when the
   prose no longer matches `registry.js` or the files on disk, so the docs cannot
   quietly rot the way the 108/102/120 counts did.

   It checks:
     1. the generated inventory: one row per registry tool, no stale rows, the
        QA column matches the specs on disk, and every category has a section;
     2. the stated totals match the registry and the filesystem;
     3. every library bundle a tool uses has a row in the bundles table;
     4. every vendored file appears in the vendored-libraries table;
     5. the stated shipping-page count matches the HTML files that ship.
*/
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const agentPath = path.join(root, "AGENTS.md");
const agents = fs.readFileSync(agentPath, "utf8");

let fail = 0;
const check = (name, ok, detail) => {
  if (!ok) {
    fail++;
    console.log("FAIL " + name + (detail ? "  -> " + detail : ""));
  } else {
    console.log("ok   " + name);
  }
};

/* --------------------------------------------------------------- registry */
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "assets/js/registry.js"), "utf8"),
  sandbox
);
const TB = sandbox.window.TB;
const tools = TB.tools;
const cats = TB.categories;
const ids = tools.map((t) => t.id);

/* ------------------------------------------------- 1. the inventory rows */
const rows = {};
for (const m of agents.matchAll(/^\| `([a-z0-9-]+)` \| (.*?) \| (.*?) \| (.*?) \|$/gm)) {
  rows[m[1]] = { libs: m[3].trim(), qa: m[4].trim() };
}

const missingRows = ids.filter((id) => !rows[id]);
check("every registry tool has an inventory row", missingRows.length === 0,
  missingRows.join(","));

const staleRows = Object.keys(rows).filter((id) => !ids.includes(id));
check("no inventory row without a registry tool", staleRows.length === 0,
  staleRows.join(","));

const qaBad = [];
for (const t of tools) {
  if (!rows[t.id]) continue;
  const hasSpec = fs.existsSync(path.join(root, ".shots/specs", t.id + ".js"));
  const hasScript = fs.existsSync(path.join(root, "assets/js/tools", t.id + ".js"));
  const want = hasSpec ? "spec" : hasScript ? "script only" : "—";
  if (rows[t.id].qa !== want) {
    qaBad.push(t.id + " says '" + rows[t.id].qa + "', disk says '" + want + "'");
  }
}
check("the QA column matches the specs on disk", qaBad.length === 0,
  qaBad.slice(0, 5).join("; "));

const heads = [...agents.matchAll(/^### .+? \(([a-z0-9-]+)\) — /gm)].map((m) => m[1]);
const missingCats = cats.map((c) => c.id).filter((id) => !heads.includes(id));
check("every category has a section", missingCats.length === 0,
  missingCats.join(","));

/* ------------------------------------------------------- 2. stated totals */
const totalM = agents.match(
  /Total tools in the registry: (\d+), across (\d+) categories\./
);
check("the stated tool total matches the registry",
  totalM && Number(totalM[1]) === tools.length,
  totalM ? totalM[0] + " vs " + tools.length : "no total line");
check("the stated category total matches the registry",
  totalM && Number(totalM[2]) === cats.length,
  totalM ? totalM[2] + " vs " + cats.length : "no total line");

const specCount = tools.filter((t) =>
  fs.existsSync(path.join(root, ".shots/specs", t.id + ".js"))
).length;
const specM = agents.match(/(\d+) have a QA spec and (\d+) are script-only/);
check("the stated spec/script split matches the filesystem",
  specM && Number(specM[1]) === specCount &&
    Number(specM[2]) === tools.length - specCount,
  specM ? specM[0] + " vs " + specCount + "/" + (tools.length - specCount)
        : "no split line");

/* --------------------------------------------------------- 3. bundles */
const bundlesSection = agents.slice(
  agents.indexOf("## Library bundles"),
  agents.indexOf("## Building a tool")
);
const usedLibs = new Set();
tools.forEach((t) => (t.libs || []).forEach((l) => usedLibs.add(l)));
const undocumentedLibs = [...usedLibs].filter(
  (l) => !bundlesSection.includes("| `" + l + "` |")
);
check("every library bundle a tool uses is documented",
  undocumentedLibs.length === 0, undocumentedLibs.join(","));

/* ------------------------------------------------------ 4. vendored files */
const vendoredSection = agents.slice(
  agents.indexOf("## Vendored libraries"),
  agents.indexOf("## Library bundles")
);
const vendorFiles = fs
  .readdirSync(path.join(root, "assets/js/vendor"))
  .filter((f) => f.endsWith(".js"));
const undocumentedVendor = vendorFiles.filter(
  (f) => !vendoredSection.includes("`" + f + "`")
);
check("every vendored file is documented", undocumentedVendor.length === 0,
  undocumentedVendor.join(","));

/* --------------------------------------------------------- 5. page count */
/* `.agents` holds committed agent skills, not pages this site serves; one of
   them ships an HTML snippet, which is not a page. */
const shippingPages = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".shots" ||
        entry.name === ".git" || entry.name === ".agents") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith(".html")) shippingPages.push(full);
  }
})(root);

const statedPages = [...agents.matchAll(/all (\d+) shipping pages/g)].map((m) =>
  Number(m[1])
);
check("the stated shipping-page count matches the filesystem",
  statedPages.length > 0 && statedPages.every((n) => n === shippingPages.length),
  statedPages.join(",") + " vs " + shippingPages.length);

/* ------------------------------------------------------------- summary */
console.log(fail ? "\n" + fail + " check(s) failed" : "\nAGENTS.md is consistent");
process.exit(fail ? 1 : 0);
