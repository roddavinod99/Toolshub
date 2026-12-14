// Exercise the installed CLI with an isolated copy of a genuine report.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const http = require("node:http");
const { validate, verify, checkPage } = require("./lighthouse");
const config = require("../../lighthouse-budget.json");

async function fixture(kind) {
  if (kind === "config") {
    delete config.ci.assert.assertions.interactive;
    validate(config.ci);
  } else if (kind === "missing" || kind === "fallback") {
    const server = http.createServer((req, res) => {
      res.writeHead(kind === "missing" ? 404 : 200, { "Content-Type": "text/html" });
      res.end(fs.readFileSync("dist/index.html"));
    }).listen(0, "127.0.0.1");
    await once(server, "listening");
    try {
      await checkPage(`http://127.0.0.1:${server.address().port}/${kind === "missing" ? "absent" : "privacy"}.html`, "dist");
    } finally { server.close(); }
  } else {
    verify(process.argv[4], { url: [config.ci.collect.url[0]], numberOfRuns: 3 }, "mobile");
  }
}

function controls(source) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "lhci-negative-"));
  try {
    for (const [kind, pattern] of Object.entries({
      config: /deep-equal|strictly deep-equal/, missing: /absent.html/, fallback: /privacy.html/, reports: /Missing reports/
    })) {
      const result = spawnSync(process.execPath, [__filename, "--case", kind, cwd], { encoding: "utf8" });
      assert.equal(result.status, 1);
      assert.match(result.stderr, pattern);
      console.log(kind, "rejected:", result.status);
    }
    const dir = path.join(cwd, ".lighthouseci");
    fs.mkdirSync(dir);
    const file = fs.readdirSync(source).find(name => /^lhr-.*\.json$/.test(name));
    fs.copyFileSync(path.join(source, file), path.join(dir, file));
    config.ci.assert.assertions = { "first-contentful-paint": ["error", { maxNumericValue: 0 }] };
    fs.writeFileSync(path.join(cwd, "lighthouserc.json"), JSON.stringify(config));
    const result = spawnSync(process.execPath, [require.resolve("@lhci/cli/src/cli.js"), "assert"], { cwd });
    assert.equal(result.status, 1);
    const [failure] = JSON.parse(fs.readFileSync(path.join(dir, "assertion-results.json")));
    assert.equal(failure.passed, false);
    assert(failure.actual > 0 && failure.expected === 0);
    console.log("threshold rejected:", result.status, failure.actual, "> 0 ms");
    const report = JSON.parse(fs.readFileSync(path.join(dir, file)));
    for (const kind of ["assertions", "metric"]) {
      report.requestedUrl = report.finalDisplayedUrl = config.ci.collect.url[0];
      if (kind === "metric") delete report.audits.interactive;
      for (let i = 1; i <= 3; i++) fs.writeFileSync(path.join(cwd, `lhr-${i}.json`), JSON.stringify(report));
      fs.writeFileSync(path.join(cwd, "assertion-results.json"), JSON.stringify(kind === "metric" ? Array(10).fill({}) : []));
      const probe = spawnSync(process.execPath, [__filename, "--case", kind, cwd], { encoding: "utf8" });
      assert.equal(probe.status, 1);
      assert.match(probe.stderr, kind === "metric" ? /Missing interactive/ : /Incomplete assertions/);
      console.log(kind, "rejected:", probe.status);
    }
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); }
}

if (process.argv[2] === "--case") fixture(process.argv[3]);
else controls(process.argv[2] || "lighthouse-reports/mobile/.lighthouseci");
