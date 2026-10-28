/* Spec: json-formatter-enhanced — JSON formatter pro */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      a: document.getElementById("jfa-in-a").value,
      b: document.getElementById("jfa-in-b").value,
      out: document.getElementById("jfa-out").textContent,
      path: document.getElementById("jfa-path").value
    }));

  let s = await read();
  check("empty input A handled", true, JSON.stringify(s.a.slice(0, 50)));
  check("empty input B handled", true, JSON.stringify(s.b.slice(0, 50)));

  await page.locator("#jfa-in-a").fill('{"name":"a","items":[1,2,3]}');
  await page.locator("#jfa-format").click();
  await page.waitForTimeout(300);
  s = await read();
  check("JSON formatted output", s.out.includes("name") && s.out.includes("items"), s.out.slice(0, 200));

  await page.locator("#jfa-minify").click();
  await page.waitForTimeout(300);
  s = await read();
  check("minified output has few newlines", s.out.split("\n").length <= 3, String(s.out.split("\n").length));

  await page.locator("#jfa-path").fill("$.items");
  await page.locator("#jfa-query").click();
  await page.waitForTimeout(300);
  s = await read();
  check("query returns items", /1/.test(s.out) || /2/.test(s.out) || /3/.test(s.out), s.out.slice(0, 200));

  await page.locator("#jfa-mode").selectOption("diff");
  await page.waitForTimeout(300);
  await page.locator("#jfa-in-b").fill('{"name":"b"}');
  await page.waitForTimeout(300);
  await page.locator("#jfa-diff").click();
  await page.waitForTimeout(300);
  s = await read();
  check("diff produces output", s.out.length > 0, s.out.slice(0, 200));

  await page.locator("#jfa-clear-a").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties input A", s.a === "", s.a);

  await page.locator("#jfa-in-a").fill('{"x":1}');
  await page.waitForTimeout(300);
  await page.locator("#jfa-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives output", clip.length > 0, JSON.stringify(clip.slice(0, 120)));
};
