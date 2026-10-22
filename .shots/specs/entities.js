/* Spec: entities — HTML entity encoder */
module.exports = async function (page, check) {
  const enc = () => page.locator("#ent-enc").innerText();
  const dec = () => page.locator("#ent-dec").innerText();

  /* HTML */
  await page.locator("#ent-in").fill("<a href=\"x\">Tom & Jerry's</a>");
  await page.waitForTimeout(220);
  let out = await enc();
  check(
    "html escapes the five characters",
    out === "&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;",
    out
  );

  const sameAsTk = await page.evaluate(() => {
    const src = document.getElementById("ent-in").value;
    return TK.esc(src).replace(/'/g, "&#39;") === document.getElementById("ent-enc").textContent;
  });
  check("html output matches the toolkit escape", sameAsTk, "differs from TK.esc");

  /* XML */
  await page.selectOption("#ent-target", "xml");
  await page.waitForTimeout(200);
  out = await enc();
  check("xml uses &apos;", out.indexOf("&apos;s") > -1, out);

  /* JavaScript */
  await page.selectOption("#ent-target", "js");
  await page.locator("#ent-in").fill('say "hi" \\ now');
  await page.waitForTimeout(220);
  out = await enc();
  check("javascript escapes quotes and backslashes", out === '"say \\"hi\\" \\\\ now"', out);

  /* URL */
  await page.selectOption("#ent-target", "url");
  await page.locator("#ent-in").fill("a b&c=d");
  await page.waitForTimeout(220);
  out = await enc();
  check("url percent encodes reserved characters", out === "a%20b%26c%3Dd", out);

  /* shell */
  await page.selectOption("#ent-target", "shell");
  await page.locator("#ent-in").fill("it's");
  await page.waitForTimeout(220);
  out = await enc();
  check("shell quotes the value and escapes the quote", out === "'it'\\''s'", out);

  await page.locator("#ent-in").fill("rm -rf /");
  await page.waitForTimeout(220);
  out = await enc();
  check("shell wraps everything in single quotes", out === "'rm -rf /'", out);

  /* csv */
  await page.selectOption("#ent-target", "csv");
  await page.locator("#ent-in").fill("a,b");
  await page.waitForTimeout(220);
  out = await enc();
  check("csv quotes a cell with a comma", out === '"a,b"', out);

  await page.locator("#ent-in").fill('say "no"');
  await page.waitForTimeout(220);
  out = await enc();
  check("csv doubles an inner quote", out === '"say ""no"""', out);

  await page.locator("#ent-in").fill("plain");
  await page.waitForTimeout(220);
  out = await enc();
  check("csv leaves a plain cell alone", out === "plain", out);

  /* json */
  await page.selectOption("#ent-target", "json");
  await page.locator("#ent-in").fill('say "hi"');
  await page.waitForTimeout(220);
  out = await enc();
  check("json produces a string literal", out === '"say \\"hi\\""', out);

  /* byte lengths */
  const lens = await page.evaluate(() => ({
    enc: document.getElementById("ent-enc-len").textContent,
    dec: document.getElementById("ent-dec-len").textContent
  }));
  check("encoded length is counted in bytes", /\d+ bytes/.test(lens.enc), lens.enc);
  check("decoded length is counted in bytes", /\d+ bytes/.test(lens.dec), lens.dec);

  /* the table explains what changed */
  await page.selectOption("#ent-target", "html");
  await page.locator("#ent-in").fill("a & b");
  await page.waitForTimeout(220);
  const rows = await page.locator("#ent-table tr").count();
  check("one table row per character", rows === 5, rows);
  const table = await page.locator("#ent-table").innerText();
  check("table names the ampersand reference", table.indexOf("&amp;") > -1, table.slice(0, 200));
  check("table gives the code point", /U\+0026/.test(table), table.slice(0, 200));

  /* decoding */
  await page.locator("#ent-m-dec").click();
  await page.waitForTimeout(200);
  await page.locator("#ent-in").fill("&amp;&lt;&#65;&#x42;&nbsp;&eacute;");
  await page.waitForTimeout(250);
  out = await dec();
  check("decodes named, decimal and hex references", out === "&<AB\u00a0\u00e9", JSON.stringify(out));
  const decRows = await page.locator("#ent-table tr").count();
  check("decode table lists each reference", decRows === 6, decRows);

  /* an unknown entity is left alone */
  await page.locator("#ent-in").fill("&nosuchthing; &amp;");
  await page.waitForTimeout(250);
  out = await dec();
  check("unknown entity is left as it is", out === "&nosuchthing; &", JSON.stringify(out));

  /* copy the encoded text */
  await page.locator("#ent-m-enc").click();
  await page.waitForTimeout(200);
  await page.locator("#ent-in").fill("a & b");
  await page.waitForTimeout(220);
  await page.locator("#ent-copy-enc").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("encoded text reaches the clipboard", clip === "a &amp; b", clip);
};
