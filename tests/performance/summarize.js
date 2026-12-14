// Preserve the measured values even when a mandatory threshold fails.
const fs = require("node:fs");
const { ci } = require("../../lighthouse-budget.json");
const { verify } = require("./lighthouse");
const lines = [
  "# Local benchmark results · 2026-12-14 · 8444a3c + local changes",
  "",
  "Windows x64, Node 26.12.1, Chromium 159, Lighthouse 13.8.0. Three samples per URL and device.",
  "Independent medians per metric. Times in ms. Scores out of 100. Rounded only for display.",
  "See [validation](LIGHTHOUSE-VALIDATION.md) for collection interruptions and limitations.",
  "",
  "|Page|Profile|Perf|A11y|BP|SEO|FCP|LCP|CLS|TBT|SI|TTI|Failed assertions|",
  "|---|---|---|---|---|---|---|---|---|---|---|---|---|"
];
for (const device of ["mobile", "desktop"]) {
  const dir = `lighthouse-reports/${device}/.lighthouseci`;
  try { verify(dir, ci.collect, device); }
  catch (e) {
    if (e.message !== "Lighthouse thresholds failed") throw e;
    process.exitCode = 1;
  }
  const data = JSON.parse(fs.readFileSync(`${dir}/assertion-results.json`));
  console.log(device, data.length, "checks,", data.filter(r => !r.passed).length, "failures");
  for (const url of ci.collect.url) {
    const results = data.filter(r => r.url === url);
    const keys = Object.keys(ci.assert.assertions);
    const values = keys.map(key => {
      const r = results.find(x => [x.auditId, x.auditProperty].filter(Boolean).join(":") === key);
      if (r.auditProperty) return Math.round(r.actual * 100);
      return key === "cumulative-layout-shift" ? r.actual.toFixed(4) : Math.round(r.actual);
    });
    const failed = results.filter(r => !r.passed).map(r => r.auditProperty || r.auditId);
    lines.push(`|${new URL(url).pathname}|${device}|${values.join("|")}|${failed.join(", ") || "pass"}|`);
  }
}
lines.push("", "## Loopback load", "",
  "Run `npm run load:local`, then `node tests/performance/summarize.js` (exits 1 when gates are red).",
  "Three seconds per step; last row is recovery. Round-robin homepage, category, calculator, CSS, health,",
  "same-currency computation, 64×32 PNG to WebP and unsigned synthetic PDF (expected named 404).",
  "No remote dependencies. Per-IP quota disabled only in the isolated benchmark child. CPU = % of one",
  "logical core; RSS is end-of-step, not peak. Event loop p99 includes 10 ms sampling interval.",
  "Short synthetic bursts do not model simultaneous 50 MB files, TLS, Caddy, ARM64 or monthly capacity.",
  "Safety stops: below 512 MiB free, RSS above 768 MiB, errors or p99 above 3 seconds.",
  "Bound concurrent uploads and decoded pixels before exposure; test mixed large files in staging.",
  "",
  "|Users|Requests|RPS|Mean ms|P50|P95|P99|Failed|CPU %|RSS MiB|Loop p99 ms|",
  "|---|---|---|---|---|---|---|---|---|---|---|");
for (const r of require("../../lighthouse-reports/load.json")) {
  lines.push("|" + [r.concurrency, r.requests, r.rps, r.avg, r.p50, r.p95, r.p99, r.failures, r.cpu, r.rssMiB, r.loopP99]
    .map(n => +n.toFixed(2)).join("|") + "|");
}
fs.writeFileSync("docs/PERFORMANCE-BENCHMARKS.md", lines.join("\n") + "\n");
