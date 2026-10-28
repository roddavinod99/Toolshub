/* Dev only: emit tools/<category>.html for every category in the registry.
   The category shell (head metadata, canonical, OG, JSON-LD ItemList) is
   generated from registry.js so the static crawler-facing list can never drift
   from the bench. The cat-head and tool list are rendered client-side by
   tools.js, so they stay correct even after regeneration. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const toolDir = path.join(root, "tools");
const config = require("./site.config.js");
const LIBS = require("./lib-map.js");

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "assets", "js", "registry.js"), "utf8"),
  sandbox
);

const { categories, byCat } = sandbox.window.TB;
const ORIGIN = config.origin;

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const escAttr = (s) => String(s).replace(/"/g, "&quot;");

const themeSnippet = `<script>
  /* Dark is the default on every device. The reader can choose light or
     dark, and the choice is remembered. Only the two known themes are
     ever applied, so a stale or edited value cannot break the page. */
  try {
    var t = localStorage.getItem("tb-theme");
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
  } catch (e) {}
</script>`;

const iconSvg =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 22 22'>" +
  "<rect width='22' height='22' rx='4' fill='%23111111'/>" +
  "<rect x='4' y='4' width='6' height='6' rx='1.5' fill='%23f77f00'/>" +
  "<rect x='12' y='4' width='6' height='6' rx='1.5' fill='%234b5050'/>" +
  "<rect x='4' y='12' width='6' height='6' rx='1.5' fill='%234b5050'/>" +
  "<rect x='12' y='12' width='6' height='6' rx='1.5' fill='%234b5050'/></svg>";

function jsonLdCategory(cat) {
  const tools = byCat[cat.id] || [];
  const items = tools.map((t, i) => ({
    "@type": "ListItem",
    "position": i + 1,
    "name": t.name,
    "url": `${ORIGIN}/tools/${t.id}.html`
  }));

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": cat.name + " tools — Toolbench",
    "description": cat.blurb,
    "url": `${ORIGIN}/tools/${cat.id}.html`,
    "inLanguage": "en-GB",
    "isAccessibleForFree": true,
    "publisher": {
      "@type": "Organization",
      "name": "Toolbench",
      "url": ORIGIN,
      "email": config.email
    },
    "breadcrumb": {
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "All tools", "url": ORIGIN + "/" },
        { "@type": "ListItem", "position": 2, "name": cat.name }
      ]
    },
    "mainEntity": {
      "@type": "ItemList",
      "numberOfItems": tools.length,
      "itemListElement": items
    }
  };
}

function page(cat) {
  const canonical = `${ORIGIN}/tools/${cat.id}.html`;
  const title = cat.name + " tools — Toolbench";
  const desc = cat.blurb;
  const ld = JSON.stringify(jsonLdCategory(cat));

  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script src="../assets/js/analytics.js"></script>
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="color-scheme" content="dark light">
<link rel="canonical" href="${escAttr(canonical)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escAttr(title)}">
<meta property="og:description" content="${escAttr(desc)}">
<meta property="og:url" content="${escAttr(canonical)}">
<meta property="og:site_name" content="Toolbench">
<meta property="og:locale" content="en_GB">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${escAttr(title)}">
<meta name="twitter:description" content="${escAttr(desc)}">
<link rel="preload" href="../assets/fonts/inter-tight-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/css/base.css">
<link rel="stylesheet" href="../assets/css/tools.css">
${themeSnippet}
<link rel="icon" href="data:image/svg+xml,${iconSvg}">
<script type="application/ld+json">${ld}</script>
</head>
<body data-root="../" data-cat="${cat.id}">

<a class="skip-link" href="#main">Skip to content</a>
<header class="masthead" id="masthead"></header>

<main id="main">
  <div class="wrap cat-head" id="cat-head"></div>
  <div class="wrap cat-page">
    <div class="tool-bar" id="tool-bar"></div>
    <div id="tool-list"></div>
  </div>
</main>

<footer class="footer" id="footer"></footer>

<noscript>
  <div class="wrap" style="padding-block:40px;color:var(--ink-dim)">
    Toolbench builds its tool index in the browser, so it needs JavaScript enabled.
  </div>
</noscript>

<script src="../assets/js/registry.js"></script>
<script src="../assets/js/site.js"></script>
<script src="../assets/js/lib/icons.js"></script>
<script src="../assets/js/tools.js"></script>
</body>
</html>
`;
}

let written = 0;
for (const cat of categories) {
  const file = path.join(toolDir, cat.id + ".html");
  const next = page(cat);
  const prev = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (prev !== next) {
    fs.writeFileSync(file, next);
    written++;
  }
}

console.log(
  `categories: ${categories.length} page(s) built, ${written} written`
);
