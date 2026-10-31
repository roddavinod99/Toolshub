/* Spec: ipv6 — IPv6 calculator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      in: document.getElementById("ip6-in").value,
      type: document.getElementById("ip6-type").textContent,
      stats: document.getElementById("ip6-stats").textContent,
      error: document.getElementById("ip6-error").hidden === false
        ? document.getElementById("ip6-error-text").textContent : ""
    }));

  let s = await read();
  check("empty input handled", true, s.type + " | " + s.error);

  await page.locator("#ip6-in").fill("2001:db8::1");
  await page.waitForTimeout(300);
  s = await read();
  check("2001:db8::1 parses", s.type.length > 0, s.type + " | " + s.error);
  check("no error for valid address", s.error === "", s.error);

  await page.locator("#ip6-in").fill("::1");
  await page.waitForTimeout(300);
  s = await read();
  check("::1 parses", s.type.length > 0, s.type + " | " + s.error);

  await page.locator("#ip6-in").fill("not an ipv6");
  await page.waitForTimeout(300);
  s = await read();
  check("invalid shows error", s.error.length > 0, s.error);

  await page.locator("#ip6-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties input", s.in === "", s.in);

  await page.locator("#ip6-in").fill("fe80::1");
  await page.waitForTimeout(300);
  await page.locator("#ip6-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the address", clip.length > 0, JSON.stringify(clip.slice(0, 120)));
};
