/* Spec: dns — DNS lookup
   No network here. The lookup is opt-in, so the spec checks the disclosure,
   the request that would be sent, the local record builder and the error
   handling instead. */
module.exports = async function (page, check) {
  const read = async (id) => (await page.locator(id).innerText()).trim();
  const text = async (id) =>
    await page.evaluate((s) => document.getElementById(s.replace(/^#/, "")).textContent, id);

  /* ---- disclosure ---- */
  const disclosure = await read("#dns-disclosure");
  check("disclosure names the resolver", /dns\.google/i.test(disclosure), disclosure);
  check("disclosure says one query", /one DNS query/i.test(disclosure), disclosure);
  check("disclosure says nothing else is sent", /nothing else is sent/i.test(disclosure), disclosure);

  const about = await page.locator(".tool-about").innerText();
  check("about says the lookup is opt-in", /opt-in/i.test(about), about.slice(0, 200));
  check("about names google", /dns\.google/i.test(about), about.slice(0, 200));

  /* ---- the request that would be sent ---- */
  await page.locator("#dns-name").fill("example.com");
  await page.locator("#dns-type").selectOption("MX");
  await page.waitForTimeout(250);
  check(
    "request url carries the name and type",
    (await read("#dns-url")) === "https://dns.google/resolve?name=example.com&type=MX",
    await read("#dns-url")
  );
  await page.locator("#dns-type").selectOption("A");
  await page.waitForTimeout(200);
  check(
    "request url follows the type",
    (await read("#dns-url")) === "https://dns.google/resolve?name=example.com&type=A",
    await read("#dns-url")
  );
  check("name is lower cased and trimmed", (await read("#dns-name-state")) === "example.com", await read("#dns-name-state"));

  /* ---- the type list ---- */
  const options = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#dns-type option")).map((o) => o.value)
  );
  const wanted = ["A", "AAAA", "MX", "TXT", "NS", "CNAME", "SOA", "CAA"];
  check("all eight record types are offered", wanted.every((w) => options.indexOf(w) > -1), options.join(","));

  /* ---- local record builder ---- */
  const zoneBefore = await text("#dns-zone-file");
  check("builder starts empty", /no records yet/i.test(zoneBefore), zoneBefore);

  await page.locator("#dns-b-add").click();
  await page.waitForTimeout(200);
  const aLine = await text("#dns-zone-file");
  check("builder writes an A record",
    aLine === "www.example.com.\t3600\tIN\tA\t203.0.113.10", JSON.stringify(aLine));
  check("record count updates", /1 record\b/.test(await read("#dns-builder-count")), await read("#dns-builder-count"));

  await page.locator("#dns-b-type").selectOption("TXT");
  await page.waitForTimeout(150);
  await page.locator("#dns-b-add").click();
  await page.waitForTimeout(200);
  const txtLine = await text("#dns-zone-file");
  check("builder quotes a TXT record", /IN\tTXT\t"v=spf1 -all"/.test(txtLine), JSON.stringify(txtLine));

  await page.locator("#dns-b-type").selectOption("MX");
  await page.waitForTimeout(150);
  await page.locator("#dns-b-add").click();
  await page.waitForTimeout(200);
  const mxLine = await text("#dns-zone-file");
  check("builder writes an MX record", /IN\tMX\t10 mail\.example\.com\./.test(mxLine), JSON.stringify(mxLine));

  await page.locator("#dns-b-type").selectOption("CNAME");
  await page.waitForTimeout(150);
  await page.locator("#dns-b-value").fill("cdn.example.net");
  await page.locator("#dns-b-add").click();
  await page.waitForTimeout(200);
  const cnameLine = await text("#dns-zone-file");
  check("builder writes a CNAME record", /IN\tCNAME\tcdn\.example\.net\./.test(cnameLine), JSON.stringify(cnameLine));

  await page.locator("#dns-b-name").fill("@");
  await page.locator("#dns-b-type").selectOption("A");
  await page.waitForTimeout(150);
  await page.locator("#dns-b-value").fill("198.51.100.7");
  await page.locator("#dns-b-add").click();
  await page.waitForTimeout(200);
  const apexLine = await text("#dns-zone-file");
  check("apex record uses the zone name", /example\.com\.\t3600\tIN\tA\t198\.51\.100\.7/.test(apexLine), JSON.stringify(apexLine));

  await page.locator("#dns-b-clear").click();
  await page.waitForTimeout(200);
  check("clear empties the zone file", /no records yet/i.test(await text("#dns-zone-file")));
  check("count back to zero", /0 records/.test(await read("#dns-builder-count")), await read("#dns-builder-count"));

  /* ---- error handling, no query sent ---- */
  await page.locator("#dns-name").fill("");
  await page.waitForTimeout(200);
  await page.locator("#dns-lookup").click();
  await page.waitForTimeout(250);
  check("empty name is refused", /Type a name/i.test(await read("#dns-result")), await read("#dns-result"));

  await page.locator("#dns-name").fill("-bad-.example.com");
  await page.waitForTimeout(200);
  await page.locator("#dns-lookup").click();
  await page.waitForTimeout(250);
  check("bad label is refused", /not a usable domain name/i.test(await read("#dns-result")), await read("#dns-result"));

  await page.locator("#dns-name").fill("has space.com");
  await page.waitForTimeout(200);
  await page.locator("#dns-lookup").click();
  await page.waitForTimeout(250);
  check("name with a space is refused", /not a usable domain name/i.test(await read("#dns-result")), await read("#dns-result"));
};
