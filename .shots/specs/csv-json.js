/* Spec: csv-json — CSV to JSON and back */
module.exports = async function (page, check) {
  const out = () => page.locator("#cj-out").inputValue();

  /* the sample that loads with the page */
  let data = JSON.parse(await out());
  check("reads every record", data.length === 3, data.length);
  check("uses the header row for the keys", data[0].name === "Ada Lovelace",
    JSON.stringify(data[0]));
  check("keeps a quoted field whole",
    data[1].name === "Grace Hopper, Jr.", JSON.stringify(data[1].name));
  check("unescapes a doubled quote",
    data[1].notes === 'said "hello" loudly', JSON.stringify(data[1].notes));
  check("keeps a line break inside a quoted field",
    data[2].notes === "two\nline note", JSON.stringify(data[2].notes));
  check("keeps the extra columns", data[2].team === "R&D", JSON.stringify(data[2]));

  let s = await page.evaluate(() => ({
    rows: document.getElementById("cj-rows").textContent,
    cols: document.getElementById("cj-cols").textContent
  }));
  check("counts the data rows", s.rows === "3", s.rows);
  check("counts the columns", s.cols === "4", s.cols);

  /* numbers, booleans and null */
  await page.locator("#cj-in").fill("a,b,c\n1,true,");
  await page.waitForTimeout(300);
  data = JSON.parse(await out());
  check("reads a number", data[0].a === 1, JSON.stringify(data[0].a));
  check("reads a boolean", data[0].b === true, JSON.stringify(data[0].b));
  check("reads an empty field as an empty string", data[0].c === "",
    JSON.stringify(data[0].c));

  await page.locator("#cj-in").fill("a\n007\n");
  await page.waitForTimeout(300);
  data = JSON.parse(await out());
  check("a leading zero stays a string", data[0].a === "007",
    JSON.stringify(data[0].a));

  await page.locator("#cj-typed").uncheck();
  await page.waitForTimeout(300);
  data = JSON.parse(await out());
  check("types can be turned off", data[0].a === "007", JSON.stringify(data[0].a));
  await page.locator("#cj-typed").check();

  /* no header row */
  await page.locator("#cj-in").fill("x,1\ny,2");
  await page.locator("#cj-header").uncheck();
  await page.waitForTimeout(300);
  data = JSON.parse(await out());
  check("without a header the records are arrays",
    Array.isArray(data[0]) && data[0][0] === "x" && data[0][1] === 1,
    JSON.stringify(data[0]));
  check("without a header every record is kept", data.length === 2, data.length);
  await page.locator("#cj-header").check();

  /* another delimiter */
  await page.locator("#cj-in").fill("a;b\n1;2");
  await page.locator("#cj-delim").selectOption("semi");
  await page.waitForTimeout(300);
  data = JSON.parse(await out());
  check("a different delimiter is used", data[0].a === 1,
    JSON.stringify(data[0]));
  await page.locator("#cj-delim").selectOption("comma");

  /* JSON to CSV */
  await page.locator("#cj-mode-j2c").click();
  await page.waitForTimeout(300);
  let csv = await out();
  check("flattens nested objects into dotted names",
    csv.indexOf("user.name") >= 0, csv.slice(0, 120));
  check("turns arrays into indexed columns",
    csv.indexOf("tags.0") >= 0 && csv.indexOf("tags.1") >= 0, csv.slice(0, 160));
  check("writes a header row",
    csv.split("\n")[0].indexOf("id,user.name,user.city,tags.0") >= 0,
    csv.split("\n")[0]);

  s = await page.evaluate(() => ({
    rows: document.getElementById("cj-rows").textContent,
    cols: document.getElementById("cj-cols").textContent
  }));
  check("counts the rows going out", s.rows === "2", s.rows);
  check("counts the columns going out", s.cols === "5", s.cols);

  /* quoting on the way out */
  await page.locator("#cj-in").fill('[{"a":"one, two","b":"say \\"hi\\""}]');
  await page.waitForTimeout(300);
  csv = await out();
  check("quotes a field with a comma", csv.indexOf('"one, two"') >= 0, csv);
  check("doubles a quote in a field", csv.indexOf('"say ""hi"""') >= 0, csv);

  /* invalid JSON */
  await page.locator("#cj-in").fill('{\n  "a": 1,\n  "b": nope\n}');
  await page.waitForTimeout(300);
  const err = await page.locator("#cj-error").innerText();
  check("invalid JSON is reported", /Invalid JSON/.test(err), err.slice(0, 120));
  check("the error gives a line and column", /line 3, column \d+/.test(err),
    err.slice(0, 160));

  /* empty input */
  await page.locator("#cj-in").fill("");
  await page.waitForTimeout(250);
  s = await page.evaluate(() => ({
    rows: document.getElementById("cj-rows").textContent,
    out: document.getElementById("cj-out").value
  }));
  check("empty input is handled", s.rows === "0" && s.out === "",
    JSON.stringify(s));
};
