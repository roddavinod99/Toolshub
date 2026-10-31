/* Spec: mac — MAC address info */
module.exports = async function (page, check) {
  const read = async (id) => (await page.locator(id).innerText()).trim();
  const set = async (value) => {
    await page.locator("#mac-in").fill(value);
    await page.waitForTimeout(220);
  };

  /* ---- default 00:1B:44:11:3A:B7 ---- */
  check("canonical form", (await read("#mac-colon")) === "00:1B:44:11:3A:B7", await read("#mac-colon"));
  check("hyphen form", (await read("#mac-hyphen")) === "00-1B-44-11-3A-B7", await read("#mac-hyphen"));
  check("plain form", (await read("#mac-plain")) === "001B44113AB7", await read("#mac-plain"));
  check("cisco dotted", (await read("#mac-cisco")) === "001B.4411.3AB7", await read("#mac-cisco"));
  check("OUI", (await read("#mac-oui")) === "00:1B:44", await read("#mac-oui"));
  check("NIC part", (await read("#mac-nic")) === "11:3A:B7", await read("#mac-nic"));
  check("48 bit hex", (await read("#mac-48")) === "001B44113AB7", await read("#mac-48"));
  check("binary form",
    (await read("#mac-binary")) === "00000000.00011011.01000100.00010001.00111010.10110111",
    await read("#mac-binary"));
  check("length is 48 bit", (await read("#mac-s-bits")) === "48 bit", await read("#mac-s-bits"));
  check("unicast", (await read("#mac-s-type")) === "unicast", await read("#mac-s-type"));
  check("globally unique", (await read("#mac-s-assign")) === "globally unique", await read("#mac-s-assign"));
  check("vendor not in the table", /not in the table/i.test(await read("#mac-s-vendor")), await read("#mac-s-vendor"));
  check("vendor row says so plainly", /not in the bundled table/i.test(await read("#mac-vendor")), await read("#mac-vendor"));
  check("kind says vendor assigned", /assigned by the vendor/i.test(await read("#mac-kind")), await read("#mac-kind"));

  /* ---- the same address in other spellings ---- */
  await set("00-1b-44-11-3a-b7");
  check("hyphen input parses", (await read("#mac-colon")) === "00:1B:44:11:3A:B7", await read("#mac-colon"));
  await set("001b44113ab7");
  check("plain input parses", (await read("#mac-colon")) === "00:1B:44:11:3A:B7", await read("#mac-colon"));
  await set("001b.4411.3ab7");
  check("cisco input parses", (await read("#mac-colon")) === "00:1B:44:11:3A:B7", await read("#mac-colon"));

  /* ---- multicast and locally administered bits ---- */
  await set("01:00:5E:00:53:01");
  check("multicast bit read", (await read("#mac-s-type")) === "multicast", await read("#mac-s-type"));
  check("multicast kind", /multicast/i.test(await read("#mac-kind")), await read("#mac-kind"));

  await set("02:11:22:33:44:55");
  check("local bit read", (await read("#mac-s-assign")) === "locally administered", await read("#mac-s-assign"));
  check("local kind", /locally administered/i.test(await read("#mac-kind")), await read("#mac-kind"));

  await set("02:11:22:33:44:56");
  check("random private address", /randomised private/i.test(await read("#mac-kind")), await read("#mac-kind"));

  await set("FF:FF:FF:FF:FF:FF");
  check("broadcast address", /broadcast/i.test(await read("#mac-kind")), await read("#mac-kind"));

  /* ---- vendor lookup ---- */
  await set("00:00:0C:12:34:56");
  check("vendor found", (await read("#mac-vendor")) === "Cisco Systems", await read("#mac-vendor"));
  check("vendor stat found", (await read("#mac-s-vendor")) === "Cisco Systems", await read("#mac-s-vendor"));
  await set("B8:27:EB:5F:1C:20");
  check("raspberry pi found", /Raspberry Pi/.test(await read("#mac-vendor")), await read("#mac-vendor"));
  await set("52:54:00:12:34:56");
  check("qemu found", /QEMU/.test(await read("#mac-vendor")), await read("#mac-vendor"));

  /* ---- EUI-64 ---- */
  await set("00:1B:44:11:3A:B7:11:22");
  check("eui-64 length", (await read("#mac-s-bits")) === "64 bit", await read("#mac-s-bits"));
  check("eui-64 canonical", (await read("#mac-colon")) === "00:1B:44:11:3A:B7:11:22", await read("#mac-colon"));
  check("modified eui-64 flips the universal bit",
    (await read("#mac-eui64")) === "02:1B:44:11:3A:B7:11:22", await read("#mac-eui64"));
  check("interface id", (await read("#mac-ifid")) === "021B:4411:3AB7:1122", await read("#mac-ifid"));
  check("link-local address", (await read("#mac-linklocal")) === "fe80::21B:4411:3AB7:1122", await read("#mac-linklocal"));

  /* ---- a 48 bit address expanded to EUI-64 ---- */
  await set("00:00:5E:00:53:01");
  check("eui-64 expansion", (await read("#mac-64")) === "00005EFFFE005301", await read("#mac-64"));
  check("modified expansion", (await read("#mac-eui64")) === "02:00:5E:FF:FE:00:53:01", await read("#mac-eui64"));

  /* ---- bad input ---- */
  await set("not a mac");
  check("garbage rejected", (await page.locator('#mac-rows .callout[data-tone="bad"]').count()) === 1);
  await set("00:1B:44:11:3A");
  check("five groups rejected", (await page.locator('#mac-rows .callout[data-tone="bad"]').count()) === 1);
  await set("00:1B:44:11:3A:B7:11:22:33");
  check("nine groups rejected", (await page.locator('#mac-rows .callout[data-tone="bad"]').count()) === 1);
  await set("GG:1B:44:11:3A:B7");
  check("non hex rejected", (await page.locator('#mac-rows .callout[data-tone="bad"]').count()) === 1);

  /* ---- oui table ---- */
  const rows = await page.locator("#mac-oui-list tr").count();
  check("oui table populated", rows >= 40, rows);
  await page.locator("#mac-filter").fill("ubiquiti");
  await page.waitForTimeout(220);
  check("filter by vendor", (await page.locator("#mac-oui-list tr").count()) === 6, await page.locator("#mac-oui-list tr").count());
  await page.locator("#mac-filter").fill("52:54:00");
  await page.waitForTimeout(220);
  const one = await page.locator("#mac-oui-list tr").first().innerText();
  check("filter by prefix finds QEMU", /52:54:00/.test(one) && /QEMU/.test(one), one);
  await page.locator("#mac-filter").fill("");
  await page.waitForTimeout(220);
};
