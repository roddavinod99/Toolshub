/* Dev only: the category pages' JSON-LD ItemList must match the registry.

   node .shots/cat-jsonld-check.js

   Each tools/<category>.html carries a hand-maintained `mainEntity` ItemList
   so a crawler gets the tool names without running JavaScript. Nothing
   regenerates that block, so it can silently drift from registry.js: a tool
   added, renamed, reordered or removed leaves the page describing a bench
   that no longer exists.

   This check reads the registry and the page, and compares the list item by
   item: count, position, name and URL. It fails on any difference, so drift
   is caught here rather than by a search engine.
*/
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const ORIGIN = "https://tools.devstackio.com";

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "assets/js/registry.js"), "utf8"),
  sandbox
);

const TB = sandbox.window.TB;
let fail = 0;
let checked = 0;

function bad(name, detail) {
  fail++;
  console.log("FAIL " + name + "  -> " + detail);
}

for (const cat of TB.categories) {
  const rel = "tools/" + cat.id + ".html";
  const file = path.join(root, rel);

  if (!fs.existsSync(file)) {
    bad(rel, "page is missing");
    continue;
  }

  const text = fs.readFileSync(file, "utf8");
  const block = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(text);
  if (!block) {
    bad(rel, "no application/ld+json block");
    continue;
  }

  let data;
  try {
    data = JSON.parse(block[1]);
  } catch (e) {
    bad(rel, "JSON-LD does not parse: " + e.message);
    continue;
  }

  const list = data.mainEntity;
  if (!list || !Array.isArray(list.itemListElement)) {
    bad(rel, "no mainEntity ItemList");
    continue;
  }

  const tools = TB.byCat[cat.id] || [];
  const items = list.itemListElement;
  let pageBad = 0;

  if (list.numberOfItems !== tools.length) {
    pageBad++;
    bad(rel, "numberOfItems is " + list.numberOfItems + ", registry has " + tools.length);
  }
  if (items.length !== tools.length) {
    pageBad++;
    bad(rel, "itemListElement has " + items.length + " entries, registry has " + tools.length);
  }

  const n = Math.min(items.length, tools.length);
  for (let i = 0; i < n; i++) {
    const item = items[i];
    const tool = tools[i];
    const wantUrl = ORIGIN + "/tools/" + tool.id + ".html";
    const at = rel + " item " + (i + 1);

    if (item.position !== i + 1) {
      pageBad++;
      bad(at, "position is " + item.position + ", expected " + (i + 1));
    }
    if (item.name !== tool.name) {
      pageBad++;
      bad(at, "name is " + JSON.stringify(item.name) + ", registry says " + JSON.stringify(tool.name));
    }
    if (item.url !== wantUrl) {
      pageBad++;
      bad(at, "url is " + item.url + ", expected " + wantUrl);
    }
  }

  if (!pageBad) {
    checked++;
    console.log("ok   " + rel + "  (" + tools.length + " tools)");
  }
}

console.log(
  fail
    ? "\n" + fail + " category JSON-LD problem(s)"
    : "\ncategory JSON-LD green: " + checked + " pages match the registry"
);
process.exit(fail ? 1 : 0);
