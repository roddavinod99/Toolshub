/* Spec: totp — TOTP code generator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      code: document.getElementById("totp-code").textContent.trim(),
      counter: document.getElementById("totp-counter").textContent.trim(),
      prev: document.getElementById("totp-prev").textContent.trim(),
      next: document.getElementById("totp-next").textContent.trim(),
      remaining: document.getElementById("totp-remaining").textContent.trim(),
      uri: document.getElementById("totp-uri").textContent.trim(),
      b32: document.getElementById("totp-b32-out").textContent.trim(),
      bytes: document.getElementById("totp-bytes").textContent.trim(),
      error: document.getElementById("totp-error").textContent.trim()
    }));

  /* the base32 encoder */
  const encoded = await page.locator("#totp-b32-out").innerText();
  check(
    "base32 of 12345678901234567890",
    encoded.trim() === "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",
    encoded
  );

  /* RFC 6238 test vectors. Each algorithm has its own key. */
  const SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  const SECRET256 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA";
  const SECRET512 =
    "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNA";

  await page.locator("#totp-secret").fill(SECRET);
  await page.waitForTimeout(200);

  await page.locator("#totp-at").fill("59");
  await page.locator("#totp-algo").selectOption("sha1");
  await page.locator("#totp-digits").selectOption("8");
  await page.waitForTimeout(350);
  let s = await read();
  check("sha1, 8 digits, T=59", s.code === "94287082", s.code);
  check("the counter at T=59 is 1", s.counter === "1", s.counter);
  check("the secret is 20 bytes", s.bytes === "20", s.bytes);

  await page.locator("#totp-digits").selectOption("6");
  await page.waitForTimeout(300);
  s = await read();
  check("sha1, 6 digits, T=59", s.code === "287082", s.code);

  await page.locator("#totp-secret").fill(SECRET256);
  await page.locator("#totp-digits").selectOption("8");
  await page.locator("#totp-algo").selectOption("sha256");
  await page.waitForTimeout(350);
  s = await read();
  check("sha256, 8 digits, T=59", s.code === "46119246", s.code);
  check("the sha256 key is 32 bytes", s.bytes === "32", s.bytes);

  await page.locator("#totp-secret").fill(SECRET512);
  await page.locator("#totp-algo").selectOption("sha512");
  await page.waitForTimeout(350);
  s = await read();
  check("sha512, 8 digits, T=59", s.code === "90693936", s.code);
  check("the sha512 key is 64 bytes", s.bytes === "64", s.bytes);

  await page.locator("#totp-secret").fill(SECRET);
  await page.locator("#totp-algo").selectOption("sha1");
  await page.locator("#totp-at").fill("1111111109");
  await page.waitForTimeout(300);
  s = await read();
  check("sha1, 8 digits, T=1111111109", s.code === "07081804", s.code);

  await page.locator("#totp-at").fill("20000000000");
  await page.waitForTimeout(300);
  s = await read();
  check("sha1, 8 digits, T=20000000000", s.code === "65353130", s.code);
  check("the counter is large", parseInt(s.counter, 10) === 666666666, s.counter);

  /* the neighbouring windows */
  await page.locator("#totp-at").fill("59");
  await page.waitForTimeout(300);
  s = await read();
  check("the previous window is shown", /^[0-9]{8}$/.test(s.prev), s.prev);
  check("the next window is shown", /^[0-9]{8}$/.test(s.next), s.next);
  check("the windows differ", s.prev !== s.code && s.next !== s.code, s.prev + " " + s.code + " " + s.next);

  /* the otpauth uri */
  check(
    "the otpauth uri carries the secret",
    s.uri.indexOf("secret=" + SECRET) >= 0,
    s.uri
  );
  check("the otpauth uri names the algorithm", /algorithm=SHA1/.test(s.uri), s.uri);
  check("the otpauth uri carries the digits", /digits=8/.test(s.uri), s.uri);
  check("the otpauth uri carries the period", /period=30/.test(s.uri), s.uri);

  /* a base32 secret that is not base32 */
  await page.locator("#totp-secret").fill("NOT!BASE32");
  await page.waitForTimeout(300);
  s = await read();
  check("a bad secret is refused", /not a base32 secret/i.test(s.error), s.error.slice(0, 80));
  check("no code is produced", s.code === "—", s.code);

  /* lower case is accepted */
  await page.locator("#totp-secret").fill(SECRET.toLowerCase());
  await page.locator("#totp-digits").selectOption("8");
  await page.waitForTimeout(300);
  s = await read();
  check("a lower case secret works", s.code === "94287082", s.code);

  /* the live code ticks */
  await page.locator("#totp-secret").fill(SECRET);
  await page.locator("#totp-digits").selectOption("6");
  await page.locator("#totp-at").fill("");
  await page.waitForTimeout(400);
  const live1 = await read();
  check("the live code is six digits", /^[0-9]{6}$/.test(live1.code), live1.code);
  check(
    "the seconds left are counted",
    /^[0-9]{1,2} s$/.test(live1.remaining),
    live1.remaining
  );
  await page.waitForTimeout(1200);
  const live2 = await read();
  check(
    "the countdown moves",
    live2.remaining !== live1.remaining || live2.code !== live1.code,
    live1.remaining + " -> " + live2.remaining
  );

  /* a new random secret */
  await page.locator("#totp-new").click();
  await page.waitForTimeout(300);
  const fresh = await page.locator("#totp-secret").inputValue();
  check("a new secret is 32 characters", fresh.length === 32, fresh);
  check(
    "the new secret is base32",
    /^[A-Z2-7]{32}$/.test(fresh),
    fresh
  );
};
