/* Spec: extract — email and URL extractor */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      in: document.getElementById("ex-in").value,
      out: document.getElementById("ex-out").textContent,
      stat: document.getElementById("ex-stat").textContent,
      emails: document.getElementById("ex-emails").checked,
      urls: document.getElementById("ex-urls").checked
    }));

  /* default: both emails and URLs checked */
  let s = await read();
  check("emails checked by default", s.emails === true, String(s.emails));
  check("urls checked by default", s.urls === true, String(s.urls));
  check("empty shows no matches", /0 matches/.test(s.stat) || /No matches/.test(s.out), s.stat);

  /* paste text with emails and URLs */
  await page.locator("#ex-in").fill("Contact us at alice@example.com or bob@test.org. Visit https://example.com/page.");
  await page.waitForTimeout(300);
  s = await read();
  check("finds two emails", /2 email/.test(s.stat) || /alice@example.com/.test(s.out), s.stat);
  check("finds one URL", /1 URL/.test(s.stat) || /https:\/\/example\.com\/page/.test(s.out), s.stat);
  check("alice@example.com appears", /alice@example\.com/.test(s.out), s.out.slice(0, 200));

  /* uncheck emails, only URLs remain */
  await page.locator("#ex-emails").click();
  await page.waitForTimeout(300);
  s = await read();
  check("emails unchecked", s.emails === false, String(s.emails));
  check("URL still shown", /https:\/\/example\.com\/page/.test(s.out), s.out.slice(0, 200));
  check("email not shown", !/alice@example\.com/.test(s.out), s.out.slice(0, 200));

  /* copy emails (re-check emails) */
  await page.locator("#ex-emails").click();
  await page.waitForTimeout(300);
  await page.locator("#ex-copy-emails").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy emails gives email list", /alice@example\.com/.test(clip) && /bob@test\.org/.test(clip), JSON.stringify(clip.slice(0, 200)));

  /* clear empties input and output */
  await page.locator("#ex-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties input", s.in === "", s.in);
  check("clear empties output", s.out === "" || /No matches/.test(s.out), s.out);
};
