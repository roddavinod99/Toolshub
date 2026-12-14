// Conservative inventory of reviewed functional specs. Generic page tests are separate.
const fs = require("node:fs");
const rows = require("../../lighthouse-reports/mobile-tools.json");
const words = s => new Set(s.split(" "));
const api = words("currency-live holidays-live whois pokemon-api ip-lookup-offline vat-validator iban-validator coordinate-converter");
const gov = words("passport-photo ssc-photo-resizer exam-photo-checker aadhaar-masking gst-invoice rent-receipt govt-exam-age ifsc-finder pin-code-finder pdf-signature");
const own = words("simple-calc gpa ohms-law timer stopwatch json-fmt currency-converter");
const invalid = words("simple-calc gpa ohms-law timer holidays-live whois vat-validator iban-validator ip-lookup-offline coordinate-converter ifsc-finder gst-invoice exam-photo-checker passport-photo");
const math = words("simple-calc gpa ohms-law coordinate-converter gst-invoice govt-exam-age currency-converter");
const integration = words("convert pdf-signature currency-live currency-converter holidays-live ifsc-finder pin-code-finder");
const mocked = words("whois pokemon-api");
const critical = words("emi compound qr compress pdf-images pdf-text image-pdf");
const lines = [];
let smoke = 0;
for (const {id, cat, name, errors, loaded, overflow, h1, about} of rows) {
  const spec = api.has(id) ? "api-tools-functional" : gov.has(id) ? "gov-tools" : own.has(id) ? id :
    id === "convert" ? "image-conversion" : id === "code-format" ? "pages/tools" : "—";
  if (spec === "—") smoke++;
  const issue = !loaded || errors.length || overflow || h1 !== 1;
  const gaps = [];
  if (issue) gaps.push("inspect mobile");
  if (spec === "—") gaps.push("valid input + oracle");
  if (!invalid.has(id)) gaps.push("bad input");
  if (about < 250) gaps.push("review short explanation");
  if (mocked.has(id)) gaps.push("proxy integration");
  const priority = issue || critical.has(id) || (cat === "gov" && spec === "—") ? "P1" :
    spec === "—" || gaps.length ? "P2" : "P3";
  lines.push(`|${id}|${name.replaceAll("|", "\\|")}|${cat}|[HTML](../tools/${cat}/${id}.html)|[JS](../assets/js/tools/${id}.js)|${integration.has(id) ? "API" : "structure"}|yes|${spec}|${invalid.has(id) ? "yes" : "?"}|${math.has(id) ? "numeric" : spec === "—" ? "?" : "sample"}|${loaded ? overflow ? `+${overflow}px` : "fits" : "failed"}${errors.length ? " / logs" : ""}|${h1 ?? "?"} H1|${integration.has(id) ? "route" : mocked.has(id) ? "mock" : "—"}|${gaps.join("; ") || "boundaries"}|${priority}|`);
}
fs.writeFileSync("docs/TOOL-TEST-COVERAGE.md", `# Tool test coverage — 2026-12-14 · 8444a3c + local changes

${rows.length} registry pages; ${smoke} without a dedicated interaction/output test identified here.
Regenerate after packaging: \`node tests/performance/mobile.js\`, then \`node tests/performance/coverage.js\`.
Browser smoke = shared Chromium title, canonical when present, nonempty root and console check.
Structure = registry, page, toolkit and registration contracts, not a calculation unit test.
API = route coverage in gov-api or tool-pages. Route tests may use local upstream fixtures;
mock means an intercepted browser response, not proven upstream behavior. — means no evidence here or not applicable.
Functional column names specs under tests/e2e/tools or pages. Numeric = example arithmetic or conversion;
sample includes UI state or rendered output, not comprehensive mathematical accuracy. ? means unverified.
Mobile = 360×800 root and document overflow, not touch task completion. Logs include API and sandbox errors.
H1 count is a narrow accessibility check, not WCAG certification. Short explanations (<250 rendered characters)
are editorial review candidates for examples, formulas and limitations. P1 first, P2 next, P3 extend boundaries.

No literal test.skip, describe.skip, test.only or test.fixme found in baseline tests. Dedicated page-load checks
overlap registry smoke; API browser fixtures do not validate provider availability. The functional API file
contains fixed waits; replace those with observable conditions when touching those scenarios.

|ID|Name|Category|Page|Script|Unit|Smoke|Functional|Invalid|Output|Mobile|Accessibility|Backend|Missing / review|Priority|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
${lines.join("\n")}
`);
console.log({ tools: rows.length, smokeOnly: smoke });
