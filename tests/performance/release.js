const assert = require("node:assert/strict");
const { execFileSync, fork } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { createRequire } = require("node:module");
const { checkPage } = require("./lighthouse");

const origin = "http://127.0.0.1:19747";
const load = process.argv.includes("--load");
const cwd = process.env.RELEASE_TEST_DIR;
if (!cwd) {
  // Exit the client as well as the server before deleting loaded Sharp DLLs on Windows.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "devstackio-"));
  try {
    execFileSync(process.execPath, process.argv.slice(1), {
      env: { ...process.env, RELEASE_TEST_DIR: dir }, stdio: "inherit"
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
  return;
}
assert.equal(path.dirname(cwd), os.tmpdir());
assert.match(path.basename(cwd), /^devstackio-\w{6}$/);
assert.deepEqual(fs.readdirSync(cwd), []);
const root = path.join(cwd, "public");
const request = (url, options) => fetch(origin + url, {
  redirect: "error", signal: AbortSignal.timeout(15000), ...options
});

function image(png, format) {
  const body = new FormData();
  body.append("file", new Blob([png], { type: "image/png" }), "test.png");
  body.append("format", "image/" + format);
  return request("/api/convert", { method: "POST", body });
}

async function smoke(sharp, png) {
  const urls = [...fs.readFileSync(path.join(root, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)];
  assert(urls.length > 0);
  for (const [, url] of urls) {
    assert.equal(new URL(url).origin, "https://www.devstackio.com");
    await checkPage(origin + new URL(url).pathname, root);
  }
  console.log("Verified sitemap pages", urls.length);
  for (const url of ["/missing.html", "/package.json", "/package-lock.json", "/server.js",
    "/node_modules/express/package.json", "/api/weather", "/tools/calculators/weather-live.html",
    "/assets/js/tools/weather-live.js"]) {
    const response = await request(url);
    assert.equal(response.status, 404, url);
    await response.arrayBuffer();
  }
  const asset = await request("/assets/js/site.js");
  assert.match(asset.headers.get("cache-control"), /max-age=0, must-revalidate/);
  await asset.arrayBuffer();
  for (const format of ["png", "jpeg", "webp", "gif", "avif", "tiff", "heic"]) {
    const response = await image(png, format);
    if (format === "heic") {
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error, "unsupported_format");
      continue;
    }
    assert.equal(response.status, 200);
    const data = Buffer.from(await response.arrayBuffer());
    const meta = await sharp(data).metadata();
    assert.deepEqual([meta.width, meta.height, meta.format], [64, 32, format === "avif" ? "heif" : format]);
    await sharp(data).raw().toBuffer();
  }
  console.log("Private and retired URLs, cache policy, six decoded formats and HEIC rejection verified");
}

async function benchmark(server, png) {
  const pdf = "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF";
  const routes = [
    () => request("/"), () => request("/tools/calculators.html"),
    () => request("/tools/calculators/simple-calc.html"), () => request("/assets/css/base.css"),
    () => request("/api/health"), () => request("/api/convert?from=USD&to=USD&amount=5"),
    () => image(png, "webp"), () => request("/api/pdf-signature", { method: "POST", body: pdf })
  ];
  const results = [];
  for (const concurrency of [1, 5, 10, 25, 50, 100, 1]) {
    if (os.freemem() < 512 * 1024 ** 2) throw Error("Load safety stop: low RAM");
    const times = [];
    let failures = 0, next = 0;
    server.send("start");
    await once(server, "message");
    const start = performance.now();
    async function worker() {
      while (performance.now() - start < 3000 && failures < 10) {
        const index = next++ % routes.length;
        const t = performance.now();
        try {
          const res = await routes[index]();
          const data = await res.arrayBuffer();
          if (index === 7) {
            if (res.status !== 404 || JSON.parse(Buffer.from(data)).error !== "no_pdf_signature") failures++;
          } else if (res.status !== 200 || !data.byteLength) failures++;
        } catch (error) { console.error(error.message); failures++; }
        times.push(performance.now() - t);
      }
    }
    await Promise.all(Array.from({ length: concurrency }, worker));
    const seconds = (performance.now() - start) / 1000;
    server.send("sample");
    const [stats] = await once(server, "message");
    times.sort((a, b) => a - b);
    const p = n => times[Math.ceil(times.length * n / 100) - 1];
    const row = { concurrency, requests: times.length, failures, rps: times.length / seconds,
      avg: times.reduce((sum, n) => sum + n, 0) / times.length, p50: p(50), p95: p(95), p99: p(99), ...stats };
    console.log(JSON.stringify(row));
    results.push(row);
    if (failures || stats.rssMiB > 768 || row.p99 > 3000) throw Error("Load safety stop");
  }
  fs.writeFileSync("lighthouse-reports/load.json", JSON.stringify(results, null, 2));
}

async function main() {
  let server;
  try {
    fs.cpSync("dist", root, { recursive: true });
    for (const file of ["server.js", "package.json", "package-lock.json"]) fs.copyFileSync(file, path.join(cwd, file));
    const env = { ...process.env, NODE_PATH: "", NODE_OPTIONS: "", NODE_ENV: "production",
      PORT: "19747", HOST: "127.0.0.1", STATIC_ROOT: "public" };
    execFileSync(process.execPath, [process.env.npm_execpath, "ci", "--omit=dev", "--ignore-scripts"],
      { cwd, env, stdio: "inherit" });
    const local = createRequire(path.join(cwd, "server.js"));
    for (const dep of Object.keys(local("./package.json").dependencies)) {
      assert(local.resolve(dep).startsWith(path.join(cwd, "node_modules") + path.sep));
    }
    const sharp = local("sharp");
    console.log(process.version, process.platform, process.arch, sharp.versions.sharp, sharp.versions.vips);
    const png = await sharp({ create: { width: 64, height: 32, channels: 3, background: "blue" } }).png().toBuffer();
    // A single loopback client would otherwise hit the per-IP quota. Never change the production default.
    if (load) env.API_RATE_LIMIT = "0";
    server = fork(path.join(cwd, "server.js"), [], {
      cwd, env, silent: true, execArgv: load ? ["--require", require.resolve("./telemetry")] : []
    });
    server.stderr.pipe(process.stderr);
    await once(server.stdout, "data", { signal: AbortSignal.timeout(15000) });
    server.stdout.resume();
    assert.equal((await (await request("/api/health")).json()).ok, true);
    await smoke(sharp, png);
    if (load) await benchmark(server, png);
  } finally {
    if (server && server.exitCode === null) {
      const exit = once(server, "exit");
      server.kill();
      await exit;
    }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
