/* Spec: json-xml — JSON to XML and YAML */
module.exports = async function (page, check) {
  const state = () =>
    page.evaluate(() => ({
      out: document.getElementById("jx-out").textContent,
      error: document.getElementById("jx-error").innerText,
      keys: document.getElementById("jx-keys").textContent,
      arrays: document.getElementById("jx-arrays").textContent,
      depth: document.getElementById("jx-depth").textContent,
      rootname: document.getElementById("jx-rootname").textContent
    }));

  /* the default sample is a person, read as JSON and written as JSON */
  await page.waitForTimeout(300);
  let v = await state();
  check("json to json keeps the keys", v.out.indexOf('"name": "Ada Lovelace"') >= 0, v.out.slice(0, 80));
  check("json to json keeps the order", v.out.indexOf('"name"') < v.out.indexOf('"email"'),
    v.out.slice(0, 120));
  check("the key count is right", v.keys === "10", v.keys);
  check("the array count is right", v.arrays === "1", v.arrays);
  check("the depth is right", v.depth === "3", v.depth);

  /* json to xml */
  await page.locator("#jx-to").selectOption("xml");
  await page.waitForTimeout(300);
  v = await state();
  check("the xml declaration is written", v.out.indexOf('<?xml version="1.0"') === 0, v.out.slice(0, 60));
  check("the root element is used", /<root[ >]/.test(v.out), v.out.slice(0, 120));
  check("an at sign key becomes an attribute", /<root id="p-01">/.test(v.out), v.out.slice(0, 160));
  check("an array repeats its element", (v.out.match(/<roles>/g) || []).length === 2, v.out);
  check("a null becomes an empty element", /<note\/>/.test(v.out), v.out);
  check("a nested object becomes a nested element", /<address>\s*<city>London<\/city>/.test(v.out),
    v.out);
  check("a boolean is written out", /<active>true<\/active>/.test(v.out), v.out);

  /* the root name is configurable */
  await page.locator("#jx-root").fill("person");
  await page.waitForTimeout(300);
  v = await state();
  check("the root name can be changed", /<person id="p-01">/.test(v.out), v.out.slice(0, 120));

  /* cdata */
  await page.locator("#jx-cdata").check();
  await page.waitForTimeout(300);
  v = await state();
  check("text can be written as cdata", /<!\[CDATA\[Ada Lovelace\]\]>/.test(v.out), v.out);
  await page.locator("#jx-cdata").uncheck();

  /* json to yaml */
  await page.locator("#jx-to").selectOption("yaml");
  await page.waitForTimeout(300);
  v = await state();
  check("yaml is written", /^name: Ada Lovelace$/m.test(v.out), v.out);
  check("yaml keeps the key order", v.out.indexOf("name:") < v.out.indexOf("email:"), v.out);
  check("yaml writes an array as a list", /roles:\n\s+- engineer/.test(v.out), v.out);
  check("yaml writes a nested map", /address:\n\s+city: London/.test(v.out), v.out);
  check("yaml keeps a null", /note: null/.test(v.out), v.out);

  /* yaml back to json */
  await page.locator("#jx-from").selectOption("yaml");
  await page.locator("#jx-to").selectOption("json");
  await page.waitForTimeout(300);
  v = await state();
  check("yaml reads back to json", v.out.indexOf('"name": "Ada Lovelace"') >= 0, v.out.slice(0, 80));
  check("the yaml list comes back as an array", /"roles": \[/.test(v.out), v.out);

  /* xml reading */
  await page.locator('#jx-samples button[data-sample="xml"]').click();
  await page.waitForTimeout(300);
  v = await state();
  check("xml is read", v.out.indexOf('"title": "The Name"') >= 0, v.out.slice(0, 160));
  check("attributes come back as at sign keys", /"@id": "b1"/.test(v.out), v.out);
  check("repeated elements come back as an array", /"tag": \[/.test(v.out), v.out);
  check("cdata becomes text", /"summary": "Text with <markup> & ampersands"/.test(v.out), v.out);
  check("the root element is reported", v.rootname === "library", v.rootname);
  check("a comment is skipped", v.out.indexOf("a comment") < 0, v.out.slice(0, 120));
  check("a namespace declaration is kept", /"@xmlns:dc"/.test(v.out), v.out);

  /* xml to yaml */
  await page.locator("#jx-to").selectOption("yaml");
  await page.waitForTimeout(300);
  v = await state();
  check("xml reads into yaml", /title: The Name/.test(v.out), v.out.slice(0, 200));

  /* broken json */
  await page.locator("#jx-from").selectOption("json");
  await page.locator("#jx-to").selectOption("json");
  await page.locator("#jx-input").fill('{ "a": 1, }');
  await page.waitForTimeout(300);
  v = await state();
  check("broken json is reported", v.error.length > 5, v.error);
  check("the error is not an empty output", v.out === "—", v.out);

  /* broken xml */
  await page.locator("#jx-from").selectOption("xml");
  await page.locator("#jx-input").fill("<a><b></a>");
  await page.waitForTimeout(300);
  v = await state();
  check("mismatched tags are reported", /closed by|never closed/.test(v.error), v.error);

  /* empty input */
  await page.locator("#jx-input").fill("");
  await page.waitForTimeout(300);
  v = await state();
  check("empty input is handled", v.out === "—" && v.error === "", v.out + " / " + v.error);

  /* the copy button */
  await page.locator('#jx-samples button[data-sample="person"]').click();
  await page.waitForTimeout(300);
  await page.locator("#jx-copy").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the result is copied", clip.indexOf('"name": "Ada Lovelace"') >= 0, clip.slice(0, 60));
};
