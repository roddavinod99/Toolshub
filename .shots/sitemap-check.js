/* Dev only: sitemap.xml and robots.txt validation.

   node .shots/sitemap-check.js

   Offline and deterministic: it reads the files on disk and compares them with
   .shots/page-manifest.js, so it cannot pass just because a deployment happens
   to be reachable. It checks:

   - sitemap.xml is well-formed enough to parse: XML declaration, one <urlset>,
     balanced <url> and <loc> tags
   - every <loc> is absolute HTTPS on the shipping origin, unique, and has no
     query string or fragment
   - the URL set is exactly the manifest's indexable pages: all site, legal,
     category and live tool pages, with search, 404 and non-live tools absent
   - every URL maps to a real file on disk
   - <lastmod> is a valid ISO date, <changefreq> and <priority> are valid
   - the Google limits (50,000 URLs, 50 MB) are respected
   - robots.txt allows crawling and advertises this sitemap
   - no page in the sitemap carries a robots noindex, and the excluded pages do
*/
const fs = require("fs");
const path = require("path");
const manifest = require("./page-manifest");

const root = path.resolve(__dirname, "..");
const ORIGIN = "https://tools.devstackio.com";

let fail = 0;
const check = (name, ok, detail) => {
  if (!ok) {
    fail++;
    console.log("FAIL " + name + (detail !== undefined && detail !== "" ? "  -> " + detail : ""));
  } else {
    console.log("ok   " + name);
  }
};

const sitemapPath = path.join(root, "sitemap.xml");
if (!fs.existsSync(sitemapPath)) {
  console.log("FAIL sitemap.xml exists");
  process.exit(1);
}
const xml = fs.readFileSync(sitemapPath, "utf8");

/* ------------------------------------------------------------ well-formed */

