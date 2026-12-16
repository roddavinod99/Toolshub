/* ==========================================================================
   DevstackIO Tools — Unit tests: security hardening & CSP integrity
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { spawn } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..", "..");
const { pages, inlineScripts } = require(path.join(
  ROOT,
  "tests",
  "build",
  "codemod-pages.js"
));

function startTestServer(port, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, "server.js")], {
      env: { ...process.env, PORT: String(port), ...(env || {}) },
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

test("server sends baseline security headers and strips x-powered-by", async (t) => {
  const port = 19881;
  const child = await startTestServer(port);
  t.after(() => child.kill());

  const res = await fetch(`http://127.0.0.1:${port}/api/health`);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.headers.get("x-powered-by"), null);
  assert.strictEqual(res.headers.get("x-content-type-options"), "nosniff");
  assert.strictEqual(res.headers.get("x-frame-options"), "DENY");
  assert.strictEqual(res.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.strictEqual(res.headers.get("cross-origin-opener-policy"), "same-origin");
});

test("server blocks sensitive root files and internal directories with 404", async (t) => {
  const port = 19882;
  const child = await startTestServer(port);
  t.after(() => child.kill());

  for (const blocked of [
    "/opencode.jsonc",
    "/OPENCODE.JSONC",
    "/package-lock.json",
    "/package-%6cock.json",
    "/package-%256cock.json",
    "/server.js",
    "/package.json",
    "/%70ackage.json",
    "/%2570ackage.json",
    "/Dockerfile",
    "/.dockerignore",
    "/AGENTS.md",
    "/tests/run.js",
    "/%74ests/run.js",
    "/%2574ests%252Frun.js",
    "/deploy/Caddyfile",
    "/.env",
  ]) {
    const res = await fetch(`http://127.0.0.1:${port}${blocked}`);
    assert.strictEqual(res.status, 404, `expected 404 for ${blocked}, got ${res.status}`);
  }
});

test("RDAP API uses IANA-listed bootstrap endpoints and rejects unlisted redirects", async (t) => {
  let redirectOutsideBootstrap = false;
  const upstream = http.createServer((req, res) => {
    if (req.url === "/dns.json") {
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({
        services: [[["com"], [`http://127.0.0.1:${upstream.address().port}/rdap/`]]]
      }));
    }
    if (req.url === "/rdap/domain/example.com") {
      res.statusCode = 302;
      res.setHeader(
        "Location",
        redirectOutsideBootstrap
          ? "https://attacker.example/domain/example.com"
          : "/registry/domain/example.com"
      );
      return res.end();
    }
    if (req.url === "/registry/domain/example.com") {
      res.setHeader("Content-Type", "application/rdap+json");
      return res.end(JSON.stringify({ objectClassName: "domain", ldhName: "EXAMPLE.COM" }));
    }
    res.statusCode = 404;
    res.end();
  });
  await new Promise((resolve) => upstream.listen(0, "127.0.0.1", resolve));
  t.after(() => upstream.close());

  const port = 19886;
  const child = await startTestServer(port, {
    NODE_ENV: "test",
    RDAP_BOOTSTRAP_BASE: `http://127.0.0.1:${upstream.address().port}`,
  });
  t.after(() => child.kill());

  const base = `http://127.0.0.1:${port}/api/rdap?target=example.com`;
  const success = await fetch(base);
  assert.strictEqual(success.status, 200);
  assert.deepStrictEqual(await success.json(), {
    objectClassName: "domain",
    ldhName: "EXAMPLE.COM",
  });

  redirectOutsideBootstrap = true;
  const rejected = await fetch(base);
  assert.strictEqual(rejected.status, 502);
  assert.deepStrictEqual(await rejected.json(), { error: "rdap_unavailable" });
});

test("server enforces /api rate limit while exempting /api/health", async (t) => {
  const port = 19883;
  const child = await startTestServer(port, { API_RATE_LIMIT: "2" });
  t.after(() => child.kill());

  const r1 = await fetch(`http://127.0.0.1:${port}/api/convert?from=USD&to=USD&amount=1`);
  const r2 = await fetch(`http://127.0.0.1:${port}/api/convert?from=USD&to=USD&amount=2`);
  const r3 = await fetch(`http://127.0.0.1:${port}/api/convert?from=USD&to=USD&amount=3`);
  assert.strictEqual(r1.status, 200);
  assert.strictEqual(r2.status, 200);
  assert.strictEqual(r3.status, 429);
  assert.deepStrictEqual(await r3.json(), { error: "rate_limit_exceeded" });

  const health = await fetch(`http://127.0.0.1:${port}/api/health`);
  assert.strictEqual(health.status, 200);
});

test("server aborts hanging upstream calls within UPSTREAM_TIMEOUT_MS", async (t) => {
  const hangingUpstream = http.createServer((_req, _res) => {
    /* intentionally never respond */
  });
  await new Promise((resolve) => hangingUpstream.listen(0, "127.0.0.1", resolve));
  t.after(() => hangingUpstream.close());

  const port = 19884;
  const child = await startTestServer(port, {
    FRANKFURTER_API: `http://127.0.0.1:${hangingUpstream.address().port}/v1`,
    UPSTREAM_TIMEOUT_MS: "150",
  });
  t.after(() => child.kill());

  const res = await fetch(`http://127.0.0.1:${port}/api/currencies`);
  assert.strictEqual(res.status, 502);
  assert.deepStrictEqual(await res.json(), { error: "currencies_unavailable" });
});

