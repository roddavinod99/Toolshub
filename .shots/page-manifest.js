/* Dev only: static list of all pages that should exist in the site.
   Used by qa.js, qa-pages.js, ship-check.js, theme-audit.js, gen-sitemap.js.
   Keep in sync with registry.js and gen-pages.js. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const scriptDir = path.join(root, "assets", "js", "tools");

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "assets", "js", "registry.js"), "utf8"),
  sandbox
);

const config = require("./site.config.js");
const { tools, catMap, categories } = sandbox.window.TB;
const liveTools = tools.filter((t) => t.status === "live");
const origin = config.origin;

/* Build page list */
const pages = [];

/* Homepage */
pages.push({ url: "/", type: "home", title: "Toolbench — free online calculators and utility tools" });

/* Site pages */
[
  { path: "about.html", type: "about", title: "About — Toolbench" },
  { path: "contact.html", type: "contact", title: "Contact — Toolbench" },
  { path: "404.html", type: "404", title: "That page is not on the bench — Toolbench" },
  { path: "all-tools.html", type: "all-tools", title: "All tools — Toolbench" },
  { path: "search.html", type: "search", title: "Search — Toolbench" },
  { path: "privacy.html", type: "legal", title: "Privacy Policy — Toolbench" },
  { path: "cookies.html", type: "legal", title: "Cookie Notice — Toolbench" },
  { path: "terms.html", type: "legal", title: "Terms of Use — Toolbench" },
  { path: "disclosures.html", type: "legal", title: "Disclosures — Toolbench" },
  { path: "accessibility.html", type: "legal", title: "Accessibility — Toolbench" },
  { path: "do-not-sell.html", type: "legal", title: "Do Not Sell or Share My Personal Information — Toolbench" },
].forEach((p) => {
  pages.push({ url: "/" + p.path, type: p.type, title: p.title });
});

/* Category pages */
for (const c of categories) {
  pages.push({ url: "/tools/" + c.id + ".html", type: "category", title: c.name + " — Toolbench" });
}

/* Live tool pages */
for (const t of liveTools) {
  pages.push({ url: "/tools/" + t.id + ".html", type: "tool", title: t.name + " — Toolbench" });
}

/* Exclude from sitemap (but keep in manifest for QA) */
const noIndexTypes = ["search", "404"];
const wipAndPlanned = tools.filter((t) => t.status !== "live").map((t) => "/tools/" + t.id + ".html");

module.exports = {
  origin,
  pages,
  noIndexTypes,
  wipAndPlanned,
  generatedAt: new Date().toISOString()
};