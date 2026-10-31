/* Spec: csp-gen — CSP header generator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      output: document.getElementById("csp-output").value,
      directives: document.getElementById("csp-stat-directives").textContent,
      length: document.getElementById("csp-stat-length").textContent
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the default output is empty", s.output === "\n", JSON.stringify(s.output));
  check("the default directive count is zero", s.directives === "0", s.directives);

  /* ------------------------------------------------------------- live typing */

  await page.locator("#csp-default-src").fill("'self'");
  await page.waitForTimeout(250);
  s = await read();
  check("default-src is in the output",
    s.output.indexOf("default-src 'self';") > -1, s.output.slice(0, 200));
  check("one directive is counted", s.directives === "1", s.directives);

  await page.locator("#csp-script-src").fill("'self' https://cdn.example.com");
  await page.waitForTimeout(250);
  s = await read();
  check("script-src is in the output",
    s.output.indexOf("script-src 'self' https://cdn.example.com;") > -1,
    s.output.slice(0, 200));
  check("two directives are counted", s.directives === "2", s.directives);

  /* ------------------------------------------------------------ keywords */

  await page.locator("#csp-kw-unsafe-inline").click();
  await page.waitForTimeout(250);
  s = await read();
  check("the unsafe-inline keyword is added to default-src",
    s.output.indexOf("default-src 'self' 'unsafe-inline';") > -1,
    s.output.slice(0, 200));

  await page.locator("#csp-kw-none").click();
  await page.waitForTimeout(250);
  s = await read();
  check("the none keyword is added to default-src",
    s.output.indexOf("default-src 'self' 'none' 'unsafe-inline';") > -1,
    s.output.slice(0, 200));

  /* ------------------------------------------------------------ samples */

  await page.locator('[data-csp-sample="strict"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the strict sample blocks object-src",
    s.output.indexOf("object-src 'none';") > -1, s.output.slice(0, 200));
  check("the strict sample has default-src none",
    s.output.indexOf("default-src 'none';") > -1, s.output.slice(0, 200));
  check("the strict sample counts 8 directives",
    s.directives === "8", s.directives);

  await page.locator('[data-csp-sample="relaxed"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the relaxed sample allows unsafe-inline",
    s.output.indexOf("'unsafe-inline'") > -1, s.output.slice(0, 200));
  check("the relaxed sample allows images from anywhere",
    s.output.indexOf("img-src *;") > -1, s.output.slice(0, 200));

  await page.locator('[data-csp-sample="cdn"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the cdn sample allows a CDN",
    s.output.indexOf("https://cdn.example.com") > -1, s.output.slice(0, 200));
  check("the cdn sample allows data images",
    s.output.indexOf("data:") > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------- escaping */

  await page.locator("#csp-default-src").fill("'self'");
  await page.locator("#csp-script-src").fill("'self' & <script>");
  await page.waitForTimeout(250);
  s = await read();
  check("angle brackets in source are kept",
    s.output.indexOf("<script>") > -1, s.output.slice(0, 200));
  check("ampersand in source is kept",
    s.output.indexOf("&") > -1, s.output.slice(0, 200));

  await page.locator("#csp-default-src").fill("'self'");
  await page.locator("#csp-script-src").fill("'self'");
  await page.waitForTimeout(250);
  s = await read();

  /* --------------------------------------------------------------- copy */

  await page.locator("#csp-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  /* The clipboard stores CRLF; the textarea stores LF. Normalise both sides. */
  check("copy gives the output",
    clip.replace(/\r\n/g, "\n") === s.output, clip.slice(0, 80));

  /* --------------------------------------------------------------- download */

  const download = page.waitForEvent("download");
  await page.locator("#csp-download").click();
  const file = await download;
  check("the download is named csp-header.txt",
    file.suggestedFilename() === "csp-header.txt", file.suggestedFilename());
};
