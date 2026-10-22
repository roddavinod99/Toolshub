/* Spec: ip-check — IP address validator */
module.exports = async function (page, check) {
  const read = async (id) => (await page.locator(id).innerText()).trim();
  const set = async (value) => {
    await page.locator("#ipc-in").fill(value);
    await page.waitForTimeout(220);
  };

  /* ---- default 192.168.1.10 ---- */
  check("version 4", (await read("#ipc-version")) === "4", await read("#ipc-version"));
  check("family IPv4", (await read("#ipc-family")) === "IPv4", await read("#ipc-family"));
  check("type private", (await read("#ipc-type")) === "private", await read("#ipc-type"));
  check("scope private", (await read("#ipc-scope")) === "private", await read("#ipc-scope"));
  check("expanded form", (await read("#ipc-expanded")) === "192.168.1.10", await read("#ipc-expanded"));
  check(
    "binary form",
    (await read("#ipc-binary")) === "11000000.10101000.00000001.00001010",
    await read("#ipc-binary")
  );
  check("integer value", (await read("#ipc-decimal")) === "3232235786", await read("#ipc-decimal"));
  check("legacy class C", (await read("#ipc-class")) === "C class", await read("#ipc-class"));

  /* ---- public address ---- */
  await set("8.8.8.8");
  check("8.8.8.8 is public", (await read("#ipc-type")) === "public", await read("#ipc-type"));
  check("8.8.8.8 scope global", (await read("#ipc-scope")) === "global", await read("#ipc-scope"));

  /* ---- loopback ---- */
  await set("127.0.0.1");
  check("127.0.0.1 is loopback", (await read("#ipc-type")) === "loopback", await read("#ipc-type"));

  /* ---- IPv6 ---- */
  await set("2001:db8::1");
  check("IPv6 version", (await read("#ipc-version")) === "6", await read("#ipc-version"));
  check("IPv6 family", (await read("#ipc-family")) === "IPv6", await read("#ipc-family"));
  check("IPv6 expanded", (await read("#ipc-expanded")) === "2001:0db8:0000:0000:0000:0000:0000:0001",
    await read("#ipc-expanded"));
  check("IPv6 canonical", (await read("#ipc-compressed")) === "2001:db8::1", await read("#ipc-compressed"));
  check("IPv6 documentation range", (await read("#ipc-type")) === "documentation", await read("#ipc-type"));
  check("IPv6 binary length", (await read("#ipc-binary")).replace(/ /g, "").length === 128,
    (await read("#ipc-binary")).length);

  /* ---- ::1 ---- */
  await set("::1");
  check("::1 is loopback", (await read("#ipc-type")) === "loopback", await read("#ipc-type"));
  check("::1 canonical", (await read("#ipc-compressed")) === "::1", await read("#ipc-compressed"));

  /* ---- unspecified ---- */
  await set("::");
  check(":: is unspecified", (await read("#ipc-type")) === "unspecified", await read("#ipc-type"));

  /* ---- embedded IPv4 ---- */
  await set("::ffff:192.168.1.10");
  check("embedded IPv4 is IPv4-mapped", (await read("#ipc-type")) === "IPv4-mapped", await read("#ipc-type"));
  check("embedded IPv4 canonical", (await read("#ipc-compressed")) === "::ffff:c0a8:10a",
    await read("#ipc-compressed"));

  /* ---- link local with a zone ---- */
  await set("fe80::1%eth0");
  check("link-local type", (await read("#ipc-type")) === "link-local", await read("#ipc-type"));
  check("zone id kept", (await read("#ipc-zone")) === "eth0", await read("#ipc-zone"));

  /* ---- unique local ---- */
  await set("fd00::1");
  check("fd00 is unique local", (await read("#ipc-type")) === "unique local", await read("#ipc-type"));
  check("unique local scope site", (await read("#ipc-scope")) === "site", await read("#ipc-scope"));

  /* ---- global unicast ---- */
  await set("2606:4700:4700::1111");
  check("global unicast", (await read("#ipc-type")) === "global unicast", await read("#ipc-type"));

  /* ---- invalid inputs ---- */
  const bad = async (value, label) => {
    await set(value);
    const n = await page.locator('#ipc-rows .callout[data-tone="bad"]').count();
    check(label, n === 1, n + " bad callouts");
  };
  await bad("192.168.1", "three octets rejected");
  await bad("192.168.1.256", "octet above 255 rejected");
  await bad("192.168.01.1", "leading zero rejected");
  await bad("1.2.3.4.5", "five octets rejected");
  await bad("1:2:3:4:5:6:7:8:9", "nine IPv6 groups rejected");
  await bad("1:2:3:4:5:6:7", "seven IPv6 groups rejected");
  await bad("1::2::3", "two compressed runs rejected");
  await bad("gggg::1", "non hex rejected");
  await bad("12345::1", "five digit group rejected");
  await bad("::ffff:999.1.1.1", "bad embedded IPv4 rejected");

  /* ---- copy ---- */
  await set("192.168.1.10");
  await page.locator("#ipc-rows .copy").first().click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy puts the address on the clipboard", clip === "192.168.1.10", clip);
};
