/* Spec: sha256 — SHA-2 / SHA-3 hasher */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      hex: document.getElementById("sha-hex").textContent.trim(),
      b64: document.getElementById("sha-b64").textContent.trim(),
      bytes: document.getElementById("sha-bytes").textContent.trim(),
      bits: document.getElementById("sha-bits").textContent.trim(),
      inputBytes: document.getElementById("sha-input-bytes").textContent.trim(),
      advice: document.getElementById("sha-advice").textContent.trim(),
      algo: document.getElementById("sha-algo").value
    }));

  await page.locator("#sha-in").fill("abc");
  await page.waitForTimeout(250);
  let s = await read();
  check(
    "sha-256 of abc",
    s.hex === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    s.hex
  );
  check(
    "sha-256 of abc in base64",
    s.b64 === "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=",
    s.b64
  );
  check("digest is 32 bytes", s.bytes === "32", s.bytes);
  check("digest is 256 bits", s.bits === "256", s.bits);
  check("sha-256 is the default", s.algo === "sha256", s.algo);

  /* empty input */
  await page.locator("#sha-in").fill("");
  await page.waitForTimeout(250);
  s = await read();
  check(
    "sha-256 of the empty string",
    s.hex === "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    s.hex
  );

  /* switch to sha-512 */
  await page.locator("#sha-in").fill("abc");
  await page.locator("#sha-algo").selectOption("sha512");
  await page.waitForTimeout(250);
  s = await read();
  check(
    "sha-512 of abc",
    s.hex ===
      "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
    s.hex
  );
  check("sha-512 digest is 64 bytes", s.bytes === "64", s.bytes);
  check("sha-512 digest is 512 bits", s.bits === "512", s.bits);

  /* sha3 is a different function, not a different spelling */
  await page.locator("#sha-algo").selectOption("sha3-256");
  await page.waitForTimeout(250);
  s = await read();
  check(
    "sha3-256 of abc",
    s.hex ===
      "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532",
    s.hex
  );
  check("sha3-256 is 32 bytes", s.bytes === "32", s.bytes);

  await page.locator("#sha-algo").selectOption("sha384");
  await page.waitForTimeout(250);
  s = await read();
  check(
    "sha-384 of abc",
    s.hex ===
      "cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7",
    s.hex
  );
  check("sha-384 is 48 bytes", s.bytes === "48", s.bytes);

  await page.locator("#sha-algo").selectOption("sha3-512");
  await page.waitForTimeout(250);
  s = await read();
  check(
    "sha3-512 of abc",
    s.hex ===
      "b751850b1a57168a5693cd924b6b096e08f621827444f70d884f5d0240d2712e10e116e9192af3c91a7ec57647e3934057340b4cf408d5a56592f8274eec53f0",
    s.hex
  );

  /* the advice line follows the algorithm */
  await page.locator("#sha-algo").selectOption("sha256");
  await page.waitForTimeout(250);
  s = await read();
  check("advice names the default", /default/i.test(s.advice), s.advice);
  await page.locator("#sha-algo").selectOption("sha1");
  await page.waitForTimeout(250);
  s = await read();
  check("advice warns about sha-1", /collision/i.test(s.advice), s.advice);

  /* a file hashes byte for byte */
  await page.locator("#sha-algo").selectOption("sha256");
  await page.locator("#sha-file").setInputFiles({
    name: "abc.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("abc")
  });
  await page.waitForTimeout(500);
  const file = await page.evaluate(() => ({
    name: document.getElementById("sha-filename").textContent.trim(),
    size: document.getElementById("sha-filesize").textContent.trim(),
    hex: document.getElementById("sha-hex").textContent.trim()
  }));
  check("file name shown", file.name === "abc.bin", file.name);
  check("file size shown", file.size === "3 B", file.size);
  check(
    "file digest matches the text digest",
    file.hex === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    file.hex
  );

  /* copy */
  await page.locator("#sha-copy-hex").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check(
    "copies the digest",
    clip === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    clip
  );
};
