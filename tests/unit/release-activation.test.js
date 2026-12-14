"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { createRequire } = require("node:module");

const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";
const skip = process.platform === "win32" && !fs.existsSync(bash) && "Git Bash is unavailable";
const script = path.resolve(__dirname, "../../deploy/activate.sh");
const oldSha = "1".repeat(40);
const newSha = "2".repeat(40);
const unix = (value) => process.platform === "win32"
  ? `/${value[0].toLowerCase()}${value.slice(2).replaceAll("\\", "/")}`
  : value;

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devstackio-activate-"));
  const bin = path.join(root, "bin");
  fs.mkdirSync(bin);
  fs.mkdirSync(path.join(root, "releases"));
  /* The stubs must be executable. A POSIX shell that finds a non-executable
     file in PATH keeps searching and runs the real command further along, so
     an unset mode silently ran the runner's sudo and systemctl in CI. MSYS/Git
     Bash has no exec bit to set, so this only fails on Linux. */
  const stub = (name, body) => {
    const file = path.join(bin, name);
    fs.writeFileSync(file, body);
    fs.chmodSync(file, 0o755);
  };
  stub("sudo", `#!/bin/sh
echo restart >> "$DEPLOY_ROOT/restarts"
if test -f "$DEPLOY_ROOT/fail-once"; then
  rm "$DEPLOY_ROOT/fail-once"
  exit 1
fi
exit 0
`);
  stub("curl", `#!/bin/sh
if test -f "$DEPLOY_ROOT/fail-health"; then exit 22; fi
exit 0
`);
  const env = {
    ...process.env,
    MSYS: "winsymlinks:nativestrict",
    DEPLOY_ROOT: unix(root)
  };
  const run = (sha) => spawnSync(
    bash,
    ["-c", 'PATH="$1:$PATH" bash "$2" "$3"', "bash", unix(bin), unix(script), sha],
    { env, encoding: "utf8" }
  );
  const release = (sha) => {
    const folder = path.join(root, "releases", sha);
    fs.mkdirSync(path.join(folder, "public"), { recursive: true });
    fs.mkdirSync(path.join(folder, "node_modules", "express"), { recursive: true });
    fs.writeFileSync(path.join(folder, "server.js"), "server");
    fs.writeFileSync(path.join(folder, "package.json"), "{}");
    fs.writeFileSync(path.join(folder, "public", "index.html"), "site");
    return folder;
  };
  const current = () => {
    const link = path.join(root, "current");
    return fs.existsSync(link) ? fs.readlinkSync(link).replaceAll("\\", "/") : null;
  };
  const cleanup = () => fs.rmSync(root, { recursive: true, force: true });
  return { root, run, release, current, cleanup };
}

test("first activation makes a complete release current", { skip }, () => {
  const site = fixture();
  try {
    site.release(newSha);
    const result = site.run(newSha);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(site.current(), `releases/${newSha}`);
    assert.equal(fs.readFileSync(path.join(site.root, "restarts"), "utf8").trim(), "restart");
  } finally {
    site.cleanup();
  }
});

test("invalid SHA or missing files cannot change the current release", { skip }, () => {
  const site = fixture();
  try {
    site.release(oldSha);
    assert.equal(site.run(oldSha).status, 0);
    assert.notEqual(site.run("../etc/passwd").status, 0);
    assert.notEqual(site.run(newSha).status, 0);
    site.release(newSha);
    fs.rmSync(path.join(site.root, "releases", newSha, "server.js"));
    assert.notEqual(site.run(newSha).status, 0);
    assert.equal(site.current(), `releases/${oldSha}`);
    assert.equal(fs.readFileSync(path.join(site.root, "restarts"), "utf8").trim(), "restart");
  } finally {
    site.cleanup();
  }
});

test("private server resolves runtime modules from the release directory", () => {
  const site = fixture();
  try {
    const release = site.release(newSha);
    fs.writeFileSync(path.join(release, "node_modules", "express", "index.js"), "module.exports = 1");
    const fromServer = createRequire(path.join(release, "server.js"));
    assert.equal(fromServer("express"), 1);
  } finally {
    site.cleanup();
  }
});

test("repeat activation does not restart an unchanged release", { skip }, () => {
  const site = fixture();
  try {
    site.release(oldSha);
    assert.equal(site.run(oldSha).status, 0);
    assert.equal(site.run(oldSha).status, 0);
    assert.equal(fs.readFileSync(path.join(site.root, "restarts"), "utf8").trim(), "restart");
  } finally {
    site.cleanup();
  }
});

test("restart failure restores the previous release", { skip }, () => {
  const site = fixture();
  try {
    site.release(oldSha);
    site.release(newSha);
    assert.equal(site.run(oldSha).status, 0);
    fs.writeFileSync(path.join(site.root, "fail-once"), "");
    const result = site.run(newSha);
    assert.notEqual(result.status, 0);
    assert.equal(site.current(), `releases/${oldSha}`);
    assert.equal(fs.readFileSync(path.join(site.root, "restarts"), "utf8").trim().split("\n").length, 3);
  } finally {
    site.cleanup();
  }
});

test("failed health check restores the previous release", { skip }, () => {
  const site = fixture();
  try {
    site.release(oldSha);
    site.release(newSha);
    assert.equal(site.run(oldSha).status, 0);
    fs.writeFileSync(path.join(site.root, "fail-health"), "");
    const result = site.run(newSha);
    assert.notEqual(result.status, 0);
    assert.equal(site.current(), `releases/${oldSha}`);
  } finally {
    site.cleanup();
  }
});

test("failed first activation leaves no broken current link", { skip }, () => {
  const site = fixture();
  try {
    site.release(newSha);
    fs.writeFileSync(path.join(site.root, "fail-once"), "");
    assert.notEqual(site.run(newSha).status, 0);
    assert.equal(site.current(), null);
  } finally {
    site.cleanup();
  }
});
