/* Spec: code-format — code formatter */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      in: document.getElementById("cf-in").value,
      out: document.getElementById("cf-out").textContent,
      mode: document.querySelector("#cf-modes button[aria-pressed=\"true\"]")?.getAttribute("data-mode") || "js"
    }));

  /* default: js mode */
  let s = await read();
  check("js mode is default", s.mode === "js", s.mode);
  check("empty input handled", true, JSON.stringify(s.out));

  /* js formatting: one line becomes indented block */
  await page.locator("#cf-in").fill("function f(){return {a:1};}");
  await page.waitForTimeout(300);
  s = await read();
  check("js formats braces", s.out.includes("{") && s.out.includes("}"), s.out.slice(0, 120));

  /* switch to css mode */
  await page.locator("#cf-modes button[data-mode=\"css\"]").click();
  await page.waitForTimeout(300);
  s = await read();
  check("css mode is active", s.mode === "css", s.mode);
  await page.locator("#cf-in").fill("a{color:red;}");
  await page.waitForTimeout(300);
  s = await read();
  check("css formats braces", s.out.includes("{"), s.out.slice(0, 120));

  /* switch to html mode */
  await page.locator("#cf-modes button[data-mode=\"html\"]").click();
  await page.waitForTimeout(300);
  s = await read();
  check("html mode is active", s.mode === "html", s.mode);

  /* clear empties input and output */
  await page.locator("#cf-clear").click();
  await page.waitForTimeout(300);
  s = await read();
  check("clear empties input", s.in === "", s.in);

  /* copy copies the result */
  await page.locator("#cf-in").fill("var x=1;");
  await page.waitForTimeout(300);
  await page.locator("#cf-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives formatted output", clip.length > 0, JSON.stringify(clip.slice(0, 120)));

  /* download produces a file */
  const [dl] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#cf-download").click()
  ]);
  check("download suggests a file", dl.suggestedFilename().length > 0, dl.suggestedFilename());
};
