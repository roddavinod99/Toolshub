const { chromium } = require("playwright");

const URL = "http://127.0.0.1:8817/tools/pw-gen.html";

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", e => errors.push("PAGEERROR " + e.message));

  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);

  const out = [];
  const check = (name, ok, detail = "") => {
    out.push((ok ? "ok   " : "FAIL ") + name + (detail ? "  -> " + detail : ""));
  };

  check("title", (await page.title()).startsWith("Password Generator — Toolbench"), await page.title());
  check("crumb", await page.locator(".tp-crumb a").count() === 2);
  check("head h1", (await page.locator(".tp-head h1.tp-title").innerText()).trim() === "Password Generator");
  check("about rendered", (await page.locator(".tool-about p").count()) > 0);
  check("more chips", (await page.locator(".tool-more .chip").count()) >= 3);
  check("masthead brand", (await page.locator("#masthead a.brand").count()) === 1);

  const readOut = async () => page.$$eval("#pg-out .out-line code, #pg-out .out-line span.v", ns => ns.map(n => n.textContent.trim()));
  // fallback: read the first output line's text directly
  const firstPw = async () => (await page.locator("#pg-out .out-line").first().innerText()).split("\n")[0].trim();

  const pw = await firstPw();
  check("default length 20", pw.length === 20, pw);
  check("has upper", /[A-Z]/.test(pw));
  check("has lower", /[a-z]/.test(pw));
  check("has digit", /[0-9]/.test(pw));
  check("has symbol", /[^A-Za-z0-9]/.test(pw));

  const ent = parseFloat(await page.locator("#pg-entropy").innerText());
  check("entropy ~131", ent > 125 && ent < 136, String(ent));
  check("pool label 80 (look-alikes off)", (await page.locator("#pg-pool").innerText()).includes("80"), await page.locator("#pg-pool").innerText());
  check("strength very strong", (await page.locator("#pg-strength").innerText()).toLowerCase().includes("very strong"));
  check("meter tone ok", (await page.locator("#pg-meter").getAttribute("data-tone")) === "ok");

  // quantity
  await page.locator("#pg-qty").fill("3");
  await page.locator("#pg-qty").dispatchEvent("input");
  await page.waitForTimeout(120);
  check("qty 3 rows", (await page.locator("#pg-out .out-line").count()) === 3, String(await page.locator("#pg-out .out-line").count()));
  check("count label", (await page.locator("#pg-count").innerText()).includes("3"));
  const three = await page.$$eval("#pg-out .out-line", ns => ns.map(n => n.innerText.split("\n")[0].trim()));
  check("qty values distinct", new Set(three).size === 3, JSON.stringify(three));

  // regenerate changes output
  const before = three.join("|");
  await page.locator("#pg-go").click();
  await page.waitForTimeout(120);
  const after = (await page.$$eval("#pg-out .out-line", ns => ns.map(n => n.innerText.split("\n")[0].trim()))).join("|");
  check("generate changes output", before !== after);

  // history
  check("history populated", (await page.locator("#pg-history .out-line").count()) > 0, String(await page.locator("#pg-history .out-line").count()));

  // no-repeat + max length
  await page.locator("#pg-qty").fill("1");
  await page.locator("#pg-qty").dispatchEvent("input");
  await page.locator("#pg-len").fill("94");
  await page.locator("#pg-len").dispatchEvent("input");
  await page.locator("#pg-norepeat").check();
  await page.waitForTimeout(150);
  const rp = await firstPw();
  check("no-repeat caps at pool 80", new Set(rp).size === 80 && rp.length === 80, String(new Set(rp).size) + " unique / " + rp.length);
  await page.locator("#pg-norepeat").uncheck();

  // drop symbol class + custom symbols
  await page.locator("#pg-symbols").uncheck();
  await page.locator("#pg-upper").uncheck();
  await page.locator("#pg-digits").uncheck();
  await page.waitForTimeout(120);
  check("lower only pool 24 (look-alikes off)", (await page.locator("#pg-pool").innerText()).includes("24"), await page.locator("#pg-pool").innerText());
  check("lower only charset", /^[a-z]+$/.test(await firstPw()));

  // no classes -> warning
  await page.locator("#pg-lower").uncheck();
  await page.waitForTimeout(120);
  check("no-class warning", (await page.locator(".callout[data-tone='bad']").first().isVisible()), await page.locator(".callout[data-tone='bad']").first().innerText());

  // reset
  await page.locator("#pg-reset").click();
  await page.waitForTimeout(150);
  check("reset restores 20", (await firstPw()).length === 20, await firstPw());
  check("reset upper on", await page.locator("#pg-upper").isChecked());

  // passphrase mode
  await page.locator('[data-mode="passphrase"]').click();
  await page.waitForTimeout(150);
  check("passphrase panel shown", await page.locator("#pg-panel-passphrase").isVisible());
  check("password panel hidden", await page.locator("#pg-panel-password").isHidden());
  const ph = await firstPw();
  const parts = ph.split("-");
  check("passphrase 5 words + number", parts.length === 6, ph);
  check("number block 2 digits", /^\d{2}$/.test(parts[parts.length - 1]), parts[parts.length - 1]);
  check("capitalised words", parts.slice(0, 5).every(w => /^[A-Z][a-z]+$/.test(w)), ph);
  const pent = parseFloat(await page.locator("#pg-entropy").innerText());
  check("passphrase entropy ~43", pent > 42 && pent < 45, String(pent));

  // separator variants
  await page.selectOption("#pg-sep", "space");
  await page.waitForTimeout(120);
  const sp = await firstPw();
  check("space separator", sp.split(" ").length === 6, sp);
  await page.selectOption("#pg-sep", "none");
  await page.waitForTimeout(120);
  check("none separator single token", (await firstPw()).indexOf("-") === -1);

  // words 12, no number, no capitalize
  await page.selectOption("#pg-sep", "-");
  await page.locator("#pg-words").fill("12");
  await page.locator("#pg-words").dispatchEvent("input");
  await page.locator("#pg-addnum").uncheck();
  await page.locator("#pg-capitalize").uncheck();
  await page.waitForTimeout(150);
  const longph = await firstPw();
  check("12 words", longph.split("-").length === 12, String(longph.split("-").length));
  check("lowercase words", longph === longph.toLowerCase(), longph);
  check("12-word entropy 96", Math.abs(parseFloat(await page.locator("#pg-entropy").innerText()) - 96) < 0.2, await page.locator("#pg-entropy").innerText());

  // pin mode
  await page.locator('[data-mode="pin"]').click();
  await page.waitForTimeout(150);
  check("pin panel shown", await page.locator("#pg-panel-pin").isVisible());
  const pin = await firstPw();
  check("pin 6 digits", /^\d{6}$/.test(pin), pin);
  const pent2 = parseFloat(await page.locator("#pg-entropy").innerText());
  check("pin entropy ~20", pent2 > 19 && pent2 < 21, String(pent2));
  check("pin no adjacent repeat", !/(.)\1/.test(pin), pin);
  await page.locator("#pg-pin").fill("12");
  await page.locator("#pg-pin").dispatchEvent("input");
  await page.waitForTimeout(120);
  const pin12 = await firstPw();
  check("pin 12 digits", /^\d{12}$/.test(pin12) && !/(.)\1/.test(pin12), pin12);

  // persistence across reload
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  check("mode persisted (pin)", (await page.locator('[data-mode="pin"]').getAttribute("aria-pressed")) === "true");
  check("pin length persisted 12", (await firstPw()).length === 12, await firstPw());
  check("history persisted", (await page.locator("#pg-history .out-line").count()) > 0);

  // copy
  await page.locator("#pg-copy-all").click();
  await page.waitForTimeout(200);
  check("copy toast", (await page.locator(".tb-toast[data-on='true']").innerText().catch(() => "")).toLowerCase().includes("copied"), await page.locator(".tb-toast[data-on='true']").innerText().catch(() => "no toast"));
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("clipboard has 12 digits", /^\d{12}$/.test(clip), clip);

  // keyboard r
  await page.locator("#pg-go").focus();
  const pre = await firstPw();
  await page.keyboard.press("r");
  await page.waitForTimeout(150);
  check("keyboard r regenerates", pre !== (await firstPw()));

  // download
  const dl = page.waitForEvent("download", { timeout: 3000 }).catch(() => null);
  await page.locator("#pg-download").click();
  const download = await dl;
  check("download fires", !!download, download ? await download.suggestedFilename() : "none");

  // overflow
  check("no horizontal overflow 1440", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));

  // password mode at 390
  await page.locator('[data-mode="password"]').click();
  await page.waitForTimeout(150);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.waitForTimeout(300);
  check("no overflow 390", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), String(await page.evaluate(() => document.documentElement.scrollWidth)));

  const stats = await page.evaluate(() => {
    const rows = [...document.querySelectorAll(".stat")].map(el => {
      const b = el.querySelector("b");
      const lh = parseFloat(getComputedStyle(b).lineHeight);
      return {
        label: (el.querySelector("span") || {}).textContent || "?",
        lines: Math.round(b.getBoundingClientRect().height / lh),
        clipped: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1
      };
    });
    const btn = document.querySelector(".tp-head > div:last-child .btn");
    return {
      rows,
      long: rows.filter(r => r.lines > 2 || r.clipped),
      btnStretch: Math.abs(btn.getBoundingClientRect().width - btn.parentElement.getBoundingClientRect().width) > 1
    };
  });
  check("stat values <= 2 lines at 390", stats.long.length === 0, JSON.stringify(stats.long));
  check("head action hugs width at 390", !stats.btnStretch);

  await page.screenshot({ path: "shots/pw-gen-390.png", fullPage: true });

  // search routing on home
  const home = await ctx.newPage();
  const herr = [];
  home.on("pageerror", e => herr.push(e.message));
  await home.goto("http://127.0.0.1:8817/index.html", { waitUntil: "networkidle" });
  await home.waitForTimeout(600);
  await home.fill("#q", "password gen");
  await home.waitForTimeout(300);
  await home.keyboard.press("Enter");
  await home.waitForTimeout(900);
  check("search routes to tool page", home.url().endsWith("/tools/pw-gen.html"), home.url());
  check("home no errors", herr.length === 0, herr.join("|"));

  // category page row is a link
  const cat = await ctx.newPage();
  await cat.goto("http://127.0.0.1:8817/tools/security.html", { waitUntil: "networkidle" });
  await cat.waitForTimeout(500);
  check("security live count 1", (await cat.locator("#live-count, .cat-facts b").first().innerText()).trim().length > 0);
  check("pw-gen row is link", (await cat.locator('a.tool#pw-gen').count()) === 1);
  const href = await cat.locator("a.tool#pw-gen").getAttribute("href");
  check("row href", href === "pw-gen.html", String(href));
  await cat.click("a.tool#pw-gen");
  await cat.waitForTimeout(800);
  check("row click navigates", cat.url().endsWith("/tools/pw-gen.html"), cat.url());

  // hash vectors
  const vec = await page.evaluate(() => ({
    md5: TK.md5("abc"),
    md5u: TK.md5(new Uint8Array([0x61, 0x62, 0x63])),
    sha: TK.sha256("abc"),
    shaEmpty: TK.sha256(""),
    md5Empty: TK.md5("")
  }));
  check("md5 abc", vec.md5 === "900150983cd24fb0d6963f7d28e17f72", vec.md5);
  check("md5 bytes", vec.md5u === vec.md5);
  check("sha256 abc", vec.sha === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", vec.sha);
  check("sha256 empty", vec.shaEmpty === "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", vec.shaEmpty);
  check("md5 empty", vec.md5Empty === "d41d8cd98f00b204e9800998ecf8427e", vec.md5Empty);
  const vec2 = await page.evaluate(() => TK.sha256("The quick brown fox jumps over the lazy dog"));
  check("sha256 fox", vec2 === "d7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592", vec2);
  const vec3 = await page.evaluate(() => TK.md5("The quick brown fox jumps over the lazy dog"));
  check("md5 fox", vec3 === "9e107d9d372bb6826bd81d3542a419d6", vec3);

  // ---------- pw-strength ----------
  const errBefore = errors.length;
  await page.goto("http://127.0.0.1:8817/tools/pw-strength.html", { waitUntil: "networkidle" });
  await page.waitForTimeout(900);

  check("strength title", (await page.title()).startsWith("Password Strength Tester — Toolbench"), await page.title());
  check("strength crumb", await page.locator(".tp-crumb a").count() === 2);
  check("strength h1", (await page.locator(".tp-head h1.tp-title").innerText()).trim() === "Password Strength Tester");
  check("strength about", (await page.locator(".tool-about p").count()) > 0);
  check("strength more chips", (await page.locator(".tool-more .chip").count()) >= 1);
  check("strength generator link", (await page.locator('a[href="pw-gen.html"]').count()) >= 1);

  const demo = await page.locator("#ps-in").inputValue();
  check("demo value Summer2024!", demo === "Summer2024!", demo);

  const sLabel = (await page.locator("#ps-score-label").innerText()).trim();
  check("score label 0 / 4 very weak (common)", sLabel === "0 / 4 · very weak", sLabel);
  check("meter tone bad", (await page.locator("#ps-meter").getAttribute("data-tone")) === "bad");
  const bits = parseFloat(await page.locator("#ps-bits").innerText());
  check("bits capped at 8", bits === 8, String(bits));
  check("len 11", (await page.locator("#ps-len").innerText()) === "11");
  check("pool 95", (await page.locator("#ps-pool").innerText()) === "95");

  const crack = await page.$$eval("#ps-crack td", ns => ns.map(n => n.textContent.trim()));
  check("crack rows non-empty", crack.every(t => t !== "—" && t.length > 0), JSON.stringify(crack));

  const fb = await page.locator("#ps-fb li");
  check("feedback items", (await fb.count()) > 0, String(await fb.count()));
  const fbText = await page.locator("#ps-fb").innerText();
  check("feedback mentions common word", /common-password/i.test(fbText));
  const issues = (await page.locator("#ps-issues").innerText()).trim();
  check("issues label", /critical issue/i.test(issues), issues);

  // classes: 4 live + unicode dead (demo value still present)
  check("classes 5 chips", (await page.locator("#ps-classes .chip").count()) === 5);
  check("unicode chip dead", (await page.locator("#ps-classes .chip--dead").count()) === 1);
  const deadName = await page.locator("#ps-classes .chip--dead").innerText();
  check("dead chip is unicode", deadName.includes("unicode"), deadName);

  // copy report
  await page.locator("#ps-copy").click();
  await page.waitForTimeout(300);
  check("copy toast", (await page.locator(".tb-toast[data-on='true']").innerText().catch(() => "")).toLowerCase().includes("copied"), await page.locator(".tb-toast[data-on='true']").innerText().catch(() => "no toast"));

  // clear
  await page.locator("#ps-clear").click();
  await page.waitForTimeout(200);
  check("clear empties", (await page.locator("#ps-in").inputValue()) === "");
  check("empty state verdict", (await page.locator("#ps-verdict").innerText()).includes("Nothing to rate yet"));

  // all chips dead when empty
  check("all chips dead when empty", (await page.locator("#ps-classes .chip--dead").count()) === 5);

  check("strength no overflow 1440", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  check("strength no new console errors", errors.length === errBefore, errors.slice(errBefore).join(" | "));

  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: "shots/tool-1440.png", fullPage: true });

  console.log(out.join("\n"));
  console.log("\nerrors:", errors.length ? errors.join(" | ") : "none");
  await browser.close();
})();


