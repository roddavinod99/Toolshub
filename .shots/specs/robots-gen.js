/* Spec: robots-gen — robots.txt generator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      output: document.getElementById("robots-output").value,
      count: document.getElementById("robots-stat-rules").textContent,
      bytes: document.getElementById("robots-stat-bytes").textContent,
      allowAll: document.getElementById("robots-allow-all").checked,
      disallowAll: document.getElementById("robots-disallow-all").checked,
      crawl: document.getElementById("robots-crawl").value,
      sitemap: document.getElementById("robots-sitemap").value,
      rules: document.getElementById("robots-rules").value
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the default allows all", s.output.indexOf("User-agent: *") > -1,
    s.output.slice(0, 200));
  check("the default Disallow is empty", s.output.indexOf("Disallow:") > -1 &&
    s.output.indexOf("Disallow:\n") > -1, s.output.slice(0, 200));
  check("the default sitemap is present",
    s.output.indexOf("Sitemap: https://example.com/sitemap.xml") > -1,
    s.output.slice(0, 200));
  check("the default count is three rules",
    s.count === "3", s.count);

  /* ------------------------------------------------------------- live typing */

  await page.locator("#robots-sitemap").fill("https://example.com/sitemap2.xml");
  await page.waitForTimeout(250);
  s = await read();
  check("typing updates the sitemap",
    s.output.indexOf("Sitemap: https://example.com/sitemap2.xml") > -1,
    s.output.slice(0, 200));

  await page.locator("#robots-crawl").fill("5");
  await page.waitForTimeout(250);
  s = await read();
  check("typing updates crawl delay", s.output.indexOf("Crawl-delay: 5") > -1,
    s.output.slice(0, 200));

  /* ------------------------------------------------------------ disallow all */

  await page.locator("#robots-disallow-all").check();
  await page.waitForTimeout(250);
  s = await read();
  check("disallow all writes Disallow: /",
    s.output.indexOf("Disallow: /") > -1, s.output.slice(0, 200));
  check("disallow all count is four (sitemap + crawl + 2 rules)",
    s.count === "4", s.count);

  await page.locator("#robots-disallow-all").uncheck();
  await page.waitForTimeout(250);

  /* ------------------------------------------------------------ custom rules */

  await page.locator("#robots-rules").fill("User-agent: Googlebot\nDisallow: /private/");
  await page.waitForTimeout(250);
  s = await read();
  check("custom rules are included",
    s.output.indexOf("User-agent: Googlebot") > -1, s.output.slice(0, 300));
  check("custom Disallow is included",
    s.output.indexOf("Disallow: /private/") > -1, s.output.slice(0, 300));

  /* ------------------------------------------------------------ samples */

  await page.locator('[data-robots-sample="private"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the private sample disallows all",
    s.output.indexOf("Disallow: /") > -1, s.output.slice(0, 200));
  check("the private sample has no sitemap",
    s.output.indexOf("Sitemap:") === -1, "sitemap still present");

  await page.locator('[data-robots-sample="blog"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the blog sample has crawl delay 1",
    s.output.indexOf("Crawl-delay: 1") > -1, s.output.slice(0, 200));
  check("the blog sample blocks /admin/",
    s.output.indexOf("Disallow: /admin/") > -1, s.output.slice(0, 300));

  /* ------------------------------------------------------------- escaping */

  await page.locator("#robots-sitemap").fill('<script>alert("x")</script>');
  await page.waitForTimeout(250);
  s = await read();
  check("a script tag in sitemap is escaped",
    s.output.indexOf("&lt;script&gt;") > -1, s.output.slice(0, 300));
  check("no raw script in output", s.output.indexOf("<script>alert") === -1,
    "raw script present");

  await page.locator("#robots-sitemap").fill("https://example.com/sitemap.xml");
  await page.waitForTimeout(250);
  s = await read();

  /* --------------------------------------------------------------- copy */

  await page.locator("#robots-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  /* The clipboard stores CRLF; the textarea stores LF. Normalise both sides. */
  check("copy gives the output",
    clip.replace(/\r\n/g, "\n") === s.output, clip.slice(0, 80));

  /* --------------------------------------------------------------- download */

  const download = page.waitForEvent("download");
  await page.locator("#robots-download").click();
  const file = await download;
  check("the download is named robots.txt",
    file.suggestedFilename() === "robots.txt", file.suggestedFilename());
};
