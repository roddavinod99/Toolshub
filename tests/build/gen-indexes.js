/* ==========================================================================
   DevstackIO Tools — gen-indexes.js
   Writes the registry into the static HTML of the homepage, every category
   page and all-tools.html. Crawlers that do not render JavaScript can then
   find every category and live tool link, while the browser scripts still
   take over filtering and animation once the page is ready.
   ========================================================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..", "..");

const STATUS_TEXT = { live: "live", wip: "in build", planned: "queued" };
const GROUPS = [
  { label: "Ready to use", status: "live" },
  { label: "Being built now", status: "wip" },
  { label: "Queued", status: "planned" }
];

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function loadSiteData(root = ROOT) {
  const window = {};
  const context = vm.createContext({ window });
  for (const rel of ["assets/js/registry.js", "assets/js/lib/icons.js"]) {
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    vm.runInContext(src, context);
  }
  /* Arrays and objects created inside the VM keep the VM realm's prototypes;
     cloning them into this realm keeps caller-side Array methods ordinary. */
  return JSON.parse(JSON.stringify({ TB: window.TB, icons: window.TB_ICONS || {} }));
}

function icon(data, name) {
  return data.icons[name] || "";
}

function tag(t) {
  const cls = t.status === "live" ? " tag--live" : t.status === "wip" ? " tag--wip" : "";
  return `<span class="tag${cls}">${STATUS_TEXT[t.status]}</span>`;
}

function row(t, href) {
  const keys = (t.keys || []).map(esc).join(" <i>/</i> ");
  const inner =
    "<div>" +
    `<div class="tool-name">${esc(t.name)}</div>` +
    `<div class="tool-desc">${esc(t.desc)}</div>` +
    `<div class="tool-keys">${keys}</div>` +
    "</div>" +
    tag(t);
  const attrs = `id="${esc(t.id)}" data-tool-id="${esc(t.id)}"`;
  if (t.status === "live") {
    return `<a class="tool" href="${href}" ${attrs} data-status="live">${inner}</a>`;
  }
  return `<div class="tool" ${attrs} data-status="${t.status}">${inner}</div>`;
}

function homeCard(c, data) {
  const tools = data.TB.byCat[c.id] || [];
  const live = tools.filter((t) => t.status === "live").length;
  const wip = tools.filter((t) => t.status === "wip").length;
  const planned = tools.filter((t) => t.status === "planned").length;

  let segs = "";
  if (live) segs += `<i data-status="live" style="flex:${live}"></i>`;
  if (wip) segs += `<i data-status="wip" style="flex:${wip}"></i>`;
  if (planned) segs += `<i data-status="planned" style="flex:${planned}"></i>`;

  const legend =
    '<span class="cat-legend">' +
    `<b data-status="live">${live}</b> live` +
    (wip ? ` <b data-status="wip">${wip}</b> build` : "") +
    (planned ? ` <b>${planned}</b> queued` : "") +
    "</span>";

  return (
    `<a class="cat-row" href="tools/${c.id}.html">` +
    `<span class="cat-code">${esc(c.code)}</span>` +
    '<span class="cat-name">' +
    `<svg class="cat-icon" viewBox="0 0 20 20" aria-hidden="true">${icon(data, c.icon)}</svg>` +
    `<span><h3>${esc(c.name)}</h3><p>${esc(c.blurb)}</p></span>` +
    "</span>" +
    `<span class="cat-count"><b>${c.count}</b> tools</span>` +
    `<span class="cat-progress"><span class="cat-bar">${segs}</span>${legend}</span>` +
    '<span class="cat-arrow" aria-hidden="true">→</span>' +
    "</a>"
  );
}

function homeHtml(data) {
  return data.TB.categories.map((c) => `    ${homeCard(c, data)}`).join("\n");
}

