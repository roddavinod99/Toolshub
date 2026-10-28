/* Dev only: split research/queries.json into Playwright runner batches.
   Each generated file is an async function for browser_run_code_unsafe.
   It writes research/raw/batch-NN.json through a data-URL download because
   the runner has no `require` for the filesystem. */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const jobs = JSON.parse(fs.readFileSync(path.join(root, "research", "queries.json"), "utf8"));
const SIZE = 12;

for (let i = 0; i < jobs.length; i += SIZE) {
  const chunk = jobs.slice(i, i + SIZE);
  const n = String(i / SIZE + 1).padStart(2, "0");
  const file = path.join(root, ".shots", "kw-batch-" + n + ".js");

  const body = `async (page) => {
  const jobs = ${JSON.stringify(chunk, null, 2)};
  const hosts = ["www.google.com.au", "www.google.ca", "www.google.de", "www.google.co.in"];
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
      out.push(Object.assign({}, job, data));
    } catch (e) {
      out.push(Object.assign({}, job, { error: String(e), captcha: false, paa: [], peopleAlsoSearch: [], related: [], top: [] }));
    }
    await page.waitForTimeout(3200 + Math.floor(Math.random() * 1800));
  }
  const blob = JSON.stringify(out, null, 2);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate((d) => {
      const a = document.createElement("a");
      a.href = "data:application/json," + encodeURIComponent(d);
      a.download = "batch-${n}.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }, blob)
  ]);
  await download.saveAs("research/raw/batch-${n}.json");
  return out.map((x) => ({ id: x.id, paa: x.paa.length, pas: x.peopleAlsoSearch.length, captcha: x.captcha, error: x.error || null }));
}`;

  fs.writeFileSync(file, body);
  console.log("wrote", path.relative(root, file), chunk.length, "jobs");
}
