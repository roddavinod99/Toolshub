/* ==========================================================================
   DevstackIO Tools — package-site.js
   Builds the deployable dist/ artifact: the site, and nothing else.
   Asset URLs are not fingerprinted, so dist/ is a faithful mirror of the
   source tree (no hashing, no rewrite).
   ========================================================================== */

"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const DIST = path.join(ROOT, "dist");

/* What ships from the repository root: the asset and tool trees, every
   page, the server that proxies /api/*, and the deployment files.

   This is an allow-list on purpose. A deny-list cannot keep up with
   whatever lands in the root: the agent ledgers, the CodeGraph index,
   the Playwright artefacts and the internal notes all had to be listed
   one by one, and anything new was published by default — a 50 MB PDF
   someone downloaded would have been served from the site. */
const SHIP_DIRS = ["assets", "tools"];
const SHIP_FILES = [
  /\.html$/, // every page, at the root and in the category folders
  /^robots\.txt$/,
  /^sitemap\.xml$/,
  /^llms\.txt$/,
  /^ads\.txt$/,
  /^server\.js$/,
  /^package\.json$/,
  /^Dockerfile$/,
  /^\.dockerignore$/,
  /^LICENSE$/
];

/* Never ship, at any depth: the working tree's local artefacts and
   internal notes. Caddy serves the release directory as the site root,
   so anything in here is public. */
const NEVER_DIRS = new Set([
  ".git",
  ".superpowers",
  ".codegraph",
  ".agents",
  ".github",
  ".playwright-mcp",
  ".shots",
  ".shots-review",
  "node_modules",
  "dist",
  "tests",
  "deploy",
  ".claude",
  ".vscode",
  ".idea",
  "test-results",
  "playwright-report",
  "docs",
  "research"
]);
const NEVER_FILES = new Set(["opencode.jsonc", "package-lock.json"]);

/* A root entry ships if it is on the list; nothing else does. */
function shipsFromRoot(entry) {
  if (SHIP_DIRS.includes(entry)) return true;
  return SHIP_FILES.some((pattern) => pattern.test(entry));
}

/* The rule that applies at every depth, inside a shipped directory. */
function neverShip(rel) {
  const parts = rel.split(path.sep);
  if (parts.some((part) => NEVER_DIRS.has(part))) return true;
  const name = parts[parts.length - 1];
  if (NEVER_FILES.has(name)) return true;
  return name.endsWith(".log");
}

let skipped = 0;

function copyRecursive(src, dest, rel) {
  const stat = fs.lstatSync(src);
  if (stat.isDirectory()) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      const childRel = rel ? path.join(rel, entry) : entry;
      /* The rule is applied to every path, not only to the top-level
         entries: a .log file inside a copied directory is a log file. */
      if (neverShip(childRel)) {
        skipped++;
        continue;
      }
      copyRecursive(path.join(src, entry), path.join(dest, entry), childRel);
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

/* The checker shares the exact same allow-list without running the build. */
module.exports = { shipsFromRoot, neverShip };

if (require.main === module) {
  /* Clean dist, then mirror the site into it. */
  if (fs.existsSync(DIST)) fs.rmSync(DIST, { recursive: true });
  fs.mkdirSync(DIST, { recursive: true });

  let copied = 0;
  for (const entry of fs.readdirSync(ROOT)) {
    const rel = entry;
    if (!shipsFromRoot(rel)) {
      skipped++;
      continue;
    }
    copyRecursive(path.join(ROOT, rel), path.join(DIST, rel), rel);
    copied++;
  }

  console.log(`Packaged to dist/ — copied ${copied} top-level entries, skipped ${skipped} paths.`);
}
