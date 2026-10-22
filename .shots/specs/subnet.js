/* Spec: subnet — Subnet & CIDR calculator */
module.exports = async function (page, check) {
  const read = async (id) => (await page.locator(id).innerText()).trim();

  /* ---- default 192.168.1.10/24 ---- */
  check("network address", (await read("#subnet-net")) === "192.168.1.0", await read("#subnet-net"));
  check("broadcast address", (await read("#subnet-bcast")) === "192.168.1.255", await read("#subnet-bcast"));
  check("subnet mask", (await read("#subnet-mask")) === "255.255.255.0", await read("#subnet-mask"));
  check("wildcard mask", (await read("#subnet-wild")) === "0.0.0.255", await read("#subnet-wild"));
  check("first usable host", (await read("#subnet-first")) === "192.168.1.1", await read("#subnet-first"));
  check("last usable host", (await read("#subnet-last")) === "192.168.1.254", await read("#subnet-last"));

  const stats = await page.evaluate(() => ({
    total: document.getElementById("subnet-s-total").textContent.trim(),
    usable: document.getElementById("subnet-s-usable").textContent.trim(),
    cls: document.getElementById("subnet-s-class").textContent.trim(),
    prefix: document.getElementById("subnet-s-prefix").textContent.trim()
  }));
  check("total addresses 256", stats.total === "256", stats.total);
  check("usable hosts 254", stats.usable === "254", stats.usable);
  check("legacy class C for 192.x", stats.cls === "C class", stats.cls);
  check("prefix shown", stats.prefix === "/24", stats.prefix);

  check("address class is RFC 1918", (await read("#subnet-class")) === "RFC 1918 private", await read("#subnet-class"));
  check("binary address",
    (await read("#subnet-bin-ip")) === "11000000.10101000.00000001.00001010",
    await read("#subnet-bin-ip"));
  check("binary mask",
    (await read("#subnet-bin-mask")) === "11111111.11111111.11111111.00000000",
    await read("#subnet-bin-mask"));
  const range = await read("#subnet-range");
  check("range readable", /192\.168\.1\.0/.test(range) && /192\.168\.1\.255/.test(range), range);

  /* ---- a /8 ---- */
  await page.locator("#subnet-ip").fill("10.0.0.0/8");
  await page.waitForTimeout(220);
  const eight = await page.evaluate(() => ({
    total: document.getElementById("subnet-s-total").textContent.trim(),
    usable: document.getElementById("subnet-s-usable").textContent.trim(),
    net: document.getElementById("subnet-net").textContent.trim(),
    bcast: document.getElementById("subnet-bcast").textContent.trim()
  }));
  check("/8 total 16777216", eight.total === "16,777,216", eight.total);
  check("/8 usable 16777214", eight.usable === "16,777,214", eight.usable);
  check("/8 network", eight.net === "10.0.0.0", eight.net);
  check("/8 broadcast", eight.bcast === "10.255.255.255", eight.bcast);

  /* ---- a /20 ---- */
  await page.locator("#subnet-ip").fill("172.16.5.30/20");
  await page.waitForTimeout(220);
  check("/20 network", (await read("#subnet-net")) === "172.16.0.0", await read("#subnet-net"));
  check("/20 broadcast", (await read("#subnet-bcast")) === "172.16.15.255", await read("#subnet-bcast"));
  check("/20 mask", (await read("#subnet-mask")) === "255.255.240.0", await read("#subnet-mask"));

  /* ---- a /30 ---- */
  await page.locator("#subnet-ip").fill("8.8.8.8/30");
  await page.waitForTimeout(220);
  const thirty = await page.evaluate(() => ({
    usable: document.getElementById("subnet-s-usable").textContent.trim(),
    first: document.getElementById("subnet-first").textContent.trim(),
    last: document.getElementById("subnet-last").textContent.trim()
  }));
  check("/30 usable 2", thirty.usable === "2", thirty.usable);
  check("/30 first host", thirty.first === "8.8.8.9", thirty.first);
  check("/30 last host", thirty.last === "8.8.8.10", thirty.last);

  /* ---- RFC 3021 point to point ---- */
  await page.locator("#subnet-ip").fill("10.1.1.0/31");
  await page.waitForTimeout(220);
  const p2p = await page.evaluate(() => ({
    usable: document.getElementById("subnet-s-usable").textContent.trim(),
    bits: document.getElementById("subnet-bits").textContent.trim()
  }));
  check("/31 both addresses usable", p2p.usable === "2", p2p.usable);
  check("/31 says RFC 3021", /3021/.test(p2p.bits), p2p.bits);

  /* ---- bad input ---- */
  await page.locator("#subnet-ip").fill("192.168.1.300");
  await page.waitForTimeout(220);
  check("out of range octet rejected",
    (await page.locator('#subnet-rows .callout[data-tone="bad"]').count()) === 1);
  check("no NaN after a bad address",
    (await read("#subnet-s-total")) === "—", await read("#subnet-s-total"));

  await page.locator("#subnet-ip").fill("192.168.01.1");
  await page.waitForTimeout(220);
  check("leading zero rejected",
    (await page.locator('#subnet-rows .callout[data-tone="bad"]').count()) === 1);

  await page.locator("#subnet-ip").fill("192.168.1.1");
  await page.locator("#subnet-prefix").fill("33");
  await page.waitForTimeout(220);
  check("prefix 33 rejected",
    (await page.locator('#subnet-rows .callout[data-tone="bad"]').count()) === 1);

  /* ---- split ---- */
  await page.locator("#subnet-ip").fill("192.168.1.0/24");
  await page.locator("#subnet-prefix").fill("24");
  await page.waitForTimeout(220);
  await page.locator("#subnet-mode-split").click();
  await page.waitForTimeout(200);
  const rows = await page.locator("#subnet-split-rows tr").count();
  check("split into four subnets", rows === 4, rows);
  check("split prefix is /26", (await read("#subnet-split-prefix")) === "/26", await read("#subnet-split-prefix"));
  const firstCidr = await page.locator("#subnet-split-rows tr").first().innerText();
  check("first split is 192.168.1.0/26", /192\.168\.1\.0\/26/.test(firstCidr), firstCidr);
  const lastCidr = await page.locator("#subnet-split-rows tr").last().innerText();
  check("last split is 192.168.1.192/26", /192\.168\.1\.192\/26/.test(lastCidr), lastCidr);

  /* ---- copy ---- */
  await page.locator("#subnet-mode-one").click();
  await page.waitForTimeout(150);
  await page.locator("#subnet-ip").fill("192.168.1.10/24");
  await page.waitForTimeout(220);
  await page.locator("#subnet-rows .copy").first().click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy puts the network address on the clipboard", clip === "192.168.1.0", clip);
};
