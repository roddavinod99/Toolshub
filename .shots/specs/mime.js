/* Spec: mime — extension and media-type lookup from mime-db */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      main: document.getElementById("mime-main-out").textContent.trim(),
      ext: document.getElementById("mime-ext-stat").textContent.trim(),
      comp: document.getElementById("mime-comp-stat").textContent.trim(),
      charset: document.getElementById("mime-charset-stat").textContent.trim(),
      cat: document.getElementById("mime-cat-stat").textContent.trim(),
      rows: document.getElementById("mime-rows").querySelectorAll("tr").length,
      table: document.getElementById("mime-rows").innerText,
      note: document.getElementById("mime-table-note").textContent.trim(),
      detail: document.getElementById("mime-detail").textContent,
      db: document.getElementById("mime-db-note").textContent,
      empty: !document.getElementById("mime-empty").hidden,
      emptyText: document.getElementById("mime-empty-text").textContent.trim(),
      error: document.getElementById("mime-error").hidden
        ? ""
        : document.getElementById("mime-error-text").textContent.trim()
    }));

  let s = await read();
  check("default is application/pdf", s.main === "application/pdf", s.main);
  check("default has one extension", s.ext === "1", s.ext);
  check("default is not compressible", s.comp === "no", s.comp);
  check("default charset is binary", s.charset === "binary", s.charset);
  check("default category is Application", s.cat === "Application", s.cat);
  check("default has one match", s.rows === 1, s.rows);
  check("the database line says 2522 types", /2522 media types/.test(s.db), s.db);
  check("the database line says 1239 extensions", /1239 extensions/.test(s.db), s.db);

  /* a full media type */
  await page.locator("#mime-query").fill("image/png");
  await page.waitForTimeout(260);
  s = await read();
  check("image/png is found directly", s.main === "image/png", s.main);
  check("image/png is not compressible in the database", s.comp === "no", s.comp);
  check("image/png category is Image", s.cat === "Image", s.cat);
  check("image/png has one extension", s.ext === "1", s.ext);

  /* a dot-prefixed extension and a filename */
  await page.locator("#mime-query").fill(".docx");
  await page.waitForTimeout(260);
  s = await read();
  check(".docx finds the Word type", s.main === "application/vnd.openxmlformats-officedocument.wordprocessingml.document", s.main);
  check(".docx is not compressible", s.comp === "no", s.comp);
  await page.locator("#mime-query").fill("report.pdf");
  await page.waitForTimeout(260);
  s = await read();
  check("a filename uses its last extension", s.main === "application/pdf", s.main);

  /* json has two registered extensions */
  await page.locator("#mime-query").fill("json");
  await page.waitForTimeout(260);
  s = await read();
  check("json maps to application/json", s.main === "application/json", s.main);
  check("json lists two extensions", s.ext === "2", s.ext);
  check("json is compressible", s.comp === "yes", s.comp);
  check("json charset is UTF-8", s.charset === "UTF-8", s.charset);

  /* a font type */
  await page.locator("#mime-query").fill("font/woff2");
  await page.waitForTimeout(260);
  s = await read();
  check("font/woff2 is found", s.main === "font/woff2", s.main);
  check("font/woff2 has one extension", s.ext === "1", s.ext);
  check("font/woff2 category is Font", s.cat === "Font", s.cat);

  /* an extension with more than one registered type, and row selection */
  await page.locator("#mime-query").fill("xml");
  await page.waitForTimeout(260);
  s = await read();
  check("xml returns two matching types", s.rows === 2, s.rows);
  check("xml prefers application/xml", s.main === "application/xml", s.main);
  await page.locator('#mime-rows button[data-mime="text/xml"]').click();
  await page.waitForTimeout(260);
  s = await read();
  check("clicking a row selects text/xml", s.main === "text/xml", s.main);
  check("text/xml category is Text", s.cat === "Text", s.cat);
  check("text/xml is compressible", s.comp === "yes", s.comp);

  /* unknown queries are a visible empty state, not an error */
  await page.locator("#mime-query").fill("zzznotatype");
  await page.waitForTimeout(260);
  s = await read();
  check("an unknown query shows the empty callout", s.empty, s.emptyText);
  check("an unknown query clears the main result", s.main === "—", s.main);
  check("an unknown query explains the miss", /No media type matches/.test(s.emptyText), s.emptyText);
  check("an unknown query is not an error", s.error === "", s.error);

  /* browse by category */
  await page.locator("#mime-query").fill("");
  await page.waitForTimeout(220);
  await page.locator("#mime-cat").selectOption("image");
  await page.waitForTimeout(260);
  s = await read();
  check("the image category selects an image type", /^image\//.test(s.main), s.main);
  check("the image category has matches", s.rows > 0, s.rows);
  check("the empty state is hidden after a category browse", !s.empty, s.emptyText);

  /* copy the selected type */
  await page.locator("#mime-query").fill("pdf");
  await page.locator("#mime-cat").selectOption("all");
  await page.waitForTimeout(260);
  await page.locator("#mime-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy includes the type", /^application\/pdf/.test(clip), clip);
  check("copy includes the extension line", /Extensions: \.pdf/.test(clip), clip);
};
