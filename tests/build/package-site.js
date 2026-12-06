/* ==========================================================================
   Devstackio Tools — package-site.js
   Builds the deployable dist/ artifact by copying the repo root, minus
   ignored directories, into dist/. Asset URLs are not fingerprinted, so
   dist/ is a faithful mirror of the source tree (no hashing, no rewrite).
   ========================================================================== */

"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const DIST = path.join(ROOT, "dist");

/* Directories and file patterns that must never ship in a release.
   A release is the site, not the working tree: the agent ledgers, the
   Playwright artefacts and the internal notes stay in the repository.
   Playwright alone leaves 2,100 files — 866 MB of screenshots, traces
   and videos — in test-results/, and Caddy would serve every one of
   them out of the release directory. */
const IGNORE_DIRS = [
  "node_modules",
  "dist",
  "tests",
  ".git",
  ".shots",
  ".shots-review",
  "deploy",
  ".claude",
  ".vscode",
  ".idea",
  ".superpowers",
  ".agents",
  ".github",
  ".codegraph",
  ".playwright-mcp",
  "test-results",
  "playwright-report",
  "docs",
  "research"
];
const IGNORE_FILE_SUFFIXES = [".log"];
const IGNORE_FILES = [
  "opencode.jsonc",
  "package-lock.json",
  /* Internal notes: they belong to the repository, not to the public
     site. No page links to any of them. */
  "AGENTS.md",
  "upgrade.md",
  "foragent.md",
  "AUDIT-RESULTS.md",
  "DEPLOYMENT_READINESS.md",
  "skills-lock.json",
  ".gitignore",
  ".gitattributes"
];

function shouldIgnore(rel) {
  const parts = rel.split(path.sep);
  if (IGNORE_DIRS.some((d) => parts.includes(d))) return true;
  if (IGNORE_FILES.includes(rel)) return true;
  return IGNORE_FILE_SUFFIXES.some((suf) => rel.endsWith(suf));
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
      if (shouldIgnore(childRel)) {
        skipped++;
        continue;
      }
      copyRecursive(path.join(src, entry), path.join(dest, entry), childRel);
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

/* Clean dist, then mirror the source tree into it. */
if (fs.existsSync(DIST)) fs.rmSync(DIST, { recursive: true });
fs.mkdirSync(DIST, { recursive: true });

let copied = 0;
for (const entry of fs.readdirSync(ROOT)) {
  const rel = entry;
  if (shouldIgnore(rel)) {
    skipped++;
    continue;
  }
  copyRecursive(path.join(ROOT, rel), path.join(DIST, rel), rel);
  copied++;
}

console.log(`Packaged to dist/ — copied ${copied} top-level entries, skipped ${skipped} paths.`);
