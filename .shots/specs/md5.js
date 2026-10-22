/* Spec: md5 — MD5 hasher */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      hex: document.getElementById("md5-hex").textContent.trim(),
      b64: document.getElementById("md5-b64").textContent.trim(),
      bytes: document.getElementById("md5-bytes").textContent.trim(),
      bits: document.getElementById("md5-bits").textContent.trim(),
      inputBytes: document.getElementById("md5-input-bytes").textContent.trim(),
      chars: document.getElementById("md5-chars").textContent.trim(),
      state: document.getElementById("md5-state").textContent.trim()
    }));

  /* RFC 1321 test vector */
  await page.locator("#md5-in").fill("abc");
  await page.waitForTimeout(250);
  let s = await read();
  check("md5 of abc", s.hex === "900150983cd24fb0d6963f7d28e17f72", s.hex);
  check("md5 of abc in base64", s.b64 === "kAFQmDzST7DWlj99KOF/cg==", s.b64);
  check("digest is 16 bytes", s.bytes === "16", s.bytes);
  check("digest is 128 bits", s.bits === "128", s.bits);
  check("input byte count", s.inputBytes === "3", s.inputBytes);
  check("source reported", s.state === "from text", s.state);

  /* the empty string has a well known digest */
  await page.locator("#md5-in").fill("");
  await page.waitForTimeout(250);
  s = await read();
  check(
    "md5 of the empty string",
    s.hex === "d41d8cd98f00b204e9800998ecf8427e",
    s.hex
  );

  await page.locator("#md5-in").fill("The quick brown fox jumps over the lazy dog");
  await page.waitForTimeout(250);
  s = await read();
  check(
    "md5 of the pangram",
    s.hex === "9e107d9d372bb6826bd81d3542a419d6",
    s.hex
  );
  check("character count", s.chars === "43", s.chars);

  /* text is encoded as utf-8, so one character can be two bytes */
  await page.locator("#md5-in").fill("é");
  await page.waitForTimeout(250);
  s = await read();
  check("utf-8 byte count", s.inputBytes === "2", s.inputBytes);
  check("md5 of e-acute", s.hex === "66ddcd97cfdeabb2f6fb8a999b4bc76f", s.hex);

  /* the warning has to be there, it is the point of the tool */
  const warn = await page.locator("#md5-warning").innerText();
  check("warns md5 is broken", /broken for security use/i.test(warn), warn.slice(0, 80));
  check("warning names sha-256", /sha-256/i.test(warn), warn.slice(0, 80));

  /* copy the hex out */
  await page.locator("#md5-in").fill("abc");
  await page.waitForTimeout(250);
  await page.locator("#md5-copy-hex").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copies the hex digest", clip === "900150983cd24fb0d6963f7d28e17f72", clip);

  await page.locator("#md5-copy-b64").click();
  await page.waitForTimeout(300);
  const clip2 = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copies the base64 digest", clip2 === "kAFQmDzST7DWlj99KOF/cg==", clip2);

  /* a dropped file is hashed byte for byte */
  await page.locator("#md5-file").setInputFiles({
    name: "abc.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("abc")
  });
  await page.waitForTimeout(500);
  const file = await page.evaluate(() => ({
    name: document.getElementById("md5-filename").textContent.trim(),
    size: document.getElementById("md5-filesize").textContent.trim(),
    hex: document.getElementById("md5-hex").textContent.trim(),
    state: document.getElementById("md5-state").textContent.trim()
  }));
  check("file name shown", file.name === "abc.txt", file.name);
  check("file size shown", file.size === "3 B", file.size);
  check("file hashed as bytes", file.hex === "900150983cd24fb0d6963f7d28e17f72", file.hex);
  check("source is the file", file.state === "from file", file.state);

  /* typing again drops the file */
  await page.locator("#md5-in").fill("hello");
  await page.waitForTimeout(300);
  const dropped = await page.evaluate(
    () => document.getElementById("md5-fileinfo").style.display
  );
  check("typing clears the file", dropped === "none", dropped);
};
