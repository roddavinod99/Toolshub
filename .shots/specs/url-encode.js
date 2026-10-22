/* Spec: url-encode — URL Encode & Decode */
module.exports = async function (page, check) {
  const out = () => page.locator("#ue-out").innerText();

  /* the strict RFC 3986 form is the default */
  await page.locator("#ue-in").fill("a b");
  await page.waitForTimeout(250);
  check("encodes a space as %20", (await out()) === "a%20b", await out());

  await page.locator("#ue-in").fill("a!b");
  await page.waitForTimeout(250);
  check("the unreserved set encodes a bang", (await out()) === "a%21b", await out());

  await page.locator("#ue-profile").selectOption("component");
  await page.waitForTimeout(250);
  check("the component set keeps a bang", (await out()) === "a!b", await out());

  await page.locator("#ue-in").fill("a/b?c=d");
  await page.waitForTimeout(250);
  check("the component set encodes the path characters",
    (await out()) === "a%2Fb%3Fc%3Dd", await out());

  await page.locator("#ue-profile").selectOption("path");
  await page.waitForTimeout(250);
  check("the path set keeps the path characters",
    (await out()) === "a/b?c=d", await out());

  await page.locator("#ue-profile").selectOption("unreserved");
  await page.locator("#ue-in").fill("naïve café");
  await page.waitForTimeout(250);
  check("encodes non ascii as utf-8 bytes",
    (await out()) === "na%C3%AFve%20caf%C3%A9", await out());

  /* decoding */
  await page.locator("#ue-mode-decode").click();
  await page.locator("#ue-in").fill("a%20b%2Fc");
  await page.waitForTimeout(250);
  check("decodes escapes", (await out()) === "a b/c", await out());

  await page.locator("#ue-in").fill("caf%C3%A9");
  await page.waitForTimeout(250);
  check("decodes multi byte utf-8", (await out()) === "café", await out());

  await page.locator("#ue-in").fill("a+b");
  await page.waitForTimeout(250);
  check("a plus is a plus by default", (await out()) === "a+b", await out());
  await page.locator("#ue-plus").check();
  await page.waitForTimeout(250);
  check("a plus can be a space", (await out()) === "a b", await out());

  await page.locator("#ue-in").fill("100%");
  await page.waitForTimeout(250);
  const warn = await page.locator("#ue-warn").innerText();
  check("a broken escape is reported", /percent sign/i.test(warn), warn);

  /* encodeURIComponent against encodeURI */
  await page.locator("#ue-mode-encode").click();
  await page.locator("#ue-in").fill("https://example.com/a b?q=1");
  await page.waitForTimeout(250);
  const both = await page.evaluate(() => ({
    euc: document.getElementById("ue-euc").textContent,
    eu: document.getElementById("ue-eu").textContent,
    note: document.getElementById("ue-diff").textContent
  }));
  check("encodeURIComponent escapes the whole url",
    both.euc === "https%3A%2F%2Fexample.com%2Fa%20b%3Fq%3D1", both.euc);
  check("encodeURI keeps the url structure",
    both.eu === "https://example.com/a%20b?q=1", both.eu);
  check("the difference is explained", /\//.test(both.note), both.note);

  /* the query string panel */
  await page.locator("#ue-query").fill(
    "?name=Ada%20Lovelace&role=engineer&tag=math&tag=code&empty="
  );
  await page.waitForTimeout(300);
  let q = await page.evaluate(() => ({
    count: document.getElementById("ue-qcount").textContent,
    rows: document.querySelectorAll("#ue-rows tr").length,
    first: document.querySelector("#ue-rows tr td:nth-child(2)").textContent,
    value: document.querySelector("#ue-rows tr td:nth-child(3)").textContent,
    rebuilt: document.getElementById("ue-qout").textContent
  }));
  check("counts the pairs", /5 pairs/.test(q.count), q.count);
  check("counts the unique keys", /4 keys/.test(q.count), q.count);
  check("lists every pair", q.rows === 5, q.rows);
  check("decodes the key", q.first === "name", q.first);
  check("decodes the value", q.value === "Ada Lovelace", q.value);
  check("rebuilds the query string",
    q.rebuilt === "name=Ada%20Lovelace&role=engineer&tag=math&tag=code&empty=",
    q.rebuilt);

  /* filtering a key out */
  await page.locator('#ue-rows input[data-inc="1"]').uncheck();
  await page.waitForTimeout(250);
  q = await page.evaluate(() => document.getElementById("ue-qout").textContent);
  check("a key can be left out", q.indexOf("role=") === -1, q);

  /* sorting */
  await page.locator("#ue-sort").click();
  await page.waitForTimeout(250);
  q = await page.evaluate(() => document.getElementById("ue-qout").textContent);
  check("sorts the keys", q.indexOf("empty=") === 0, q);

  /* reversing */
  await page.locator("#ue-reverse").click();
  await page.waitForTimeout(250);
  q = await page.evaluate(() => document.getElementById("ue-qout").textContent);
  check("reverses the order", q.indexOf("name=") > q.indexOf("tag="), q);

  /* a whole url works as well as a query string */
  await page.locator("#ue-query").fill("https://example.com/page?a=1&b=2");
  await page.waitForTimeout(300);
  q = await page.evaluate(() => ({
    count: document.getElementById("ue-qcount").textContent,
    first: document.querySelector("#ue-rows tr td:nth-child(2)").textContent
  }));
  check("a full url is accepted", /2 pairs/.test(q.count), q.count);
  check("the query is taken from the url", q.first === "a", q.first);
};
