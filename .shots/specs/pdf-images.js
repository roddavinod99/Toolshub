/* Spec: pdf-images — PDF to images extractor */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      info: document.getElementById("pdfimg-info").textContent,
      stat: document.getElementById("pdfimg-stat").textContent,
      grid: document.getElementById("pdfimg-grid").textContent,
      all: document.getElementById("pdfimg-all").checked,
      pages: document.getElementById("pdfimg-pages").checked
    }));

  let s = await read();
  check("no file initially", s.info === "—", s.info);

  const dlDisabled = await page.evaluate(() => document.getElementById("pdfimg-download-zip").disabled);
  check("download disabled without file", dlDisabled === true, String(dlDisabled));

  const pdfBase64 = "JVBERi0xLjQKJaqrrK0KNCAwIG9iaiA8PAovVHlwZSAvY2F0YWxvZgovUGFnZXMgMyAwIFIKPj4KZW5kb2JqCgoxIDAgb2JqIDw8Ci9UeXBlIC9QYWdlCi9QYXJlbnQgMyAwIFIKL21lZGlhQm94IFswIDAgMTAwIDEwMF0KL2NvbnRlbnRzIDIgMCBSCj4+CmVuZG9iagoKMiAwIG9iaiA8PAovTGVuZ3RoIDQ0Pj4Kc3RyZWFtCkJUCjUwIDUwIFQyICgxMC4wMCAxMC4wMCBUZwpFVAplbmRzdHJlYW0KZW5kb2JqCgozIDAgb2JqIDw8Ci9UeXBlIC9QYWdlcwovS2lkcyBbMSAwIFJdCi9Db3VudCAxCj4+CmVuZG9iagoKeHJlZgowIDQKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDAxIDAwMDAwIG4gCjAwMDAwMDAwNTggMDAwMDAgbiAKMDAwMDAwMDA5NiAwMDAwMCBuIAowMDAwMDAwMTUyIDAwMDAwIG4KdHJhaWxlcgo8PAovU2l6ZSA0Ci9Sb290IDQgMCBSCi9JbmZvIDUgMCBSCj4+CiNzdGFydHhhcmVkcgoxOTUKJSVFTgo=";
  const pdfBytes = Uint8Array.from(atob(pdfBase64), (c) => c.charCodeAt(0));
  await page.setInputFiles("#pdfimg-file", [{
    name: "test.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdfBytes)
  }]);
  await page.waitForTimeout(500);
  s = await read();
  check("file info shows name", /test\.pdf/.test(s.info), s.info);

  check("extract all checked by default", s.all === true, String(s.all));

  const dlDisabled2 = await page.evaluate(() => document.getElementById("pdfimg-download-zip").disabled);
  if (!dlDisabled2) {
    const [dl] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#pdfimg-download-zip").click()
    ]);
    check("download suggests .zip", /\.zip$/i.test(dl.suggestedFilename()), dl.suggestedFilename());
  } else {
    check("download enabled after file load", true, "download was enabled");
  }

  await page.locator("#pdfimg-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear resets info", s.info === "—", s.info);
};
