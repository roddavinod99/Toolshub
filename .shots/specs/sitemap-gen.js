/* Spec: sitemap-gen — sitemap generator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      output: document.getElementById("sitemap-output").value,
      count: document.getElementById("sitemap-stat-urls").textContent,
      bytes: document.getElementById("sitemap-stat-bytes").textContent,
      priorityV: document.getElementById("sitemap-prio-v").textContent
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the output starts with the XML declaration",
    s.output.indexOf('<?xml version="1.0" encoding="UTF-8"?>') === 0,
    s.output.slice(0, 80));
  check("the urlset namespace is present",
    s.output.indexOf('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"') > -1,
    s.output.slice(0, 200));
  check("the default has one URL",
    s.output.indexOf("<loc>https://example.com/</loc>") > -1, s.output.slice(0, 200));
  check("the default changefreq is daily",
    s.output.indexOf("<changefreq>daily</changefreq>") > -1, s.output.slice(0, 200));
  check("the default priority is 0.5",
    s.output.indexOf("<priority>0.5</priority>") > -1, s.output.slice(0, 200));
  check("the URL count is one", s.count === "1", s.count);

  /* ------------------------------------------------------------- live typing */

  await page.locator("#sitemap-urls").fill("https://example.com/page-a\nhttps://example.com/page-b");
  await page.waitForTimeout(250);
  s = await read();
  check("typing adds URLs",
    s.output.indexOf("<loc>https://example.com/page-a</loc>") > -1, s.output.slice(0, 200));
  check("typing adds second URL",
    s.output.indexOf("<loc>https://example.com/page-b</loc>") > -1, s.output.slice(0, 200));
  check("the URL count is two", s.count === "2", s.count);

  await page.locator("#sitemap-freq").selectOption("weekly");
  await page.waitForTimeout(250);
  s = await read();
  check("the changefreq follows the select",
    s.output.indexOf("<changefreq>weekly</changefreq>") > -1, s.output.slice(0, 200));

  await page.evaluate(() => {
    const r = document.getElementById("sitemap-priority");
    r.value = "0.8";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(250);
  s = await read();
  check("the priority follows the slider",
    s.output.indexOf("<priority>0.8</priority>") > -1, s.output.slice(0, 200));
  check("the priority label follows", s.priorityV === "0.8", s.priorityV);

  /* ------------------------------------------------------------ invalid URLs */

  await page.locator("#sitemap-urls").fill("example.com/bad-page\nhttps://example.com/good-page");
  await page.waitForTimeout(250);
  s = await read();
  check("a URL without a scheme gains https",
    s.output.indexOf("<loc>https://example.com/bad-page</loc>") > -1, s.output.slice(0, 200));
  check("the good URL is kept",
    s.output.indexOf("<loc>https://example.com/good-page</loc>") > -1, s.output.slice(0, 200));
  check("two URLs are counted", s.count === "2", s.count);

  /* ------------------------------------------------------------ empty lines */

  await page.locator("#sitemap-urls").fill("\nhttps://example.com/\n\nhttps://example.com/about\n");
  await page.waitForTimeout(250);
  s = await read();
  check("empty lines are ignored", s.count === "2", s.count);

  /* --------------------------------------------------------------- samples */

  await page.locator('[data-sitemap-sample="medium"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the medium sample has seven URLs", s.count === "7", s.count);
  check("the medium sample has daily frequency",
    s.output.indexOf("<changefreq>daily</changefreq>") > -1, s.output.slice(0, 200));
  check("the medium sample has priority 0.5",
    s.output.indexOf("<priority>0.5</priority>") > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------- escaping */

  await page.locator("#sitemap-urls").fill("https://example.com/<script>alert('x')</script>");
  await page.waitForTimeout(250);
  s = await read();
  check("angle brackets in URL are escaped",
    s.output.indexOf("&lt;script&gt;") > -1, s.output.slice(0, 300));
  check("no raw script in output", s.output.indexOf("<script>alert") === -1,
    "raw script present");

  await page.locator("#sitemap-urls").fill("https://example.com/\nhttps://example.com/about");
  await page.waitForTimeout(250);
  s = await read();

  /* --------------------------------------------------------------- copy */

  await page.locator("#sitemap-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  /* The clipboard stores CRLF; the textarea stores LF. Normalise both sides. */
  check("copy gives the output",
    clip.replace(/\r\n/g, "\n") === s.output, clip.slice(0, 80));

  /* --------------------------------------------------------------- download */

  const download = page.waitForEvent("download");
  await page.locator("#sitemap-download").click();
  const file = await download;
  check("the download is named sitemap.xml",
    file.suggestedFilename() === "sitemap.xml", file.suggestedFilename());
};
