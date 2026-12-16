/* ==========================================================================
   DevstackIO Tools — HTTP test server for E2E tests
   Serves the repository root on an ephemeral port so Playwright can load
   pages over HTTP instead of file://. Stops itself when the process exits.
   ========================================================================== */

"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..", "..");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  /* A module script is refused unless it arrives with a JavaScript MIME type,
     and pdf.js is an ES module. Caddy and Go's mime table already send
     text/javascript for .mjs; this server has to match them or the E2E run
     fails on code that works in production. */
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".webmanifest": "application/manifest+json"
};

function createServer(port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent((req.url || "/").split("?")[0]);
      if (url === "/index.html") {
        res.writeHead(301, { location: "/" });
        return res.end();
      }
      let file = path.join(root, url);
      if (url.endsWith("/")) file = path.join(file, "index.html");

      /* Path traversal guard — never serve outside the repo root. */
      const resolved = path.resolve(file);
      if (
        resolved !== root &&
        !resolved.startsWith(root + path.sep)
      ) {
        res.writeHead(403);
        return res.end("forbidden");
      }

      fs.readFile(resolved, (err, buf) => {
        if (err) {
          res.writeHead(404, { "content-type": "text/plain" });
          return res.end("404 " + url);
        }
        const ext = path.extname(resolved).toLowerCase();
        res.writeHead(200, {
          "content-type": TYPES[ext] || "application/octet-stream",
          "cache-control": ext === ".html" ? "no-store, no-transform" : "no-store"
        });
        res.end(buf);
      });
    });

    server.listen(port, "127.0.0.1", () => resolve(server));
    server.on("error", reject);
  });
}

module.exports = { createServer, root };

/* When run directly, start the server on the given port. */
if (require.main === module) {
  const port = Number(process.argv[2] || 9876);
  createServer(port).then((server) => {
    console.log("test server listening on http://127.0.0.1:" + port);
  }).catch((err) => {
    console.error("test server failed to start:", err.message);
    process.exit(1);
  });
}
