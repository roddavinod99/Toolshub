/* Dev only: build Playwright runners for Google autocomplete.
   Base suggestions cover every tool; question modifiers cover only the tools
   whose PAA block Google did not return before the IP block. The runner uses
   Node fetch inside browser_run_code_unsafe, so no page navigation or JSONP. */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const jobs = JSON.parse(fs.readFileSync(path.join(root, "research", "queries.json"), "utf8"));
const rawDir = path.join(root, "research", "raw");
const covered = new Set();
for (const f of fs.readdirSync(rawDir)) {
  const rows = JSON.parse(fs.readFileSync(path.join(rawDir, f), "utf8"));
  for (const r of rows) if (!r.captcha && !r.error) covered.add(r.id);
}
const missing = jobs.filter((j) => !covered.has(j.id));
const outDir = path.join(root, "research", "autocomplete");
fs.mkdirSync(outDir, { recursive: true });

const save = (name) => `  const blob = JSON.stringify(out, null, 2);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate((d) => {
      const a = document.createElement("a");
      a.href = "data:application/json," + encodeURIComponent(d);
      a.download = ${JSON.stringify(name)};
      document.body.appendChild(a);
      a.click();
      a.remove();
    }, blob)
  ]);
  await download.saveAs(${JSON.stringify("research/autocomplete/" + name)});
  return out.map((x) => ({ id: x.id, q: x.q, n: x.suggestions.length, error: x.error || null }));`;

function runner(list, name, delay) {
  return `async (page) => {
  const jobs = ${JSON.stringify(list, null, 2)};
  const out = [];
  for (const job of jobs) {
    try {
      const r = await fetch("https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=us&q=" + encodeURIComponent(job.q));
      const data = JSON.parse(await r.text());
      out.push(Object.assign({}, job, { suggestions: (data[1] || []).slice(0, 15) }));
    } catch (e) {
      out.push(Object.assign({}, job, { suggestions: [], error: String(e) }));
    }
    await new Promise((resolve) => setTimeout(resolve, ${delay}));
  }
${save(name)}
}`;
}

let n = 1;
for (let i = 0; i < jobs.length; i += 44) {
  const chunk = jobs.slice(i, i + 44).map((j) => ({ id: j.id, q: j.q }));
  fs.writeFileSync(path.join(root, ".shots", "kw-suggest-base-" + String(n).padStart(2, "0") + ".js"), runner(chunk, "base-" + String(n).padStart(2, "0") + ".json", 260));
  n++;
}

const modifiers = ["how", "what is", "vs", "for"];
const qjobs = [];
for (const j of missing) {
  for (const m of modifiers) {
    qjobs.push({ id: j.id, base: j.q, m, q: m + " " + j.q });
  }
}
n = 1;
for (let i = 0; i < qjobs.length; i += 38) {
  const chunk = qjobs.slice(i, i + 38);
  fs.writeFileSync(path.join(root, ".shots", "kw-suggest-q-" + String(n).padStart(2, "0") + ".js"), runner(chunk, "question-" + String(n).padStart(2, "0") + ".json", 300));
  n++;
}

console.log("jobs", jobs.length, "covered", covered.size, "missing", missing.length, "question queries", qjobs.length);
console.log("missing:", missing.map((j) => j.id).join(" "));
