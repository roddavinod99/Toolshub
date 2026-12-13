/* ==========================================================================
   Devstackio Tools — domain-check.js
   Performs a DNS resolution check for www.devstackio.com so `npm run
   domain:check` verifies the domain resolves before deploy. Network access
   is required; if the lookup fails the command exits non-zero.
   ========================================================================== */

"use strict";

const dns = require("node:dns");

const HOST = "www.devstackio.com";

dns.lookup(HOST, (err, address, family) => {
  if (err) {
    console.error("domain-check: DNS lookup failed for " + HOST + ": " + err.message);
    process.exit(1);
  }
  console.log("domain-check: " + HOST + " resolves to " + address + " (family " + family + ").");
  process.exit(0);
});
