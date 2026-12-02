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

/* Directories and file patterns that must never ship in a release. */
const IGNORE_DIRS = [
  "node_modules",
  "dist",
  "tests",
  ".git",
  ".shots",
  "deploy",
  ".claude",
  ".vscode",
  ".idea"
];
const IGNORE_FILE_SUFFIXES = [".log"];
const IGNORE_FILES = ["opencode.jsonc", "package-lock.json"];

function shouldIgnore(rel) {
  const parts = rel.split(path.sep);
  if (IGNORE_DIRS.some((d) => parts.includes(d))) return true;
  if (IGNORE_FILES.includes(rel)) return true;
  return IGNORE_FILE_SUFFIXES.some((suf) => rel.endsWith(suf));
}

function copyRecursive(src, dest) {
  const stat = fs.lstatSync(src);
  if (stat.isDirectory()) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

/* Clean dist, then mirror the source tree into it. */
if (fs.existsSync(DIST)) fs.rmSync(DIST, { recursive: true });
fs.mkdirSync(DIST, { recursive: true });

let copied = 0;
let skipped = 0;
for (const entry of fs.readdirSync(ROOT)) {
  const rel = entry;
  if (shouldIgnore(rel)) {
    skipped++;
    continue;
  }
  copyRecursive(path.join(ROOT, rel), path.join(DIST, rel));
  copied++;
}

console.log(`Packaged to dist/ — copied ${copied} top-level entries, skipped ${skipped}.`);
