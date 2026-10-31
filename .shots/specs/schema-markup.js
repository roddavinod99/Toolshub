/* Spec: schema-markup — schema markup generator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      output: document.getElementById("schema-output").value,
      type: document.getElementById("schema-stat-type").textContent,
      bytes: document.getElementById("schema-stat-bytes").textContent
    }));

  async function fill(id, value) {
    await page.locator(id).fill(value);
    await page.waitForTimeout(250);
  }

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the default type is Organisation", s.type === "Organisation", s.type);
  check("the output starts with context",
    s.output.indexOf('"@context": "https://schema.org"') > -1, s.output.slice(0, 100));
  check("the output has @type Organisation",
    s.output.indexOf('"@type": "Organisation"') > -1, s.output.slice(0, 100));
  check("the output is valid JSON", (() => {
    try { JSON.parse(s.output); return true; } catch (e) { return false; }
  })(), true);

  /* ------------------------------------------------------------- live typing */

  await fill("#schema-org-name", "Northwind Studio");
  await page.waitForTimeout(250);
  s = await read();
  check("typing updates the name",
    s.output.indexOf('"name": "Northwind Studio"') > -1, s.output.slice(0, 200));

  await fill("#schema-org-url", "https://example.com");
  await page.waitForTimeout(250);
  s = await read();
  check("typing updates the URL",
    s.output.indexOf('"url": "https://example.com"') > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------ type change */

  await page.locator("#schema-type").selectOption("Person");
  await page.waitForTimeout(250);
  s = await read();
  check("the type changes to Person", s.type === "Person", s.type);
  check("the output has @type Person",
    s.output.indexOf('"@type": "Person"') > -1, s.output.slice(0, 100));

  await fill("#schema-person-name", "Asha Rao");
  await fill("#schema-person-job", "Design Lead");
  await page.waitForTimeout(250);
  s = await read();
  check("person name is in the output",
    s.output.indexOf('"name": "Asha Rao"') > -1, s.output.slice(0, 200));
  check("person job title is in the output",
    s.output.indexOf('"jobTitle": "Design Lead"') > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------ product */

  await page.locator("#schema-type").selectOption("Product");
  await page.waitForTimeout(250);
  await fill("#schema-product-name", "Stainless Bottle");
  await fill("#schema-product-price", "24.99");
  await fill("#schema-product-currency", "USD");
  await page.waitForTimeout(250);
  s = await read();
  check("product name is in the output",
    s.output.indexOf('"name": "Stainless Bottle"') > -1, s.output.slice(0, 200));
  check("product price is in the output",
    s.output.indexOf('"price": "24.99"') > -1, s.output.slice(0, 200));
  check("product currency is in the output",
    s.output.indexOf('"priceCurrency": "USD"') > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------ article */

  await page.locator("#schema-type").selectOption("Article");
  await page.waitForTimeout(250);
  await fill("#schema-article-headline", "How QR codes work");
  await fill("#schema-article-author", "Asha Rao");
  await page.waitForTimeout(250);
  s = await read();
  check("article headline is in the output",
    s.output.indexOf('"headline": "How QR codes work"') > -1, s.output.slice(0, 200));
  check("article author is in the output",
    s.output.indexOf('"author": "Asha Rao"') > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------ breadcrumb */

  await page.locator("#schema-type").selectOption("BreadcrumbList");
  await page.waitForTimeout(250);
  await page.locator("#schema-breadcrumb-links").fill(
    "Home | https://example.com/\nProducts | https://example.com/products"
  );
  await page.waitForTimeout(250);
  s = await read();
  check("breadcrumb items are parsed",
    s.output.indexOf('"name": "Home"') > -1 && s.output.indexOf('"name": "Products"') > -1,
    s.output.slice(0, 300));
  check("breadcrumb positions are 1 and 2",
    s.output.indexOf('"position": 1') > -1 && s.output.indexOf('"position": 2') > -1,
    s.output.slice(0, 300));

  /* ------------------------------------------------------------ extra properties */

  await page.locator("#schema-extra").fill('{\n  "sameAs": ["https://twitter.com/example"]\n}');
  await page.waitForTimeout(250);
  s = await read();
  check("extra properties are merged",
    s.output.indexOf('"sameAs"') > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------- escaping */

  await page.locator("#schema-type").selectOption("Organisation");
  await fill("#schema-org-name", '<script>alert("x")</script>');
  await page.waitForTimeout(250);
  s = await read();
  check("angle brackets in name are escaped",
    s.output.indexOf("&lt;script&gt;") > -1, s.output.slice(0, 200));
  check("no raw script in output", s.output.indexOf("<script>alert") === -1,
    "raw script present");

  await fill("#schema-org-name", "Northwind Studio");
  await page.waitForTimeout(250);
  s = await read();

  /* --------------------------------------------------------------- copy */

  await page.locator("#schema-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  /* The clipboard stores CRLF; the textarea stores LF. Normalise both sides. */
  check("copy gives the output",
    clip.replace(/\r\n/g, "\n") === s.output, clip.slice(0, 80));

  /* --------------------------------------------------------------- download */

  const download = page.waitForEvent("download");
  await page.locator("#schema-download").click();
  const file = await download;
  check("the download is named schema.json-ld",
    file.suggestedFilename() === "schema.json-ld", file.suggestedFilename());
};