test("server restricts CORS in production mode", async (t) => {
  const port = 19885;
  const child = await startTestServer(port, { NODE_ENV: "production" });
  t.after(() => child.kill());

  const evil = await fetch(`http://127.0.0.1:${port}/api/health`, {
    headers: { Origin: "https://evil.example" },
  });
  assert.strictEqual(evil.headers.get("access-control-allow-origin"), null);

  const allowed = await fetch(`http://127.0.0.1:${port}/api/health`, {
    headers: { Origin: "https://www.devstackio.com" },
  });
  assert.strictEqual(
    allowed.headers.get("access-control-allow-origin"),
    "https://www.devstackio.com"
  );
});

test("Caddyfile CSP removes script-src unsafe-inline and hashes every inline script", () => {
  const caddy = fs.readFileSync(path.join(ROOT, "deploy", "Caddyfile"), "utf8");
  const cspMatch = /Content-Security-Policy\s+"([^"]+)"/.exec(caddy);
  assert.ok(cspMatch, "Caddyfile must declare Content-Security-Policy");
  const csp = cspMatch[1];

  const scriptSrcMatch = /script-src\s+([^;]+)/.exec(csp);
  assert.ok(scriptSrcMatch, "CSP must declare script-src");
  const scriptSrc = scriptSrcMatch[1];
  const unused = new Set(scriptSrc.match(/'sha256-[^']+'/g));

  assert.ok(!scriptSrc.includes("'unsafe-inline'"), "script-src must not allow 'unsafe-inline'");
  assert.ok(csp.includes("object-src 'none'"), "CSP must declare object-src 'none'");
  assert.ok(!caddy.includes("X-XSS-Protection"), "deprecated X-XSS-Protection header must be removed");

  for (const rel of pages()) {
    const blocks = inlineScripts(fs.readFileSync(path.join(ROOT, rel), "utf8"));
    for (const block of blocks) {
      const hash = crypto
        .createHash("sha256")
        .update(block.body.replace(/\r\n/g, "\n"), "utf8")
        .digest("base64");
      assert.ok(
        scriptSrc.includes(`'sha256-${hash}'`),
        `Caddyfile script-src is missing hash 'sha256-${hash}' for ${rel}`
      );
      unused.delete(`'sha256-${hash}'`);
    }
  }
  assert.deepEqual([...unused], [], "Only authored inline scripts may be approved");
});

