/* Spec: port-check — Port checker
   No network here. Everything asserted is local: the disclosure, the port
   table, the meaning panel, the blocked port list and the error handling. */
module.exports = async function (page, check) {
  const read = async (id) => (await page.locator(id).innerText()).trim();

  /* ---- disclosure ---- */
  const disclosure = await read("#ptc-disclosure");
  check("disclosure says one request", /one HTTP request/i.test(disclosure), disclosure);
  check("disclosure says nothing else leaves", /nothing else is sent/i.test(disclosure), disclosure);
  check("disclosure names the target host", /host and port you typed/i.test(disclosure), disclosure);

  const about = await page.locator(".tool-about").innerText();
  check("about repeats the disclosure", /one request goes to the target/i.test(about), about.slice(0, 120));
  check("about explains the blocked ports", /fixed list of ports|blocked/i.test(about), about.slice(0, 200));

  /* ---- reference table ---- */
  const rows = await page.locator("#ptc-ports tr").count();
  check("port table has entries", rows >= 50, rows);
  const table = await page.locator("#ptc-ports").innerText();
  const wanted = ["20", "21", "22", "23", "25", "53", "80", "110", "143", "443", "445", "993", "995", "3306", "3389", "5432", "6379", "8080", "8443"];
  const missing = wanted.filter((p) => !new RegExp("(^|\\s)" + p + "(\\s|$)").test(table));
  check("every asked for port is in the table", missing.length === 0, missing.join(","));

  check("port 3306 says MySQL", /MySQL/.test(table), table.slice(0, 200));
  check("port 443 says HTTPS", /HTTPS/.test(table), table.slice(0, 200));

  /* ---- filter ---- */
  await page.locator("#ptc-filter").fill("redis");
  await page.waitForTimeout(220);
  const filtered = await page.locator("#ptc-ports tr").count();
  check("filter narrows the table", filtered === 1, filtered);
  const filteredText = await page.locator("#ptc-ports").innerText();
  check("filter finds Redis on 6379", /6379/.test(filteredText), filteredText);

  await page.locator("#ptc-filter").fill("zzzz");
  await page.waitForTimeout(220);
  check("empty filter result says so", /nothing matches/i.test(await page.locator("#ptc-ports").innerText()));
  await page.locator("#ptc-filter").fill("");
  await page.waitForTimeout(220);

  /* ---- meaning panel ---- */
  await page.locator("#ptc-port").fill("3306");
  await page.waitForTimeout(220);
  check("meaning of 3306", /MySQL/.test(await read("#ptc-m-port")), await read("#ptc-m-port"));
  check("meaning shows the protocol", (await read("#ptc-m-proto")) === "TCP", await read("#ptc-m-proto"));
  check("stat shows the port", (await read("#ptc-s-port")) === "3306", await read("#ptc-s-port"));

  await page.locator("#ptc-port").fill("8443");
  await page.waitForTimeout(220);
  check("meaning of 8443", /HTTPS/.test(await read("#ptc-m-port")), await read("#ptc-m-port"));

  await page.locator("#ptc-port").fill("4711");
  await page.waitForTimeout(220);
  check("unknown port says so", /not in the well known list/i.test(await read("#ptc-m-port")), await read("#ptc-m-port"));

  /* ---- blocked ports ---- */
  await page.locator("#ptc-port").fill("22");
  await page.waitForTimeout(220);
  check("port 22 flagged as blocked", /blocked/i.test(await read("#ptc-port-state")), await read("#ptc-port-state"));
  await page.locator("#ptc-port").fill("8080");
  await page.waitForTimeout(220);
  check("port 8080 allowed", /allowed/i.test(await read("#ptc-port-state")), await read("#ptc-port-state"));

  /* ---- request url ---- */
  await page.locator("#ptc-host").fill("203.0.113.7");
  await page.locator("#ptc-port").fill("8080");
  await page.waitForTimeout(220);
  check("request url built from host and port",
    (await read("#ptc-url")) === "http://203.0.113.7:8080/", await read("#ptc-url"));

  await page.locator("#ptc-host").fill("2001:db8::1");
  await page.waitForTimeout(220);
  check("ipv6 host is bracketed",
    (await read("#ptc-url")) === "http://[2001:db8::1]:8080/", await read("#ptc-url"));

  /* ---- error handling, no request sent ---- */
  await page.locator("#ptc-host").fill("");
  await page.locator("#ptc-port").fill("8080");
  await page.waitForTimeout(200);
  await page.locator("#ptc-check").click();
  await page.waitForTimeout(200);
  check("empty host is refused", /host name or an IP address/i.test(await read("#ptc-result")), await read("#ptc-result"));

  await page.locator("#ptc-host").fill("example.com");
  await page.locator("#ptc-port").fill("70000");
  await page.waitForTimeout(200);
  await page.locator("#ptc-check").click();
  await page.waitForTimeout(200);
  check("port above 65535 is refused", /1 to 65535/i.test(await read("#ptc-result")), await read("#ptc-result"));

  await page.locator("#ptc-port").fill("22");
  await page.waitForTimeout(200);
  await page.locator("#ptc-check").click();
  await page.waitForTimeout(250);
  check("blocked port is not probed", /blocked list/i.test(await read("#ptc-result")), await read("#ptc-result"));
  check("blocked port outcome", /blocked/i.test(await read("#ptc-state")), await read("#ptc-state"));

  /* ---- legend ---- */
  const legend = await page.locator("#ptc-legend").innerText();
  check("legend lists reachable", /reachable/i.test(legend));
  check("legend lists refused", /refused/i.test(legend));
  check("legend lists timed out", /timed out/i.test(legend));
  check("legend lists DNS failure", /DNS failure/i.test(legend));
};
