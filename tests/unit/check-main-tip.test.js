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
const script = path.resolve(__dirname, "../../deploy/check-main-tip.sh");
const expected = "a".repeat(40);

test("tip guard refuses a stale or unavailable main ref and accepts only its exact SHA", { skip }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "deploy-tip-"));
  try {
    const git = path.join(root, "git");
    fs.writeFileSync(git, `#!/bin/sh
test "$1" = ls-remote && test "$2" = origin && test "$3" = refs/heads/main || exit 5
printf '%s\\trefs/heads/main\\n' "$TIP"
`);
    /* Without the exec bit a POSIX shell skips this stub and runs the real
       git, so CI asked GitHub for the live tip instead of the fixture's. */
    fs.chmodSync(git, 0o755);
    const run = (tip, sha = expected) => spawnSync(bash,
      ["-c", 'PATH="$1:$PATH" TIP="$2" bash "$3" "$4"', "bash",
        unix(root), tip, unix(script), sha], { encoding: "utf8" });
    assert.equal(run(expected).status, 0);
    assert.notEqual(run("b".repeat(40)).status, 0);
    assert.notEqual(run("").status, 0);
    assert.notEqual(run(expected, "../etc").status, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
