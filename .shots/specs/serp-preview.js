/* Spec: serp-preview — SERP snippet preview */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      title: document.getElementById("serp-title").value,
      url: document.getElementById("serp-url").value,
      desc: document.getElementById("serp-desc").value,
      titleLen: document.getElementById("serp-title-v").textContent,
      descLen: document.getElementById("serp-desc-v").textContent,
      statTitleLen: document.getElementById("serp-stat-title-len").textContent,
      statTitlePx: document.getElementById("serp-stat-title-px").textContent,
      statDescLen: document.getElementById("serp-stat-desc-len").textContent,
      statDescPx: document.getElementById("serp-stat-desc-px").textContent,
      previewTitle: document.getElementById("serp-preview-title").textContent,
      previewUrl: document.getElementById("serp-preview-url").textContent,
      previewPath: document.getElementById("serp-preview-path").textContent,
      previewDesc: document.getElementById("serp-preview-desc").textContent,
      titleTone: document.getElementById("serp-stat-title-px").getAttribute("data-tone"),
      descTone: document.getElementById("serp-stat-desc-px").getAttribute("data-tone")
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the default title is shown", s.title === "How to build a QR code from scratch",
    s.title);
  check("the default URL is shown", s.url === "https://example.com/qr-code-guide", s.url);
  check("the default description is shown",
    s.desc.indexOf("step-by-step guide") > -1, s.desc.slice(0, 80));
  check("the preview title matches the input",
    s.previewTitle === "How to build a QR code from scratch", s.previewTitle);
  check("the preview URL matches the input",
    s.previewUrl === "https://example.com/qr-code-guide", s.previewUrl);
  check("the preview description matches the input",
    s.previewDesc.indexOf("step-by-step guide") > -1, s.previewDesc.slice(0, 80));

  /* ------------------------------------------------------------- live typing */

  await page.locator("#serp-title").fill("Short title");
  await page.waitForTimeout(250);
  s = await read();
  check("typing updates the preview title", s.previewTitle === "Short title", s.previewTitle);
  check("the title character count follows", s.titleLen === "11", s.titleLen);
  check("the stat shows the title length", s.statTitleLen === "11", s.statTitleLen);

  await page.locator("#serp-url").fill("example.com/new-page");
  await page.locator("#serp-url").dispatchEvent("blur");
  await page.waitForTimeout(250);
  s = await read();
  check("a URL without a scheme gains https", s.url === "https://example.com/new-page", s.url);
  check("the preview URL follows", s.previewUrl === "https://example.com/new-page",
    s.previewUrl);
  check("the path is extracted", s.previewPath === "new-page", s.previewPath);

  await page.locator("#serp-desc").fill("A shorter description.");
  await page.waitForTimeout(250);
  s = await read();
  check("typing updates the preview description",
    s.previewDesc === "A shorter description.", s.previewDesc);
  check("the description character count follows", s.descLen === "22", s.descLen);

  /* ------------------------------------------------------------ samples */

  await page.locator('[data-serp-sample="article"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the article sample sets the title",
    s.title === "How a QR code is built — data path and Reed-Solomon blocks", s.title);
  check("the article sample sets the URL",
    s.url === "https://example.com/articles/qr-code", s.url);
  check("the article sample sets the description",
    s.desc.indexOf("explained step by step") > -1, s.desc.slice(0, 80));
  check("the preview path follows the URL", s.previewPath === "articles/qr-code",
    s.previewPath);

  await page.locator('[data-serp-sample="product"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the product sample sets the title", s.title.indexOf("Stainless Steel") > -1,
    s.title);

  /* ------------------------------------------------------------- limits */

  /* A very long title should trigger the bad tone. */
  await page.locator("#serp-title").fill("x".repeat(120));
  await page.waitForTimeout(250);
  s = await read();
  check("a long title triggers the bad tone", s.titleTone === "bad", s.titleTone);
  check("the title pixel width is over 600",
    Number(s.statTitlePx.replace(/,/g, "").replace("px", "")) > 600,
    s.statTitlePx);

  /* A very long description should trigger the bad tone. */
  await page.locator("#serp-title").fill("How to build a QR code from scratch");
  await page.locator("#serp-desc").fill("x".repeat(300));
  await page.waitForTimeout(250);
  s = await read();
  check("a long description triggers the bad tone", s.descTone === "bad", s.descTone);
  check("the description pixel width is over 920",
    Number(s.statDescPx.replace(/,/g, "").replace("px", "")) > 920,
    s.statDescPx);

  /* --------------------------------------------------------------- copy */

  await page.locator("#serp-title").fill("How to build a QR code from scratch");
  await page.locator("#serp-url").fill("https://example.com/qr-code-guide");
  await page.locator("#serp-desc").fill("A step-by-step guide to QR codes.");
  await page.waitForTimeout(250);
  s = await read();

  await page.locator("#serp-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives title, URL and description",
    clip.indexOf("How to build a QR code from scratch") > -1 &&
    clip.indexOf("https://example.com/qr-code-guide") > -1 &&
    clip.indexOf("A step-by-step guide to QR codes.") > -1, clip.slice(0, 80));

  await page.locator("#serp-copy-html").click();
  await page.waitForTimeout(300);
  const htmlClip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy HTML gives a document", htmlClip.indexOf("<!DOCTYPE html>") === 0,
    htmlClip.slice(0, 60));
  check("copy HTML includes the title tag",
    htmlClip.indexOf("<title>How to build a QR code from scratch</title>") > -1,
    htmlClip.slice(0, 120));
  check("copy HTML includes the meta description",
    htmlClip.indexOf('name="description"') > -1, htmlClip.slice(0, 120));

  /* ------------------------------------------------------------ empty input */

  await page.locator("#serp-title").fill("");
  await page.locator("#serp-url").fill("");
  await page.locator("#serp-desc").fill("");
  await page.waitForTimeout(250);
  s = await read();
  check("an empty title shows the placeholder", s.previewTitle === "Page title",
    s.previewTitle);
  check("an empty URL shows the placeholder", s.previewUrl === "https://example.com/page",
    s.previewUrl);
  check("an empty description shows the placeholder", s.previewDesc === "Page description",
    s.previewDesc);
  check("zero title characters", s.titleLen === "0", s.titleLen);
  check("zero description characters", s.descLen === "0", s.descLen);
};
