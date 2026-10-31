const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "assets", "js", "registry.js"), "utf8"),
  sandbox
);

const config = require("./site.config.js");
const { tools, catMap } = sandbox.window.TB;
const origin = config.origin;

const now = new Date().toISOString().split("T")[0];

let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

// Homepage
xml += `  <url><loc>${origin}/</loc><lastmod>${now}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>\n`;

// Site pages (excluding search and 404)
const sitePages = [
  "about.html", "articles.html", "contact.html", "all-tools.html",
  "privacy.html", "cookies.html", "terms.html",
  "disclosures.html", "accessibility.html", "do-not-sell.html",
  "how-loan-amortisation-works.html",
  "percentage-change-sign-errors.html",
  "cidr-subnet-masks.html",
  "hash-lengths-explained.html",
  "wcag-contrast-practice.html",
  "cron-syntax-explained.html",
  "password-entropy-explained.html",
  "time-zones-and-daylight-saving.html",
  "csv-vs-json-when-to-use-each.html",
  "rgb-vs-hex-vs-oklch.html",
  "emi-vs-bankrate.html",
  "contrast-vs-webaim.html",
  "subnet-vs-calculator-net.html",
  "qr-vs-qr-code-monkey.html",
  "uuid-vs-uuidtools.html",
  "feed.atom"
];
for (const p of sitePages) {
  xml += `  <url><loc>${origin}/${p}</loc><lastmod>${now}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>\n`;
}

// Category pages
for (const c of Object.values(catMap)) {
  xml += `  <url><loc>${origin}/tools/${c.id}.html</loc><lastmod>${now}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>\n`;
}

// Live tool pages
for (const t of tools) {
  if (t.status === "live") {
    xml += `  <url><loc>${origin}/tools/${t.id}.html</loc><lastmod>${now}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>\n`;
  }
}

xml += "</urlset>\n";

fs.writeFileSync(path.join(root, "sitemap.xml"), xml);
console.log("sitemap.xml written:", xml.split("\n").length - 2, "urls");
