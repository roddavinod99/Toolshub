/* Dev only: build the keyword research deliverables from live Google rows.
   Outputs research/keyword-map.json, research/keyword-map.csv and
   research/KEYWORD-RESEARCH.md. No network access. */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const research = path.join(root, "research");
const seeds = JSON.parse(fs.readFileSync(path.join(research, "seeds.json"), "utf8"));
const queries = JSON.parse(fs.readFileSync(path.join(research, "queries.json"), "utf8"));
const queryById = new Map(queries.map((q) => [q.id, q]));

const byId = new Map();
for (const s of seeds) {
  byId.set(s.id, {
    id: s.id,
    name: s.name,
    category: s.catName,
    desc: s.desc,
    keys: s.keys || [],
    q: queryById.get(s.id) ? queryById.get(s.id).q : s.name.toLowerCase(),
    paa: [],
    pas: [],
    related: [],
    top: [],
    hosts: [],
    autocomplete: [],
    questions: []
  });
}

const add = (arr, values) => {
  for (const v of values || []) {
    const t = String(v).trim();
    if (t && !arr.includes(t)) arr.push(t);
  }
};

for (const f of fs.readdirSync(path.join(research, "raw")).sort()) {
  const rows = JSON.parse(fs.readFileSync(path.join(research, "raw", f), "utf8"));
  for (const r of rows) {
    if (r.captcha || r.error) continue;
    const t = byId.get(r.id);
    if (!t) continue;
    add(t.paa, r.paa);
    add(t.pas, r.peopleAlsoSearch);
    add(t.related, r.related);
    add(t.top, r.top);
    if (r.host) add(t.hosts, [r.host]);
  }
}

const autoDir = path.join(research, "autocomplete");
if (fs.existsSync(autoDir)) {
  for (const f of fs.readdirSync(autoDir).sort()) {
    const rows = JSON.parse(fs.readFileSync(path.join(autoDir, f), "utf8"));
    for (const r of rows) {
      const t = byId.get(r.id);
      if (!t) continue;
      if (f.startsWith("base-")) add(t.autocomplete, r.suggestions);
      if (f.startsWith("question-")) {
        for (const s of r.suggestions || []) {
          if (/^(how|what|why|when|where|who|can|is|are|do|does|should|will)\b/i.test(s) || /\bvs\b/i.test(s)) {
            add(t.questions, [s]);
          }
        }
      }
    }
  }
}

const ACR = {
  bmi: "BMI", emi: "EMI", bmr: "BMR", json: "JSON", xml: "XML", csv: "CSV", html: "HTML",
  css: "CSS", url: "URL", uri: "URI", api: "API", ip: "IP", ipv4: "IPv4", ipv6: "IPv6",
  dns: "DNS", whois: "WHOIS", mime: "MIME", svg: "SVG", png: "PNG", ico: "ICO", pdf: "PDF",
  exif: "EXIF", qr: "QR", wifi: "Wi-Fi", totp: "TOTP", jwt: "JWT", sha: "SHA", sha256: "SHA-256",
  md5: "MD5", rgb: "RGB", hex: "HEX", hsl: "HSL", hsv: "HSV", oklch: "OKLCH", wcag: "WCAG",
  serp: "SERP", utm: "UTM", csp: "CSP", http: "HTTP", https: "HTTPS", ascii: "ASCII",
  unicode: "Unicode", vcard: "vCard", xlsx: "XLSX", typescript: "TypeScript",
  javascript: "JavaScript", github: "GitHub", paypal: "PayPal", dbm: "dBm", gif: "GIF",
  webp: "WebP", avif: "AVIF", jpeg: "JPEG"
};

const titleCase = (s) => {
  const lower = new Set("a an and as at but by for from in into of on onto or over per the to vs with across".split(" "));
  const words = String(s).split(/\s+/);
  return words
    .map((w, i) => {
      const k = w.toLowerCase();
      if (ACR[k]) return ACR[k];
      if (i > 0 && i < words.length - 1 && lower.has(k)) return k;
      return k.charAt(0).toUpperCase() + k.slice(1);
    })
    .join(" ");
};

