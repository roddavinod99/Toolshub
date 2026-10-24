/* Spec: meta-tags — meta tag generator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      output: document.getElementById("meta-output").value,
      count: document.getElementById("meta-stat-count").textContent,
      bytes: document.getElementById("meta-stat-bytes").textContent,
      charset: document.getElementById("meta-charset").checked,
      viewport: document.getElementById("meta-viewport").checked,
      themeColor: document.getElementById("meta-theme-color").checked,
      themeValue: document.getElementById("meta-theme").value,
      themeLabel: document.getElementById("meta-theme-v").textContent,
      customField: document.getElementById("meta-robots-custom-field").style.display,
      error: document.getElementById("meta-error") &&
        !document.getElementById("meta-error").hidden
        ? document.getElementById("meta-error-text").textContent
        : ""
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the output starts with charset",
    s.output.trim().indexOf("<meta charset=\"utf-8\">") === 0,
    s.output.slice(0, 80));
  check("the viewport tag is present", s.output.indexOf("name=\"viewport\"") > -1,
    s.output.slice(0, 200));
  check("the title is present", s.output.indexOf("<title>Northwind Studio</title>") > -1,
    s.output.slice(0, 200));
  check("the description is present", s.output.indexOf("name=\"description\"") > -1,
    s.output.slice(0, 200));
  check("the theme color is present", s.output.indexOf("name=\"theme-color\"") > -1,
    s.output.slice(0, 200));
  check("the default robots is index follow (no tag needed)", s.output.indexOf("name=\"robots\"") === -1,
    "robots tag present but should not be for default");
  check("the tag count is five", s.count === "5", s.count);

  /* ------------------------------------------------------------- live typing */

  await page.locator("#meta-title").fill("My Custom Page");
  await page.waitForTimeout(250);
  s = await read();
  check("typing updates the title tag", s.output.indexOf("<title>My Custom Page</title>") > -1,
    s.output.slice(0, 200));

  await page.locator("#meta-description").fill("A custom description.");
  await page.waitForTimeout(250);
  s = await read();
  check("typing updates the description",
    s.output.indexOf("content=\"A custom description.\"") > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------- options */

  await page.locator("#meta-theme-color").uncheck();
  await page.waitForTimeout(250);
  s = await read();
  check("unchecking theme color removes the tag",
    s.output.indexOf("theme-color") === -1, "theme-color still present");

  await page.locator("#meta-charset").uncheck();
  await page.waitForTimeout(250);
  s = await read();
  check("unchecking charset removes the tag",
    s.output.indexOf("charset") === -1, "charset still present");

  await page.locator("#meta-charset").check();
  await page.locator("#meta-theme-color").check();
  await page.waitForTimeout(250);

  /* ------------------------------------------------------------ custom robots */

  await page.locator("#meta-robots").selectOption("custom");
  await page.waitForTimeout(250);
  s = await read();
  check("the custom robots field appears", s.customField === "" || s.customField === "block",
    s.customField);
  check("the default robots tag is gone", s.output.indexOf("name=\"robots\"") === -1,
    "robots still present");

  await page.locator("#meta-robots-custom").fill("noarchive, nosnippet");
  await page.waitForTimeout(250);
  s = await read();
  check("the custom robots value is written",
    s.output.indexOf("content=\"noarchive, nosnippet\"") > -1, s.output.slice(0, 300));

  await page.locator("#meta-robots").selectOption("noindex, follow");
  await page.waitForTimeout(250);
  s = await read();
  check("switching back hides the custom field",
    s.customField === "none", s.customField);
  check("the preset robots tag is written",
    s.output.indexOf("content=\"noindex, follow\"") > -1, s.output.slice(0, 300));

  /* ------------------------------------------------------------ theme color */

  await page.evaluate(() => {
    const c = document.getElementById("meta-theme");
    c.value = "#394e6c";
    c.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(250);
  s = await read();
  check("the theme color reaches the output",
    s.output.indexOf('content="#394e6c"') > -1, s.output.slice(0, 300));
  check("the theme label follows", s.themeLabel === "#394e6c", s.themeLabel);

  /* --------------------------------------------------------------- samples */

  await page.locator('[data-meta-sample="noindex"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the noindex sample sets noindex, nofollow",
    s.output.indexOf("content=\"noindex, nofollow\"") > -1, s.output.slice(0, 300));
  check("the noindex sample title", s.output.indexOf("Private page") > -1,
    s.output.slice(0, 200));

  await page.locator('[data-meta-sample="minimal"]').click();
  await page.waitForTimeout(250);
  s = await read();
  check("the minimal sample has charset and viewport",
    s.output.indexOf("charset") > -1 && s.output.indexOf("viewport") > -1,
    "missing tags");
  check("the minimal sample has no theme color",
    s.output.indexOf("theme-color") === -1, "theme color present");
  check("the minimal sample title is Hello",
    s.output.indexOf("<title>Hello</title>") > -1, s.output.slice(0, 200));

  /* ------------------------------------------------------------- escaping */

  await page.locator("#meta-title").fill('<script>alert("x")</script>');
  await page.locator("#meta-description").fill('A "quoted" & <b>bold</b> desc');
  await page.waitForTimeout(250);
  s = await read();
  check("a script tag in the title is escaped",
    s.output.indexOf("&lt;script&gt;") > -1, s.output.slice(0, 300));
  check("the title cannot open a real tag", s.output.indexOf("<script>alert") === -1,
    "raw script present");
  check("quotes in description are escaped",
    s.output.indexOf("&quot;quoted&quot;") > -1, s.output.slice(0, 300));
  check("ampersand is escaped once", s.output.indexOf("&amp;") > -1 &&
    s.output.indexOf("&amp;amp;") === -1, "double escape");

  await page.locator("#meta-title").fill("Northwind Studio");
  await page.locator("#meta-description").fill("A small design studio building calm, useful interfaces.");
  await page.waitForTimeout(250);
  s = await read();

  /* --------------------------------------------------------------- copy */

  await page.locator("#meta-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  /* The clipboard stores CRLF; the textarea stores LF. Normalise both sides. */
  check("copy gives the output",
    clip.replace(/\r\n/g, "\n") === s.output, clip.slice(0, 80));

  /* --------------------------------------------------------------- download */

  const download = page.waitForEvent("download");
  await page.locator("#meta-download").click();
  const file = await download;
  check("the download is named meta-tags.html",
    file.suggestedFilename() === "meta-tags.html", file.suggestedFilename());
};
