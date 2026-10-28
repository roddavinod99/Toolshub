/* Spec: markdown-html — both directions, GFM, sanitising and privacy */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      input: document.getElementById("markdown-html-input").value,
      output: document.getElementById("markdown-html-output").value,
      outputAria: (function () {
        var el = document.getElementById("markdown-html-output");
        var by = el.getAttribute("aria-labelledby");
        var node = by && document.getElementById(by);
        return node ? node.textContent.trim() : "";
      })(),
      preview: document.getElementById("markdown-html-preview").innerHTML,
      previewText: document.getElementById("markdown-html-preview").textContent,
      previewNote: document.getElementById("markdown-html-preview-note").textContent.trim(),
      outputLabel: document.getElementById("markdown-html-output-label").textContent.trim(),
      inChars: document.getElementById("markdown-html-in-chars").textContent.trim(),
      outChars: document.getElementById("markdown-html-out-chars").textContent.trim(),
      words: document.getElementById("markdown-html-words").textContent.trim(),
      headings: document.getElementById("markdown-html-headings").textContent.trim(),
      links: document.getElementById("markdown-html-links").textContent.trim(),
      removed: document.getElementById("markdown-html-removed").textContent.trim(),
      error: document.getElementById("markdown-html-error-text").textContent.trim(),
      errorShown: !document.getElementById("markdown-html-error").hidden,
      checkboxes: document.querySelectorAll('#markdown-html-preview input[type="checkbox"]').length,
      checked: document.querySelectorAll('#markdown-html-preview input[type="checkbox"][checked]').length,
      labelled: document.querySelectorAll('#markdown-html-preview input[type="checkbox"][aria-label]').length
    }));

  const setInput = async (text) => {
    await page.locator("#markdown-html-input").fill(text);
    await page.waitForTimeout(350);
  };

  /* ---------- the sample, Markdown to HTML ---------- */
  let s = await read();
  check("the sample is loaded on arrival", /Release notes/.test(s.input), s.input.slice(0, 40));
  check("the heading becomes an h2", /<h2>Release notes<\/h2>/.test(s.preview), s.preview.slice(0, 80));
  check("bold and italic survive", /<strong>small<\/strong>/.test(s.preview) && /<em>real<\/em>/.test(s.preview), s.preview.slice(0, 160));
  check("the GFM table becomes a table", /<table>/.test(s.preview) && /<th>Input<\/th>/.test(s.preview), s.preview.slice(0, 200));
  check("the task list becomes checkboxes", s.checkboxes === 2, String(s.checkboxes));
  check("one task is checked", s.checked === 1, String(s.checked));
  check("every task checkbox is labelled", s.labelled === 2, String(s.labelled));
  check("the code fence keeps its language", /<code class="language-js">/.test(s.preview), s.preview.slice(0, 300));
  check("the blockquote survives", /<blockquote>/.test(s.preview), s.preview.slice(0, 200));
  check("the heading is counted", s.headings === "1", s.headings);
  check("the link is counted", s.links === "1", s.links);
  check("the sample needs no removals", s.removed === "0", s.removed);
  check("the output is labelled HTML", s.outputLabel === "HTML", s.outputLabel);
  check("the output textarea is named by its visible label", s.outputAria === "HTML", s.outputAria);
  check("the preview link opens in a new tab", /target="_blank"/.test(s.preview) && /rel="noopener noreferrer"/.test(s.preview), s.preview.slice(-160));
  check("the copied output link has no target", /<a href="https:\/\/example\.com\/privacy">/.test(s.output) && !/target="_blank"/.test(s.output), s.output.slice(-120));

  /* ---------- GFM on its own ---------- */
  await setInput("| A | B |\n| --- | --- |\n| 1 | 2 |\n\n- [x] done\n- [ ] todo\n");
  s = await read();
  check("a pipe table renders header cells", /<th>A<\/th>/.test(s.preview) && /<td>1<\/td>/.test(s.preview), s.preview.slice(0, 200));
  check("task list state is carried", s.checkboxes === 2 && s.checked === 1, s.checkboxes + "/" + s.checked);

  /* ---------- sanitising raw HTML in Markdown ---------- */
  await setInput(
    '<script>alert(1)</script>\n<p onclick="alert(2)">hello <a href="javascript:alert(3)">x</a></p>\n<img src="https://example.invalid/x.png" onerror="alert(4)" alt="pic">'
  );
  s = await read();
  check("scripts are removed from the preview", !/<script/i.test(s.preview), s.preview.slice(0, 200));
  check("event handlers are removed from the preview", !/onclick|onerror/i.test(s.preview), s.preview.slice(0, 200));
  check("javascript URLs are removed from the preview", !/javascript:/i.test(s.preview), s.preview.slice(0, 200));
  check("linked images are blocked in the preview", !/<img/i.test(s.preview), s.preview.slice(0, 200));
  check("the text beside the script survives", /hello/.test(s.previewText), s.previewText.slice(0, 120));
  check("the removed counter reports the work", Number(s.removed) >= 3, s.removed);
  check("scripts are removed from the output", !/<script/i.test(s.output), s.output.slice(0, 200));
  check("event handlers are removed from the output", !/onclick|onerror/i.test(s.output), s.output.slice(0, 200));
  check("javascript URLs are removed from the output", !/javascript:/i.test(s.output), s.output.slice(0, 200));
  check("the output keeps the linked image URL", /src="https:\/\/example\.invalid\/x\.png"/.test(s.output), s.output.slice(0, 200));

  /* ---------- linked images: blocked by default, opt-in ---------- */
  /* Playwright serves the fixture, so this check never depends on a
     screenshot or another gitignored dev artifact. */
  const remoteImage = "http://127.0.0.1:8817/__qa/linked-image.png";
  const pixel = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
    "base64"
  );
  await page.route(remoteImage, (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: pixel })
  );
  await setInput("![alt](" + remoteImage + ")\n");
  s = await read();
  check("a linked image is blocked by default", !/<img/i.test(s.preview), s.preview);
  check("the preview says images are blocked", /blocked/.test(s.previewNote), s.previewNote);
  check("the blocked image is counted once", s.removed === "1", s.removed);
  check("the output still carries the image URL", s.output.includes('src="' + remoteImage + '"'), s.output);

  await page.locator("#markdown-html-remote-images").check();
  await page.waitForTimeout(350);
  s = await read();
  check("the linked image renders when allowed", s.preview.includes('<img src="' + remoteImage + '" alt="alt">'), s.preview);
  check("the preview says images are on", /linked images on/.test(s.previewNote), s.previewNote);
  check("allowing the image clears the removal", s.removed === "0", s.removed);
  await page.locator("#markdown-html-remote-images").uncheck();
  await page.waitForTimeout(350);
  await page.unroute(remoteImage);

  /* ---------- data URLs never need the opt-in ---------- */
  await setInput("![dot](data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=)\n");
  s = await read();
  check("a data URL image renders by default", /<img src="data:image\/png;base64,/.test(s.preview), s.preview.slice(0, 160));

  /* ---------- unticking sanitise leaves the preview safe ---------- */
  await setInput('<script>alert(1)</script>\n<p>safe text</p>\n');
  await page.locator("#markdown-html-sanitise").uncheck();
  await page.waitForTimeout(350);
  s = await read();
  check("raw output keeps the script when sanitising is off", /<script>/.test(s.output), s.output.slice(0, 120));
  check("the preview stays sanitised", !/<script/i.test(s.preview), s.preview.slice(0, 120));
  const rawNote = await page.locator("#markdown-html-note").innerText();
  check("the note warns about raw output", /raw marked HTML/.test(rawNote), rawNote);
  await page.locator("#markdown-html-sanitise").check();
  await page.waitForTimeout(350);

  /* ---------- HTML to Markdown ---------- */
  await page.locator("#markdown-html-mode-html").click();
  await page.waitForTimeout(400);
  s = await read();
  check("HTML mode loads the HTML sample", /<h2>Release notes<\/h2>/.test(s.input), s.input.slice(0, 60));
  check("the output is labelled Markdown", s.outputLabel === "Markdown", s.outputLabel);
  check("the output name follows the mode", s.outputAria === "Markdown", s.outputAria);
  check("the heading becomes ATX by default", /^## Release notes/m.test(s.output), s.output.slice(0, 80));
  check("strong and em use asterisks", /\*\*small\*\*/.test(s.output) && /\*real\*/.test(s.output), s.output.slice(0, 160));
  check("the bullet list uses dashes", /^-\s+Markdown to HTML$/m.test(s.output), s.output.slice(0, 200));
  check("the fenced code block survives", /```js/.test(s.output), s.output.slice(0, 300));
  check("the link is written inline", /\[Privacy\]\(https:\/\/example\.com\/privacy\)/.test(s.output), s.output.slice(-100));

  /* a table is written back as a GFM pipe table */
  await setInput("<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>");
  s = await read();
  check("an HTML table becomes a pipe table", /\| A \| B \|/.test(s.output) && /\| --- \| --- \|/.test(s.output), s.output);
  check("the table rows survive", /\| 1 \| 2 \|/.test(s.output), s.output);

  /* options: setext headings, asterisk bullets, indented code */
  await setInput("<h1>Title</h1><h2>Sub</h2><ul><li>one</li><li>two</li></ul><pre><code>const answer = 42;</code></pre>");
  await page.selectOption("#markdown-html-heading", "setext");
  await page.selectOption("#markdown-html-bullet", "*");
  await page.selectOption("#markdown-html-fence", "indented");
  await page.waitForTimeout(450);
  s = await read();
  check("setext underlines a level one heading", /Title\n=+/.test(s.output), s.output.slice(0, 80));
  check("setext underlines a level two heading", /Sub\n-+/.test(s.output), s.output.slice(0, 80));
  check("the bullet marker changes", /^\*\s+one$/m.test(s.output), s.output);
  check("code can be indented instead of fenced", /^ {4}const answer = 42;$/m.test(s.output), s.output);

  /* HTML input is sanitised before conversion */
  await setInput('<script>alert(1)</script><p onclick="alert(2)">safe text</p>');
  s = await read();
  check("a script never reaches the Markdown", !/alert\(1\)/.test(s.output) && !/<script/i.test(s.output), s.output);
  check("an event handler never reaches the Markdown", !/onclick/i.test(s.output), s.output);
  check("the safe text still converts", /safe text/.test(s.output), s.output);
  check("the HTML preview is sanitised", !/<script/i.test(s.preview), s.preview.slice(0, 120));

  /* ---------- copy and download ---------- */
  await page.locator("#markdown-html-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the Markdown output", clip.replace(/\r\n/g, "\n") === s.output, clip.slice(0, 80));

  const downloadPromise = page.waitForEvent("download");
  await page.locator("#markdown-html-download").click();
  const download = await downloadPromise;
  check("HTML to Markdown downloads a .md file", download.suggestedFilename() === "document.md", download.suggestedFilename());

  /* ---------- clear ---------- */
  await page.locator("#markdown-html-clear").click();
  await page.waitForTimeout(350);
  s = await read();
  check("clear empties the input", s.input === "", JSON.stringify(s.input));
  check("clear empties the output", s.output === "", JSON.stringify(s.output));
  check("clear empties the preview", s.preview === "", s.preview.slice(0, 80));
  check("clear resets the counters", s.inChars === "0" && s.outChars === "0", s.inChars + "/" + s.outChars);
};