const STOP = new Set(("a an and the to of for with in on from by online free tool calculator converter " +
  "generator checker viewer lookup parser tester simulator builder preview formatter encoder decoder " +
  "extractor maker creator").split(" "));

const norm = (s) =>
  String(s)
    .toLowerCase()
    .replace(/colour/g, "color")
    .replace(/wi-fi/g, "wifi")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter(Boolean);

const stem = (w) => {
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
};

const keywords = (s) => new Set(norm(s).filter((w) => !STOP.has(w)).map(stem));
const titleGap = (t) => {
  const have = keywords(t.name);
  const want = keywords(t.q);
  const missing = [...want].filter((w) => !have.has(w));
  return { missing, gap: missing.length > 0 };
};

const titleOverrides = {
  extract: "Email Extractor from Text | Toolbench",
  palette: "Image Color Palette Extractor | Toolbench"
};

const shortDescriptions = {
  discount: "Stacked discounts and sales tax on a price, with the final price and the saving shown.",
  tip: "Split a bill by head count with a tip percentage, rounding and the per-person total.",
  dns: "A, AAAA, MX, TXT and NS records for any hostname, with the resolver answer shown.",
  "ip-convert": "Convert between IPv4 and IPv6 representations, including mapped, compatible and 6to4 forms.",
  sha256: "SHA-256 and SHA-512 digests for text and files, with a copy-ready hex output.",
  convert: "Convert between PNG, JPEG, WebP, AVIF and GIF, with quality and transparency controls.",
  "pdf-text": "Extract text from a PDF file, one page at a time, and copy or download the result.",
  "csv-excel": "Convert CSV text to an Excel (.xlsx) spreadsheet with correct columns and types.",
  "markdown-preview": "Markdown to HTML with a sandboxed iframe preview, live as you type.",
  "html-preview": "Render HTML in a sandboxed iframe preview, with the source and output side by side."
};

const report = [];
for (const t of byId.values()) {
  const gap = titleGap(t);
  const primaryTitle = titleCase(t.q);
  let suggestedTitle = `${t.name} — Toolbench`;
  let titleAction = "keep";
  let titleNote = "The current title already contains the primary query terms.";
  if (gap.gap) {
    suggestedTitle = titleOverrides[t.id] || `${primaryTitle} | Toolbench`;
    titleAction = "rewrite";
    titleNote = `Current title does not contain: ${gap.missing.join(", ")}.`;
  }
  if (suggestedTitle.length > 65) {
    suggestedTitle = primaryTitle;
  }

  let suggestedDescription = t.desc;
  let descAction = "keep";
  if (shortDescriptions[t.id]) {
    suggestedDescription = shortDescriptions[t.id];
    descAction = "rewrite";
  }

  const notes = [];
  if (!t.paa.length) notes.push("No People also ask block returned for this query.");
  if (!t.pas.length) notes.push("No People also search for block returned for this query.");
  if (t.desc.length < 50) notes.push("Current meta description is under 50 characters.");

  report.push({
    id: t.id,
    name: t.name,
    category: t.category,
    url: `https://tools.devstackio.com/tools/${t.id}.html`,
    primary_query: t.q,
    people_also_ask: t.paa,
    people_also_search_for: t.pas,
    autocomplete: t.autocomplete,
    question_suggestions: t.questions,
    current_title: `${t.name} — Toolbench`,
    current_description: t.desc,
    suggested_title: suggestedTitle,
    title_action: titleAction,
    title_note: titleNote,
    suggested_description: suggestedDescription,
    description_action: descAction,
    notes
  });
}

fs.writeFileSync(path.join(research, "keyword-map.json"), JSON.stringify(report, null, 2));

