/* ==========================================================================
   Devstackio Tools — Unit tests: tool page architecture
   Guards the contract every tool page shares with the shared runtime in
   assets/js/toolkit.js: the page ships an empty #tool-root for the toolkit
   to fill, loads toolkit.js, and the tool script registers itself with
   TK.mount so the toolkit can find it.

   Also guards two faults that are invisible in a unit test but obvious in a
   browser: every @font-face source must exist on disk, and the server must
   answer a missing asset with 404 rather than the home page.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { spawn } = require("node:child_process");
const http = require("node:http");

const ROOT = path.resolve(__dirname, "..", "..");

function loadRegistry() {
  const src = fs.readFileSync(path.join(ROOT, "assets", "js", "registry.js"), "utf8");
  const window = {};
  const context = vm.createContext({ window });
  vm.runInContext(src, context);
  return window.TB;
}

const TB = loadRegistry();
const liveTools = TB.tools.filter((tool) => tool.status === "live");

test("currency converter descriptions and privacy note match the proxied reference-rate behavior", () => {
  const description = TB.byId["currency-converter"].desc;
  const html = fs.readFileSync(path.join(ROOT, "tools", "converters", "currency-converter.html"), "utf8");
  assert.match(description, /published reference rates/);
  assert.doesNotMatch(description, /live rates|rate alerts|160\+/i);
  assert.strictEqual(html.split(description).length - 1, 5, "page metadata and lede should match the registry");
  assert.doesNotMatch(html, /live rates|rate alerts|160\+ currencies/i);
  assert.match(html, /currency and date.*our API/i);
  assert.doesNotMatch(html, /Nothing you enter is uploaded or sent to a server/);
});

function pagePath(tool) {
  return path.join(ROOT, "tools", tool.cat, tool.id + ".html");
}

function scriptPath(id) {
  return path.join(ROOT, "assets", "js", "tools", id + ".js");
}

/* ------------------------------------------------------------------ pages */

test("every live tool has a page on disk", () => {
  const missing = liveTools.filter((tool) => !fs.existsSync(pagePath(tool)));
  assert.strictEqual(
    missing.length,
    0,
    `live tools missing pages: ${missing.map((t) => t.id).join(", ")}`
  );
});

test("every live tool page loads the shared toolkit", () => {
  const missing = [];
  for (const tool of liveTools) {
    if (!fs.existsSync(pagePath(tool))) continue;
    const html = fs.readFileSync(pagePath(tool), "utf8");
    if (!html.includes("assets/js/toolkit.js")) missing.push(tool.id);
  }
  assert.strictEqual(
    missing.length,
    0,
    `tool pages that do not load assets/js/toolkit.js: ${missing.join(", ")}`
  );
});

test("every live tool page leaves tool-root empty for the toolkit to fill", () => {
  const offenders = [];
  for (const tool of liveTools) {
    if (!fs.existsSync(pagePath(tool))) continue;
    const html = fs.readFileSync(pagePath(tool), "utf8");
    const match = /<div id="tool-root"[^>]*>([\s\S]*?)<\/div>/.exec(html);
    if (!match) {
      offenders.push(`${tool.id} (no #tool-root)`);
      continue;
    }
    if (match[1].trim() !== "") offenders.push(tool.id);
  }
  assert.strictEqual(
    offenders.length,
    0,
    `tool pages that ship markup inside #tool-root: ${offenders.join(", ")}`
  );
});

test("every live tool page declares its tool id on the body", () => {
  const offenders = [];
  for (const tool of liveTools) {
    if (!fs.existsSync(pagePath(tool))) continue;
    const html = fs.readFileSync(pagePath(tool), "utf8");
    if (!html.includes(`data-tool="${tool.id}"`)) offenders.push(tool.id);
  }
  assert.strictEqual(
    offenders.length,
    0,
    `tool pages missing data-tool on the body: ${offenders.join(", ")}`
  );
});

test("every live tool script registers itself with the toolkit", () => {
  const offenders = [];
  for (const tool of liveTools) {
    if (!fs.existsSync(scriptPath(tool.id))) continue;
    const src = fs.readFileSync(scriptPath(tool.id), "utf8");
    if (!/TK\.mount\(/.test(src)) offenders.push(tool.id);
  }
  assert.strictEqual(
    offenders.length,
    0,
    `tool scripts that never call TK.mount: ${offenders.join(", ")}`
  );
});

/* ------------------------------------------------------------------ fonts */

test("every font-face source exists on disk", () => {
  const cssPath = path.join(ROOT, "assets", "css", "base.css");
  const css = fs.readFileSync(cssPath, "utf8");
  const faces = css.match(/@font-face\s*\{[^}]*\}/g) || [];
  assert.ok(faces.length > 0, "base.css should declare at least one @font-face");

  const missing = [];
  for (const face of faces) {
    const src = /src:\s*url\(\s*["']([^"']+)["']\s*\)/.exec(face);
    if (!src) {
      missing.push("(no src)");
      continue;
    }
    const resolved = path.resolve(path.dirname(cssPath), src[1]);
    if (!fs.existsSync(resolved)) missing.push(src[1]);
  }
  assert.strictEqual(
    missing.length,
    0,
    `@font-face sources that do not exist on disk: ${missing.join(", ")}`
  );
});

