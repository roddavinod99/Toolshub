const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  await p.goto("http://localhost:8817/index.html", { waitUntil: "networkidle" });
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.getElementById("queue-list").scrollIntoView({ block: "start" }));
  await p.waitForTimeout(400);
  await p.screenshot({ path: "shots/home-lower.png" });
  // exercise search
  await p.evaluate(() => window.scrollTo(0,0));
  await p.fill("#q", "pass");
  await p.waitForTimeout(300);
  await p.screenshot({ path: "shots/home-search.png" });
  await b.close();
})();
