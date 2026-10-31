/* Spec: uuid — UUID and ULID generator */
module.exports = async function (page, check) {
  const ids = () =>
    page.evaluate(() => {
      const t = document.getElementById("uid-out").textContent.trim();
      return t === "—" ? [] : t.split("\n").map((s) => s.trim()).filter(Boolean);
    });

  const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

  /* default is uuid v4 */
  let list = await ids();
  check("five ids by default", list.length === 5, String(list.length));
  check(
    "every id is a uuid v4",
    list.length === 5 && list.every((s) => V4.test(s)),
    list.join(" ")
  );
  check(
    "the ids are all different",
    new Set(list).size === list.length,
    list.join(" ")
  );

  /* the byte panel shows the 16 raw bytes */
  const bytes = await page.evaluate(() => ({
    hex: document.getElementById("uid-bytes-hex").textContent.trim(),
    chips: document.querySelectorAll("#uid-byte-chips .chip").length,
    bits: document.getElementById("uid-stat-bits").textContent.trim()
  }));
  check("16 raw bytes shown", bytes.chips === 16, String(bytes.chips));
  check("32 hex characters of bytes", /^[0-9a-f]{32}$/.test(bytes.hex), bytes.hex);
  check("122 random bits reported", bytes.bits === "122", bytes.bits);

  /* ulid */
  await page.locator("#uid-type-ulid").click();
  await page.waitForTimeout(300);
  list = await ids();
  const CROCK = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  check(
    "ulids are 26 characters",
    list.length === 5 && list.every((s) => s.length === 26),
    list.join(" ")
  );
  check(
    "ulids use crockford base32",
    list.length === 5 &&
      list.every((s) => /^[0-9ABCDEFGHJKMNPQRSTVWXYZ]{26}$/.test(s)),
    list.join(" ")
  );
  let ascending = true;
  for (let i = 1; i < list.length; i++) if (!(list[i - 1] < list[i])) ascending = false;
  check("ulids increase in order", ascending, list.join(" "));

  const stamp = await page.evaluate((alpha) => {
    const id = document.getElementById("uid-out").textContent.trim().split("\n")[0];
    let v = 0;
    for (let i = 0; i < 10; i++) v = v * 32 + alpha.indexOf(id.charAt(i));
    return v;
  }, CROCK);
  check(
    "the ulid timestamp is now",
    Math.abs(stamp - Date.now()) < 120000,
    String(stamp)
  );

  const ulidBytes = await page.evaluate(
    () => document.querySelectorAll("#uid-byte-chips .chip").length
  );
  check("ulid keeps 10 random bytes", ulidBytes === 10, String(ulidBytes));

  /* a namespace prefix */
  await page.locator("#uid-prefix").fill("usr_");
  await page.waitForTimeout(500);
  list = await ids();
  check(
    "the prefix is applied",
    list.length === 5 && list.every((s) => s.indexOf("usr_") === 0),
    list.join(" ")
  );
  await page.locator("#uid-prefix").fill("");
  await page.waitForTimeout(500);

  /* nanoid */
  await page.locator("#uid-type-nanoid").click();
  await page.waitForTimeout(300);
  list = await ids();
  check(
    "nanoids are 21 characters",
    list.length === 5 && list.every((s) => s.length === 21),
    list.join(" ")
  );
  check(
    "nanoids use the url safe alphabet",
    list.length === 5 &&
      list.every((s) => /^[A-Za-z0-9_-]{21}$/.test(s)),
    list.join(" ")
  );

  /* uuid v7 carries a timestamp */
  await page.locator("#uid-type-uuid7").click();
  await page.waitForTimeout(300);
  list = await ids();
  check(
    "uuid v7 has the right version nibble",
    list.length === 5 &&
      list.every((s) => /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s)),
    list.join(" ")
  );
  const v7 = await page.evaluate(() => {
    const id = document.getElementById("uid-out").textContent.trim().split("\n")[0];
    return parseInt(id.replace(/-/g, "").slice(0, 12), 16);
  });
  check(
    "the uuid v7 timestamp is now",
    Math.abs(v7 - Date.now()) < 120000,
    String(v7)
  );

  /* bulk count */
  await page.locator("#uid-type-uuid4").click();
  await page.waitForTimeout(200);
  await page.locator("#uid-count").fill("12");
  await page.locator("#uid-count").dispatchEvent("input");
  await page.waitForTimeout(200);
  await page.locator("#uid-generate").click();
  await page.waitForTimeout(300);
  list = await ids();
  check("the count slider controls the batch", list.length === 12, String(list.length));

  /* copy all */
  await page.locator("#uid-copy").click();
  await page.waitForTimeout(350);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check(
    "copies every id",
    clip.split("\n").filter(Boolean).length === 12,
    String(clip.split("\n").filter(Boolean).length)
  );
};
