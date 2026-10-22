/* Spec: pw-strength — Password strength tester */
module.exports = async function (page, check) {
  check("strength title", (await page.title()).startsWith("Password Strength Tester — Toolbench"), await page.title());
  check("strength crumb", (await page.locator(".tp-crumb a").count()) === 2);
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

  const crack = await page.$$eval("#ps-crack td", (ns) => ns.map((n) => n.textContent.trim()));
  check("crack rows non-empty", crack.every((t) => t !== "—" && t.length > 0), JSON.stringify(crack));

  const fbText = await page.locator("#ps-fb").innerText();
  check("feedback mentions common word", /common-password/i.test(fbText), fbText.slice(0, 120));
  const issues = (await page.locator("#ps-issues").innerText()).trim();
  check("issues label", /critical issue/i.test(issues), issues);

  /* character class chips: four live, one dead */
  check("classes 5 chips", (await page.locator("#ps-classes .chip").count()) === 5);
  check("unicode chip dead", (await page.locator("#ps-classes .chip--dead").count()) === 1);
  check("dead chip is unicode", (await page.locator("#ps-classes .chip--dead").innerText()).includes("unicode"));

  /* a strong passphrase should score well */
  await page.locator("#ps-in").fill("correct horse battery staple");
  await page.waitForTimeout(250);
  const strong = (await page.locator("#ps-score-label").innerText()).trim();
  check("passphrase scores above a common word", !/very weak/.test(strong), strong);

  /* copy the report */
  await page.locator("#ps-copy").click();
  await page.waitForTimeout(300);
  check("copy toast", (await page.locator(".tb-toast[data-on='true']").innerText().catch(() => ""))
    .toLowerCase().includes("copied"));
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("report mentions entropy", /entropy/i.test(clip), clip.slice(0, 80));

  /* clear */
  await page.locator("#ps-clear").click();
  await page.waitForTimeout(220);
  check("clear empties", (await page.locator("#ps-in").inputValue()) === "");
  check("empty state verdict", (await page.locator("#ps-verdict").innerText()).includes("Nothing to rate yet"));
  check("all chips dead when empty", (await page.locator("#ps-classes .chip--dead").count()) === 5);
};
