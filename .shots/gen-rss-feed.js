/* Dev only: generate an Atom 1.0 feed for the articles and add
   auto-discovery links to every article page.

   Run: node .shots/gen-rss-feed.js
   Reads ARTICLES metadata from .shots/gen-blog-features.js.
*/

const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const { ARTICLES } = require("./gen-blog-features.js");

const origin = "https://tools.devstackio.com";
const siteName = "Toolbench";
const siteUrl = origin + "/";
const feedUrl = origin + "/feed.atom";
const authorName = "Vinod Kumar Rodda";
const authorUrl = origin + "/about.html";
const updated = new Date().toISOString();

function escXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/* Build Atom feed entries from article metadata */
function buildEntries() {
  let entries = "";
  for (const a of ARTICLES) {
    const entryUrl = origin + "/" + a.file;
    const id = "urn:uuid:" + a.file.replace(/\.html$/, "");
    const published = "2026-10-29T00:00:00Z";
    const modified = "2026-10-29T00:00:00Z";
    const summary = escXml(a.title);

    entries += `  <entry>\n`;
    entries += `    <title type="html">${escXml(a.title)}</title>\n`;
    entries += `    <link rel="alternate" type="text/html" href="${entryUrl}" />\n`;
    entries += `    <id>${id}</id>\n`;
    entries += `    <published>${published}</published>\n`;
    entries += `    <updated>${modified}</updated>\n`;
    entries += `    <author>\n`;
    entries += `      <name>${escXml(authorName)}</name>\n`;
    entries += `      <uri>${authorUrl}</uri>\n`;
    entries += `    </author>\n`;
    entries += `    <summary type="html">${summary}</summary>\n`;
    entries += `    <content type="html">See <a href="${escXml(entryUrl)}">${escXml(a.title)}</a> on Toolbench.</content>\n`;
    entries += `  </entry>\n`;
  }
  return entries;
}

/* Generate the Atom feed */
function generateFeed() {
  const entries = buildEntries();
  const feed = `<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n` +
    `  <title>${escXml(siteName)} Articles</title>\n` +
    `  <subtitle>${siteName} guides and head-to-head comparisons.</subtitle>\n` +
    `  <link rel="self" type="application/atom+xml" href="${feedUrl}" />\n` +
    `  <link rel="alternate" type="text/html" href="${siteUrl}articles.html" />\n` +
    `  <id>${origin}/articles.html</id>\n` +
    `  <updated>${updated}</updated>\n` +
    `  <author>\n` +
    `    <name>${escXml(authorName)}</name>\n` +
    `    <uri>${authorUrl}</uri>\n` +
    `  </author>\n` +
    entries +
    `</feed>\n`;

  const feedPath = path.join(root, "feed.atom");
  fs.writeFileSync(feedPath, feed);
  console.log(`wrote ${feedPath} (${ARTICLES.length} entries)`);
}

/* Add auto-discovery link to every article page HTML */
function addAutoDiscoveryLinks() {
  const link = `<link rel="alternate" type="application/atom+xml" href="${feedUrl}" title="${siteName} Articles">\n`;
  let count = 0;

  for (const a of ARTICLES) {
    const filePath = path.join(root, a.file);
    let html = fs.readFileSync(filePath, "utf8");
    if (html.includes('application/atom+xml')) continue;

    /* Insert after the last <meta ...> tag in <head>, before <link rel="canonical"> */
    const headEnd = html.indexOf("<link rel=\"canonical\"");
    if (headEnd > -1) {
      html = html.slice(0, headEnd) + link + html.slice(headEnd);
      fs.writeFileSync(filePath, html);
      count++;
      console.log(`added feed autodiscovery to ${a.file}`);
    }
  }
  /* Also add to articles.html */
  const indexPath = path.join(root, "articles.html");
  let indexHtml = fs.readFileSync(indexPath, "utf8");
  if (!indexHtml.includes('application/atom+xml')) {
    const headEnd = indexHtml.indexOf("<link rel=\"canonical\"");
    if (headEnd > -1) {
      indexHtml = indexHtml.slice(0, headEnd) + link + indexHtml.slice(headEnd);
      fs.writeFileSync(indexPath, indexHtml);
      count++;
      console.log("added feed autodiscovery to articles.html");
    }
  }

  console.log(`added autodiscovery to ${count} page(s)`);
}

generateFeed();
addAutoDiscoveryLinks();
