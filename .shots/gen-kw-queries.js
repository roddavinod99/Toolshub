/* Build the 132 Google queries used for keyword research. Names that read
   like UI labels are rewritten to the phrase a person would search. */
const fs = require("fs");
const path = require("path");

const rows = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "research", "seeds.json"), "utf8"));

const override = {
  bmi: "bmi calculator",
  emi: "emi calculator",
  percentage: "percentage calculator",
  "pct-change": "percentage change calculator",
  age: "age calculator",
  "date-diff": "date difference calculator",
  compound: "compound interest calculator",
  discount: "discount calculator with tax",
  tip: "tip calculator",
  units: "unit converter",
  bmr: "bmr calculator",
  fuel: "fuel cost calculator",
  "simple-interest": "simple interest calculator",
  "profit-margin": "profit margin calculator",
  salary: "salary to hourly calculator",
  fees: "paypal fee calculator",
  "break-even": "break even calculator",
  "time-duration": "time duration calculator",
  electricity: "electricity cost calculator",

  subnet: "subnet calculator",
  "ip-check": "ip address validator",
  "port-check": "open port checker",
  mac: "mac address lookup",
  dns: "dns lookup",
  whois: "whois lookup",
  bandwidth: "data transfer time calculator",
  traceroute: "visual traceroute",
  rssi: "wifi signal strength dbm",
  ipv6: "ipv6 calculator",
  "ip-convert": "ip address converter",

  "pw-gen": "password generator",
  "pw-strength": "password strength tester",
  md5: "md5 hash generator",
  sha256: "sha256 hash generator",
  b64: "base64 encoder decoder",
  uuid: "uuid generator",
  jwt: "jwt decoder",
  "hash-id": "hash identifier",
  entropy: "entropy calculator",
  totp: "totp generator",
  "auth-check": "password policy generator",

  "word-count": "word counter",
  case: "case converter",
  "json-fmt": "json formatter",
  "json-formatter-enhanced": "json tree viewer",
  diff: "text diff checker",
  "sort-dedupe": "sort and remove duplicate lines",
  "csv-json": "csv to json converter",
  lorem: "lorem ipsum generator",
  "url-encode": "url encoder decoder",
  "text-stats": "reading time calculator",
  "find-replace": "find and replace online",
  whitespace: "remove whitespace online",
  "text-reverse": "reverse text generator",
  "csv-viewer": "csv viewer online",
  extract: "extract emails from text",
  "text-binary": "text to binary converter",

  unicode: "unicode character inspector",
  ascii: "ascii table",
  emoji: "emoji picker",
  entities: "html entity encoder",
  invisible: "invisible character detector",
  morse: "morse code translator",
  fonts: "font preview tool",

  compress: "image compressor",
  resize: "image resizer",
  convert: "image format converter",
  exif: "exif viewer",
  picker: "color picker from image",
  palette: "color palette extractor from image",
  favicon: "favicon generator",
  placeholder: "placeholder image generator",
  "svg-png": "svg to png converter",
  "png-ico": "png to ico converter",
  "image-pdf": "image to pdf converter",
  "pdf-images": "pdf to images converter",

  qr: "qr code generator",
  timestamp: "unix timestamp converter",
  regex: "regex tester",
  "code-format": "code formatter",
  cron: "cron expression parser",
  "json-xml": "json to xml converter",
  slug: "slug generator",
  gitignore: "gitignore generator",
  "http-status": "http status codes",
  "markdown-table": "markdown table generator",
  "json-ts": "json to typescript",
  "json-schema": "json to json schema",
  mime: "mime type lookup",

  "hex-rgb": "hex to rgb converter",
  contrast: "wcag contrast checker",
  "palette-gen": "color palette generator",
  gradient: "css gradient generator",
  "cb-sim": "color blindness simulator",
  tints: "tints and shades generator",
  mix: "color mixer",

  "number-base": "number base converter",
  roman: "roman numeral converter",
  fraction: "fraction to decimal calculator",
  scientific: "scientific notation converter",
  "date-format": "date format converter",
  timezone: "time zone converter",
  "image-base64": "image to base64 converter",
  "markdown-html": "markdown to html converter",
  "pdf-text": "pdf to text converter",
  "csv-excel": "csv to excel converter",
  "markdown-preview": "markdown preview online",
  "html-preview": "html preview online",

  random: "random number generator",
  "dummy-json": "dummy json generator",
  vcard: "vcard generator",
  "wifi-qr": "wifi qr code generator",
  barcode: "barcode generator",
  "css-shadow": "css box shadow generator",
  "css-radius": "border radius generator",
  "html-boilerplate": "html boilerplate generator",

  "serp-preview": "serp preview tool",
  "meta-tags": "meta tag generator",
  "open-graph": "open graph preview",
  "robots-gen": "robots.txt generator",
  "sitemap-gen": "sitemap generator",
  "schema-markup": "schema markup generator",
  "utm-builder": "utm builder",
  "csp-gen": "content security policy generator",

  pomodoro: "pomodoro timer",
  "meeting-planner": "meeting planner across time zones",
  invoice: "invoice generator",
  timesheet: "timesheet calculator",
  checklist: "checklist generator",
  "random-team": "random team generator",
  "typing-speed": "typing speed test",
  "wheel-of-names": "wheel of names"
};

const clean = (s) =>
  String(s)
    .replace(/&/g, " and ")
    .replace(/[↔]/g, " to ")
    .replace(/[/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const jobs = rows.map((r) => ({
  id: r.id,
  name: r.name,
  cat: r.catName,
  desc: r.desc,
  q: override[r.id] || clean(r.name).toLowerCase()
}));

const seen = new Map();
for (const j of jobs) {
  if (seen.has(j.q)) console.log("DUPLICATE QUERY", j.q, seen.get(j.q), j.id);
  seen.set(j.q, j.id);
}

fs.writeFileSync(path.join(__dirname, "..", "research", "queries.json"), JSON.stringify(jobs, null, 2));
console.log("queries", jobs.length);
for (const j of jobs) console.log(j.id.padEnd(24), j.q);