test("tool scripts do not contain no-op HTML escaping or allow-same-origin preview sandbox", () => {
  const toolsDir = path.join(ROOT, "assets", "js", "tools");
  const badEscapes = [];
  for (const file of fs.readdirSync(toolsDir)) {
    if (!file.endsWith(".js")) continue;
    const src = fs.readFileSync(path.join(toolsDir, file), "utf8");
    if (/\.replace\(\s*\/<\/g\s*,\s*["']<["']\s*\)/.test(src)) {
      badEscapes.push(file);
    }
  }
  assert.deepStrictEqual(badEscapes, [], "tool scripts must not have no-op '<' replacements");

  const mdPreview = fs.readFileSync(path.join(toolsDir, "markdown-preview.js"), "utf8");
  assert.ok(
    !mdPreview.includes("allow-same-origin"),
    "markdown-preview.js iframe must not enable allow-same-origin"
  );
});

test("production CSP allows the blob: images and same-origin worker the tools use", () => {
  const caddy = fs.readFileSync(path.join(ROOT, "deploy", "Caddyfile"), "utf8");
  const csp = /Content-Security-Policy\s+"([^"]+)"/.exec(caddy)[1];
  const imgSrc = /img-src\s+([^;]+)/.exec(csp)[1];

  /* Every image tool points an <img> at URL.createObjectURL(file). A blob:
     URL's scheme is "blob", so 'self' does not match it: the scheme must be
     listed or the tool reports the reader's file as undecodable. */
  assert.match(imgSrc, /(^|\s)blob:(\s|$)/, "img-src must allow blob:");
  assert.match(imgSrc, /(^|\s)data:(\s|$)/, "img-src must keep data:");
  assert.match(csp, /worker-src 'self'/, "worker-src must be declared for the pdf.js worker");
  assert.ok(
    !/script-src[^;]*https?:\/\/(cdnjs|cdn\.jsdelivr|unpkg)/.test(csp),
    "script-src must not allow a third-party script CDN"
  );
});

test("browser libraries are vendored, never loaded from a third-party host", () => {
  const jsDir = path.join(ROOT, "assets", "js");
  const remote = [];
  for (const rel of fs.readdirSync(jsDir, { recursive: true })) {
    const file = String(rel).replace(/\\/g, "/");
    if (!file.endsWith(".js") || file.startsWith("vendor/")) continue;
    const src = fs.readFileSync(path.join(jsDir, rel), "utf8");
    /* the consent-gated analytics tag is the only sanctioned remote script */
    const remoteLoad = /\.src\s*=\s*["']https?:\/\/(?!www\.googletagmanager\.com)|import\(\s*["']https?:\/\//;
    if (remoteLoad.test(src)) remote.push(file);
  }
  assert.deepStrictEqual(remote, [], "no page script may load a remote script or module");

  const vendor = path.join(jsDir, "vendor", "pdfjs");
  for (const file of ["pdf.mjs", "pdf.worker.mjs", "LICENSE"]) {
    assert.ok(fs.existsSync(path.join(vendor, file)), "vendored pdf.js is missing " + file);
  }
});

test("the dev server serves .mjs as JavaScript so the module worker can load", async (t) => {
  const port = 19886;
  const child = await startTestServer(port);
  t.after(() => child.kill());

  const res = await fetch(`http://127.0.0.1:${port}/assets/js/vendor/pdfjs/pdf.mjs`);
  assert.strictEqual(res.status, 200);
  assert.match(res.headers.get("content-type") || "", /javascript/);
});

test("the E2E server types .mjs as JavaScript, as Caddy does", async (t) => {
  const { createServer } = require(path.join(ROOT, "tests", "utils", "server.js"));
  const port = 19887;
  const server = await createServer(port);
  t.after(() => server.close());

  const res = await fetch(`http://127.0.0.1:${port}/assets/js/vendor/pdfjs/pdf.mjs`);
  assert.strictEqual(res.status, 200);
  assert.match(
    res.headers.get("content-type") || "",
    /javascript/,
    "a module script served as octet-stream is refused, so the E2E run would fail on code that works in production"
  );
});
