/* Dev only: generate Google runners for every tool whose batch record was a
   CAPTCHA or an error. Rotates country front doors and writes retry-NN.json. */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const jobs = JSON.parse(fs.readFileSync(path.join(root, "research", "queries.json"), "utf8"));
const rawDir = path.join(root, "research", "raw");
const good = new Set();
for (const f of fs.readdirSync(rawDir)) {
  const rows = JSON.parse(fs.readFileSync(path.join(rawDir, f), "utf8"));
  for (const r of rows) if (!r.captcha && !r.error) good.add(r.id);
}
const missing = jobs.filter((j) => !good.has(j.id));
const hosts = ["www.google.com.au", "www.google.ca", "www.google.de", "www.google.co.in"];
const SIZE = 10;

for (let i = 0; i < missing.length; i += SIZE) {
  const chunk = missing.slice(i, i + SIZE).map((j) => ({ id: j.id, name: j.name, cat: j.cat, desc: j.desc, q: j.q }));
  const n = String(i / SIZE + 1).padStart(2, "0");
  const body = `async (page) => {
  const jobs = ${JSON.stringify(chunk, null, 2)};
  const hosts = ${JSON.stringify(hosts)};
  const out = [];
  for (let idx = 0; idx < jobs.length; idx++) {
    const job = jobs[idx];
    const host = hosts[idx % hosts.length];
    try {
      await page.goto("https://" + host + "/search?q=" + encodeURIComponent(job.q) + "&hl=en&gl=us&num=20", { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(1800);
      const data = await page.evaluate(() => {
        const text = document.body ? document.body.innerText : "";
        const lines = text.split(/\\n+/).map((s) => s.trim()).filter(Boolean);
        const after = (label) => {
          const i = lines.findIndex((l) => l.toLowerCase() === label.toLowerCase());
          return i < 0 ? [] : lines.slice(i + 1);
        };
        const stop = /^(Web results|People also search for|People also ask|Related searches|Videos|Page Navigation|Footer Links)$/i;
        const paa = [];
        for (const l of after("People also ask")) {
          if (stop.test(l)) break;
          if (l.endsWith("?")) paa.push(l);
          else if (paa.length) break;
        }
        const pas = [];
        for (const l of after("People also search for")) {
          if (stop.test(l)) break;
          if (l.length > 1 && l.length < 80) pas.push(l);
        }
        const rel = [];
        for (const l of after("Related searches")) {
          if (stop.test(l)) break;
          if (l.length > 1 && l.length < 80) rel.push(l);
        }
        return {
          title: document.title,
          captcha: /unusual traffic|not a robot|captcha/i.test(text),
          paa: [...new Set(paa)].slice(0, 8),
          peopleAlsoSearch: [...new Set(pas)].slice(0, 10),
          related: [...new Set(rel)].slice(0, 10),
          top: Array.from(document.querySelectorAll("h3")).map((h) => h.innerText.trim()).filter(Boolean).slice(0, 6)
        };
      });
      out.push(Object.assign({}, job, data, { host }));
    } catch (e) {
      out.push(Object.assign({}, job, { error: String(e), captcha: false, paa: [], peopleAlsoSearch: [], related: [], top: [] }));
    }
    await page.waitForTimeout(3600 + Math.floor(Math.random() * 2000));
  }
  const blob = JSON.stringify(out, null, 2);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate((d) => {
      const a = document.createElement("a");
      a.href = "data:application/json," + encodeURIComponent(d);
      a.download = "retry-${n}.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }, blob)
  ]);
  await download.saveAs("research/raw/retry-${n}.json");
  return out.map((x) => ({ id: x.id, host: x.host, paa: x.paa.length, pas: x.peopleAlsoSearch.length, captcha: x.captcha, error: x.error || null }));
}`;
  fs.writeFileSync(path.join(root, ".shots", "kw-retry-" + n + ".js"), body);
  console.log("wrote", ".shots/kw-retry-" + n + ".js", chunk.length, "jobs");
}
console.log("missing", missing.length, missing.map((j) => j.id).join(" "));
