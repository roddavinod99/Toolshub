/* ==========================================================================
   DevstackIO Tools — Unit tests: one canonical home URL

   The home page is served at "/". Linking to "index.html" creates a second
   URL that crawlers have to canonicalise away, and leaving /index.html
   itself serving a 200 means the duplicate still exists for anyone who
   requests it directly. These tests pin both halves: no authored link or
   shared script points at index.html, and both servers redirect it to "/".
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { createServer } = require("../utils/server.js");
const { pages } = require("../build/codemod-pages.js");

const ROOT = path.resolve(__dirname, "..", "..");

function startProductionServer(port) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, "server.js")], {
      env: { ...process.env, PORT: String(port) },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("server did not start in time:\n" + out));
    }, 15000);
    child.stdout.on("data", (chunk) => {
      out += chunk.toString();
      if (out.includes("listening on")) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.stderr.on("data", (chunk) => {
      out += chunk.toString();
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

test("no authored page links to index.html", () => {
  const offenders = [];
  for (const rel of pages()) {
    const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
    if (/\bhref=(["'])(?:\.\.?\/)*index\.html\1/i.test(html)) offenders.push(rel);
  }
  assert.deepEqual(offenders, [], "pages still linking to index.html");
});

test("site.js points its brand and Home links at /", () => {
  const site = fs.readFileSync(path.join(ROOT, "assets", "js", "site.js"), "utf8");
  assert.ok(!/href\(["']index\.html["']\)/.test(site), 'site.js still calls href("index.html")');
  assert.match(site, /class="brand" href="\/"/, "brand link should point at /");
  assert.match(site, /<li><a href="\/">Home<\/a><\/li>/, "Home link should point at /");
});

test("Caddy redirects /index.html to / permanently", () => {
  const caddy = fs.readFileSync(path.join(ROOT, "deploy", "Caddyfile"), "utf8");
  const www = caddy.slice(caddy.indexOf("www.devstackio.com {"), caddy.indexOf("http://www.devstackio.com"));
  assert.match(www, /^\s*redir\s+\/index\.html\s+\/\s+permanent\s*$/m);
});

test("the Node server redirects /index.html to / permanently", async (t) => {
  const port = 19892;
  const child = await startProductionServer(port);
  t.after(() => child.kill());

  const res = await fetch(`http://127.0.0.1:${port}/index.html`, { redirect: "manual" });
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "/");

  const home = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(home.status, 200);
});

test("the E2E test server mirrors the /index.html redirect", async (t) => {
  const port = 19893;
  const server = await createServer(port);
  t.after(() => server.close());

  const res = await fetch(`http://127.0.0.1:${port}/index.html`, { redirect: "manual" });
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "/");
});
