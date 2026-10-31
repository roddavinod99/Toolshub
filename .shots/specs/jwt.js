/* Spec: jwt — JWT decoder */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      alg: document.getElementById("jwt-alg").textContent.trim(),
      typ: document.getElementById("jwt-typ").textContent.trim(),
      remain: document.getElementById("jwt-remain").textContent.trim(),
      segments: document.getElementById("jwt-segments").textContent.trim(),
      h64: document.getElementById("jwt-h64").textContent.trim(),
      hjson: document.getElementById("jwt-hjson").textContent.trim(),
      p64: document.getElementById("jwt-p64").textContent.trim(),
      pjson: document.getElementById("jwt-pjson").textContent.trim(),
      sig: document.getElementById("jwt-sig").textContent.trim(),
      verify: document.getElementById("jwt-verify").textContent.trim(),
      warnings: document.getElementById("jwt-warnings").textContent.trim(),
      rows: document.querySelectorAll("#jwt-claims tr").length
    }));

  /* a signed sample, signed with the secret that is typed in */
  await page.locator("#jwt-secret").fill("s3cr3t");
  await page.waitForTimeout(200);
  await page.locator("#jwt-make").click();
  await page.waitForTimeout(300);
  let s = await read();
  check("the algorithm is HS256", s.alg === "HS256", s.alg);
  check("the type is JWT", s.typ === "JWT", s.typ);
  check("three segments", s.segments === "3", s.segments);
  check("the header is pretty printed", /"alg": "HS256"/.test(s.hjson), s.hjson);
  check("the payload is pretty printed", /\n/.test(s.pjson), s.pjson.slice(0, 60));
  check("seven registered claims listed", s.rows === 7, String(s.rows));
  check(
    "the issuer is shown",
    /issuer\.example/.test(s.pjson),
    s.pjson.slice(0, 80)
  );
  check("the signature matches", /Signature matches/i.test(s.verify), s.verify.slice(0, 80));
  check("the time left is an hour", s.remain === "1 hour", s.remain);

  /* the expiry is shown as a date */
  const expCell = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("#jwt-claims tr"));
    const row = rows.find((r) => r.textContent.indexOf("expires") >= 0);
    return row ? row.children[1].textContent.trim() : "";
  });
  check(
    "the expiry is a readable date",
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(expCell),
    expCell
  );

  /* the header segment really is the header */
  const roundTrip = await page.evaluate(() => {
    const h64 = document.getElementById("jwt-h64").textContent.trim();
    const hjson = document.getElementById("jwt-hjson").textContent.trim();
    const bin = atob(h64.replace(/-/g, "+").replace(/_/g, "/"));
    let s = "";
    for (let i = 0; i < bin.length; i++) s += String.fromCharCode(bin.charCodeAt(i));
    return JSON.stringify(JSON.parse(s)) === JSON.stringify(JSON.parse(hjson));
  });
  check("the header segment decodes to the header", roundTrip, String(roundTrip));

  /* the wrong secret must not verify */
  await page.locator("#jwt-secret").fill("not-the-secret");
  await page.waitForTimeout(350);
  s = await read();
  check(
    "the wrong secret does not verify",
    /does not match/i.test(s.verify),
    s.verify.slice(0, 80)
  );
  check(
    "the recomputed hmac is shown",
    /^[0-9a-f]{64}$/.test(
      await page.evaluate(() => document.getElementById("jwt-calc").textContent.trim())
    ),
    await page.evaluate(() => document.getElementById("jwt-calc").textContent.trim())
  );

  /* alg none is called out */
  await page.locator("#jwt-secret").fill("");
  await page.waitForTimeout(200);
  await page.locator('#jwt-samples button[data-sample="none"]').click();
  await page.waitForTimeout(300);
  s = await read();
  check("alg none is detected", s.alg === "none", s.alg);
  check("alg none is warned about", /alg is none/i.test(s.warnings), s.warnings.slice(0, 90));
  check("there is no signature to check", /no signature/i.test(s.verify), s.verify.slice(0, 90));

  /* a token that is not a token */
  await page.locator('#jwt-samples button[data-sample="bad"]').click();
  await page.waitForTimeout(300);
  s = await read();
  check("a broken token is reported", /header\.payload\.signature/i.test(s.verify), s.verify.slice(0, 90));

  /* an expired token */
  const expired =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9." +
    "eyJpc3MiOiJodHRwczovL2lzc3Vlci5leGFtcGxlIiwic3ViIjoidXNlci00MiIsImF1ZCI6InRvb2xiZW5jaCIsImlhdCI6MTU5MjMyMjAwLCJleHAiOjE1OTIzMjI1MCwianRpIjoiYjZmMWMwZGUtMTIzNC00YTJiLTljM2QtMDAwMDAwMDAwMDAxIn0." +
    "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
  await page.locator("#jwt-in").fill(expired);
  await page.waitForTimeout(300);
  s = await read();
  check("an expired token says so", s.remain === "expired", s.remain);
  check("the expiry is warned about", /Expired/i.test(s.warnings), s.warnings.slice(0, 90));

  /* copy the header segment */
  await page.locator("#jwt-make").click();
  await page.waitForTimeout(300);
  await page.locator("#jwt-copy-h").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check(
    "copies the header segment",
    /^ey[A-Za-z0-9_-]+$/.test(clip),
    clip
  );
};
