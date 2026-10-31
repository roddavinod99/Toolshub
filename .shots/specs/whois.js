/* Spec: whois — WHOIS lookup
   No network here. The lookup is opt-in, so the spec checks the disclosure,
   the request that would be sent, the local RDAP parser and the error
   handling instead. */
module.exports = async function (page, check) {
  const read = async (id) => (await page.locator(id).innerText()).trim();

  /* ---- disclosure ---- */
  const disclosure = await read("#who-disclosure");
  check("disclosure names rdap.org", /rdap\.org/i.test(disclosure), disclosure);
  check("disclosure says one request", /one request/i.test(disclosure), disclosure);
  check("disclosure says nothing else is sent", /nothing else is sent/i.test(disclosure), disclosure);

  const about = await page.locator(".tool-about").innerText();
  check("about says the lookup is opt-in", /opt-in/i.test(about), about.slice(0, 200));
  check("about explains the 404", /404/i.test(about), about.slice(0, 300));
  check("about says a public rdap service", /public/i.test(about), about.slice(0, 300));

  /* ---- the request that would be sent ---- */
  await page.locator("#who-input").fill("example.com");
  await page.waitForTimeout(250);
  check("domain request url", (await read("#who-url")) === "https://rdap.org/domain/example.com", await read("#who-url"));

  await page.locator("#who-input").fill("8.8.8.8");
  await page.waitForTimeout(250);
  check("ip request url", (await read("#who-url")) === "https://rdap.org/ip/8.8.8.8", await read("#who-url"));

  /* ---- the local rdap parser ---- */
  await page.locator("#who-json-sample").click();
  await page.waitForTimeout(150);
  await page.locator("#who-json-read").click();
  await page.waitForTimeout(250);

  check("status shows it was read locally", /read locally/.test(await read("#who-status")), await read("#who-status"));
  check("domain read from the document", (await read("#who-domain")) === "EXAMPLE.COM", await read("#who-domain"));
  check("registrar read", /RESERVED Internet Assigned Numbers Authority/.test(await read("#who-registrar")), await read("#who-registrar"));
  check("registrar id read", (await read("#who-registrar-id")) === "376", await read("#who-registrar-id"));
  check("registrar email read", (await read("#who-registrar-email")) === "contact@example-registrar.test", await read("#who-registrar-email"));
  check("creation date read", /14 Aug 1995/.test(await read("#who-created")), await read("#who-created"));
  check("expiry date read", /13 Aug 2026/.test(await read("#who-expires")), await read("#who-expires"));
  check("last changed read", /14 Aug 2024/.test(await read("#who-updated")), await read("#who-updated"));
  check("stat created", /14 Aug 1995/.test(await read("#who-s-created")), await read("#who-s-created"));
  check("stat expires", /13 Aug 2026/.test(await read("#who-s-expires")), await read("#who-s-expires"));
  check("stat registrar", /RESERVED/.test(await read("#who-s-registrar")), await read("#who-s-registrar"));

  const chips = await read("#who-status-chips");
  check("status codes listed", /client delete prohibited/.test(chips) && /client transfer prohibited/.test(chips), chips);

  const ns = await page.locator("#who-lists").innerText();
  check("name servers listed", /A\.IANA-SERVERS\.NET/.test(ns) && /B\.IANA-SERVERS\.NET/.test(ns), ns.slice(0, 200));
  check("contacts listed", /registrar/.test(ns) && /technical/.test(ns), ns.slice(0, 300));
  check("redacted contact is marked", /redacted for privacy/i.test(ns), ns.slice(0, 400));

  const raw = await read("#who-raw");
  check("raw json kept", raw.indexOf('"ldhName": "EXAMPLE.COM"') > -1, raw.slice(0, 80));

  /* ---- error handling, no request sent ---- */
  await page.locator("#who-json-in").fill("{not json");
  await page.locator("#who-json-read").click();
  await page.waitForTimeout(250);
  check("bad json is reported", /not valid JSON/i.test(await read("#who-result")), await read("#who-result"));

  await page.locator("#who-json-in").fill("");
  await page.locator("#who-json-read").click();
  await page.waitForTimeout(250);
  check("empty paste is reported", /Paste an RDAP document/i.test(await read("#who-result")), await read("#who-result"));

  await page.locator("#who-input").fill("");
  await page.waitForTimeout(200);
  await page.locator("#who-lookup").click();
  await page.waitForTimeout(250);
  check("empty target is refused", /domain name or an IP address/i.test(await read("#who-result")), await read("#who-result"));

  await page.locator("#who-input").fill("not a domain");
  await page.waitForTimeout(200);
  await page.locator("#who-lookup").click();
  await page.waitForTimeout(250);
  check("bad target is refused", /not a domain name/i.test(await read("#who-result")), await read("#who-result"));

  await page.locator("#who-input").fill("singleword");
  await page.waitForTimeout(200);
  await page.locator("#who-lookup").click();
  await page.waitForTimeout(250);
  check("single label is refused", /not a domain name/i.test(await read("#who-result")), await read("#who-result"));
};
