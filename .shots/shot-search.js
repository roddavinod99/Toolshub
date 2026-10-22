const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const d = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await d.goto("http://127.0.0.1:8817/index.html", { waitUntil: "networkidle" });
  await d.waitForTimeout(400);
  await d.fill("#q", "pass");
  await d.waitForTimeout(400);
  await d.screenshot({ path: "shots/home-search.png" });
  const box = await d.evaluate(() => {
    const r = document.getElementById("results").getBoundingClientRect();
    return { h: Math.round(r.height), bottom: Math.round(r.bottom), rows: document.querySelectorAll("#results .result").length };
  });
  console.log("desktop panel", JSON.stringify(box));

  const m = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await m.goto("http://127.0.0.1:8817/index.html", { waitUntil: "networkidle" });
  await m.waitForTimeout(400);
  await m.fill("#q", "hash");
  await m.waitForTimeout(400);
  await m.screenshot({ path: "shots/home-search-390.png" });
  const mbox = await m.evaluate(() => {
    const r = document.getElementById("results").getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) };
  });
  console.log("mobile panel", JSON.stringify(mbox));
  await b.close();
})();
