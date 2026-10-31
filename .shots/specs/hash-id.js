/* Spec: hash-id — hash identifier */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      matches: Array.from(document.querySelectorAll("#hi-matches .chip")).map((c) =>
        c.textContent.trim()
      ),
      shape: Array.from(document.querySelectorAll("#hi-shape .chip")).map((c) =>
        c.textContent.trim()
      ),
      state: document.getElementById("hi-state").textContent.trim(),
      rows: document.querySelectorAll("#hi-table tr").length,
      error: document.getElementById("hi-error").textContent.trim()
    }));

  const set = async (digest, input) => {
    await page.locator("#hi-digest").fill(digest);
    await page.locator("#hi-input").fill(input);
    await page.waitForTimeout(300);
  };

  /* md5 of abc */
  await set("900150983cd24fb0d6963f7d28e17f72", "abc");
  let s = await read();
  check("md5 of abc is identified", s.matches.indexOf("MD5") >= 0, s.matches.join(","));
  check("the verdict is identified", s.state === "identified", s.state);
  check("one candidate matched", (await page.locator("#hi-stat-matches").innerText()) === "1",
    await page.locator("#hi-stat-matches").innerText());
  check("fourteen candidates recomputed", s.rows === 14, String(s.rows));

  /* sha-256 of abc */
  await set("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "abc");
  s = await read();
  check("sha-256 of abc is identified", s.matches.indexOf("SHA-256") >= 0, s.matches.join(","));

  /* sha-1 of abc */
  await set("a9993e364706816aba3e25717850c26c9cd0d89d", "abc");
  s = await read();
  check("sha-1 of abc is identified", s.matches.indexOf("SHA-1") >= 0, s.matches.join(","));

  /* crc-32 of abc */
  await set("352441c2", "abc");
  s = await read();
  check("crc-32 of abc is identified", s.matches.indexOf("CRC-32") >= 0, s.matches.join(","));

  /* adler-32 of abc */
  await set("024d0127", "abc");
  s = await read();
  check("adler-32 of abc is identified", s.matches.indexOf("Adler-32") >= 0, s.matches.join(","));

  /* fnv-1a 32 of abc */
  await set("1a47e90b", "abc");
  s = await read();
  check("fnv-1a 32 of abc is identified", s.matches.indexOf("FNV-1a 32-bit") >= 0, s.matches.join(","));

  /* fnv-1a 64 of abc */
  await set("e71fa2190541574b", "abc");
  s = await read();
  check("fnv-1a 64 of abc is identified", s.matches.indexOf("FNV-1a 64-bit") >= 0, s.matches.join(","));

  /* sha3-256 of abc */
  await set("3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532", "abc");
  s = await read();
  check("sha3-256 of abc is identified", s.matches.indexOf("SHA3-256") >= 0, s.matches.join(","));

  /* a digest that nothing reproduces */
  await set("0123456789abcdef0123456789abcdef", "abc");
  s = await read();
  check("an unknown digest is reported", s.state === "no match", s.state);
  check(
    "no candidate is claimed",
    (await page.locator("#hi-stat-matches").innerText()) === "0",
    await page.locator("#hi-stat-matches").innerText()
  );

  /* length only */
  await page.locator("#hi-input").fill("");
  await page.waitForTimeout(300);
  s = await read();
  check("the shape list appears", s.shape.length > 0, s.shape.join(","));
  check("md5 is a 16 byte candidate", s.shape.indexOf("MD5") >= 0, s.shape.join(","));
  check(
    "the verdict falls back to the length",
    s.state === "by length",
    s.state
  );
  const len = await page.locator("#hi-stat-hex").innerText();
  check("the digest length is counted", len === "32", len);

  /* a 32 byte digest narrows to sha-256 */
  await page.locator("#hi-digest").fill(
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
  );
  await page.waitForTimeout(300);
  s = await read();
  check("sha-256 is a 32 byte candidate", s.shape.indexOf("SHA-256") >= 0, s.shape.join(","));
  check("sha3-256 is a 32 byte candidate", s.shape.indexOf("SHA3-256") >= 0, s.shape.join(","));
  const len64 = await page.locator("#hi-stat-hex").innerText();
  check("the longer digest is counted", len64 === "64", len64);

  /* base64 digest */
  await page.locator("#hi-mode-b64").click();
  await page.locator("#hi-digest").fill("kAFQmDzST7DWlj99KOF/cg==");
  await page.locator("#hi-input").fill("abc");
  await page.waitForTimeout(300);
  s = await read();
  check("a base64 digest is read", s.matches.indexOf("MD5") >= 0, s.matches.join(","));

  /* rubbish is refused */
  await page.locator("#hi-mode-hex").click();
  await page.locator("#hi-digest").fill("zzzz");
  await page.waitForTimeout(300);
  s = await read();
  check("a non hex digest is refused", /not hex/i.test(s.error), s.error.slice(0, 80));
};
