/* Dev only: emit tools/<id>.html for every tool that is built. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const toolDir = path.join(root, "tools");
const scriptDir = path.join(root, "assets", "js", "tools");

const config = require("./site.config.js");

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "assets", "js", "registry.js"), "utf8"),
  sandbox
);

const { tools, catMap } = sandbox.window.TB;
/* A page is written for every tool that has a script, live or still in build.
   The registry status decides whether the site links to it. */
const built = tools.filter(
  (t) => fs.existsSync(path.join(scriptDir, t.id + ".js"))
);

/* Shared bundles a tool can ask for with a `libs: [...]` entry in the
   registry. Keeps every page as small as the tool actually needs. */
const LIBS = require("./lib-map.js");

function libTags(t) {
  const names = (t.libs || []).filter((n) => LIBS[n]);
  if (!names.length) return "";
  return (
    names
      .map(
        (n) =>
          LIBS[n]
            .map((f) => `<script src="../assets/js/${f}"></script>`)
            .join("\n")
      )
      .join("\n") + "\n"
  );
}

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const escAttr = (s) =>
  String(s).replace(/"/g, "&quot;");

function categoryChain(catId) {
  /* Build the breadcrumb chain from home to this category. */
  const cat = catMap[catId];
  if (!cat) return [];
  return [{ name: cat.name, url: `${config.origin}/tools/${cat.id}.html` }];
}

function jsonLdTool(t) {
  const cat = catMap[t.cat];
  const breadcrumbChain = categoryChain(t.cat);
  const items = breadcrumbChain.map((b, i) => ({
    "@type": "ListItem",
    "position": i + 1,
    "name": b.name,
    "item": b.url
  }));
  items.push({
    "@type": "ListItem",
    "position": items.length + 1,
    "name": t.name,
    "item": `${config.origin}/tools/${t.id}.html`
  });

  const appId = `${config.origin}/tools/${t.id}.html#app`;
  const breadcrumbId = `${config.origin}/tools/${t.id}.html#breadcrumb`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${config.origin}/tools/${t.id}.html`,
        "name": t.name,
        "description": t.desc,
        "url": `${config.origin}/tools/${t.id}.html`,
        "inLanguage": "en-GB",
        "isAccessibleForFree": true,
        "publisher": {
          "@type": "Organization",
          "name": "Toolbench",
          "url": config.origin
        },
        "mainEntity": { "@type": "SoftwareApplication", "@id": appId },
        "breadcrumb": { "@type": "BreadcrumbList", "@id": breadcrumbId, "itemListElement": items }
      },
      {
        "@type": "SoftwareApplication",
        "@id": appId,
        "name": t.name,
        "applicationCategory": "UtilitiesApplication",
        "operatingSystem": "Any",
        "offers": {
          "@type": "Offer",
          "price": 0,
          "priceCurrency": "USD"
        }
      }
    ]
  };
}

function page(t) {
  const cat = catMap[t.cat];
  const canonical = `${config.origin}/tools/${t.id}.html`;
  const ogTitle = `${t.name} — Toolbench`;
  const ogDesc = t.desc;
  const ogUrl = canonical;
  const ld = JSON.stringify(jsonLdTool(t));

  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script src="../assets/js/analytics.js"></script>
<title>${esc(ogTitle)}</title>
<meta name="description" content="${esc(ogDesc)}">
${t.status !== "live" ? '<meta name="robots" content="noindex,follow">' : ""}
<meta name="color-scheme" content="dark light">
<link rel="canonical" href="${escAttr(canonical)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escAttr(ogTitle)}">
<meta property="og:description" content="${escAttr(ogDesc)}">
<meta property="og:url" content="${escAttr(ogUrl)}">
<meta property="og:site_name" content="Toolbench">
<meta property="og:locale" content="en_GB">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${escAttr(ogTitle)}">
<meta name="twitter:description" content="${escAttr(ogDesc)}">
<link rel="preload" href="../assets/fonts/inter-tight-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/css/base.css">
<link rel="stylesheet" href="../assets/css/tool.css">
<script>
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
</script>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 22 22'><rect width='22' height='22' rx='4' fill='%23111111'/><rect x='4' y='4' width='6' height='6' rx='1.5' fill='%23f77f00'/><rect x='12' y='4' width='6' height='6' rx='1.5' fill='%234b5050'/><rect x='4' y='12' width='6' height='6' rx='1.5' fill='%234b5050'/><rect x='12' y='12' width='6' height='6' rx='1.5' fill='%234b5050'/></svg>">
<script type="application/ld+json">${ld}</script>
</head>
<body data-root="../" data-tool="${t.id}" data-cat="${t.cat}">

<a class="skip-link" href="#tool-root">Skip to tool</a>
<header class="masthead" id="masthead"></header>

<main class="tool-page" id="tool-page">
  <header class="tool-static" id="tool-static">
    <h1 class="tool-static-title">${esc(t.name)}</h1>
    <p class="tool-static-lede">${esc(t.desc)}</p>
    <p class="tool-static-how">How it works: fill in the fields below and the result updates live in this tab. Nothing you enter is uploaded or sent to a server.</p>
  </header>
  <div id="tool-root"></div>
</main>

<footer class="footer" id="footer"></footer>

<noscript>
  <div class="wrap" style="padding-block:40px;color:var(--ink-dim)">
    This tool runs entirely in your browser, so it needs JavaScript enabled.
  </div>
</noscript>

<script src="../assets/js/registry.js"></script>
<script src="../assets/js/site.js"></script>
<script src="../assets/js/toolkit.js"></script>
${libTags(t)}<script src="../assets/js/tools/${t.id}.js"></script>
</body>
</html>
`;
}

let written = 0;
for (const t of built) {
  const file = path.join(toolDir, t.id + ".html");
  const next = page(t);
  const prev = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (prev !== next) {
    fs.writeFileSync(file, next);
    written++;
  }
}

let removed = 0;
for (const f of fs.readdirSync(toolDir)) {
  if (!f.endsWith(".html")) continue;
  const id = f.slice(0, -5);
  if (catMap[id]) continue;
  if (built.some((t) => t.id === id)) continue;
  fs.unlinkSync(path.join(toolDir, f));
  removed++;
}

console.log(
  `tools: ${built.length} page(s) built, ${written} written, ${removed} removed`
);
if (built.length) console.log("  " + built.map((t) => t.id).join(", "));
