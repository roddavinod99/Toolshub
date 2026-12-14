"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const deploy = path.resolve(__dirname, "../../deploy");
const config = fs.readFileSync(path.join(deploy, "Caddyfile"), "utf8");
const policy = /Content-Security-Policy\s+"([^"]+)"/.exec(config)[1];

function check(headers, status = 200) {
  return spawnSync(process.execPath, [path.join(deploy, "check-origin-csp.js")], {
    input: `HTTP/2 ${status}\r\n${headers}\r\n\r\n`,
    encoding: "utf8"
  });
}

test("origin check accepts the release policy over HTTP/2", () => {
  const result = check(`content-security-policy: ${policy}`);
  assert.equal(result.status, 0, result.stderr);
});

test("a redirect with the right policy does not verify the tool page", () => {
  assert.equal(check(`Content-Security-Policy: ${policy}`, 302).status, 1);
});

test("origin check rejects stale, missing and conflicting enforced policies", () => {
  const old = policy.replace("blob:", "").replace("worker-src 'self';", "");
  for (const headers of [
    `Content-Security-Policy: ${old}`,
    `Content-Security-Policy-Report-Only: ${policy}`,
    `Content-Security-Policy: ${policy}\r\nContent-Security-Policy: ${old}`
  ]) {
    const result = check(headers);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /reload Caddy/);
  }
});
