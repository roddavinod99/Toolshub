/* Spec: json-fmt — JSON Formatter */
module.exports = async function (page, check) {
  const out = () =>
    page.evaluate(() => document.getElementById("jf-out").textContent);

  /* the sample that loads with the page must parse */
  let state = await page.evaluate(() => ({
    valid: document.getElementById("jf-valid").textContent,
    keys: document.getElementById("jf-keys").textContent,
    arrays: document.getElementById("jf-arrays").textContent,
    leaves: document.getElementById("jf-leaves").textContent,
    depth: document.getElementById("jf-depth").textContent
  }));
  check("sample parses", state.valid === "valid JSON", state.valid);
  check("counts the keys", state.keys === "14", state.keys);
  check("counts the arrays", state.arrays === "3", state.arrays);
  check("counts the leaf values", state.leaves === "15", state.leaves);
  check("counts the depth", state.depth === "3", state.depth);

  /* a known document */
  await page.locator("#jf-in").fill('{"a": 1, "b": [1, 2], "c": {"d": "x"}}');
  await page.waitForTimeout(300);
  state = await page.evaluate(() => ({
    keys: document.getElementById("jf-keys").textContent,
    arrays: document.getElementById("jf-arrays").textContent,
    leaves: document.getElementById("jf-leaves").textContent,
    depth: document.getElementById("jf-depth").textContent,
    sizeIn: document.getElementById("jf-bytes-in").textContent,
    sizeOut: document.getElementById("jf-bytes-out").textContent
  }));
  check("keys are counted", state.keys === "4", state.keys);
  check("arrays are counted", state.arrays === "1", state.arrays);
  check("leaf values are counted", state.leaves === "4", state.leaves);
  check("depth is counted", state.depth === "2", state.depth);
  check("size before is shown", state.sizeIn === "38 B", state.sizeIn);
  check("pretty printing grows the file", state.sizeOut !== state.sizeIn,
    state.sizeIn + " -> " + state.sizeOut);

  /* pretty printing uses the indent that is chosen */
  let text = await out();
  check("indents with two spaces", /\n  "a": 1/.test(text), text.slice(0, 40));
  await page.locator("#jf-indent").selectOption("4");
  await page.waitForTimeout(250);
  text = await out();
  check("honours a four space indent", /\n    "a": 1/.test(text), text.slice(0, 40));

  await page.locator("#jf-indent").selectOption("tab");
  await page.waitForTimeout(250);
  text = await out();
  check("honours a tab indent", /\n\t"a": 1/.test(text), text.slice(0, 40));

  /* minify */
  await page.locator("#jf-minify").click();
  await page.waitForTimeout(250);
  text = await out();
  check("minify puts it on one line", text.indexOf("\n") === -1, text);
  check("minify keeps the data", text === '{"a":1,"b":[1,2],"c":{"d":"x"}}', text);

  /* a syntax error must point at the line and column */
  await page.locator("#jf-in").fill('{\n  "a": 1,\n  "b": oops\n}');
  await page.waitForTimeout(300);
  const err = await page.evaluate(() => ({
    shown: document.getElementById("jf-error").style.display !== "none",
    msg: document.getElementById("jf-error").innerText,
    bad: document.getElementById("jf-error").querySelector(".jf-bad")
      ? document.getElementById("jf-error").querySelector(".jf-bad").textContent
      : ""
  }));
  check("the error is shown", err.shown, JSON.stringify(err));
  check("the error names the problem", /JSON/i.test(err.msg), err.msg.slice(0, 120));
  check("the error gives a line and column", /line 3, column \d+/.test(err.msg),
    err.msg.slice(0, 160));
  check("the offending line is highlighted", /oops/.test(err.bad), err.bad);

  /* the tree and the JSON pointer */
  await page.locator("#jf-in").fill('{"a": {"b": [10, 20]}}');
  await page.waitForTimeout(300);
  const node = page.locator('#jf-tree button[data-pointer="/a/b"]');
  check("the tree has the node", (await node.count()) === 1, await node.count());
  await node.click();
  await page.waitForTimeout(150);
  const pointer = await page.locator("#jf-pointer").innerText();
  check("clicking a node gives its pointer", pointer === "/a/b", pointer);
  const value = await page.locator("#jf-pointer-value").innerText();
  check("the pointer shows the value", value === "[10,20]", value);

  await page.locator('#jf-tree button[data-pointer="/a/b/1"]').click();
  await page.waitForTimeout(150);
  check("array indexes are part of the pointer",
    (await page.locator("#jf-pointer").innerText()) === "/a/b/1",
    await page.locator("#jf-pointer").innerText());

  /* empty input */
  await page.locator("#jf-in").fill("");
  await page.waitForTimeout(250);
  state = await page.evaluate(() => ({
    valid: document.getElementById("jf-valid").textContent,
    out: document.getElementById("jf-out").textContent
  }));
  check("empty input is handled", state.valid === "empty", state.valid);
  check("empty input prints nothing", state.out === "", state.out);
};
