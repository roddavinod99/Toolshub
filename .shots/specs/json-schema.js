/* Spec: json-schema — draft 2020-12 schema inference */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => {
      const text = document.getElementById("jsch-out").textContent;
      let schema = null;
      try { schema = JSON.parse(text); } catch (e) { schema = null; }
      return {
        text,
        schema,
        root: document.getElementById("jsch-root-out").textContent.trim(),
        props: document.getElementById("jsch-prop-stat").textContent.trim(),
        required: document.getElementById("jsch-req-stat").textContent.trim(),
        formats: document.getElementById("jsch-format-stat").textContent.trim(),
        depth: document.getElementById("jsch-depth-stat").textContent.trim(),
        rows: document.getElementById("jsch-rows").innerText,
        detail: document.getElementById("jsch-detail").textContent,
        error: document.getElementById("jsch-error").hidden
          ? ""
          : document.getElementById("jsch-error-text").textContent.trim()
      };
    });

  let s = await read();
  check("default root is an object", s.root === "object", s.root);
  check("default has sixteen properties", s.props === "16", s.props);
  check("default has fourteen required fields", s.required === "14", s.required);
  check("default detects six formats", s.formats === "6", s.formats);
  check("default depth is four", s.depth === "4", s.depth);
  check("default declares draft 2020-12", s.schema && s.schema.$schema === "https://json-schema.org/draft/2020-12/schema", s.text);
  check("tags is an array of strings", s.schema && s.schema.properties.tags.type === "array" && s.schema.properties.tags.items.type === "string", s.text);
  check("projects is an array of objects", s.schema && s.schema.properties.projects.type === "array" && s.schema.properties.projects.items.type === "object", s.text);
  check("projects requires title and stars", s.schema && s.schema.properties.projects.items.required.join(",") === "title,stars", s.text);
  check("projects leaves url and archived optional", s.schema && s.schema.properties.projects.items.properties.url && !("required" in s.schema.properties.projects.items.properties.url), s.text);
  check("the email format is detected", s.schema && s.schema.properties.email.format === "email", s.text);
  check("the uuid format is detected", s.schema && s.schema.properties.id.format === "uuid", s.text);
  check("the uri format is detected", s.schema && s.schema.properties.website.format === "uri", s.text);
  check("the date format is detected", s.schema && s.schema.properties.born.format === "date", s.text);
  check("the profile requires city and joined", s.schema && s.schema.properties.profile.required.join(",") === "city,joined", s.text);

  /* required can be turned off */
  await page.locator("#jsch-required").uncheck();
  await page.waitForTimeout(260);
  s = await read();
  check("required off drops every required list", s.text.indexOf('"required"') < 0, s.text);
  check("required off reports zero", s.required === "0", s.required);
  await page.locator("#jsch-required").check();

  /* additionalProperties is opt-in */
  await page.locator("#jsch-additional").check();
  await page.waitForTimeout(260);
  s = await read();
  check("additionalProperties false is set on the root", s.schema && s.schema.additionalProperties === false, s.text);
  check("additionalProperties false is set on nested objects", s.schema && s.schema.properties.profile.additionalProperties === false, s.text);
  check("additionalProperties false is set on array items", s.schema && s.schema.properties.projects.items.additionalProperties === false, s.text);
  await page.locator("#jsch-additional").uncheck();

  /* format detection can be turned off */
  await page.locator("#jsch-format").uncheck();
  await page.waitForTimeout(260);
  s = await read();
  check("format off removes the email format", s.schema && !s.schema.properties.email.format, s.text);
  check("format off reports zero formats", s.formats === "0", s.formats);
  await page.locator("#jsch-format").check();

  /* metadata */
  await page.locator("#jsch-id").fill("https://example.com/user.schema.json");
  await page.locator("#jsch-title").fill("User");
  await page.waitForTimeout(260);
  s = await read();
  check("the $id is emitted", s.schema && s.schema.$id === "https://example.com/user.schema.json", s.text);
  check("the title is emitted", s.schema && s.schema.title === "User", s.text);
  await page.locator("#jsch-id").fill("bad id");
  await page.waitForTimeout(260);
  s = await read();
  check("a $id with a space is refused", /must not contain spaces/i.test(s.error), s.error);
  await page.locator("#jsch-id").fill("");
  await page.locator("#jsch-title").fill("");

  /* array of objects: a key missing from one item is optional */
  await page.locator("#jsch-input").fill(JSON.stringify([
    { id: 1, name: "first" },
    { id: 2, name: "second", note: "optional here" }
  ], null, 2));
  await page.waitForTimeout(260);
  s = await read();
  check("an array root is an array", s.root === "array", s.root);
  check("array items require id and name", s.schema && s.schema.items.required.join(",") === "id,name", s.text);
  check("the note field is present but optional", s.schema && s.schema.items.properties.note && s.schema.items.required.indexOf("note") < 0, s.text);
  check("array of objects has three properties", s.props === "3", s.props);
  check("array of objects has two required", s.required === "2", s.required);

  /* mixed array items become anyOf */
  await page.locator("#jsch-input").fill('{"value":["text",2,true]}');
  await page.waitForTimeout(260);
  s = await read();
  check("mixed item types become anyOf", s.schema && s.schema.properties.value.items.anyOf.length === 3, s.text);
  check("a mixed root still has one property", s.props === "1", s.props);
  check("a mixed root requires its one property", s.required === "1", s.required);

  /* malformed JSON is reported */
  await page.locator("#jsch-input").fill('{"a":');
  await page.waitForTimeout(260);
  s = await read();
  check("malformed JSON is refused", /Invalid JSON/i.test(s.error), s.error);
  check("malformed JSON clears the output", s.text === "—", s.text);

  /* copy the schema */
  await page.locator("#jsch-input").fill('{"name":"Ada"}');
  await page.waitForTimeout(260);
  await page.locator("#jsch-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives a JSON schema", /"\$schema"/.test(clip) && /"name"/.test(clip), clip);
};
