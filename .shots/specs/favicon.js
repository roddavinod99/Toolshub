/* Spec: favicon — Favicon Generator */

/* a 64x64 PNG with four flat quadrants: red, green, blue, yellow */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAVElEQVR42u3PsQkAMADDsPz/dHpDhwwtAu9GaTItfTwAAAAAAAAAAAAAAAAAAAAAAAAAAACADwHrQ5tpAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADXHfsF7R5fMRs4AAAAAElFTkSuQmCC",
  "base64"
);

module.exports = async function (page, check) {
  await page.setInputFiles("#favicon-file", {
    name: "quad.png",
    mimeType: "image/png",
    buffer: PNG
  });
  await page.waitForTimeout(1200);

  const rows = await page.locator("#favicon-rows tr").count();
  check("six png icons and one ico are listed", rows === 7, String(rows));

  const labels = await page.$$eval("#favicon-rows tr", (trs) =>
    trs.map((tr) => tr.children[0].textContent.trim())
  );
  check("every size is there",
    ["favicon 16x16", "favicon 32x32", "favicon 48x48", "apple touch 180x180",
      "pwa 192x192", "pwa 512x512", "favicon.ico"].every((l) => labels.indexOf(l) > -1),
    labels.join(","));

  /* the byte sizes are real */
  const sizes = await page.$$eval("#favicon-rows tr", (trs) =>
    trs.map((tr) => tr.children[2].textContent.trim())
  );
  check("every icon has a byte size", sizes.every((s) => /^\d[\d,]*$/.test(s)), sizes.join(","));
  check("the byte sizes are not all the same", new Set(sizes).size > 3, sizes.join(","));

  /* the icons really are the size they claim */
  const real = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll("#favicon-rows tr").forEach((tr) => {
      const img = tr.querySelector("img");
      if (!img) return;
      out.push([tr.children[0].textContent.trim(), img.naturalWidth, img.naturalHeight]);
    });
    return out;
  });
  check("the 16 pixel icon is 16 by 16", real.some((r) => r[0] === "favicon 16x16" && r[1] === 16 && r[2] === 16),
    JSON.stringify(real));
  check("the 512 pixel icon is 512 by 512", real.some((r) => r[0] === "pwa 512x512" && r[1] === 512 && r[2] === 512),
    JSON.stringify(real));

  /* the html snippet */
  const html = await page.locator("#favicon-html").innerText();
  check("the html has a favicon link", /<link rel="icon" href="\/favicon\.ico"/.test(html), html);
  check("the html has the png sizes", (html.match(/rel="icon" type="image\/png"/g) || []).length === 2, html);
  check("the html has the apple touch icon", /rel="apple-touch-icon" sizes="180x180"/.test(html), html);
  check("the html points at the manifest", /rel="manifest"/.test(html), html);

  /* the manifest snippet */
  const manifest = await page.locator("#favicon-manifest").innerText();
  let man = null;
  try {
    man = JSON.parse(manifest);
  } catch (e) {
    man = null;
  }
  check("the manifest parses", !!man, manifest.slice(0, 120));
  check("the manifest lists two icons", man && man.icons.length === 2, man ? String(man.icons.length) : "n/a");
  check("the manifest has the 512 icon as maskable",
    man && man.icons.some((i) => i.sizes === "512x512" && /maskable/.test(i.purpose)),
    man ? JSON.stringify(man.icons) : "n/a");

  /* the path is used */
  await page.locator("#favicon-path").fill("/assets");
  await page.waitForTimeout(250);
  const html2 = await page.locator("#favicon-html").innerText();
  check("the path is used in the snippet", html2.indexOf("/assets/favicon-32.png") > -1, html2);
  const manifest2 = await page.locator("#favicon-manifest").innerText();
  check("the path is used in the manifest", manifest2.indexOf("/assets/icon-192.png") > -1, manifest2);

  /* the copy buttons */
  const flat = (s) => s.replace(/\r\n/g, "\n");
  await page.locator("#favicon-copy-html").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the html copies", flat(clip) === flat(html2), clip.slice(0, 80));

  await page.locator("#favicon-copy-manifest").click();
  await page.waitForTimeout(300);
  const clip2 = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the manifest copies", flat(clip2) === flat(manifest2), clip2.slice(0, 80));

  /* download one png */
  const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await page.locator('#favicon-rows button[data-file="icon-512.png"]').click();
  const file = await dl;
  check("the png downloads", !!file, file ? file.suggestedFilename() : "no download");
  if (file) {
    check("the png is named icon-512.png", file.suggestedFilename() === "icon-512.png",
      file.suggestedFilename());
    const bytes = require("fs").readFileSync(await file.path());
    check("the png has a png signature",
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47,
      bytes.slice(0, 4).toString("hex"));
    check("the png carries the 512 width",
      bytes.readUInt32BE(16) === 512 && bytes.readUInt32BE(20) === 512,
      bytes.slice(16, 24).toString("hex"));
  }

  /* download the ico and check the container by hand */
  const dl2 = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await page.locator('#favicon-rows button[data-file="favicon.ico"]').click();
  const ico = await dl2;
  check("the ico downloads", !!ico, ico ? ico.suggestedFilename() : "no download");
  if (ico) {
    const bytes = require("fs").readFileSync(await ico.path());
    check("the ico is named favicon.ico", ico.suggestedFilename() === "favicon.ico",
      ico.suggestedFilename());
    check("the ico header says two pictures",
      bytes.readUInt16LE(0) === 0 && bytes.readUInt16LE(2) === 1 && bytes.readUInt16LE(4) === 2,
      bytes.slice(0, 6).toString("hex"));
    check("the first directory entry is 32 by 32",
      bytes[6] === 32 && bytes[7] === 32, bytes.slice(6, 16).toString("hex"));
    check("the second directory entry is 16 by 16",
      bytes[22] === 16 && bytes[23] === 16, bytes.slice(22, 32).toString("hex"));
    check("the directory says 32 bits per pixel",
      bytes.readUInt16LE(12) === 32 && bytes.readUInt16LE(28) === 32,
      bytes.slice(6, 38).toString("hex"));
    const offset = bytes.readUInt32LE(18);
    check("the first picture starts after the directory", offset === 6 + 32,
      String(offset));
    check("the picture data is a png",
      bytes[offset] === 0x89 && bytes[offset + 1] === 0x50, bytes.slice(offset, offset + 4).toString("hex"));
  }
};
