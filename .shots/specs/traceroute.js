/* Spec: traceroute — Traceroute visualiser */
module.exports = async function (page, check) {
  const read = async (id) => (await page.locator(id).innerText()).trim();
  const rows = async () => await page.locator("#tro-ladder tr").allInnerTexts();

  /* ---- empty state ---- */
  check("empty input shows a callout", (await page.locator("#tro-notes .callout").count()) === 1);
  check("empty input has no stats", (await read("#tro-s-hops")) === "—", await read("#tro-s-hops"));

  /* ---- windows sample ---- */
  await page.locator("#tro-sample-win").click();
  await page.waitForTimeout(250);
  const win = await rows();
  check("windows sample has five hops", win.length === 5, win.length);
  check("hop 1 host", /192\.168\.1\.1/.test(win[0]), win[0]);
  check("hop 1 time", /1\.00 ms/.test(win[0]), win[0]);
  check("hop 2 host", /10\.0\.0\.1/.test(win[1]), win[1]);
  check("hop 2 average", /8\.67 ms/.test(win[1]), win[1]);
  check("hop 3 no reply", /no reply/i.test(win[2]), win[2]);
  check("hop 5 host and ip", /example\.com \(93\.184\.216\.34\)/.test(win[4]), win[4]);
  check("windows hops stat", (await read("#tro-s-hops")) === "5 / 4", await read("#tro-s-hops"));

  const bars = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#tro-ladder .meter i")).map((i) => i.style.width)
  );
  check("every hop has a bar", bars.length === 5, bars.length);
  check("the bar length follows the rtt", bars[0] !== bars[1] && bars[1] !== bars[4], bars.join(","));
  check("a timed out hop has an empty bar", bars[2] === "0%" || bars[2] === "0", bars[2]);

  /* ---- linux sample ---- */
  await page.locator("#tro-sample-nix").click();
  await page.waitForTimeout(250);
  const nix = await rows();
  check("linux sample has five hops", nix.length === 5, nix.length);
  check("linux hop 1 host and ip", /gateway \(192\.168\.1\.1\)/.test(nix[0]), nix[0]);
  check("linux hop 3 no reply", /no reply/i.test(nix[2]), nix[2]);
  check("linux hop 5 time", /86\.9 ms/.test(nix[4]), nix[4]);

  check("fastest hop", (await read("#tro-s-min")) === "1.05 ms", await read("#tro-s-min"));
  check("average hop", (await read("#tro-s-avg")) === "27.0 ms", await read("#tro-s-avg"));
  check("slowest hop", (await read("#tro-s-max")) === "87.0 ms", await read("#tro-s-max"));
  check("path time", (await read("#tro-s-total")) === "108 ms", await read("#tro-s-total"));

  const notes = await read("#tro-notes");
  check("a jump is flagged", /jumped/.test(notes), notes.slice(0, 160));
  check("the jump names the hop", /hop 5/.test(notes), notes.slice(0, 160));
  check("a silent hop is called out", /did not answer/.test(notes), notes.slice(0, 220));

  /* ---- error codes ---- */
  await page.locator("#tro-input").fill(
    " 1  10.0.0.1 (10.0.0.1)  1.2 ms  1.3 ms  1.1 ms\n" +
    " 2  * * !N\n" +
    " 3  10.0.0.3 (10.0.0.3)  1.2 ms !H\n"
  );
  await page.waitForTimeout(250);
  const errs = await rows();
  check("error code read", /!N/.test(errs[1]), errs[1]);
  check("error code explained", /no route to that network/.test(errs[1]), errs[1]);
  check("a hop with an error still shows its host", /10\.0\.0\.3/.test(errs[2]), errs[2]);

  /* ---- text that is not a traceroute ---- */
  await page.locator("#tro-input").fill("this is not a traceroute output at all");
  await page.waitForTimeout(250);
  check("junk is reported", /no hops found/i.test(await read("#tro-state")), await read("#tro-state"));
  check("junk leaves the stats empty", (await read("#tro-s-hops")) === "—", await read("#tro-s-hops"));

  /* ---- copy ---- */
  await page.locator("#tro-sample-nix").click();
  await page.waitForTimeout(250);
  await page.locator("#tro-copy").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the route lines", /^1 {2}gateway/.test(clip) && clip.split("\n").length === 5, clip);
};
