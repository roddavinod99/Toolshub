/* Spec: csv-validator — CSV validator */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      status: document.getElementById("csv-status").textContent,
      rows: document.getElementById("csv-rows").textContent,
      cols: document.getElementById("csv-cols").textContent,
      issues: document.getElementById("csv-issues").textContent,
      text: document.getElementById("csv-text").value,
      delim: document.getElementById("csv-delim").value,
      header: document.getElementById("csv-header").checked
    }));

  let s = await read();
  check("empty shows zero issues", s.issues === "0", s.issues);
  check("status is dash initially", s.status === "—", s.status);

  /* valid CSV */
  await page.locator("#csv-text").fill("name,role,city\nAlice,Engineer,Berlin\nBob,Designer,Lisbon");
  await page.waitForTimeout(300);
  s = await read();
  check("valid CSV has 0 issues", s.issues === "0", s.issues);
  check("valid CSV shows 2 rows", s.rows === "2", s.rows);
  check("valid CSV shows 3 cols", s.cols === "3", s.cols);
  check("status is valid", s.status === "valid", s.status);

  /* mismatched columns */
  await page.locator("#csv-text").fill("name,role,city\nAlice,Engineer,Berlin\nBob,Designer");
  await page.waitForTimeout(300);
  s = await read();
  check("mismatch shows issue", s.issues !== "0", s.issues);
  const issueList = await page.locator("#csv-issues-list").textContent();
  check("issue list shows column mismatch", /column count/.test(issueList) || /mismatch/i.test(issueList), issueList.slice(0, 200));

  /* unbalanced quotes */
  await page.locator("#csv-text").fill('name,note\nAlice,"hello world');
  await page.waitForTimeout(300);
  s = await read();
  check("unbalanced quotes shows issue", s.issues !== "0", s.issues);

  /* switch delimiter to semicolon */
  await page.locator("#csv-delim").selectOption(";");
  await page.waitForTimeout(300);
  s = await read();
  check("delimiter is semicolon", s.delim === ";", s.delim);

  /* copy */
  await page.locator("#csv-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives CSV text", clip.includes("name") || clip.includes("Alice"), JSON.stringify(clip.slice(0, 200)));
};
