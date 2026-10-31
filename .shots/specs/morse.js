/* Spec: morse — Morse code translator */
module.exports = async function (page, check) {
  const out = () => page.locator("#mor-out").innerText();

  /* the default message */
  check("SOS encodes correctly", (await out()) === "... --- ...", await out());

  /* timings, measured on SOS */
  const stats = await page.evaluate(() => ({
    unit: document.getElementById("mor-unit").textContent,
    time: document.getElementById("mor-time").textContent,
    dots: document.getElementById("mor-dots").textContent,
    dashes: document.getElementById("mor-dashes").textContent
  }));
  check("unit is 60 ms at 20 wpm", stats.unit === "60 ms", stats.unit);
  check("SOS lasts 27 units, 1.62 s", stats.time === "1.62 s", stats.time);
  check("SOS has six dots", stats.dots === "6", stats.dots);
  check("SOS has three dashes", stats.dashes === "3", stats.dashes);

  /* single letters */
  await page.locator("#mor-in").fill("E");
  await page.waitForTimeout(220);
  check("E is one dot", (await out()) === ".", await out());

  await page.locator("#mor-in").fill("hello world");
  await page.waitForTimeout(220);
  const hello = await out();
  check(
    "words are separated by three spaces",
    hello === ".... . .-.. .-.. ---   .-- --- .-. .-.. -..",
    hello
  );

  const helloStats = await page.evaluate(() => ({
    dots: document.getElementById("mor-dots").textContent,
    dashes: document.getElementById("mor-dashes").textContent
  }));
  check("hello world has 19 dots", helloStats.dots === "19", helloStats.dots);

  /* the speed control changes the timing */
  await page.locator("#mor-in").fill("SOS");
  await page.waitForTimeout(220);
  await page.locator("#mor-wpm").fill("10");
  await page.waitForTimeout(220);
  const slow = await page.evaluate(() => ({
    unit: document.getElementById("mor-unit").textContent,
    time: document.getElementById("mor-time").textContent
  }));
  check("unit is 120 ms at 10 wpm", slow.unit === "120 ms", slow.unit);
  check("SOS lasts 3.24 s at 10 wpm", slow.time === "3.24 s", slow.time);
  await page.locator("#mor-wpm").fill("20");
  await page.waitForTimeout(220);

  /* a character with no morse code */
  await page.locator("#mor-in").fill("A©");
  await page.waitForTimeout(220);
  const note = await page.locator("#mor-note").innerText();
  check("unknown characters are reported", note.indexOf("no Morse code") > -1, note);
  check("unknown character becomes a question mark", (await out()).indexOf("?") > -1, await out());

  /* decoding */
  await page.locator("#mor-m-dec").click();
  await page.waitForTimeout(200);
  await page.locator("#mor-in").fill("... --- ...");
  await page.waitForTimeout(250);
  check("morse decodes back to text", (await out()) === "SOS", await out());

  await page.locator("#mor-in").fill(".... . .-.. .-.. ---   .-- --- .-. .-.. -..");
  await page.waitForTimeout(250);
  check("decoding handles the word gap", (await out()) === "HELLO WORLD", await out());

  await page.locator("#mor-in").fill("... --- ... / ... --- ...");
  await page.waitForTimeout(250);
  check("a slash also separates words", (await out()) === "SOS SOS", await out());

  await page.locator("#mor-in").fill("... --- ########");
  await page.waitForTimeout(250);
  const badNote = await page.locator("#mor-note").innerText();
  check("an unknown mark is reported", badNote.indexOf("not in the table") > -1, badNote);

  /* the waveform is drawn */
  await page.locator("#mor-m-enc").click();
  await page.waitForTimeout(200);
  await page.locator("#mor-in").fill("SOS");
  await page.waitForTimeout(250);
  const painted = await page.evaluate(() => {
    const c = document.getElementById("mor-wave");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n;
  });
  check("waveform has pixels drawn", painted > 100, painted);

  /* the reference table */
  const refRows = await page.locator("#mor-ref tr").count();
  check("reference table is populated", refRows > 50, refRows);
  const refText = await page.locator("#mor-ref").innerText();
  check("reference lists A as dot dash", refText.indexOf(".-") > -1, refText.slice(0, 80));

  /* playback starts without an error */
  await page.locator("#mor-play").click();
  await page.waitForTimeout(400);
  const toast = await page.evaluate(() => {
    const t = document.querySelector(".tb-toast");
    return t ? t.textContent : "";
  });
  check("play button starts the tone", /Playing/.test(toast), toast);
};
