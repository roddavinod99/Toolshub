"use strict";

const fs = require("node:fs");
const path = require("node:path");

const config = fs.readFileSync(process.argv[2] || path.join(__dirname, "Caddyfile"), "utf8");
const expected = /^[ \t]*Content-Security-Policy[ \t]+"([^"]+)"/m.exec(config)?.[1];
const headers = fs.readFileSync(0, "utf8").split(/\r?\n/);
// Browsers enforce all CSP headers together; a second stale one still blocks uploads.
const policies = headers.filter(line => /^content-security-policy:/i.test(line))
  .map(line => line.slice(line.indexOf(":") + 1).trim());
if (!/^HTTP\/\S+ 200(?: |$)/.test(headers[0])) {
  console.error("Expected HTTP 200 from the resizer on Caddy loopback. Check the origin before retrying.");
  process.exitCode = 1;
} else if (!expected || policies.length !== 1 || policies[0] !== expected) {
  console.error("Origin CSP differs from deploy/Caddyfile. Review the VM config, validate and reload Caddy, then retry. See deploy/README.md.");
  process.exitCode = 1;
}
