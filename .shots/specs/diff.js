/* Spec: diff — Text Diff */
module.exports = async function (page, check) {
  const A = "one\ntwo\nthree";
  const B = "one\ntwo changed\nthree\nfour";

  await page.locator("#df-a").fill(A);
  await page.locator("#df-b").fill(B);
  await page.waitForTimeout(350);

  let s = await page.evaluate(() => ({
    added: document.getElementById("df-added").textContent,
    removed: document.getElementById("df-removed").textContent,
    same: document.getElementById("df-same").textContent,
    hunks: document.getElementById("df-hunks").textContent,
    similar: document.getElementById("df-similar").textContent,
    summary: document.getElementById("df-summary").textContent
  }));
  check("counts two added lines", s.added === "2", s.added);
  check("counts one removed line", s.removed === "1", s.removed);
  check("counts two unchanged lines", s.same === "2", s.same);
  check("counts two hunks", s.hunks === "2", s.hunks);
  check("computes the match percentage", s.similar === "40%", s.similar);
  check("writes a summary", /added/.test(s.summary) && /removed/.test(s.summary),
    s.summary);

  /* the unified view marks additions and removals */
  let marks = await page.evaluate(() => ({
    add: document.querySelectorAll("#df-out .df-row--add").length,
    del: document.querySelectorAll("#df-out .df-row--del").length,
    same: document.querySelectorAll("#df-out .df-row--same").length,
    text: document.getElementById("df-out").innerText
  }));
  check("the unified view marks two additions", marks.add === 2, marks.add);
  check("the unified view marks one removal", marks.del === 1, marks.del);
  check("the unified view marks the unchanged lines", marks.same === 2, marks.same);
  check("the changed line is in the output", /two changed/.test(marks.text),
    marks.text.slice(0, 80));

  /* side by side */
  await page.locator("#df-view-side").click();
  await page.waitForTimeout(250);
  marks = await page.evaluate(() => ({
    sides: document.querySelectorAll("#df-out .df-side").length,
    heads: document.querySelectorAll("#df-out .df-head div").length,
    add: document.querySelectorAll("#df-out .df-row--add").length,
    del: document.querySelectorAll("#df-out .df-row--del").length
  }));
  check("side by side has two columns", marks.heads === 2, marks.heads);
  check("side by side pairs the lines", marks.sides === 8, marks.sides);
  check("side by side still marks additions", marks.add === 2, marks.add);
  check("side by side still marks removals", marks.del === 1, marks.del);

  /* the word view */
  await page.locator("#df-a").fill("the quick fox");
  await page.locator("#df-b").fill("the slow fox");
  await page.locator("#df-view-words").click();
  await page.waitForTimeout(250);
  marks = await page.evaluate(() => ({
    add: document.querySelectorAll("#df-out .df-w-add").length,
    del: document.querySelectorAll("#df-out .df-w-del").length,
    text: document.getElementById("df-out").innerText
  }));
  check("the word view marks the new words", marks.add > 0, marks.add);
  check("the word view marks the old words", marks.del > 0, marks.del);
  check("the word view keeps the text", /the .* fox/.test(marks.text),
    marks.text.slice(0, 80));

  /* back to unified for the copy test */
  await page.locator("#df-a").fill(A);
  await page.locator("#df-b").fill(B);
  await page.locator("#df-view-unified").click();
  await page.waitForTimeout(250);

  /* the swap button */
  await page.locator("#df-swap").click();
  await page.waitForTimeout(300);
  const swapped = await page.evaluate(() => ({
    a: document.getElementById("df-a").value,
    b: document.getElementById("df-b").value,
    added: document.getElementById("df-added").textContent,
    removed: document.getElementById("df-removed").textContent
  }));
  check("swap exchanges the two boxes", swapped.a === B && swapped.b === A,
    swapped.a.slice(0, 20) + " | " + swapped.b.slice(0, 20));
  check("swap reverses the counts",
    swapped.added === "1" && swapped.removed === "2",
    swapped.added + "/" + swapped.removed);

  /* swap back so the patch below is the original direction */
  await page.locator("#df-swap").click();
  await page.waitForTimeout(300);

  /* the copy button writes a patch */
  await page.locator("#df-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  const patch = clip.replace(/\r\n/g, "\n");
  check("copies a unified patch", /^--- A\n\+\+\+ B\n/.test(patch), patch.slice(0, 40));
  check("the patch marks the removal", /^-two$/m.test(patch), patch.slice(0, 120));
  check("the patch marks the addition", /^\+two changed$/m.test(patch),
    patch.slice(0, 160));

  /* whitespace only changes */
  await page.locator("#df-a").fill("a  b");
  await page.locator("#df-b").fill("a b");
  await page.waitForTimeout(300);
  let same = await page.locator("#df-same").innerText();
  check("whitespace is a change by default", same === "0", same);
  await page.locator("#df-ws").check();
  await page.waitForTimeout(300);
  same = await page.locator("#df-same").innerText();
  check("whitespace can be ignored", same === "1", same);
};
