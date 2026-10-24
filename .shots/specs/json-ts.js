/* Spec: json-ts — infer TypeScript interfaces from JSON */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      out: document.getElementById("jt-out").textContent,
      root: document.getElementById("jt-root-out").textContent.trim(),
      ifaces: document.getElementById("jt-iface-stat").textContent.trim(),
      fields: document.getElementById("jt-field-stat").textContent.trim(),
      optional: document.getElementById("jt-optional-stat").textContent.trim(),
      arrays: document.getElementById("jt-array-stat").textContent.trim(),
      rows: document.getElementById("jt-rows").innerText,
      detail: document.getElementById("jt-detail").textContent,
      error: document.getElementById("jt-error").hidden
        ? ""
        : document.getElementById("jt-error-text").textContent.trim()
    }));

  let s = await read();
  check("default root is Root", s.root === "Root", s.root);
  check("default has three interfaces", s.ifaces === "3", s.ifaces);
  check("default has thirteen fields", s.fields === "13", s.fields);
  check("default has one optional field", s.optional === "1", s.optional);
  check("default has two arrays", s.arrays === "2", s.arrays);
  check("default emits the root interface", /export interface Root \{/.test(s.out), s.out);
  check("default emits the profile interface", /export interface Profile \{/.test(s.out), s.out);
  check("default emits the project interface", /export interface Project \{/.test(s.out), s.out);
  check("tags is an array of strings", /tags: string\[\];/.test(s.out), s.out);
  check("projects is an array of Project", /projects: Project\[\];/.test(s.out), s.out);
  check("archived is optional in the merged project", /archived\?: boolean;/.test(s.out), s.out);
  check("the interface table lists every interface", /Root\t8\t0/.test(s.rows) && /Project\t3\t1/.test(s.rows), s.rows);

  /* readonly fields */
  await page.locator("#jt-readonly").check();
  await page.waitForTimeout(260);
  s = await read();
  check("readonly prefixes each field", /readonly id: number;/.test(s.out), s.out);
  check("readonly does not change optional count", s.optional === "1", s.optional);
  await page.locator("#jt-readonly").uncheck();

  /* every field optional */
  await page.locator("#jt-optional").check();
  await page.waitForTimeout(260);
  s = await read();
  check("optional switch marks id optional", /id\?: number;/.test(s.out), s.out);
  check("optional switch marks all thirteen fields", s.optional === "13", s.optional);
  await page.locator("#jt-optional").uncheck();

  /* root array becomes an item interface plus a type alias */
  await page.locator("#jt-input").fill(JSON.stringify([{ id: 1, name: "a" }, { id: 2 }], null, 2));
  await page.waitForTimeout(260);
  s = await read();
  check("a root array reports RootItem[]", s.root === "RootItem[]", s.root);
  check("a root array emits RootItem", /export interface RootItem \{/.test(s.out), s.out);
  check("a root array emits the Root alias", /export type Root = RootItem\[\];/.test(s.out), s.out);
  check("the missing name is optional", /name\?: string;/.test(s.out), s.out);
  check("a root array has one interface", s.ifaces === "1", s.ifaces);
  check("a root array has two fields", s.fields === "2", s.fields);
  check("a root array has one optional field", s.optional === "1", s.optional);
  check("a root array counts one array", s.arrays === "1", s.arrays);

  /* mixed arrays and null */
  await page.locator("#jt-input").fill('{"a":1,"b":"x","c":null,"d":[1,"x"],"e":[],"f":true}');
  await page.waitForTimeout(260);
  s = await read();
  check("mixed array becomes a union", /d: \(number \| string\)\[\];/.test(s.out), s.out);
  check("empty array becomes unknown[]", /e: unknown\[\];/.test(s.out), s.out);
  check("null stays null", /c: null;/.test(s.out), s.out);
  check("booleans are inferred", /f: boolean;/.test(s.out), s.out);
  check("mixed object has six fields", s.fields === "6", s.fields);
  check("mixed object has two arrays", s.arrays === "2", s.arrays);
  check("mixed object has no optional fields", s.optional === "0", s.optional);

  /* property names that are not identifiers are quoted */
  await page.locator("#jt-input").fill('{"first-name":"Ada","2fa":true}');
  await page.waitForTimeout(260);
  s = await read();
  check("a hyphenated key is quoted", /"first-name": string;/.test(s.out), s.out);
  check("a key starting with a digit is quoted", /"2fa": boolean;/.test(s.out), s.out);

  /* prototype-looking keys are treated as data, not as maps */
  await page.locator("#jt-input").fill('{"__proto__":{"x":1}}');
  await page.waitForTimeout(260);
  s = await read();
  check("a __proto__ key does not throw", s.error === "", s.error);
  check("a __proto__ key becomes a normal field", /__proto__: Proto;/.test(s.out), s.out);
  check("the nested __proto__ object gets an interface", /export interface Proto \{/.test(s.out), s.out);

  /* malformed JSON is reported */
  await page.locator("#jt-input").fill('{"a":');
  await page.waitForTimeout(260);
  s = await read();
  check("malformed JSON is refused", /Invalid JSON/i.test(s.error), s.error);
  check("malformed JSON clears the output", s.out === "—", s.out);
  check("malformed JSON clears the root", s.root === "—", s.root);

  /* export can be turned off */
  await page.locator("#jt-input").fill('{"name":"Ada"}');
  await page.locator("#jt-export").uncheck();
  await page.waitForTimeout(260);
  s = await read();
  check("export off emits a bare interface", /^interface Root \{/m.test(s.out) && !/export interface/.test(s.out), s.out);
  await page.locator("#jt-export").check();

  /* copy the TypeScript */
  await page.locator("#jt-input").fill('{"name":"Ada","age":36}');
  await page.waitForTimeout(260);
  await page.locator("#jt-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the interface", /export interface Root/.test(clip), clip);
};
