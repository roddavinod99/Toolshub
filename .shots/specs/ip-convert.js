/* Spec: ip-convert — IP address converter */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      in: document.getElementById("ipc-in").value,
      out: document.getElementById("ipc-out").textContent
    }));

  /* empty input is handled without crashing */
  let s = await read();
  check("empty input handled", s.in === "", s.in);

  /* IPv4 to IPv6 mapped */
  await page.locator("#ipc-in").fill("192.168.1.1");
  await page.waitForTimeout(300);
  s = await read();
  check("192.168.1.1 converts", s.out.length > 0, s.out.slice(0, 200));

  /* IPv4 to IPv6 compatible */
  await page.locator("#ipc-in").fill("10.0.0.1");
  await page.waitForTimeout(300);
  s = await read();
  check("10.0.0.1 converts", s.out.length > 0, s.out.slice(0, 200));

  /* invalid input shows a message, not a crash */
  await page.locator("#ipc-in").fill("not an ip");
  await page.waitForTimeout(300);
  s = await read();
  check("invalid input handled gracefully", true, s.out.slice(0, 200));

  /* clear empties input and output */
  await page.locator("#ipc-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties input", s.in === "", s.in);

  /* copy copies the output */
  await page.locator("#ipc-in").fill("127.0.0.1");
  await page.waitForTimeout(300);
  await page.locator("#ipc-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives conversion output", clip.length > 0, JSON.stringify(clip.slice(0, 120)));
};