check("sitemap.xml starts with an XML declaration", xml.trimStart().startsWith("<?xml"));
check("sitemap.xml has a urlset root", /<urlset\b[^>]*>/.test(xml) && xml.includes("</urlset>"));
check(
  "sitemap.xml declares the sitemap namespace",
  /<urlset\b[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/.test(xml)
);

const openUrls = (xml.match(/<url>/g) || []).length;
const closeUrls = (xml.match(/<\/url>/g) || []).length;
check("every <url> is closed", openUrls === closeUrls, openUrls + " open, " + closeUrls + " closed");

const blocks = xml.match(/<url>[\s\S]*?<\/url>/g) || [];
check("every <url> block parses", blocks.length === openUrls, blocks.length + " blocks of " + openUrls);

/* ----------------------------------------------------------------- parse */

const allowedFreq = new Set(["always", "hourly", "daily", "weekly", "monthly", "yearly", "never"]);
const tag = (block, name) => {
  const m = block.match(new RegExp("<" + name + ">([\\s\\S]*?)</" + name + ">"));
  return m ? m[1].trim() : "";
};

const entries = [];
const seen = new Set();
for (let i = 0; i < blocks.length; i++) {
  const block = blocks[i];
  const loc = tag(block, "loc");
  const lastmod = tag(block, "lastmod");
  const changefreq = tag(block, "changefreq");
  const priority = tag(block, "priority");

  check("url " + i + " has a loc", !!loc, loc);
  check("url " + i + " is absolute on the shipping origin", loc.startsWith(ORIGIN + "/"), loc);
  check("url " + i + " has no query or fragment", !/[?#]/.test(loc), loc);
  check("url " + i + " is unique", !seen.has(loc), loc);
  seen.add(loc);

  check("url " + i + " lastmod is an ISO date", /^\d{4}-\d{2}-\d{2}$/.test(lastmod) && !isNaN(new Date(lastmod).getTime()), lastmod);
  check("url " + i + " changefreq is valid", allowedFreq.has(changefreq), changefreq);
  check(
    "url " + i + " priority is between 0 and 1",
    priority !== "" && Number(priority) >= 0 && Number(priority) <= 1,
    priority
  );

  entries.push({ loc, lastmod, changefreq, priority });
}

check("at least one URL", entries.length > 0, String(entries.length));
check("URL count is within the Google limit", entries.length <= 50000, String(entries.length));

const stat = fs.statSync(sitemapPath);
check("sitemap.xml is within the 50 MB limit", stat.size <= 50 * 1024 * 1024, stat.size + " bytes");

/* ------------------------------------------------------ expected URL set */

const excluded = new Set(manifest.noIndexTypes);
const expected = new Set(
  manifest.pages
    .filter((p) => !excluded.has(p.type))
    .map((p) => ORIGIN + p.url)
);
for (const wip of manifest.wipAndPlanned) expected.delete(ORIGIN + wip);

const missing = [...expected].filter((u) => !seen.has(u));
const extra = [...seen].filter((u) => !expected.has(u));
check("every indexable page is in the sitemap", missing.length === 0, missing.join(", "));
check("the sitemap contains no excluded or non-live page", extra.length === 0, extra.join(", "));

for (const type of ["search", "404"]) {
  check("no " + type + " page in the sitemap", ![...seen].some((u) => u === ORIGIN + "/" + type + ".html"));
}
for (const wip of manifest.wipAndPlanned) {
  check("no non-live tool in the sitemap: " + wip, !seen.has(ORIGIN + wip), wip);
}

/* ------------------------------------------------------------- file on disk */

const fileFor = (loc) => {
  const rel = loc.slice(ORIGIN.length).replace(/^\//, "");
  return path.join(root, rel === "" ? "index.html" : rel);
};

const absent = [];
for (const e of entries) {
  if (!fs.existsSync(fileFor(e.loc))) absent.push(e.loc);
}
check("every sitemap URL maps to a file on disk", absent.length === 0, absent.join(", "));

/* ------------------------------------------------------------- robots.txt */

const robotsPath = path.join(root, "robots.txt");
if (!fs.existsSync(robotsPath)) {
  check("robots.txt exists", false);
} else {
  const robots = fs.readFileSync(robotsPath, "utf8");
  check("robots.txt exists", true);
  check("robots.txt allows crawling", /^User-agent:\s*\*/im.test(robots) && /^Allow:\s*\/\s*$/im.test(robots));
  check("robots.txt does not disallow the site", !/^Disallow:\s*\/\s*$/im.test(robots));
  const sitemapLines = [...robots.matchAll(/^Sitemap:\s*(\S+)\s*$/gim)].map((m) => m[1]);
  check("robots.txt advertises exactly one sitemap", sitemapLines.length === 1, sitemapLines.join(", "));
  check("robots.txt sitemap is absolute on the shipping origin", sitemapLines[0] === ORIGIN + "/sitemap.xml", sitemapLines[0]);
}

/* ------------------------------------------------------------- noindex match */

const sitemapFiles = entries.map((e) => ({ loc: e.loc, file: fileFor(e.loc) }));
const indexedNoindex = [];
const excludedNotNoindex = [];
for (const item of sitemapFiles) {
  if (!fs.existsSync(item.file)) continue;
  const html = fs.readFileSync(item.file, "utf8");
  if (/<meta\s+name="robots"[^>]*content="[^"]*noindex/i.test(html)) indexedNoindex.push(item.loc);
}
for (const rel of ["search.html", "404.html"]) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, "utf8");
  if (!/<meta\s+name="robots"[^>]*content="[^"]*noindex/i.test(html)) excludedNotNoindex.push("/" + rel);
}
check("no sitemap page carries a robots noindex", indexedNoindex.length === 0, indexedNoindex.join(", "));
check("excluded pages carry a robots noindex", excludedNotNoindex.length === 0, excludedNotNoindex.join(", "));

console.log(fail ? "\n" + fail + " sitemap check(s) failed" : "\nsitemap check green");
process.exit(fail ? 1 : 0);
