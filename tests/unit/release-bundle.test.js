"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";
const script = path.resolve(__dirname, "../../deploy/build-release.sh");

test("release bundle keeps runtime dependencies out of the public site", {
  skip: process.platform === "win32" && !fs.existsSync(bash) && "Git Bash is unavailable"
}, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devstackio-bundle-"));
  const project = path.join(root, "project");
  const output = path.join(root, "output");
  try {
    fs.mkdirSync(path.join(project, "dist"), { recursive: true });
    fs.mkdirSync(path.join(project, "node_modules", "express"), { recursive: true });
    fs.writeFileSync(path.join(project, "dist", "index.html"), "site");
    fs.writeFileSync(path.join(project, "dist", "server.js"), "server");
    fs.writeFileSync(path.join(project, "dist", "package.json"), "{}");
    fs.writeFileSync(path.join(project, "dist", "Dockerfile"), "private build config");
    fs.writeFileSync(path.join(project, "dist", ".dockerignore"), "private build config");
    fs.writeFileSync(path.join(project, "node_modules", "express", "index.js"), "private");
    fs.writeFileSync(path.join(project, "package-lock.json"), "lock");
    const toBash = (value) => process.platform === "win32"
      ? `/${value[0].toLowerCase()}${value.slice(2).replaceAll("\\", "/")}`
      : value;
    const result = spawnSync(bash, [toBash(script), toBash(project), toBash(output)], {
      encoding: "utf8"
    });
    assert.equal(result.status, 0, result.stderr);
    const archive = path.join(output, "release.tar.gz");
    assert.ok(fs.statSync(archive).size > 0);
    const listing = spawnSync(bash, ["-c", 'tar -tzf "$1"', "bash", toBash(archive)], {
      encoding: "utf8"
    });
    assert.equal(listing.status, 0, listing.stderr);
    const names = listing.stdout.trim().split(/\r?\n/);
    assert.ok(names.includes("public/index.html"));
    assert.ok(names.includes("server.js"));
    assert.ok(names.includes("package.json"));
    assert.ok(!names.includes("public/server.js"));
    assert.ok(!names.includes("public/package.json"));
    assert.ok(!names.includes("public/Dockerfile"));
    assert.ok(!names.includes("public/.dockerignore"));
    assert.ok(names.includes("node_modules/express/index.js"));
    assert.ok(!names.some((name) => name.startsWith("public/node_modules/")));
    assert.ok(!names.some((name) => name.endsWith("package-lock.json")));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