/* ----------------------------------------------------------------- server */

const SERVER_PORT = 19876;

function startServer(env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, "server.js")], {
      env: { ...process.env, PORT: String(SERVER_PORT), ...(env || {}) },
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

test("the server answers a missing asset with 404, not the home page", async (t) => {
  const child = await startServer();
  t.after(() => child.kill());

  const res = await fetch(
    `http://127.0.0.1:${SERVER_PORT}/assets/fonts/does-not-exist.woff2`
  );
  const body = await res.text();

  assert.strictEqual(
    res.status,
    404,
    `missing asset should be 404, got ${res.status}`
  );
  assert.ok(
    !/<!DOCTYPE html/i.test(body),
    "missing asset must not be answered with the home page HTML"
  );
});

test("an unknown navigation answers 404, not the home page", async (t) => {
  const child = await startServer();
  t.after(() => child.kill());

  const res = await fetch(`http://127.0.0.1:${SERVER_PORT}/some/unknown/route`, {
    headers: { accept: "text/html" },
  });
  const body = await res.text();

  /* A 200 whose body is the home page is a soft 404: Google cannot tell the
     URL apart from the real home page and treats it as a duplicate. A real
     missing page answers 404 with the 404 page. */
  assert.strictEqual(res.status, 404, `unknown navigation should be 404, got ${res.status}`);
  assert.match(body, /<!DOCTYPE html/i, "navigation should receive the 404 page");
  assert.match(body, /noindex/i, "the 404 page must not be indexed");
  assert.ok(
    !/Free tools that run in your browser/i.test(body),
    "an unknown URL must not be answered with the home page"
  );
});

test("the server does not let a changed tool script sit in a browser cache", async (t) => {
  const child = await startServer();
  t.after(() => child.kill());

  for (const asset of [
    "/assets/js/tools/currency-live.js",
    "/assets/css/tool.css",
    "/assets/fonts/inter-tight-latin.woff2",
  ]) {
    const res = await fetch(`http://127.0.0.1:${SERVER_PORT}${asset}`);
    const cc = res.headers.get("cache-control") || "";
    assert.ok(
      !/immutable/i.test(cc),
      `${asset} must not be cached as immutable: "${cc}"`
    );
    assert.match(
      cc,
      /must-revalidate|no-store|max-age=0/i,
      `${asset} must be revalidated by the browser: "${cc}"`
    );
  }
});

test("API routes return named errors for missing parameters without calling upstream", async (t) => {
  const child = await startServer();
  t.after(() => child.kill());
  for (const [route, error] of [
    ["/api/convert?from=USD&to=EUR", "missing_conversion_parameters"],
    ["/api/holidays?country=US", "missing_holiday_parameters"],
  ]) {
    const response = await fetch(`http://127.0.0.1:${SERVER_PORT}${route}`);
    assert.strictEqual(response.status, 400, route);
    assert.deepStrictEqual(await response.json(), { error }, route);
  }
});

test("weather is unavailable even by direct URL", async (t) => {
  const child = await startServer();
  t.after(() => child.kill());
  for (const url of ["/api/weather", "/tools/calculators/weather-live.html", "/assets/js/tools/weather-live.js"]) {
    const response = await fetch(`http://127.0.0.1:${SERVER_PORT}${url}`);
    assert.strictEqual(response.status, 404, url);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8"), /weather-live/);
});

test("image API rejects HEIC and produces decodable supported formats", async (t) => {
  const sharp = require("sharp");
  const child = await startServer();
  t.after(() => child.kill());
  const png = await sharp({ create: { width: 20, height: 10, channels: 3, background: "red" } }).png().toBuffer();
  for (const format of ["heic", "png", "jpeg", "webp", "gif", "avif", "tiff"]) {
    const body = new FormData();
    body.append("file", new Blob([png], { type: "image/png" }), "source.png");
    body.append("format", `image/${format}`);
    const response = await fetch(`http://127.0.0.1:${SERVER_PORT}/api/convert`, { method: "POST", body });
    if (format === "heic") {
      assert.strictEqual(response.status, 400);
      assert.deepStrictEqual(await response.json(), { error: "unsupported_format" });
      continue;
    }
    assert.strictEqual(response.status, 200, format);
    assert.strictEqual(response.headers.get("content-type"), `image/${format}`);
    const meta = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
    assert.strictEqual(meta.format, format === "avif" ? "heif" : format);
    assert.deepStrictEqual([meta.width, meta.height], [20, 10]);
  }
});

test("currency proxy uses the documented pair and historical-date queries", async (t) => {
  const calls = [];
  const upstream = http.createServer((req, res) => {
    calls.push(req.url);
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({
      base: "USD", date: "2024-05-15", rates: { EUR: 0.92319 },
    }));
  });
  await new Promise((resolve) => upstream.listen(0, "127.0.0.1", resolve));
  t.after(() => upstream.close());
  const child = await startServer({
    FRANKFURTER_API: `http://127.0.0.1:${upstream.address().port}/v1`,
  });
  t.after(() => child.kill());
  const origin = `http://127.0.0.1:${SERVER_PORT}`;

  for (const query of [
    "from=USD&from=EUR&to=EUR&amount=10",
    "from=USD&to=EUR&to=GBP&amount=10",
    "from=USD&to=EUR&amount=10&amount=20",
  ]) {
    const invalid = await fetch(`${origin}/api/convert?${query}`);
    assert.strictEqual(invalid.status, 400, query);
    assert.match((await invalid.json()).error, /^invalid_/);
  }
  assert.strictEqual(calls.length, 0, "ambiguous parameters must not reach the upstream");

  const identity = await fetch(`${origin}/api/convert?from=USD&to=USD&amount=10`);
  assert.strictEqual(identity.status, 200);
  assert.deepStrictEqual(await identity.json(), {
    from: "USD", to: "USD", amount: 10, rate: 1, result: 10, date: null,
  });
  assert.strictEqual(calls.length, 0, "an identity conversion needs no exchange-rate request");

  const convert = await fetch(`${origin}/api/convert?from=USD&to=EUR&amount=10`);
  assert.strictEqual(convert.status, 200);
  assert.strictEqual((await convert.json()).result, 9.2319);
  assert.strictEqual(calls[0], "/v1/latest?base=USD&symbols=EUR");

  const history = await fetch(`${origin}/api/latest-rates?base=USD&date=2024-05-15`);
  assert.strictEqual(history.status, 200);
  assert.strictEqual((await history.json()).date, "2024-05-15");
  assert.strictEqual(calls[1], "/v1/2024-05-15?base=USD");

  for (const date of ["2024-02-30", "2024-5-15", "2999-01-01", "2024-05-15/../latest"]) {
    const invalid = await fetch(`${origin}/api/latest-rates?base=USD&date=${encodeURIComponent(date)}`);
    assert.strictEqual(invalid.status, 400);
    assert.deepStrictEqual(await invalid.json(), { error: "invalid_date" });
  }
  assert.strictEqual(calls.length, 2, "invalid dates must not reach the upstream");
});

/* ------------------------------------------------------------- holidays proxy */

/* Nager.Date answers a year it does not hold with 400, and a country it does
   not know with 404. Both mean "there is no list for this pair", which is
   not the same thing as the service being down. The proxy is pointed at a
   local stub through NAGER_API so the mapping can be proved without the
   network. */
const STUB_PORT = 19877;

function startStub() {
  return new Promise((resolve, reject) => {
    const stub = http.createServer((req, res) => {
      const year = Number(/Holidays\/[A-Za-z]{2}\/(\d+)/.exec(req.url || "")?.[1]);
      if (year === 1900) {
        res.statusCode = 400;
        res.end("");
        return;
      }
      if (year === 2027) {
        res.statusCode = 500;
        res.end("");
        return;
      }
      res.statusCode = 200;
      res.setHeader("content-type", "application/json");
      res.end("[]");
    });
    stub.on("error", reject);
    stub.listen(STUB_PORT, "127.0.0.1", () => resolve(stub));
  });
}

async function holidaysProxy(year) {
  const stub = await startStub();
  const child = await startServer({
    NAGER_API: `http://127.0.0.1:${STUB_PORT}/api/v4`,
  });
  try {
    const res = await fetch(
      `http://127.0.0.1:${SERVER_PORT}/api/holidays?country=US&year=${year}`
    );
    return { status: res.status, body: await res.json() };
  } finally {
    child.kill();
    stub.close();
  }
}

test("the holidays proxy reports a year the upstream does not hold as not-found", async () => {
  const { status, body } = await holidaysProxy(1900);
  assert.strictEqual(status, 404, `expected 404, got ${status}`);
  assert.deepStrictEqual(
    body,
    { error: "no_holidays_found" },
    "an upstream rejection must not be reported as a service failure"
  );
});

test("the holidays proxy passes an empty list through as an empty list", async () => {
  const { status, body } = await holidaysProxy(2026);
  assert.strictEqual(status, 200, `expected 200, got ${status}`);
  assert.deepStrictEqual(body, [], "an empty year is not an error");
});

test("the holidays proxy reports an upstream failure as a service failure", async () => {
  const { status, body } = await holidaysProxy(2027);
  assert.strictEqual(status, 502, `expected 502, got ${status}`);
  assert.deepStrictEqual(body, { error: "holidays_unavailable" });
});
