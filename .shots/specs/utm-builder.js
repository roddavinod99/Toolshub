/* Spec: utm-builder — UTM link builder */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      output: document.getElementById("utm-output").value,
      params: document.getElementById("utm-stat-params").textContent,
      length: document.getElementById("utm-stat-length").textContent
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the default URL is in the output",
    s.output.indexOf("https://example.com/product") > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------- live typing */

  await page.locator("#utm-source").fill("newsletter");
  await page.waitForTimeout(250);
  s = await read();
  check("utm_source is added",
    s.output.indexOf("utm_source=newsletter") > -1, s.output.slice(0, 200));

  await page.locator("#utm-medium").fill("email");
  await page.waitForTimeout(250);
  s = await read();
  check("utm_medium is added",
    s.output.indexOf("utm_medium=email") > -1, s.output.slice(0, 200));

  await page.locator("#utm-campaign").fill("spring-sale");
  await page.waitForTimeout(250);
  s = await read();
  check("utm_campaign is added",
    s.output.indexOf("utm_campaign=spring-sale") > -1, s.output.slice(0, 200));
  check("three parameters are counted", s.params === "3", s.params);

  /* ------------------------------------------------------------ optional params */

  await page.locator("#utm-term").fill("running shoes");
  await page.waitForTimeout(250);
  s = await read();
  check("utm_term is URL-encoded",
    s.output.indexOf("utm_term=running%20shoes") > -1, s.output.slice(0, 200));
  check("four parameters are counted", s.params === "4", s.params);

  await page.locator("#utm-content").fill("logo-link");
  await page.waitForTimeout(250);
  s = await read();
  check("utm_content is added",
    s.output.indexOf("utm_content=logo-link") > -1, s.output.slice(0, 200));
  check("five parameters are counted", s.params === "5", s.params);

  /* ------------------------------------------------------------ samples */

  await page.locator('[data-utm-sample="cpc"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the cpc sample sets source google",
    s.output.indexOf("utm_source=google") > -1, s.output.slice(0, 200));
  check("the cpc sample sets medium cpc",
    s.output.indexOf("utm_medium=cpc") > -1, s.output.slice(0, 200));
  check("the cpc sample sets term",
    s.output.indexOf("utm_term=running%2Bshoes") > -1, s.output.slice(0, 200));

  await page.locator('[data-utm-sample="social"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the social sample sets source facebook",
    s.output.indexOf("utm_source=facebook") > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------ URL without scheme */

  await page.locator("#utm-url").fill("example.com/page");
  await page.waitForTimeout(250);
  s = await read();
  check("a URL without a scheme gains https",
    s.output.indexOf("https://example.com/page") > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------- escaping */

  await page.locator("#utm-campaign").fill('spring & "summer"');
  await page.waitForTimeout(250);
  s = await read();
  check("ampersand and quotes are encoded",
    s.output.indexOf("utm_campaign=spring%20%26%20%22summer%22") > -1,
    s.output.slice(0, 200));

  await page.locator("#utm-url").fill("https://example.com/product");
  await page.locator("#utm-campaign").fill("spring-sale");
  await page.waitForTimeout(250);
  s = await read();

  /* --------------------------------------------------------------- copy */

  await page.locator("#utm-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  /* The clipboard stores CRLF; the textarea stores LF. Normalise both sides. */
  check("copy gives the output",
    clip.replace(/\r\n/g, "\n") === s.output, clip.slice(0, 80));

  /* --------------------------------------------------------------- download */

  const download = page.waitForEvent("download");
  await page.locator("#utm-download").click();
  const file = await download;
  check("the download is named utm-link.txt",
    file.suggestedFilename() === "utm-link.txt", file.suggestedFilename());
};
