/* Dev only: generate an Atom 1.0 feed for the articles and add
   auto-discovery links to every article page.

   Run: node .shots/gen-rss-feed.js
   Reads ARTICLES metadata from .shots/gen-blog-features.js.
   NOTE: Articles feature has been removed. This script now does nothing.
*/

const { ARTICLES } = require("./gen-blog-features.js");

if (ARTICLES.length === 0) {
  console.log("No articles configured. Skipping feed generation.");
} else {
  // Original feed generation logic would go here if articles existed
  console.log("Articles array is empty - no feed generated.");
}