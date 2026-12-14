"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "../..");
const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";
const skip = process.platform === "win32" && !fs.existsSync(bash) && "Git Bash unavailable";
const workflow = fs.readFileSync(path.join(root, ".github/workflows/deploy.yml"), "utf8");

test("production archive contains the approved Caddyfile outside public/", { skip }, () => {
  const build = workflow.split("name: Build the release bundle")[1].split("run: |")[1].split("\n      - name:")[0];
  const dir = fs.mkdtempSync(path.join(root, "test-caddy-"));
  try {
    fs.mkdirSync(path.join(dir, "dist"));
    fs.mkdirSync(path.join(dir, "deploy"));
    for (const name of ["server.js", "package.json", "package-lock.json", "deploy/Caddyfile"]) {
      fs.copyFileSync(path.join(root, name), path.join(dir, name));
    }
    const result = spawnSync(bash, ["-c", `{
      ${build}
      } >/dev/null
      tar -xOzf release-test.tar.gz Caddyfile
      if tar -tzf release-test.tar.gz | grep -x 'public/Caddyfile'; then exit 1; fi`],
      { cwd: dir, env: { ...process.env, RELEASE_SHA: "test" }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, fs.readFileSync(path.join(root, "deploy/Caddyfile"), "utf8"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Caddy publication restores the pair on validation, reload or CSP failure", { skip }, () => {
  const sha = "a".repeat(40);
  const source = fs.readFileSync(path.join(root, "deploy/publish-with-caddy.sh"), "utf8");
  // Relocate fixed privileged paths only in this copy. Run real file swaps,
  // but never invoke sudo, the VM helper, systemd or the network.
  const sandbox = source.slice(source.indexOf("die()")).replaceAll("$site/current", `$site/releases/${sha}`);
  assert.ok(sandbox.startsWith("die()"));
  const commands = `
    set -euo pipefail
    helper=release
    checker=checker
    config=./Caddyfile
    site=.
    lock=./lock
    node=/bin/bash
    flock() { return 0; }
    stat() { echo 0:1; }
    install() { cp "\${@: -2}"; }
    release() { echo "$1" >>log; }
    runuser() {
      if [[ "$4" == "$node" ]]; then
        cat >/dev/null
        [[ "$FAIL" != verify ]]
      else
        [[ "$FAIL" != validate || $(cat "\${!#}") == old ]]
      fi
    }
    curl() { echo response; }
    systemctl() { [[ "$FAIL" != reload || $(cat Caddyfile) == old ]]; }
    mkdir -p releases/${sha}
    touch checker
    echo old >Caddyfile
    echo new >releases/${sha}/Caddyfile
  `;
  for (const fail of ["none", "validate", "reload", "verify"]) {
    const dir = fs.mkdtempSync(path.join(root, "test-caddy-"));
    try {
      const result = spawnSync(bash, ["-c", commands + sandbox, "bash", sha],
        { cwd: dir, env: { ...process.env, FAIL: fail }, encoding: "utf8" });
      assert.equal(result.status, fail === "none" ? 0 : 1, result.stderr);
      const read = file => fs.readFileSync(path.join(dir, file), "utf8").trim();
      assert.equal(read("Caddyfile"), fail === "none" ? "new" : "old", result.stderr);
      assert.equal(read("log"), fail === "none" ? "publish" : "publish\nrollback", result.stderr);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});
