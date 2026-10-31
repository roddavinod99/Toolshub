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
  { path: "articles.html", type: "article-index", title: "Articles and Comparisons — Toolbench" },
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
  { path: "how-loan-amortisation-works.html", type: "article", title: "How Loan Amortisation Actually Works — Toolbench" },
  { path: "percentage-change-sign-errors.html", type: "article", title: "Percentage Change Without Sign Errors — Toolbench" },
  { path: "cidr-subnet-masks.html", type: "article", title: "CIDR and Subnet Masks Explained — Toolbench" },
  { path: "hash-lengths-explained.html", type: "article", title: "Hash Lengths and What They Tell You — Toolbench" },
  { path: "wcag-contrast-practice.html", type: "article", title: "WCAG Contrast in Practice — Toolbench" },
  { path: "cron-syntax-explained.html", type: "article", title: "Cron Syntax Explained — Toolbench" },
  { path: "password-entropy-explained.html", type: "article", title: "Password Entropy Explained — Toolbench" },
  { path: "time-zones-and-daylight-saving.html", type: "article", title: "Time Zones and Daylight Saving Explained — Toolbench" },
  { path: "csv-vs-json-when-to-use-each.html", type: "article", title: "CSV vs JSON: When to Use Each — Toolbench" },
  { path: "rgb-vs-hex-vs-oklch.html", type: "article", title: "RGB vs HEX vs OKLCH: Which Colour Format to Use — Toolbench" },
  { path: "emi-vs-bankrate.html", type: "comparison", title: "EMI Calculator vs Bankrate — Toolbench" },
  { path: "contrast-vs-webaim.html", type: "comparison", title: "Contrast Checker vs WebAIM — Toolbench" },
  { path: "subnet-vs-calculator-net.html", type: "comparison", title: "Subnet Calculator vs Calculator.net — Toolbench" },
  { path: "qr-vs-qr-code-monkey.html", type: "comparison", title: "QR Generator vs QR Code Monkey — Toolbench" },
  { path: "uuid-vs-uuidtools.html", type: "comparison", title: "UUID Generator vs uuid.tools — Toolbench" },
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