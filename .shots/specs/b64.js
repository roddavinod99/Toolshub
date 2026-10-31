/* Spec: b64 — base64 encode and decode */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      out: document.getElementById("b64-out").textContent.trim(),
      other: document.getElementById("b64-other").textContent.trim(),
      title: document.getElementById("b64-title").textContent.trim(),
      sizeIn: document.getElementById("b64-size-in").textContent.trim(),
      sizeOut: document.getElementById("b64-size-out").textContent.trim(),
      growth: document.getElementById("b64-growth").textContent.trim(),
      query: document.getElementById("b64-query").textContent.trim(),
      queryForm: document.getElementById("b64-query-form").textContent.trim(),
      error: document.getElementById("b64-error").textContent.trim(),
      padDisabled: document.getElementById("b64-pad").disabled
    }));

  /* encode */
  await page.locator("#b64-in").fill("hello world");
  await page.waitForTimeout(250);
  let s = await read();
  check("encodes hello world", s.out === "aGVsbG8gd29ybGQ=", s.out);
  check("output is 16 bytes", s.sizeOut === "16", s.sizeOut);
  check("input is 11 bytes", s.sizeIn === "11", s.sizeIn);
  check("round trip shows the input", s.other === "hello world", s.other);
  check("panel title says encoded", s.title === "Encoded", s.title);

  /* decode */
  await page.locator("#b64-dir-decode").click();
  await page.locator("#b64-in").fill("aGVsbG8gd29ybGQ=");
  await page.waitForTimeout(250);
  s = await read();
  check("decodes hello world", s.out === "hello world", s.out);
  check("panel title says decoded", s.title === "Decoded", s.title);
  check("re-encodes the other side", s.other === "aGVsbG8gd29ybGQ=", s.other);

  /* unpadded input is still accepted */
  await page.locator("#b64-in").fill("aGVsbG8");
  await page.waitForTimeout(250);
  s = await read();
  check("accepts unpadded base64", s.out === "hello", s.out);

  /* the url-safe alphabet swaps + and / */
  await page.locator("#b64-dir-encode").click();
  await page.locator("#b64-alpha-url").click();
  await page.locator("#b64-in").fill("a¾a");
  await page.waitForTimeout(250);
  s = await read();
  check("url-safe swaps + for -", s.out === "YcK-YQ==", s.out);
  check("padding is on by default", s.padDisabled === false, String(s.padDisabled));

  await page.locator("#b64-pad").uncheck();
  await page.waitForTimeout(250);
  s = await read();
  check("padding can be dropped", s.out === "YcK-YQ", s.out);

  /* back to the standard alphabet */
  await page.locator("#b64-alpha-std").click();
  await page.waitForTimeout(250);
  s = await read();
  check("standard uses + again", s.out === "YcK+YQ==", s.out);
  check("padding is forced on for standard", s.padDisabled === true, String(s.padDisabled));

  /* invalid base64 is reported, not thrown */
  await page.locator("#b64-dir-decode").click();
  await page.locator("#b64-in").fill("abcde");
  await page.waitForTimeout(250);
  s = await read();
  check("bad length is caught", /group is 4 characters|cannot happen/i.test(s.error), s.error.slice(0, 90));
  check("nothing is decoded", s.out === "—", s.out);

  await page.locator("#b64-in").fill("a!b=");
  await page.waitForTimeout(250);
  s = await read();
  check("bad character is caught", /unexpected character/i.test(s.error), s.error.slice(0, 90));

  await page.locator("#b64-in").fill("ab=c");
  await page.waitForTimeout(250);
  s = await read();
  check("padding in the middle is caught", /padding/i.test(s.error), s.error.slice(0, 90));

  /* the query parameter panel */
  await page.locator("#b64-dir-encode").click();
  await page.locator("#b64-in").fill("hello world");
  await page.waitForTimeout(250);
  s = await read();
  check("percent encoded for a query string", s.query === "aGVsbG8gd29ybGQ%3D", s.query);
  check("form encoding matches", s.queryForm === "aGVsbG8gd29ybGQ%3D", s.queryForm);

  /* copy */
  await page.locator("#b64-copy-out").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copies the encoded result", clip === "aGVsbG8gd29ybGQ=", clip);
};
