/* Spec: open-graph — Open Graph and Twitter card tags */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      output: document.getElementById("og-output").value,
      count: document.getElementById("og-stat-count").textContent,
      bytes: document.getElementById("og-stat-bytes").textContent,
      previewTitle: document.getElementById("og-preview-title").textContent,
      previewDesc: document.getElementById("og-preview-desc").textContent,
      previewDomain: document.getElementById("og-preview-domain").textContent,
      includeOg: document.getElementById("og-include-og").checked,
      includeTwitter: document.getElementById("og-include-twitter").checked
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the default title is in the output",
    s.output.indexOf('property="og:title" content="How to build a QR code from scratch"') > -1,
    s.output.slice(0, 200));
  check("the default type is website", s.output.indexOf('property="og:type" content="website"') > -1,
    s.output.slice(0, 200));
  check("the default URL is in the output",
    s.output.indexOf('property="og:url" content="https://example.com/qr-code-guide"') > -1,
    s.output.slice(0, 200));
  check("the default image is in the output",
    s.output.indexOf('property="og:image" content="https://example.com/og.png"') > -1,
    s.output.slice(0, 200));
  check("the default site name is in the output",
    s.output.indexOf('property="og:site_name" content="Northwind Studio"') > -1,
    s.output.slice(0, 200));
  check("the Twitter card tag is present",
    s.output.indexOf('name="twitter:card" content="summary_large_image"') > -1,
    s.output.slice(0, 200));
  check("the Twitter title tag is present",
    s.output.indexOf('name="twitter:title"') > -1, s.output.slice(0, 200));
  check("the preview title matches", s.previewTitle === "How to build a QR code from scratch",
    s.previewTitle);
  check("the preview domain matches", s.previewDomain === "example.com", s.previewDomain);
  check("the tag count is ten", s.count === "10", s.count);

  /* ------------------------------------------------------------- live typing */

  await page.locator("#og-title").fill("My Custom Page");
  await page.waitForTimeout(250);
  s = await read();
  check("typing updates the og:title",
    s.output.indexOf('property="og:title" content="My Custom Page"') > -1, s.output.slice(0, 200));
  check("typing updates the twitter:title",
    s.output.indexOf('name="twitter:title" content="My Custom Page"') > -1, s.output.slice(0, 200));
  check("the preview title follows", s.previewTitle === "My Custom Page", s.previewTitle);

  await page.locator("#og-url").fill("example.com/new-page");
  await page.waitForTimeout(250);
  s = await read();
  check("a URL without a scheme gains https",
    s.output.indexOf('property="og:url" content="https://example.com/new-page"') > -1,
    s.output.slice(0, 200));
  check("the preview domain follows", s.previewDomain === "example.com", s.previewDomain);

  await page.locator("#og-description").fill("A custom description.");
  await page.waitForTimeout(250);
  s = await read();
  check("typing updates og:description",
    s.output.indexOf('property="og:description" content="A custom description."') > -1,
    s.output.slice(0, 200));

  /* ------------------------------------------------------------ type toggle */

  await page.locator("#og-type").selectOption("article");
  await page.waitForTimeout(250);
  s = await read();
  check("og:type follows the select",
    s.output.indexOf('property="og:type" content="article"') > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------ twitter off */

  await page.locator("#og-twitter").selectOption("none");
  await page.waitForTimeout(250);
  s = await read();
  check("twitter off removes the card tag",
    s.output.indexOf("twitter:card") === -1, "twitter card still present");
  check("twitter off removes twitter:title",
    s.output.indexOf("twitter:title") === -1, "twitter title still present");

  await page.locator("#og-twitter").selectOption("summary_large_image");
  await page.waitForTimeout(250);

  /* ------------------------------------------------------------ include off */

  await page.locator("#og-include-og").uncheck();
  await page.waitForTimeout(250);
  s = await read();
  check("unchecking Open Graph removes all og: tags",
    s.output.indexOf("og:") === -1, "og tags still present");

  await page.locator("#og-include-og").check();
  await page.waitForTimeout(250);

  /* --------------------------------------------------------------- samples */

  await page.locator('[data-og-sample="article"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the article sample sets og:type article",
    s.output.indexOf('property="og:type" content="article"') > -1, s.output.slice(0, 200));
  check("the article sample sets og:image",
    s.output.indexOf('property="og:image" content="https://example.com/og-qr.png"') > -1,
    s.output.slice(0, 200));

  await page.locator('[data-og-sample="product"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the product sample sets og:type product",
    s.output.indexOf('property="og:type" content="product"') > -1, s.output.slice(0, 200));

  await page.locator('[data-og-sample="minimal"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the minimal sample has no image", s.output.indexOf("og:image") === -1,
    "image still present");
  check("the minimal sample has no site_name", s.output.indexOf("og:site_name") === -1,
    "site_name still present");

  /* ------------------------------------------------------------- escaping */

  await page.locator("#og-title").fill('<script>alert("x")</script>');
  await page.locator("#og-description").fill('A "quoted" & <b>bold</b> desc');
  await page.waitForTimeout(250);
  s = await read();
  check("a script tag in the title is escaped",
    s.output.indexOf("&lt;script&gt;") > -1, s.output.slice(0, 300));
  check("quotes in description are escaped",
    s.output.indexOf("&quot;quoted&quot;") > -1, s.output.slice(0, 300));
  check("ampersand is escaped once", s.output.indexOf("&amp;") > -1 &&
    s.output.indexOf("&amp;amp;") === -1, "double escape");

  await page.locator("#og-title").fill("How to build a QR code from scratch");
  await page.locator("#og-description").fill("A step-by-step guide to generating QR codes, including error correction and module size.");
  await page.waitForTimeout(250);
  s = await read();

  /* --------------------------------------------------------------- copy */

  await page.locator("#og-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  /* The clipboard stores CRLF; the textarea stores LF. Normalise both sides. */
  check("copy gives the output",
    clip.replace(/\r\n/g, "\n") === s.output, clip.slice(0, 80));

  /* --------------------------------------------------------------- copy html */

  await page.locator("#og-copy-html").click();
  await page.waitForTimeout(300);
  const htmlClip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy HTML gives a document", htmlClip.indexOf("<!DOCTYPE html>") === 0,
    htmlClip.slice(0, 60));
  check("copy HTML includes og tags", htmlClip.indexOf("og:title") > -1,
    htmlClip.slice(0, 120));
};
