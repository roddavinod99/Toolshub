/* Spec: vcard — vCard 4.0 and 3.0 contact cards */
const fs = require("fs");

module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => {
      const out = document.getElementById("vcard-output").value;
      return {
        out,
        lines: out.split("\n"),
        bytes: document.getElementById("vcard-stat-bytes").textContent,
        lineCount: document.getElementById("vcard-stat-lines").textContent,
        folded: document.getElementById("vcard-stat-folded").textContent,
        props: document.getElementById("vcard-stat-props").textContent,
        error: document.getElementById("vcard-error").hidden
          ? ""
          : document.getElementById("vcard-error-text").textContent,
        version: document.getElementById("vcard-version-out").textContent
      };
    });

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the card opens with BEGIN:VCARD", s.lines[0] === "BEGIN:VCARD", s.lines[0]);
  check("version 4.0 is written", s.lines[1] === "VERSION:4.0", s.lines[1]);
  check("the formatted name is first", s.lines[2] === "FN:Asha Rao", s.lines[2]);
  check("the structured name is family then given", s.lines[3] === "N:Rao;Asha;;;", s.lines[3]);
  check("the organisation is written", s.out.indexOf("ORG:Harborline") > -1, s.out.slice(0, 200));
  check("the job title is written", s.out.indexOf("TITLE:Design Lead") > -1, s.out.slice(0, 200));
  check("the mobile uses the 4.0 cell type", s.out.indexOf("TEL;TYPE=cell:+1 555 0100") > -1,
    s.out.slice(0, 300));
  check("the email is written", s.out.indexOf("EMAIL:asha.rao@example.com") > -1, s.out.slice(0, 300));
  check("a bare host gains https", s.out.indexOf("URL:https://example.com/asha") > -1,
    s.out.slice(0, 350));
  check("the address uses the 4.0 home type",
    s.out.indexOf("ADR;TYPE=home:;;42 Harbor Road;Portland;Oregon;97205;United States") > -1,
    s.out.slice(0, 500));
  check("the card closes with END:VCARD", s.lines[s.lines.length - 1] === "END:VCARD",
    s.lines[s.lines.length - 1]);
  check("eleven logical lines are written", s.lineCount === "11", s.lineCount);
  check("nine properties are counted", s.props === "9", s.props);
  check("the byte count is 251", s.bytes === "251", s.bytes);
  check("nothing is folded yet", s.folded === "0", s.folded);

  /* ------------------------------------------------------------- version 3 */

  await page.locator("#vcard-mode-3").click();
  await page.waitForTimeout(150);
  s = await read();
  check("version 3.0 is written", s.lines[1] === "VERSION:3.0", s.lines[1]);
  check("3.0 uses the uppercase CELL type", s.out.indexOf("TEL;TYPE=CELL:+1 555 0100") > -1,
    s.out.slice(0, 300));
  check("3.0 types the email as internet", s.out.indexOf("EMAIL;TYPE=INTERNET:asha.rao@example.com") > -1,
    s.out.slice(0, 300));
  check("3.0 uses the uppercase HOME type", s.out.indexOf("ADR;TYPE=HOME:") > -1,
    s.out.slice(0, 400));
  check("the version badge follows", s.version === "3.0", s.version);

  await page.locator("#vcard-mode-4").click();
  await page.waitForTimeout(150);

  /* --------------------------------------------------------------- escaping */

  await page.locator("#vcard-last").fill("Rao; Smith, Jr.");
  await page.locator("#vcard-note").fill("Line one\nLine two");
  await page.waitForTimeout(250);
  s = await read();
  check("a semicolon and comma in a name are escaped",
    s.out.indexOf("N:Rao\\; Smith\\, Jr.;Asha;;;") > -1,
    s.lines.find((l) => l.indexOf("N:") === 0));
  check("a newline becomes a literal backslash n",
    s.out.indexOf("NOTE:Line one\\nLine two") > -1,
    s.lines.find((l) => l.indexOf("NOTE:") === 0));

  /* ---------------------------------------------------------------- folding */

  await page.locator("#vcard-note").fill("a".repeat(100));
  await page.waitForTimeout(250);
  s = await read();
  check("a long line is folded", s.folded === "1", s.folded);
  check("the continuation starts with a space", s.lines.some((l) => l.charAt(0) === " "),
    s.lines.join(" | ").slice(0, 200));
  const widths = await page.evaluate(() =>
    document.getElementById("vcard-output").value.split("\n")
      .map((l) => new TextEncoder().encode(l).length));
  check("no line exceeds 75 octets", widths.every((w) => w <= 75), widths.join(","));

  /* a multi-byte character is never split */
  await page.locator("#vcard-note").fill("é".repeat(40));
  await page.waitForTimeout(250);
  s = await read();
  const joined = s.lines.map((l) => l.replace(/^ /, "")).join("");
  check("a folded UTF-8 value rejoins cleanly", joined.indexOf("NOTE:" + "é".repeat(40)) > -1,
    joined.slice(0, 80));
  check("no character was replaced", s.out.indexOf("\uFFFD") === -1, s.out.slice(0, 80));

  /* --------------------------------------------------------------- birthday */

  await page.locator("#vcard-bday").fill("2023-02-30");
  await page.waitForTimeout(250);
  s = await read();
  check("an impossible birthday is refused", /real month and day/.test(s.error), s.error);

  await page.locator("#vcard-bday").fill("--04-12");
  await page.waitForTimeout(250);
  s = await read();
  check("a yearless birthday is written", s.out.indexOf("BDAY:--04-12") > -1, s.out.slice(0, 400));

  /* ---------------------------------------------------------------- errors */

  await page.locator("#vcard-first").fill("");
  await page.locator("#vcard-last").fill("");
  await page.locator("#vcard-org").fill("");
  await page.waitForTimeout(250);
  s = await read();
  check("a card with no name or organisation is refused", /needs a formatted name/.test(s.error),
    s.error);

  await page.locator('[data-vcard-sample="business"]').click();
  await page.waitForTimeout(200);
  await page.locator("#vcard-email").fill("asha@");
  await page.waitForTimeout(250);
  s = await read();
  check("an incomplete email is refused", /does not look complete/.test(s.error), s.error);

  await page.locator("#vcard-email").fill("asha.rao@example.com");
  await page.waitForTimeout(250);

  /* photo URL in both versions */
  await page.locator("#vcard-photo").fill("example.com/photo.jpg");
  await page.waitForTimeout(250);
  s = await read();
  check("a photo URL is written as a uri", s.out.indexOf("PHOTO;VALUE=uri:https://example.com/photo.jpg") > -1,
    s.out.slice(0, 500));
  await page.locator("#vcard-mode-3").click();
  await page.waitForTimeout(150);
  s = await read();
  check("3.0 writes the photo as a URL value", s.out.indexOf("PHOTO;VALUE=URL:https://example.com/photo.jpg") > -1,
    s.out.slice(0, 500));
  await page.locator("#vcard-mode-4").click();
  await page.locator("#vcard-photo").fill("");
  await page.waitForTimeout(200);

  /* copy and download */
  await page.locator('[data-vcard-sample="business"]').click();
  await page.waitForTimeout(200);
  s = await read();
  await page.locator("#vcard-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives the card", clip.replace(/\r\n/g, "\n") === s.out,
    clip.length + " vs " + s.out.length);

  const download = page.waitForEvent("download");
  await page.locator("#vcard-download").click();
  const file = await download;
  check("the download is named contact.vcf", file.suggestedFilename() === "contact.vcf",
    file.suggestedFilename());
  const buffer = fs.readFileSync(await file.path());
  const fileText = buffer.toString("utf8");
  check("the file uses CRLF", buffer.indexOf(Buffer.from("\r\n")) > -1,
    JSON.stringify(fileText.slice(0, 40)));
  check("the file ends with a CRLF", fileText.slice(-2) === "\r\n",
    JSON.stringify(fileText.slice(-20)));
  check("the file keeps the folded text out of a real line break",
    fileText.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75),
    "line over 75 octets");
};
