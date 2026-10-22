/* Spec: sort-dedupe — Sort & Deduplicate Lines */
module.exports = async function (page, check) {
  const out = () => page.locator("#sd-out").inputValue();
  const lines = async () => (await out()).split("\n");

  /* the sample that loads with the page */
  let s = await page.evaluate(() => ({
    inLines: document.getElementById("sd-c-in").textContent,
    outLines: document.getElementById("sd-c-out").textContent,
    dupes: document.getElementById("sd-c-dupes").textContent,
    blanks: document.getElementById("sd-c-blanks").textContent
  }));
  check("counts the lines that went in", s.inLines === "11", s.inLines);
  check("trims and drops the blank lines", s.outLines === "9", s.outLines);
  check("reports the blank lines removed", s.blanks === "2", s.blanks);
  check("reports no duplicates in the sample", s.dupes === "0", s.dupes);

  /* case insensitive duplicates */
  await page.locator("#sd-ci").check();
  await page.waitForTimeout(250);
  s = await page.evaluate(() => ({
    outLines: document.getElementById("sd-c-out").textContent,
    dupes: document.getElementById("sd-c-dupes").textContent
  }));
  check("case only duplicates are removed", s.outLines === "6", s.outLines);
  check("reports the duplicates removed", s.dupes === "3", s.dupes);
  await page.locator("#sd-ci").uncheck();
  await page.waitForTimeout(250);

  /* trimming */
  await page.locator("#sd-trim").uncheck();
  await page.waitForTimeout(250);
  const raw = await out();
  check("trimming can be turned off", /  Banana/.test(raw), raw.split("\n")[0]);
  await page.locator("#sd-trim").check();
  await page.waitForTimeout(250);

  /* empty lines */
  await page.locator("#sd-empty").uncheck();
  await page.waitForTimeout(250);
  const withBlanks = await lines();
  check("blank lines can be kept", withBlanks.length === 10, withBlanks.length);
  check("a blank line survives", withBlanks.indexOf("") >= 0,
    JSON.stringify(withBlanks));
  await page.locator("#sd-empty").check();
  await page.waitForTimeout(250);

  /* sorting */
  await page.locator("#sd-sort").selectOption("asc");
  await page.waitForTimeout(250);
  let l = await lines();
  check("sorts ascending", l[0] === "10 lemons", l[0]);
  check("keeps every line after sorting", l.length === 9, l.length);

  await page.locator("#sd-sort").selectOption("desc");
  await page.waitForTimeout(250);
  l = await lines();
  check("sorts descending", l[0] === "date", l[0]);

  await page.locator("#sd-sort").selectOption("numeric");
  await page.waitForTimeout(250);
  l = await lines();
  check("sorts numbers by value", l[0] === "9 lemons" && l[1] === "10 lemons",
    l.slice(0, 2).join(" | "));

  await page.locator("#sd-sort").selectOption("length");
  await page.waitForTimeout(250);
  l = await lines();
  check("sorts by length, short first", l[0] === "date", l[0]);

  await page.locator("#sd-sort").selectOption("lengthdesc");
  await page.waitForTimeout(250);
  l = await lines();
  check("sorts by length, long first", l[0].length === 9, l[0]);

  /* random shuffles but keeps the same lines */
  await page.locator("#sd-sort").selectOption("random");
  await page.waitForTimeout(250);
  const shuffled = await lines();
  check("random keeps every line", shuffled.length === 9, shuffled.length);
  check("random keeps the same content", shuffled.slice().sort().join("|") ===
    ["10 lemons", "9 lemons", "Apple", "Banana", "Cherry", "apple", "banana",
      "cherry", "date"].sort().join("|"), shuffled.join(" | "));

  /* the key column */
  await page.locator("#sd-in").fill("b,2\na,10\nc,1");
  await page.locator("#sd-sort").selectOption("numeric");
  await page.locator("#sd-delim").selectOption("comma");
  await page.locator("#sd-usekey").check();
  await page.locator("#sd-col").fill("2");
  await page.waitForTimeout(300);
  l = await lines();
  check("sorts by the key column", l.join("|") === "c,1|b,2|a,10", l.join("|"));

  await page.locator("#sd-usekey").uncheck();
  await page.locator("#sd-sort").selectOption("asc");
  await page.waitForTimeout(300);
  l = await lines();
  check("sorts the whole line when the key is off", l[0] === "a,10", l[0]);

  /* keeping the first or the last copy */
  await page.locator("#sd-in").fill("a\nA");
  await page.locator("#sd-dedupe").check();
  await page.locator("#sd-ci").check();
  await page.locator("#sd-keep").selectOption("first");
  await page.waitForTimeout(300);
  check("keeps the first copy", (await out()) === "a", await out());
  await page.locator("#sd-keep").selectOption("last");
  await page.waitForTimeout(300);
  check("keeps the last copy", (await out()) === "A", await out());

  /* empty input */
  await page.locator("#sd-clear").click();
  await page.waitForTimeout(250);
  s = await page.evaluate(() => ({
    outLines: document.getElementById("sd-c-out").textContent,
    text: document.getElementById("sd-out").value
  }));
  check("clearing gives no lines", s.outLines === "0", s.outLines);
  check("clearing gives an empty output", s.text === "", JSON.stringify(s.text));
};
