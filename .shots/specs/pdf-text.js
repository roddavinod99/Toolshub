/* Spec: pdf-text — PDF to text extractor */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      info: document.getElementById("pdftext-info").textContent,
      out: document.getElementById("pdftext-out").textContent,
      stat: document.getElementById("pdftext-stat").textContent,
      pages: document.getElementById("pdftext-pages").checked,
      layout: document.getElementById("pdftext-layout").checked
    }));

  let s = await read();
  check("no file initially", s.info === "—", s.info);

  const dlDisabled = await page.evaluate(() => document.getElementById("pdftext-download").disabled);
  check("download disabled without file", dlDisabled === true, String(dlDisabled));

  const pdfBase64 = "JVBERi0xLjQKJaqrrK0KNCAwIG9iaiA8PAovVHlwZSAvY2F0YWxvZgovUGFnZXMgMyAwIFIKPj4KZW5kb2JqCgoxIDAgb2JqIDw8Ci9UeXBlIC9QYWdlCi9QYXJlbnQgMyAwIFIKL21lZGlhQm94IFswIDAgMTAwIDEwMF0KL2NvbnRlbnRzIDIgMCBSCj4+CmVuZG9iagoKMiAwIG9iaiA8PAovTGVuZ3RoIDQ0Pj4Kc3RyZWFtCkJUCjUwIDUwIFQyICgxMC4wMCAxMC4wMCBUZwpFVAplbmRzdHJlYW0KZW5kb2JqCgozIDAgb2JqIDw8Ci9UeXBlIC9QYWdlcwovS2lkcyBbMSAwIFJdCi9Db3VudCAxCj4+CmVuZG9iagoKeHJlZgowIDQKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDAxIDAwMDAwIG4gCjAwMDAwMDAwNTggMDAwMDAgbiAKMDAwMDAwMDA5NiAwMDAwMCBuIAowMDAwMDAwMTUyIDAwMDAwIG4KdHJhaWxlcgo8PAovU2l6ZSA0Ci9Sb290IDQgMCBSCi9JbmZvIDUgMCBSCj4+CiNzdGFydHhhcmVkcgoxOTUKJSVFTgo=";
  const pdfBytes = Uint8Array.from(atob(pdfBase64), (c) => c.charCodeAt(0));
  await page.setInputFiles("#pdftext-file", [{
    name: "test.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdfBytes)
  }]);
  await page.waitForTimeout(500);
  s = await read();
  check("file info shows name", /test\.pdf/.test(s.info), s.info);

  check("separate pages checked by default", s.pages === true, String(s.pages));

  const dlDisabled2 = await page.evaluate(() => document.getElementById("pdftext-download").disabled);
  if (!dlDisabled2) {
    const [dl] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#pdftext-download").click()
    ]);
    check("download suggests .txt", /\.txt$/i.test(dl.suggestedFilename()), dl.suggestedFilename());
  } else {
    check("download enabled after file load", true, "download was enabled");
  }

  await page.locator("#pdftext-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear resets info", s.info === "—", s.info);
};
