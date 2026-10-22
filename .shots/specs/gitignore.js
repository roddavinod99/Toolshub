/* Spec: gitignore — gitignore Generator */
module.exports = async function (page, check) {
  const state = () =>
    page.evaluate(() => ({
      out: document.getElementById("gi-out").textContent,
      count: document.getElementById("gi-count").textContent,
      lines: document.getElementById("gi-lines").textContent,
      sections: Array.from(document.querySelectorAll("#gi-sections li")).map((li) => li.innerText),
      boxes: Array.from(document.querySelectorAll("#gi-groups input")).map((b) => b.id)
    }));

  let v = await state();
  check("every technology is offered", v.boxes.length >= 20, v.boxes.length);
  check("nothing is selected to begin with", v.count === "0 selected", v.count);
  check("the empty state is explained", /Pick a language/.test(v.out), v.out);

  /* node */
  await page.locator("#gi-node").check();
  await page.waitForTimeout(200);
  v = await state();
  check("one technology is selected", v.count === "1 selected", v.count);
  check("node_modules is ignored", /node_modules\//.test(v.out), v.out);
  check("the coverage folder is ignored", /coverage\//.test(v.out), v.out);
  check("the npm log is ignored", /npm-debug\.log\*/.test(v.out), v.out);
  check("the section is explained", /node_modules holds every installed package/.test(v.sections.join(" | ")),
    v.sections.join(" | "));

  /* python as well */
  await page.locator("#gi-python").check();
  await page.waitForTimeout(200);
  v = await state();
  check("two technologies are selected", v.count === "2 selected", v.count);
  check("python bytecode is ignored", /__pycache__\//.test(v.out), v.out);
  check("the virtual environment is ignored", /\.venv\//.test(v.out), v.out);
  check("both sections are explained", v.sections.length === 7, v.sections.length);

  /* the line count matches the file */
  const lineCount = await page.evaluate(() =>
    document.getElementById("gi-out").textContent.split("\n").filter((l) => l.trim() && l.charAt(0) !== "#").length
  );
  check("the line count is honest", v.lines.indexOf(lineCount + " lines") === 0, v.lines + " vs " + lineCount);

  /* macOS */
  await page.locator("#gi-macos").check();
  await page.waitForTimeout(200);
  v = await state();
  check("the macos section is added", /\.DS_Store/.test(v.out), v.out);
  check("the macos section is explained", /Finder keeps/.test(v.sections.join(" | ")), v.sections.join(" | "));

  /* windows and linux */
  await page.locator("#gi-windows").check();
  await page.locator("#gi-linux").check();
  await page.waitForTimeout(200);
  v = await state();
  check("the windows section is added", /Thumbs\.db/.test(v.out), v.out);
  check("the linux section is added", /\.Trash-/.test(v.out), v.out);

  /* an editor */
  await page.locator("#gi-jetbrains").check();
  await page.waitForTimeout(200);
  v = await state();
  check("the jetbrains section is added", /\.idea\//.test(v.out), v.out);

  /* a framework */
  await page.locator("#gi-laravel").check();
  await page.waitForTimeout(200);
  v = await state();
  check("the laravel section is added", /bootstrap\/cache\/\*\.php/.test(v.out), v.out);

  /* clearing */
  await page.locator("#gi-clear").click();
  await page.waitForTimeout(200);
  v = await state();
  check("clear all empties the list", v.count === "0 selected", v.count);
  check("clear all empties the file", /Pick a language/.test(v.out), v.out);

  /* the common stack button */
  await page.locator("#gi-common").click();
  await page.waitForTimeout(200);
  v = await state();
  check("the common stack selects something", v.count !== "0 selected", v.count);
  check("the common stack includes node", /node_modules\//.test(v.out), v.out);

  /* copy */
  await page.locator("#gi-copy").click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("the file is copied", clip.indexOf("# dependencies") >= 0 || clip.indexOf("node_modules/") >= 0,
    clip.slice(0, 60));

  /* an unselected technology contributes nothing */
  await page.locator("#gi-clear").click();
  await page.locator("#gi-go").check();
  await page.waitForTimeout(200);
  v = await state();
  check("only the chosen technology is written", v.out.indexOf("node_modules") < 0, v.out);
  check("the go rules are there", /\.exe/.test(v.out), v.out);
};
