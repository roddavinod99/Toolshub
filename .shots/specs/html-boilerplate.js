/* Spec: html-boilerplate — the generated document, its escaping and its preview */
const fs = require("fs");

module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => {
      const out = document.getElementById("html-output").value;
      return {
        out,
        lines: out.split("\n"),
        bytes: document.getElementById("html-stat-bytes").textContent,
        lineCount: document.getElementById("html-stat-lines").textContent,
        meta: document.getElementById("html-stat-meta").textContent,
        landmarks: document.getElementById("html-stat-landmarks").textContent,
        lang: document.getElementById("html-stat-lang").textContent,
        preview: document.getElementById("html-preview").srcdoc,
        sandbox: document.getElementById("html-preview").getAttribute("sandbox"),
        error: document.getElementById("html-error").hidden
          ? ""
          : document.getElementById("html-error-text").textContent
      };
    });

  async function set(id, value) {
    await page.locator(id).fill(value);
    await page.waitForTimeout(260);
  }

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the document starts with the HTML5 doctype", s.lines[0] === "<!DOCTYPE html>", s.lines[0]);
  check("the html element names English", s.lines[1] === '<html lang="en">', s.lines[1]);
  check("English needs no direction attribute", s.out.indexOf('dir="rtl"') === -1, s.lines[1]);
  check("the charset is the first head element",
    s.lines[s.lines.indexOf("<head>") + 1].trim() === '<meta charset="utf-8">',
    s.lines[s.lines.indexOf("<head>") + 1]);
  check("the viewport comes second",
    s.lines[s.lines.indexOf("<head>") + 2].trim() ===
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
    s.lines[s.lines.indexOf("<head>") + 2]);
  check("the title is written", s.out.indexOf("<title>Northwind Studio</title>") > -1,
    s.out.slice(0, 200));
  check("the description is written",
    s.out.indexOf('<meta name="description" content="A small design studio building calm, useful interfaces.">') > -1,
    s.out.slice(0, 300));
  check("the canonical link is written",
    s.out.indexOf('<link rel="canonical" href="https://example.com/">') > -1, s.out.slice(0, 400));
  check("the theme colour is written",
    s.out.indexOf('<meta name="theme-color" content="#f77f00">') > -1, s.out.slice(0, 400));
  check("Open Graph names the type", s.out.indexOf('<meta property="og:type" content="website">') > -1,
    s.out.slice(0, 500));
  check("Open Graph repeats the title", s.out.indexOf('<meta property="og:title" content="Northwind Studio">') > -1,
    s.out.slice(0, 500));
  check("Open Graph repeats the description", s.out.indexOf("og:description") > -1,
    s.out.slice(0, 500));
  check("Open Graph names the canonical url", s.out.indexOf('<meta property="og:url" content="https://example.com/">') > -1,
    s.out.slice(0, 600));
  check("Open Graph names the image", s.out.indexOf('<meta property="og:image" content="https://example.com/og.png">') > -1,
    s.out.slice(0, 700));
  check("the Twitter card is a large image", s.out.indexOf('<meta name="twitter:card" content="summary_large_image">') > -1,
    s.out.slice(0, 700));
  check("the Twitter title is written", s.out.indexOf('<meta name="twitter:title" content="Northwind Studio">') > -1,
    s.out.slice(0, 800));
  check("the Twitter description is written", s.out.indexOf("twitter:description") > -1,
    s.out.slice(0, 800));
  check("the Twitter image is written", s.out.indexOf('<meta name="twitter:image" content="https://example.com/og.png">') > -1,
    s.out.slice(0, 900));
  check("the favicon is an inline SVG data URL",
    s.out.indexOf('<link rel="icon" href="data:image/svg+xml,') > -1, s.out.slice(0, 1200));
  check("the favicon uses the theme colour", s.out.indexOf("%23f77f00") > -1, "colour missing");
  check("the starter styles are inline", s.out.indexOf("<style>") > -1 && s.out.indexOf("</style>") > -1,
    "style block missing");
  check("the styles take the theme colour", s.out.indexOf("--accent: #f77f00;") > -1,
    "accent missing");
  check("the skip link comes first in the body",
    s.lines.indexOf('<body>') + 1 === s.lines.indexOf('  <a class="skip-link" href="#main">Skip to content</a>'),
    s.lines[s.lines.indexOf("<body>") + 1]);
  check("the header landmark is present", s.out.indexOf('<header class="site-header">') > -1, "no header");
  check("the nav landmark is named", s.out.indexOf('<nav class="site-nav" aria-label="Main">') > -1, "no nav");
  check("the main landmark is the skip target", s.out.indexOf('<main id="main" class="wrap">') > -1,
    "no main");
  check("the footer landmark is present", s.out.indexOf('<footer class="site-footer">') > -1, "no footer");
  check("the h1 repeats the title", s.out.indexOf("<h1>Northwind Studio</h1>") > -1,
    s.out.slice(-800));
  check("the footer carries the current year",
    s.out.indexOf("&copy; " + new Date().getFullYear() + " Northwind Studio") > -1,
    s.out.slice(-400));
  check("the document closes", s.lines[s.lines.length - 1] === "</html>", s.lines[s.lines.length - 1]);
  check("the default is 108 lines", s.lineCount === "108", s.lineCount);
  check("the default is 3,766 bytes", s.bytes === "3,766", s.bytes);
  check("the byte count matches the text",
    s.bytes.replace(/,/g, "") === String(new TextEncoder().encode(s.out).length), s.bytes);
  check("thirteen meta tags are counted", s.meta === "13", s.meta);
  check("four landmarks are counted", s.landmarks === "4", s.landmarks);
  check("the language badge reads en", s.lang === "en", s.lang);
  check("the preview is the generated document", s.preview === s.out,
    s.preview.length + " vs " + s.out.length);
  check("the preview is sandboxed without scripts", s.sandbox === "", JSON.stringify(s.sandbox));

  /* --------------------------------------------------------------- escaping */

  await set("#html-title", '<script>alert("x")</script>');
  await set("#html-description", 'A "quoted" & <b>bold</b> description');
  s = await read();
  check("a tag in the title is escaped in the title element",
    s.out.indexOf("<title>&lt;script&gt;alert(\"x\")&lt;/script&gt;</title>") > -1,
    s.lines.find((l) => l.indexOf("<title>") > -1));
  check("a tag in the title is escaped in the h1",
    s.out.indexOf("<h1>&lt;script&gt;alert(\"x\")&lt;/script&gt;</h1>") > -1,
    s.lines.find((l) => l.indexOf("<h1>") > -1));
  check("the title cannot open a real script element", s.out.indexOf("<script>alert") === -1,
    "raw script present");
  check("quotes in an attribute become entities",
    s.out.indexOf('content="A &quot;quoted&quot; &amp; &lt;b&gt;bold&lt;/b&gt; description"') > -1,
    s.lines.find((l) => l.indexOf("description") > -1));
  check("the ampersand is escaped once", s.out.indexOf("&amp;") > -1 && s.out.indexOf("&amp;amp;") === -1,
    "double escape");

  await set("#html-title", "Northwind Studio");
  await set("#html-description", "A small design studio building calm, useful interfaces.");

  /* ------------------------------------------------------------ validation */

  await set("#html-title", "");
  s = await read();
  check("an empty title is refused", /Give the page a title/.test(s.error), s.error);
  check("the error empties the document", s.out === "", s.out.length);
  check("the error clears the preview", s.preview === "", s.preview.length);
  check("the error clears the stats", s.lineCount === "—" && s.meta === "—",
    s.lineCount + "/" + s.meta);

  await set("#html-title", "Northwind Studio");
  await set("#html-canonical", "not a url");
  s = await read();
  check("a relative canonical is refused", /canonical URL needs to be an http or https address/.test(s.error),
    s.error);

  await set("#html-canonical", "ftp://example.com/page");
  s = await read();
  check("an ftp canonical is refused", /http or https/.test(s.error), s.error);

  await set("#html-canonical", "");
  s = await read();
  check("an empty canonical is allowed", s.error === "", s.error);
  check("an empty canonical writes no link", s.out.indexOf('rel="canonical"') === -1,
    "canonical still present");

  await set("#html-image", "example.com/og.png");
  s = await read();
  check("a relative social image is refused", /social image needs to be an http or https address/.test(s.error),
    s.error);

  await set("#html-image", "");
  s = await read();
  check("an empty social image is allowed", s.error === "", s.error);
  check("no og:image is written without an image", s.out.indexOf("og:image") === -1,
    "og:image still present");
  check("no twitter:image is written without an image", s.out.indexOf("twitter:image") === -1,
    "twitter:image still present");

  await set("#html-canonical", "https://example.com/");
  await set("#html-image", "https://example.com/og.png");

  /* ---------------------------------------------------------------- toggles */

  await page.locator("#html-og").uncheck();
  await page.waitForTimeout(180);
  s = await read();
  check("turning Open Graph off removes its five tags", s.meta === "8", s.meta);
  check("no og:type remains", s.out.indexOf("og:type") === -1, "og:type present");
  await page.locator("#html-og").check();
  await page.waitForTimeout(180);

  await page.locator("#html-twitter").selectOption("none");
  await page.waitForTimeout(180);
  s = await read();
  check("turning the Twitter card off removes four tags", s.meta === "9", s.meta);
  check("no twitter tag remains", s.out.indexOf("twitter:") === -1, "twitter tag present");
  await page.locator("#html-twitter").selectOption("summary_large_image");
  await page.waitForTimeout(180);

  await page.locator("#html-favicon").uncheck();
  await page.waitForTimeout(180);
  s = await read();
  check("turning the favicon off removes the icon link", s.out.indexOf('rel="icon"') === -1,
    "icon still present");

  await page.locator("#html-styles").uncheck();
  await page.waitForTimeout(180);
  s = await read();
  check("turning the styles off removes the style block", s.out.indexOf("<style>") === -1,
    "style still present");

  await page.locator("#html-landmarks").uncheck();
  await page.waitForTimeout(180);
  s = await read();
  check("turning landmarks off removes the header", s.out.indexOf("<header") === -1, "header present");
  check("turning landmarks off removes the nav", s.out.indexOf("<nav") === -1, "nav present");
  check("turning landmarks off removes the footer", s.out.indexOf("<footer") === -1, "footer present");
  check("main is the only landmark left", s.landmarks === "1", s.landmarks);

  await page.locator("#html-comments").uncheck();
  await page.waitForTimeout(180);
  s = await read();
  check("turning comments off removes every comment", s.out.indexOf("<!--") === -1,
    "comment present");
  check("the all-off document is 26 lines", s.lineCount === "26", s.lineCount);
  check("the all-off document is 1,130 bytes", s.bytes === "1,130", s.bytes);

  /* the preview is the copied document when there is no external asset */
  check("with no external assets the preview is the document", s.preview === s.out,
    s.preview.length + " vs " + s.out.length);

  await page.locator("#html-favicon").check();
  await page.locator("#html-styles").check();
  await page.locator("#html-landmarks").check();
  await page.locator("#html-comments").check();
  await page.waitForTimeout(220);

  /* --------------------------------------------------------------- language */

  await page.locator("#html-lang").selectOption("ar");
  await page.waitForTimeout(220);
  s = await read();
  check("Arabic sets the language", s.lines[1] === '<html lang="ar" dir="rtl">', s.lines[1]);
  check("Arabic sets right to left", s.out.indexOf('dir="rtl"') > -1, s.lines[1]);
  check("the language badge follows", s.lang === "ar", s.lang);

  await page.locator("#html-lang").selectOption("de");
  await page.waitForTimeout(220);
  s = await read();
  check("German sets the language without a direction", s.lines[1] === '<html lang="de">', s.lines[1]);
  check("German stays left to right", s.out.indexOf('dir="rtl"') === -1, s.lines[1]);

  await page.locator("#html-lang").selectOption("en");
  await page.waitForTimeout(220);

  /* ----------------------------------------------------------------- indent */

  await page.locator("#html-indent").selectOption("    ");
  await page.waitForTimeout(220);
  s = await read();
  check("four spaces indent the head children",
    s.lines.some((l) => l.indexOf("    <meta charset") === 0), "no four-space indent");

  await page.locator("#html-indent").selectOption("\t");
  await page.waitForTimeout(220);
  s = await read();
  check("a tab indents the head children",
    s.lines.some((l) => l.indexOf("\t<meta charset") === 0), "no tab indent");
  check("indentation does not change the tag count", s.meta === "13", s.meta);

  await page.locator("#html-indent").selectOption("  ");
  await page.waitForTimeout(220);

  /* ------------------------------------------------------- social and author */

  await page.locator("#html-og-type").selectOption("article");
  await page.locator("#html-twitter").selectOption("summary");
  await page.waitForTimeout(220);
  s = await read();
  check("the Open Graph type follows the select",
    s.out.indexOf('<meta property="og:type" content="article">') > -1, "og:type wrong");
  check("the Twitter card follows the select",
    s.out.indexOf('<meta name="twitter:card" content="summary">') > -1, "twitter:card wrong");

  await set("#html-author", 'Asha "Rao"');
  s = await read();
  check("an author adds the author meta",
    s.out.indexOf('<meta name="author" content="Asha &quot;Rao&quot;">') > -1, "author missing");
  check("the author raises the meta count to fourteen", s.meta === "14", s.meta);

  await set("#html-author", "");
  await page.locator("#html-og-type").selectOption("website");
  await page.locator("#html-twitter").selectOption("summary_large_image");
  await page.waitForTimeout(220);

  /* ---------------------------------------------------------- external files */

  await set("#html-stylesheet", "styles.css");
  await set("#html-script", "app.js");
  s = await read();
  check("a stylesheet is linked",
    s.out.indexOf('<link rel="stylesheet" href="styles.css">') > -1, "stylesheet missing");
  check("a script is deferred",
    s.out.indexOf('<script src="app.js" defer></script>') > -1, "script missing");
  check("the preview omits the stylesheet", s.preview.indexOf("styles.css") === -1,
    "preview requests the stylesheet");
  check("the preview omits the script", s.preview.indexOf("app.js") === -1,
    "preview requests the script");

  await set("#html-stylesheet", "");
  await set("#html-script", "");

  /* ------------------------------------------------------------------ theme */

  await page.evaluate(() => {
    const c = document.getElementById("html-theme");
    c.value = "#394e6c";
    c.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(220);
  s = await read();
  check("the theme colour reaches the meta tag",
    s.out.indexOf('<meta name="theme-color" content="#394e6c">') > -1, "theme meta wrong");
  check("the theme colour reaches the favicon", s.out.indexOf("%23394e6c") > -1,
    "favicon colour wrong");
  check("the theme colour reaches the styles", s.out.indexOf("--accent: #394e6c;") > -1,
    "accent wrong");
  check("the theme label follows the picker",
    await page.locator("#html-theme-v").textContent() === "#394e6c", "label");

  await page.evaluate(() => {
    const c = document.getElementById("html-theme");
    c.value = "#f77f00";
    c.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(220);

  /* ---------------------------------------------------------------- presets */

  await page.locator('[data-html-preset="minimal"]').click();
  await page.waitForTimeout(280);
  s = await read();
  check("the minimal preset is 48 lines", s.lineCount === "48", s.lineCount);
  check("the minimal preset is 1,646 bytes", s.bytes === "1,646", s.bytes);
  check("the minimal preset has three meta tags", s.meta === "3", s.meta);
  check("the minimal preset has one landmark", s.landmarks === "1", s.landmarks);
  check("the minimal preset has no Open Graph", s.out.indexOf("og:") === -1, "og present");
  check("the minimal preset has no Twitter card", s.out.indexOf("twitter:") === -1,
    "twitter present");
  check("the minimal preset keeps the favicon", s.out.indexOf('rel="icon"') > -1,
    "favicon missing");
  check("the minimal preset uses the ink theme", s.out.indexOf("--accent: #111111;") > -1,
    "minimal accent wrong");
  check("the minimal preset title is Hello", s.out.indexOf("<h1>Hello</h1>") > -1,
    "title wrong");

  await page.locator('[data-html-preset="landing"]').click();
  await page.waitForTimeout(280);
  s = await read();
  check("the landing preset restores the default document", s.lineCount === "108" &&
    s.meta === "13" && s.landmarks === "4", s.lineCount + "/" + s.meta + "/" + s.landmarks);
  check("the landing preset sets the studio title",
    s.out.indexOf("<h1>Northwind Studio</h1>") > -1, "title wrong");

  await page.locator('[data-html-preset="article"]').click();
  await page.waitForTimeout(280);
  s = await read();
  check("the article preset is 109 lines", s.lineCount === "109", s.lineCount);
  check("the article preset has fourteen meta tags", s.meta === "14", s.meta);
  check("the article preset names its author",
    s.out.indexOf('<meta name="author" content="Asha Rao">') > -1, "author missing");
  check("the article preset is an article",
    s.out.indexOf('<meta property="og:type" content="article">') > -1, "og:type wrong");
  check("the article preset uses the small Twitter card",
    s.out.indexOf('<meta name="twitter:card" content="summary">') > -1, "twitter:card wrong");
  check("the article preset keeps the canonical article url",
    s.out.indexOf('href="https://example.com/articles/qr"') > -1, "canonical wrong");

  /* ----------------------------------------------------------- copy and save */

  s = await read();
  await page.locator("#html-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the document",
    clip.replace(/\r\n/g, "\n") === s.out, clip.length + " vs " + s.out.length);

  const download = page.waitForEvent("download");
  await page.locator("#html-download").click();
  const file = await download;
  check("the download is named index.html", file.suggestedFilename() === "index.html",
    file.suggestedFilename());
  const fileText = fs.readFileSync(await file.path(), "utf8");
  check("the saved file starts with the doctype", fileText.indexOf("<!DOCTYPE html>") === 0,
    fileText.slice(0, 30));
  check("the saved file ends with a newline", fileText.slice(-1) === "\n",
    JSON.stringify(fileText.slice(-20)));
  check("the saved file is the generated document",
    fileText.replace(/\r\n/g, "\n") === s.out + "\n", fileText.length + " vs " + (s.out.length + 1));
};
