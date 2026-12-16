"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..", "..");
const dist = path.join(root, "dist");
const build = path.join(root, "tests", "build");

test("the production shell ships a valid worker and manifest in both builds", () => {
  const docker = fs.readFileSync(path.join(root, ".dockerignore"), "utf8").split(/\r?\n/);
  const copies = fs.readFileSync(path.join(root, "Dockerfile"), "utf8")
    .split(/\r?\n/).filter(line => line.startsWith("COPY ") && line.endsWith(" ./"));
  const packaged = spawnSync(process.execPath, [path.join(build, "package-site.js")], { encoding: "utf8" });
  assert.equal(packaged.status, 0, packaged.stderr);
  for (const file of ["manifest.json", "sw.js"]) {
    assert.ok(fs.existsSync(path.join(dist, file)), file);
    assert.ok(docker.includes("!" + file), file);
    assert.ok(copies.some(line => line.split(/\s+/).includes(file)), `Docker COPY missing ${file}`);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(dist, "manifest.json"), "utf8"));
  assert.ok(manifest.icons.length);
  for (const icon of manifest.icons) assert.ok(fs.existsSync(path.join(dist, icon.src)), icon.src);
  const check = spawnSync(process.execPath, ["--check", path.join(dist, "sw.js")], { encoding: "utf8" });
  assert.equal(check.status, 0, check.stderr);
});

test("production HTML disallows edge script injection via no-transform", () => {
  const config = fs.readFileSync(path.join(root, "deploy", "Caddyfile"), "utf8");
  assert.ok(config.includes('header @html Cache-Control "no-store, no-transform"'));
});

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
