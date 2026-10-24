/* Spec: dummy-json — repeatable fake records */
const fs = require("fs");

module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => {
      const text = document.getElementById("dummy-output").value;
      return {
        text,
        bytes: new TextEncoder().encode(text).length,
        records: document.getElementById("dummy-stat-records").textContent,
        fields: document.getElementById("dummy-stat-fields").textContent,
        statBytes: document.getElementById("dummy-stat-bytes").textContent,
        seed: document.getElementById("dummy-stat-seed").textContent,
        label: document.getElementById("dummy-output-label").textContent,
        error: document.getElementById("dummy-error").hidden
          ? ""
          : document.getElementById("dummy-error-text").textContent,
        previewRows: document.querySelectorAll("#dummy-preview-body tr").length
      };
    });

  /* --------------------------------------------------------------- JSON */

  let s = await read();
  let data = JSON.parse(s.text);
  check("ten records by default", data.length === 10, data.length);
  check("the first record is id 1", data[0].id === 1, data[0].id);
  check("nested groups are used", JSON.stringify(Object.keys(data[0])) ===
    JSON.stringify(["id", "name", "contact", "work", "address", "createdAt", "active"]),
    Object.keys(data[0]).join(","));
  check("the name group holds both names", !!data[0].name.firstName && !!data[0].name.lastName,
    JSON.stringify(data[0].name));
  check("the email group holds the address", /^[^@]+@example\.(com|net|org)$/.test(data[0].contact.email),
    data[0].contact.email);
  check("the work group holds company and title", !!data[0].work.company && !!data[0].work.jobTitle,
    JSON.stringify(data[0].work));
  check("the address group holds the country", !!data[0].address.country, JSON.stringify(data[0].address));
  check("createdAt is an ISO timestamp", /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(data[0].createdAt),
    data[0].createdAt);
  check("every email is unique", new Set(data.map((r) => r.contact.email)).size === 10,
    data.map((r) => r.contact.email).join(","));
  check("nine fields are counted", s.fields === "9", s.fields);
  check("the record count is shown", s.records === "10", s.records);
  check("the seed is shown", s.seed === "toolbench-2026", s.seed);
  check("the byte count matches the text", s.statBytes.replace(/,/g, "") === String(s.bytes),
    s.statBytes + " vs " + s.bytes);
  check("the preview shows five rows", s.previewRows === 5, s.previewRows);

  /* -------------------------------------------------------- repeatability */

  const first = s.text;
  await page.locator("#dummy-new-seed").click();
  await page.waitForTimeout(150);
  const second = (await read()).text;
  check("a new seed changes the records", second !== first, second.slice(0, 40));

  await page.locator("#dummy-seed").fill("toolbench-2026");
  await page.waitForTimeout(250);
  const third = (await read()).text;
  check("the same seed restores the same records", third === first, third.slice(0, 40));

  /* -------------------------------------------------------------- counts */

  await page.locator("#dummy-count").fill("3");
  await page.waitForTimeout(250);
  s = await read();
  data = JSON.parse(s.text);
  check("the record count is honoured", data.length === 3, data.length);

  await page.locator("#dummy-count").fill("0");
  await page.waitForTimeout(250);
  s = await read();
  check("zero records is refused", /between 1 and 500/.test(s.error), s.error);
  check("the error empties the output", s.text === "", s.text);

  await page.locator("#dummy-count").fill("10");
  await page.waitForTimeout(250);

  /* ------------------------------------------------------------- minified */

  await page.locator("#dummy-format").selectOption("min");
  await page.waitForTimeout(150);
  s = await read();
  const minified = s.text;
  check("minified JSON is one line", minified.indexOf("\n") === -1, minified.slice(0, 60));
  check("minified JSON is shorter than pretty", minified.length < first.length,
    minified.length + " vs " + first.length);
  check("minified JSON still parses", JSON.parse(minified).length === 10, "parse failed");

  /* ------------------------------------------------------------------ CSV */

  await page.locator("#dummy-format").selectOption("csv");
  await page.waitForTimeout(150);
  s = await read();
  const csv = s.text;
  const csvLines = csv.split("\n");
  check("CSV has a header and ten rows", csvLines.length === 11, csvLines.length);
  check("CSV writes one record per line", csvLines[10].split(",").length === 9,
    csvLines[10].split(",").length);
  check("nested CSV headers use dot paths",
    csvLines[0] === "id,name.firstName,name.lastName,contact.email,work.company,work.jobTitle,address.country,createdAt,active",
    csvLines[0]);
  check("the CSV label is shown", s.label === "CSV", s.label);

  await page.locator("#dummy-shape").selectOption("flat");
  await page.waitForTimeout(150);
  s = await read();
  check("flat CSV headers drop the dots",
    s.text.split("\n")[0] === "id,firstName,lastName,email,company,jobTitle,country,createdAt,active",
    s.text.split("\n")[0]);

  await page.locator("#dummy-delimiter").selectOption(";");
  await page.waitForTimeout(150);
  s = await read();
  check("the CSV delimiter is honoured", s.text.split("\n")[0].indexOf(";") > 0,
    s.text.split("\n")[0]);

  /* --------------------------------------------------------------- NDJSON */

  await page.locator("#dummy-format").selectOption("ndjson");
  await page.locator("#dummy-shape").selectOption("nested");
  await page.waitForTimeout(150);
  s = await read();
  const nd = s.text.split("\n");
  check("NDJSON writes one object per line", nd.length === 10, nd.length);
  check("every NDJSON line parses", nd.every((line) => JSON.parse(line).id >= 1), "parse failed");
  check("NDJSON keeps the nested shape", !!JSON.parse(nd[0]).name.firstName,
    nd[0].slice(0, 80));

  /* --------------------------------------------------------------- fields */

  await page.evaluate(() => {
    const boxes = document.querySelectorAll("#dummy-fields input");
    boxes.forEach((b) => { b.checked = false; });
    boxes[0].dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForTimeout(150);
  s = await read();
  check("no fields is refused", /at least one field/.test(s.error), s.error);

  await page.locator("#dummy-field-uuid").check();
  await page.locator("#dummy-format").selectOption("json");
  await page.waitForTimeout(200);
  s = await read();
  data = JSON.parse(s.text);
  check("a single field gives a single key", Object.keys(data[0]).length === 1 &&
    !!data[0].uuid, JSON.stringify(data[0]));
  check("the uuid is version 4",
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(data[0].uuid),
    data[0].uuid);
  check("the field count follows the boxes", s.fields === "1", s.fields);

  /* invented contact details and numeric ranges */
  await page.locator("#dummy-field-uuid").uncheck();
  await page.locator("#dummy-field-phone").check();
  await page.locator("#dummy-field-amount").check();
  await page.locator("#dummy-field-dateOfBirth").check();
  await page.locator("#dummy-count").fill("40");
  await page.waitForTimeout(300);
  s = await read();
  data = JSON.parse(s.text);
  check("phones use the fictional 555 range",
    data.every((r) => /^\+1 555 01\d{2}$/.test(r.contact.phone)), data[0].contact.phone);
  check("amounts stay between 5 and 5000",
    data.every((r) => Number(r.amount) >= 5 && Number(r.amount) <= 5000), data[0].amount);
  check("birthdays stay between 1950 and 2005",
    data.every((r) => {
      const year = Number(r.dateOfBirth.slice(0, 4));
      return year >= 1950 && year <= 2005;
    }), data[0].dateOfBirth);

  /* copy and download */
  const text = s.text;
  await page.locator("#dummy-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  /* The Windows clipboard stores CRLF; the textarea stores LF. Compare the
     text, not the platform's line-ending choice. */
  check("copy gives the generated records",
    clip.replace(/\r\n/g, "\n") === text.replace(/\r\n/g, "\n"),
    clip.length + " vs " + text.length);

  const download = page.waitForEvent("download");
  await page.locator("#dummy-download").click();
  const file = await download;
  check("the download is named for the format", file.suggestedFilename() === "dummy-data.json",
    file.suggestedFilename());

  /* The textarea normalises CRLF to LF, so the file is where the real
     line endings can be checked. */
  await page.locator("#dummy-format").selectOption("csv");
  await page.waitForTimeout(200);
  const csvDownload = page.waitForEvent("download");
  await page.locator("#dummy-download").click();
  const csvFile = await csvDownload;
  const csvPath = await csvFile.path();
  const csvBuffer = fs.readFileSync(csvPath);
  const csvFileText = csvBuffer.toString("utf8");
  check("the CSV download uses CRLF", csvBuffer.indexOf(Buffer.from("\r\n")) > -1,
    JSON.stringify(csvFileText.slice(0, 30)));
  check("the CSV file has a header and forty rows",
    csvFileText.replace(/\r\n$/, "").split("\r\n").length === 41,
    csvFileText.replace(/\r\n$/, "").split("\r\n").length);
  check("the CSV file is named for its format", csvFile.suggestedFilename() === "dummy-data.csv",
    csvFile.suggestedFilename());
};
