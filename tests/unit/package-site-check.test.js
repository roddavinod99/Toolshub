"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..", "..");
const dist = path.join(root, "dist");
const build = path.join(root, "tests", "build");

test("release check rejects an extra file hidden inside assets", () => {
  if (!fs.existsSync(dist)) {
    const packaged = spawnSync(process.execPath, [path.join(build, "package-site.js")], {
      encoding: "utf8",
    });
    assert.strictEqual(packaged.status, 0, packaged.stderr);
  }
  const extra = path.join(dist, "assets", `unlisted-${process.pid}.txt`);
  try {
    fs.writeFileSync(extra, "must not ship");
    const check = spawnSync(process.execPath, [path.join(build, "package-site-check.js")], {
      encoding: "utf8",
    });
    assert.notStrictEqual(check.status, 0, "an extra file must fail the release check");
    assert.match(check.stderr, /unlisted-\d+\.txt/);
  } finally {
    fs.rmSync(extra, { force: true });
  }
});
