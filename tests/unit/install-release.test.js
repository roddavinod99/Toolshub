"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";
const skip = process.platform === "win32" && !fs.existsSync(bash) && "Git Bash unavailable";
const unix = (value) => process.platform === "win32"
  ? `/${value[0].toLowerCase()}${value.slice(2).replaceAll("\\", "/")}` : value;
const script = path.resolve(__dirname, "../../deploy/install-release.sh");
const sha = "a".repeat(40);

test("installer creates a versioned release without moving current, rejects duplicates and tampering", { skip }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "deploy-install-"));
  try {
    const stage = path.join(root, "staging", sha);
    const content = path.join(root, "content");
    fs.mkdirSync(path.join(content, "public"), { recursive: true });
    fs.mkdirSync(path.join(content, "node_modules", "express"), { recursive: true });
    fs.mkdirSync(stage, { recursive: true });
    fs.mkdirSync(path.join(root, "releases"));
    fs.writeFileSync(path.join(content, "public", "index.html"), "site");
    fs.writeFileSync(path.join(content, "server.js"), "server");
    fs.writeFileSync(path.join(content, "package.json"), "{}");
    fs.writeFileSync(path.join(content, "node_modules", "express", "index.js"), "private");
    const archive = path.join(stage, "release.tar.gz");
    const pack = spawnSync(bash, ["-c", 'tar -C "$1" -czf "$2" public server.js package.json node_modules && (cd "$3" && sha256sum release.tar.gz > release.tar.gz.sha256)', "bash", unix(content), unix(archive), unix(stage)], { encoding: "utf8" });
    assert.equal(pack.status, 0, pack.stderr);
    const run = (id) => spawnSync(bash, [unix(script), id], {
      env: { ...process.env, DEPLOY_ROOT: unix(root), DEPLOY_GROUP: "" }, encoding: "utf8"
    });
    assert.notEqual(run("../outside").status, 0);
    assert.equal(run(sha).status, 0);
    assert.equal(fs.readFileSync(path.join(root, "releases", sha, "public", "index.html"), "utf8"), "site");
    assert.equal(fs.readFileSync(path.join(root, "releases", sha, "server.js"), "utf8"), "server");
    assert.equal(fs.existsSync(path.join(root, "releases", sha, "public", "server.js")), false);
    assert.equal(fs.readFileSync(path.join(root, "releases", sha, "node_modules", "express", "index.js"), "utf8"), "private");
    if (process.platform !== "win32") {
      const mode = fs.statSync(path.join(root, "releases", sha, "node_modules")).mode & 0o777;
      assert.equal(mode & 0o007, 0, "other users must not traverse private dependencies");
      const serverMode = fs.statSync(path.join(root, "releases", sha, "server.js")).mode & 0o777;
      assert.equal(serverMode & 0o007, 0, "Caddy must not read the API source through an old root");
      const packageMode = fs.statSync(path.join(root, "releases", sha, "package.json")).mode & 0o777;
      assert.equal(packageMode & 0o007, 0, "Caddy must not read package metadata through an old root");
    }
    assert.equal(fs.existsSync(path.join(root, "current")), false);
    assert.notEqual(run(sha).status, 0);
    const other = "b".repeat(40);
    const otherStage = path.join(root, "staging", other);
    fs.mkdirSync(otherStage);
    fs.copyFileSync(archive, path.join(otherStage, "release.tar.gz"));
    fs.copyFileSync(path.join(stage, "release.tar.gz.sha256"), path.join(otherStage, "release.tar.gz.sha256"));
    fs.appendFileSync(path.join(otherStage, "release.tar.gz"), "tampered");
    assert.notEqual(run(other).status, 0);
    assert.equal(fs.existsSync(path.join(root, "releases", other)), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