function categoryHead(cat, tools, data) {
  const live = tools.filter((t) => t.status === "live").length;
  const wip = tools.filter((t) => t.status === "wip").length;
  const planned = tools.filter((t) => t.status === "planned").length;
  return [
    '    <a class="crumb" href="../all-tools.html">&larr; all tools</a>',
    '    <div class="cat-head-row">',
    `      <svg class="cat-head-icon" viewBox="0 0 20 20" aria-hidden="true">${icon(data, cat.icon)}</svg>`,
    `      <div><h1>${esc(cat.name)}</h1><p>${esc(cat.blurb)}</p></div>`,
    "    </div>",
    '    <div class="cat-facts">',
    `      <div><b>${tools.length}</b><span>tools here</span></div>`,
    `      <div><b>${live}</b><span>live</span></div>`,
    `      <div><b>${wip}</b><span>in build</span></div>`,
    `      <div><b>${planned}</b><span>queued</span></div>`,
    "    </div>"
  ].join("\n");
}

function toolGroup(label, tools, hrefFor) {
  return [
    '    <div class="tool-group">',
    `      <h2 class="tool-group-name">${esc(label)} — ${tools.length}</h2>`,
    ...tools.map((t) => `      ${row(t, hrefFor(t))}`),
    "    </div>"
  ].join("\n");
}

function categoryList(cat, tools, data) {
  const groups = GROUPS.filter((g) => tools.some((t) => t.status === g.status));
  return groups
    .map((g) =>
      toolGroup(
        g.label,
        tools.filter((t) => t.status === g.status),
        (t) => `${t.cat}/${t.id}.html`
      )
    )
    .join("\n");
}

function allToolsHtml(data) {
  return data.TB.categories
    .map((c) => {
      const tools = data.TB.byCat[c.id] || [];
      return [
        '    <div class="tool-group">',
        `      <h2 class="tool-group-name"><svg class="tool-group-icon" viewBox="0 0 20 20" aria-hidden="true">${icon(data, c.icon)}</svg>${esc(c.name)} — ${tools.length}</h2>`,
        ...tools.map((t) => `      ${row(t, `tools/${t.cat}/${t.id}.html`)}`),
        "    </div>"
      ].join("\n");
    })
    .join("\n");
}

function injectBlock(html, id, inner) {
  const block = `<!-- gen:${id}:start -->\n${inner}\n<!-- gen:${id}:end -->`;
  const markerRe = new RegExp(`<!-- gen:${id}:start -->[\\s\\S]*?<!-- gen:${id}:end -->`);
  if (markerRe.test(html)) {
    return html.replace(markerRe, () => block);
  }
  const emptyRe = new RegExp(`(<div\\b[^>]*\\bid="${id}"[^>]*>)\\s*</div>`);
  if (!emptyRe.test(html)) {
    throw new Error(`gen-indexes: container #${id} is neither empty nor generated`);
  }
  return html.replace(emptyRe, (_m, open) => `${open}${block}</div>`);
}

function buildPage(rel, html, data) {
  const normalized = rel.replace(/\\/g, "/");
  if (normalized === "index.html") {
    return injectBlock(html, "cat-list", homeHtml(data));
  }
  if (normalized === "all-tools.html") {
    return injectBlock(html, "all-list", allToolsHtml(data));
  }
  const m = /^tools\/([^/]+)\.html$/.exec(normalized);
  if (m && data.TB.catMap[m[1]]) {
    const cat = data.TB.catMap[m[1]];
    const tools = data.TB.byCat[cat.id] || [];
    let out = injectBlock(html, "cat-head", categoryHead(cat, tools, data));
    out = injectBlock(out, "tool-list", categoryList(cat, tools, data));
    return out;
  }
  return html;
}

module.exports = { loadSiteData, buildPage, homeHtml, allToolsHtml, categoryList };

if (require.main === module) {
  const write = process.argv.includes("--write");
  const data = loadSiteData(ROOT);
  const targets = [
    "index.html",
    "all-tools.html",
    ...data.TB.categories.map((c) => `tools/${c.id}.html`)
  ];
  let changed = 0;
  for (const rel of targets) {
    const abs = path.join(ROOT, rel);
    const before = fs.readFileSync(abs, "utf8");
    const after = buildPage(rel, before, data);
    if (after === before) continue;
    changed++;
    console.log(rel);
    if (write) fs.writeFileSync(abs, after, "utf8");
  }
  console.log(
    `indexes: ${changed} of ${targets.length} pages ${write ? "rewritten" : "would change (dry run; pass --write to apply)"}`
  );
}
