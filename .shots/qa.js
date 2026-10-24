const { chromium } = require("playwright");

const BASE = "http://127.0.0.1:8817/";
const pages = [
  "index.html",
  "tools/calculators.html",
  "tools/networking.html",
  "tools/security.html",
  "tools/text.html",
  "tools/character.html",
  "tools/image.html",
  "tools/developer.html",
  "tools/color.html",
  "tools/converters.html",
  "tools/generators.html"
];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", e => errors.push("PAGEERROR " + e.message));

  const links = new Map();
  for (const p of pages) {
    errors.length = 0;
    await page.goto(BASE + p, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);

    const info = await page.evaluate(() => ({
      title: document.title,
      tools: document.querySelectorAll(".tool").length,
      cats: document.querySelectorAll(".cat-row").length,
      queue: document.querySelectorAll(".queue-row").length,
      search: !!document.getElementById("q"),
      head: !!document.querySelector(".masthead"),
      foot: document.querySelectorAll(".footer-in > div, .footer-in > nav").length,
      hrefs: Array.from(document.querySelectorAll("a[href]")).map(a => a.getAttribute("href")),
      emptyText: !document.body.innerText.trim()
    }));

    info.hrefs.forEach(h => {
      if (h) links.set(new URL(h, BASE + p).href, h);
    });

    const size = await page.evaluate(() => ({
      w: document.documentElement.scrollWidth,
      vw: window.innerWidth
    }));

    console.log(
      p.padEnd(26),
      "tools:" + String(info.tools).padEnd(3),
      "cats:" + String(info.cats).padEnd(3),
      "queue:" + String(info.queue).padEnd(3),
      "search:" + (info.search ? "y" : "n"),
      "head:" + (info.head ? "y" : "n"),
      "foot:" + info.foot,
      "overflow:" + (size.w > size.vw ? "YES " + size.w + ">" + size.vw : "no"),
      errors.length ? "ERRORS: " + errors.join(" | ") : "ok"
    );
  }

  // link check
  const skip = /^(#|mailto:|https?:|data:)/;
  let bad = 0;
  for (const [target, raw] of links) {
    if (skip.test(raw)) continue;
    const res = await page.request.get(target);
    if (res.status() !== 200) { console.log("BROKEN", raw, res.status()); bad++; }
  }
  console.log("links checked:", links.size, "broken:", bad);

  // behaviour: filter + deep link + search keyboard
  await page.goto(BASE + "tools/security.html", { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await page.fill("#filter", "hash");
  await page.waitForTimeout(200);
  const filtered = await page.evaluate(() => ({
    visible: Array.from(document.querySelectorAll(".tool")).filter(el => el.offsetParent !== null).length,
    count: document.getElementById("tool-count") && document.getElementById("tool-count").textContent
  }));
  console.log("filter 'hash' ->", filtered.visible, "rows, count label:", filtered.count);
  await page.fill("#filter", "");

  await page.goto(BASE + "tools/color.html", { waitUntil: "networkidle" });
  await page.goto(BASE + "tools/security.html#pw-gen", { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const target = await page.evaluate(() => {
    const el = document.querySelector(".tool.is-target");
    return el ? el.id : null;
  });
  console.log("deep link ->", target);

  await page.goto(BASE + "index.html", { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await page.keyboard.press("/");
  await page.waitForTimeout(150);
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.id);
  await page.keyboard.type("subnet");
  await page.waitForTimeout(200);
  const results = await page.evaluate(() => ({
    open: document.getElementById("results").getAttribute("data-open"),
    n: document.querySelectorAll("#results .result").length,
    first: (document.querySelector("#results .result") || {}).textContent
  }));
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  console.log("slash ->", focused, "| results:", results.n, results.open, "| enter ->", page.url().split("8817/")[1]);

  await browser.close();
})();
