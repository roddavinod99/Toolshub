/* Spec: pw-gen — Password generator */
module.exports = async function (page, check) {
  const readOut = async () =>
    page.$$eval("#pg-out .out-line", (ns) => ns.map((n) => n.innerText.split("\n")[0].trim()));
  const firstPw = async () => (await readOut())[0];

  check("title", (await page.title()).startsWith("Password Generator — Toolbench"), await page.title());
  check("crumb", (await page.locator(".tp-crumb a").count()) === 2);
  check("head h1", (await page.locator(".tp-head h1.tp-title").innerText()).trim() === "Password Generator");
  check("about rendered", (await page.locator(".tool-about p").count()) > 0);
  check("more chips", (await page.locator(".tool-more .chip").count()) >= 3);
  check("masthead brand", (await page.locator("#masthead a.brand").count()) === 1);

  const pw = await firstPw();
  check("default length 20", pw.length === 20, pw);
  check("has upper", /[A-Z]/.test(pw));
  check("has lower", /[a-z]/.test(pw));
  check("has digit", /[0-9]/.test(pw));
  check("has symbol", /[^A-Za-z0-9]/.test(pw));

  const ent = parseFloat(await page.locator("#pg-entropy").innerText());
  check("entropy ~131", ent > 125 && ent < 136, String(ent));
  check("pool label 86 (look-alikes off)", (await page.locator("#pg-pool").innerText()).includes("86"),
    await page.locator("#pg-pool").innerText());
  check("strength very strong", (await page.locator("#pg-strength").innerText()).toLowerCase().includes("very strong"));
  check("meter tone ok", (await page.locator("#pg-meter").getAttribute("data-tone")) === "ok");

  /* quantity */
  await page.locator("#pg-qty").fill("3");
  await page.locator("#pg-qty").dispatchEvent("input");
  await page.waitForTimeout(150);
  const three = await readOut();
  check("qty 3 rows", three.length === 3, String(three.length));
  check("count label", (await page.locator("#pg-count").innerText()).includes("3"));
  check("qty values distinct", new Set(three).size === 3, JSON.stringify(three));

  /* regenerate changes the output */
  const before = three.join("|");
  await page.locator("#pg-go").click();
  await page.waitForTimeout(150);
  const after = (await readOut()).join("|");
  check("generate changes output", before !== after);

  check("history populated", (await page.locator("#pg-history .out-line").count()) > 0);

  /* no-repeat caps the length at the pool size */
  await page.locator("#pg-qty").fill("1");
  await page.locator("#pg-qty").dispatchEvent("input");
  await page.locator("#pg-len").fill("94");
  await page.locator("#pg-len").dispatchEvent("input");
  await page.locator("#pg-norepeat").check();
  await page.waitForTimeout(200);
  const rp = await firstPw();
  check("no-repeat caps at pool 86", new Set(rp).size === 86 && rp.length === 86,
    new Set(rp).size + " unique / " + rp.length);
  await page.locator("#pg-norepeat").uncheck();

  /* dropping classes narrows the pool */
  await page.locator("#pg-symbols").uncheck();
  await page.locator("#pg-upper").uncheck();
  await page.locator("#pg-digits").uncheck();
  await page.waitForTimeout(150);
  check("lower only pool 24", (await page.locator("#pg-pool").innerText()).includes("24"),
    await page.locator("#pg-pool").innerText());
  check("lower only charset", /^[a-z]+$/.test(await firstPw()));

  /* no classes at all is a warning, not a crash */
  await page.locator("#pg-lower").uncheck();
  await page.waitForTimeout(150);
  check("no-class warning", (await page.locator(".callout[data-tone='bad']").first().isVisible()),
    await page.locator(".callout[data-tone='bad']").first().innerText());

  /* reset */
  await page.locator("#pg-reset").click();
  await page.waitForTimeout(180);
  check("reset restores 20", (await firstPw()).length === 20, await firstPw());
  check("reset upper on", await page.locator("#pg-upper").isChecked());

  /* passphrase mode */
  await page.locator('[data-mode="passphrase"]').click();
  await page.waitForTimeout(180);
  check("passphrase panel shown", await page.locator("#pg-panel-passphrase").isVisible());
  check("password panel hidden", await page.locator("#pg-panel-password").isHidden());
  const ph = await firstPw();
  const parts = ph.split("-");
  check("passphrase 5 words + number", parts.length === 6, ph);
  check("number block 2 digits", /^\d{2}$/.test(parts[parts.length - 1]), parts[parts.length - 1]);
  check("capitalised words", parts.slice(0, 5).every((w) => /^[A-Z][a-z]+$/.test(w)), ph);
  const pent = parseFloat(await page.locator("#pg-entropy").innerText());
  check("passphrase entropy ~43", pent > 42 && pent < 45, String(pent));

  /* separators */
  await page.selectOption("#pg-sep", "space");
  await page.waitForTimeout(150);
  check("space separator", (await firstPw()).split(" ").length === 6, await firstPw());
  await page.selectOption("#pg-sep", "none");
  await page.waitForTimeout(150);
  check("none separator single token", (await firstPw()).indexOf("-") === -1);

  /* 12 words, no number, no capitalise */
  await page.selectOption("#pg-sep", "-");
  await page.locator("#pg-words").fill("12");
  await page.locator("#pg-words").dispatchEvent("input");
  await page.locator("#pg-addnum").uncheck();
  await page.locator("#pg-capitalize").uncheck();
  await page.waitForTimeout(180);
  const longph = await firstPw();
  check("12 words", longph.split("-").length === 12, String(longph.split("-").length));
  check("lowercase words", longph === longph.toLowerCase(), longph);
  check("12-word entropy 96", Math.abs(parseFloat(await page.locator("#pg-entropy").innerText()) - 96) < 0.2,
    await page.locator("#pg-entropy").innerText());

  /* pin mode */
  await page.locator('[data-mode="pin"]').click();
  await page.waitForTimeout(180);
  check("pin panel shown", await page.locator("#pg-panel-pin").isVisible());
  const pin = await firstPw();
  check("pin 6 digits", /^\d{6}$/.test(pin), pin);
  const pent2 = parseFloat(await page.locator("#pg-entropy").innerText());
  check("pin entropy ~20", pent2 > 19 && pent2 < 21, String(pent2));
  check("pin no adjacent repeat", !/(.)\1/.test(pin), pin);
  await page.locator("#pg-pin").fill("12");
  await page.locator("#pg-pin").dispatchEvent("input");
  await page.waitForTimeout(150);
  const pin12 = await firstPw();
  check("pin 12 digits", /^\d{12}$/.test(pin12) && !/(.)\1/.test(pin12), pin12);

  /* settings survive a reload */
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  check("mode persisted (pin)", (await page.locator('[data-mode="pin"]').getAttribute("aria-pressed")) === "true");
  check("pin length persisted 12", (await firstPw()).length === 12, await firstPw());
  check("history persisted", (await page.locator("#pg-history .out-line").count()) > 0);

  /* copy */
  await page.locator("#pg-copy-all").click();
  await page.waitForTimeout(250);
  check("copy toast", (await page.locator(".tb-toast[data-on='true']").innerText().catch(() => ""))
    .toLowerCase().includes("copied"));
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("clipboard has 12 digits", /^\d{12}$/.test(clip), clip);

  /* keyboard r regenerates */
  await page.locator("#pg-go").focus();
  const pre = await firstPw();
  await page.keyboard.press("r");
  await page.waitForTimeout(180);
  check("keyboard r regenerates", pre !== (await firstPw()));

  /* download */
  const dl = page.waitForEvent("download", { timeout: 4000 }).catch(() => null);
  await page.locator("#pg-download").click();
  const download = await dl;
  check("download fires", !!download, download ? await download.suggestedFilename() : "none");
};