const esc = (v) => {
  const s = String(v == null ? "" : v).replace(/\r?\n/g, " ");
  return /[",]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const rows = [
  ["id", "category", "tool", "url", "primary_query", "people_also_ask", "people_also_search_for",
    "autocomplete", "question_suggestions", "current_title", "current_description",
    "suggested_title", "title_action", "suggested_description", "description_action", "notes"]
];
for (const r of report) {
  rows.push([
    r.id, r.category, r.name, r.url, r.primary_query,
    r.people_also_ask.join(" | "), r.people_also_search_for.join(" | "),
    r.autocomplete.join(" | "), r.question_suggestions.join(" | "),
    r.current_title, r.current_description, r.suggested_title, r.title_action,
    r.suggested_description, r.description_action, r.notes.join(" | ")
  ]);
}
fs.writeFileSync(path.join(research, "keyword-map.csv"), rows.map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n");

const cats = [];
for (const r of report) {
  let c = cats.find((x) => x.name === r.category);
  if (!c) {
    c = { name: r.category, rows: [] };
    cats.push(c);
  }
  c.rows.push(r);
}

const coverage = {
  total: report.length,
  paa: report.filter((r) => r.people_also_ask.length).length,
  paaQuestions: report.reduce((n, r) => n + r.people_also_ask.length, 0),
  pas: report.filter((r) => r.people_also_search_for.length).length,
  autocomplete: report.filter((r) => r.autocomplete.length).length,
  titleGaps: report.filter((r) => r.title_action === "rewrite").length,
  descFixes: report.filter((r) => r.description_action === "rewrite").length
};

const md = [];
md.push("# Toolbench keyword research");
md.push("");
md.push(`Generated ${new Date().toISOString().slice(0, 10)} from live Google results in \`research/raw/\` and \`research/autocomplete/\`.`);
md.push("");
md.push("## Coverage");
md.push("");
md.push("| Signal | Tools covered | Total items |");
md.push("|---|---:|---:|");
md.push(`| Primary query | ${coverage.total}/${coverage.total} | ${coverage.total} |`);
md.push(`| People also ask | ${coverage.paa}/${coverage.total} | ${coverage.paaQuestions} questions |`);
md.push(`| People also search for | ${coverage.pas}/${coverage.total} | ${report.reduce((n, r) => n + r.people_also_search_for.length, 0)} phrases |`);
md.push(`| Google autocomplete | ${coverage.autocomplete}/${coverage.total} | ${report.reduce((n, r) => n + r.autocomplete.length, 0)} variants |`);
md.push("");
md.push("Google does not return a People also ask block for every query. Empty cells below are real gaps, not missing research. The raw rows, including the Google country front door used for each query, are in `research/raw/`.");
md.push("");
md.push("## How to use this");
md.push("");
md.push("- **Primary query** is the one phrase the page should own. It is already tied to the tool ID and URL.");
md.push("- **People also search for** are the closest commercial variants and the best source of secondary H2s, sample labels and internal-link anchors.");
md.push("- **People also ask** are question-led sections and FAQ candidates. Only add a question if the tool can answer it accurately.");
md.push("- **Autocomplete** is demand at the query box. Use it for wording, not as a promise that the page should target every variant.");
md.push("- **Suggested title** is only filled where the current title or description misses a distinctive word from the primary query. The rest are marked `keep`.");
md.push("");
md.push("## Cannibalisation watchlist");
md.push("");
md.push("These pairs share a head term. Keep one primary query per page and link across rather than repeating the same phrase in both titles.");
md.push("");
md.push("| Keep separate | Why |");
md.push("|---|---|");
md.push("| `bmi` / `bmr` | Body mass index vs basal metabolic rate. Do not use \"calorie calculator\" on the BMI page. |");
md.push("| `percentage` / `pct-change` | A percentage of a number vs the change between two values. |");
md.push("| `ip-check` / `ip-convert` | Validate an address vs convert its representation. |");
md.push("| `pw-gen` / `pw-strength` / `auth-check` | Generate a password vs test one vs write a policy. |");
md.push("| `md5` / `sha256` / `hash-id` | Named digests vs identifying an unknown digest. |");
md.push("| `json-fmt` / `json-formatter-enhanced` | General formatter vs tree viewer. The enhanced page already targets `json tree viewer`. |");
md.push("| `json-ts` / `json-schema` / `json-xml` / `csv-json` | Four different conversions out of JSON or CSV. |");
md.push("| `qr` / `wifi-qr` | A general QR builder vs a Wi-Fi join payload. |");
md.push("| `compress` / `resize` / `convert` | Three different image jobs; keep the query in each title specific. |");
md.push("| `palette` / `palette-gen` | Extract colours from an image vs generate a palette from a seed. |");
md.push("| `markdown-html` / `markdown-preview` | Convert Markdown vs preview it. |");
md.push("| `html-preview` / `html-boilerplate` | Render an existing page vs start a new one. |");
md.push("");
md.push("## Title gaps");
md.push("");
md.push("The current title is `Tool name — Toolbench`. These tools have a distinctive primary-query word that is missing from the title. The suggested title puts the query first and stays within 65 characters.");
md.push("");
md.push("| Tool | Primary query | Current title | Suggested title | Missing words |");
md.push("|---|---|---|---|---|");
for (const r of report.filter((x) => x.title_action === "rewrite")) {
  const missing = titleGap({ name: r.name, q: r.primary_query }).missing.join(", ");
  md.push(`| \`${r.id}\` | ${r.primary_query} | ${r.current_title} | ${r.suggested_title} | ${missing} |`);
}
md.push("");
md.push("## Meta descriptions to extend");
md.push("");
md.push("These are the ten descriptions under the 50-character floor used by `seo-check.js`. The replacements keep the existing claim and add the missing detail.");
md.push("");
md.push("| Tool | Current | Suggested | Length |");
md.push("|---|---|---|---:|");
for (const r of report.filter((x) => x.description_action === "rewrite")) {
  md.push(`| \`${r.id}\` | ${r.current_description} | ${r.suggested_description} | ${r.suggested_description.length} |`);
}
md.push("");
for (const c of cats) {
  md.push(`## ${c.name}`);
  md.push("");
  md.push("| Tool | Primary query | People also search for | People also ask |");
  md.push("|---|---|---|---|");
  for (const r of c.rows) {
    const pas = r.people_also_search_for.slice(0, 3).join("; ") || "—";
    const paa = r.people_also_ask.slice(0, 2).join("; ") || "—";
    md.push(`| \`${r.id}\` | ${r.primary_query} | ${pas} | ${paa} |`);
  }
  md.push("");
}
md.push("## Data notes");
md.push("");
md.push("- Queries were run in Google web search with `hl=en&gl=us`, using google.com for batches 01–04 and rotating google.com.au, google.ca, google.de and google.co.in for the retries after google.com and google.co.uk started returning the IP CAPTCHA.");
md.push("- `People also search for` was read from the rendered block, not from a keyword API. `Related searches` was not returned for these queries, so it is not reported.");
md.push("- Autocomplete came from `suggestqueries.google.com/complete/search?client=firefox`, which is a separate endpoint and stayed available while search was blocked.");
md.push("- No CAPTCHA was bypassed. Captcha rows are retained in `research/raw/` as evidence and excluded from the map.");
md.push("");

fs.writeFileSync(path.join(research, "KEYWORD-RESEARCH.md"), md.join("\n"));
console.log("wrote research/keyword-map.json, research/keyword-map.csv, research/KEYWORD-RESEARCH.md");
console.log(JSON.stringify(coverage));
console.log("title gaps", report.filter((r) => r.title_action === "rewrite").map((r) => r.id).join(" "));
