/* Spec: wheel-of-names — Wheel of Names
   The two things that matter here are geometric: every label belongs to the
   wheel, and the slice under the pointer is the slice that was announced.
   Both were wrong before the rebuild, so both are asserted directly from the
   rendered state rather than from the tool's own bookkeeping. */
module.exports = async function (page, check) {
  const settle = () =>
    page.waitForFunction(
      () => !document.getElementById("wo-stage").classList.contains("is-spinning"),
      null,
      { timeout: 15000 }
    );

  const read = () =>
    page.evaluate(() => {
      const stage = document.getElementById("wo-stage");
      const names = document
        .getElementById("wo-names")
        .value.split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const n = names.length;
      const rot = parseFloat(stage.getAttribute("data-rotation") || "0");
      const slice = n ? 360 / n : 360;
      /* conic slices start at twelve o'clock and run clockwise, so the slice
         under the pointer is the one at (-rotation) mod 360 */
      const atPointer = ((-rot % 360) + 360) % 360;
      const idx = n ? Math.floor(atPointer / slice) : -1;

      return {
        names,
        n,
        rot,
        atPointer,
        winner: document.getElementById("wo-winner").textContent.trim(),
        winnerIdx: Number(stage.getAttribute("data-winner-index")),
        pointerName: n ? names[idx] : null,
        pointerIdx: idx,
        slices: document.querySelectorAll(".wo-slice").length,
        labels: document.querySelectorAll(".wo-label").length,
        labelsInGroup: Array.from(document.querySelectorAll(".wo-label")).every(
          (t) => t.parentNode && t.parentNode.id === "wo-rot"
        ),
        count: document.getElementById("wo-count").textContent.trim(),
        spins: document.getElementById("wo-stat-spins").textContent.trim(),
        hist: document.querySelectorAll("#wo-hist .chip").length
      };
    });

  const labelGeometry = () =>
    page.evaluate(() => {
      const svg = document.querySelector("#wo-wheel svg");
      if (!svg) return null;
      const box = svg.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      const radius = box.width / 2;
      const dists = Array.from(document.querySelectorAll(".wo-label")).map((t) => {
        const b = t.getBoundingClientRect();
        return Math.hypot(b.left + b.width / 2 - cx, b.top + b.height / 2 - cy);
      });
      return {
        radius,
        count: dists.length,
        allInside: dists.every((d) => d <= radius + 2),
        spread: dists.length ? Math.max.apply(null, dists) - Math.min.apply(null, dists) : 0,
        first: dists[0] || 0
      };
    });

  /* a previous run may have saved a list; the defaults are part of the test */
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(300);

  /* ------------------------------------------------------------ defaults */

  let s = await read();
  check("starts with default names", s.n > 0, s.n);
  check("count chip matches the list", s.count === String(s.n), s.count + " vs " + s.n);
  check("winner starts as a dash", s.winner === "—", s.winner);
  check("one slice per name", s.slices === s.n, s.slices + " slices, " + s.n + " names");
  check("one label per name", s.labels === s.n, s.labels);

  /* ------------------------------------------------------------ geometry */

  await page.locator("#wo-names").fill("Asha\nBen\nClara\nDiego");
  await page.waitForTimeout(300);
  s = await read();
  check("four names parsed", s.n === 4, s.n);
  check("four slices drawn", s.slices === 4, s.slices);
  check("labels live inside the rotating wheel", s.labelsInGroup, s.labelsInGroup);

  const geo = await labelGeometry();
  check("every label sits inside the wheel", geo && geo.allInside,
    geo ? "radius " + Math.round(geo.radius) : "no svg");
  check("labels share one radius", geo && geo.spread < geo.radius * 0.08,
    geo ? "spread " + geo.spread.toFixed(1) + " of " + Math.round(geo.radius) : "no svg");

  /* --------------------------------------------------------- the spin */

  const before = await page.evaluate(() => {
    const t = document.querySelector(".wo-label");
    const b = t.getBoundingClientRect();
    return { x: b.left, y: b.top };
  });

  await page.locator("#wo-spin").click();
  await settle();
  await page.waitForTimeout(150);
  s = await read();

  check("wheel turns at least two full turns", s.rot > 720, Math.round(s.rot));
  check("a winner is announced", s.winner !== "—" && s.winner !== "spinning", s.winner);
  check("winner is one of the names", s.names.indexOf(s.winner) > -1, s.winner);
  check("slice under the pointer is the winner",
    s.pointerName === s.winner,
    "pointer has " + s.pointerName + " (idx " + s.pointerIdx +
      "), announced " + s.winner + " (idx " + s.winnerIdx + ")");
  check("announced index matches the drawn winner",
    s.names[s.winnerIdx] === s.winner,
    s.winnerIdx + " -> " + s.names[s.winnerIdx]);
  check("spins counter moved", s.spins === "1 spin", s.spins);
  check("winner slice is highlighted",
    await page.evaluate(() => document.querySelectorAll(".wo-slice--win").length === 1),
    "highlighted slices");

  const after = await page.evaluate(() => {
    const t = document.querySelector(".wo-label");
    const b = t.getBoundingClientRect();
    return { x: b.left, y: b.top };
  });
  check("labels rotate with the wheel",
    Math.hypot(after.x - before.x, after.y - before.y) > 2,
    "moved " + Math.hypot(after.x - before.x, after.y - before.y).toFixed(1) + "px");

  /* ------------------------------------------------- two names, odd count */

  await page.locator("#wo-names").fill("Heads\nTails");
  await page.waitForTimeout(300);
  await page.locator("#wo-spin").click();
  await settle();
  await page.waitForTimeout(150);
  s = await read();
  check("two-name wheel still lands on the pointer",
    s.pointerName === s.winner, s.pointerName + " vs " + s.winner);
  check("two-name winner is valid", ["Heads", "Tails"].indexOf(s.winner) > -1, s.winner);

  /* ------------------------------------------------------------ copy */

  const clip = await page.evaluate(() =>
    navigator.clipboard.readText().catch(() => "")
  );
  await page.locator("#wo-copy").click();
  await page.waitForTimeout(200);
  const copied = await page.evaluate(() =>
    navigator.clipboard.readText().catch(() => "")
  );
  check("copy gives the winner", copied === s.winner, copied || "(empty, was " + clip + ")");

  /* ----------------------------------------------------------- history */

  s = await read();
  check("history records both spins", s.hist === 2, s.hist);

  await page.locator("#wo-hist-copy").click();
  await page.waitForTimeout(200);
  const histText = await page.evaluate(() =>
    navigator.clipboard.readText().catch(() => "")
  );
  check("history copies as a numbered list",
    /^1\. .+\n2\. .+$/m.test(histText) || /^1\. /.test(histText),
    JSON.stringify(histText));

  /* ------------------------------------------- reduced motion, edge cases */

  await page.emulateMedia({ reducedMotion: "reduce" });

  /* a single name is a full circle and still wins */
  await page.locator("#wo-names").fill("Solo");
  await page.waitForTimeout(300);
  s = await read();
  check("single name draws one slice", s.slices === 1, s.slices);
  await page.locator("#wo-spin").click();
  await settle();
  await page.waitForTimeout(150);
  s = await read();
  check("single name wins", s.winner === "Solo", s.winner);
  check("single-name pointer agrees", s.pointerName === "Solo", s.pointerName);

  /* eliminate mode removes the winner after the reveal */
  await page.locator("#wo-names").fill("Ann\nBob\nCara");
  await page.waitForTimeout(300);
  await page.locator("#wo-eliminate").check();
  await page.locator("#wo-spin").click();
  await settle();
  const eliminated = await read();
  await page.waitForTimeout(1500);
  s = await read();
  check("eliminate removes exactly one name", s.n === 2, s.n);
  check("eliminate removes the winner", s.names.indexOf(eliminated.winner) === -1,
    eliminated.winner + " still in " + s.names.join(","));
  await page.locator("#wo-eliminate").uncheck();

  /* many names: labels are dropped, the maths is not */
  const many = [];
  for (let i = 1; i <= 70; i++) many.push("P" + i);
  await page.locator("#wo-names").fill(many.join("\n"));
  await page.waitForTimeout(350);
  s = await read();
  check("70 names draw 70 slices", s.slices === 70, s.slices);
  check("labels are dropped above the limit", s.labels === 0, s.labels);
  await page.locator("#wo-spin").click();
  await settle();
  await page.waitForTimeout(150);
  s = await read();
  check("70-name wheel still lands on the pointer",
    s.pointerName === s.winner, s.pointerName + " vs " + s.winner);

  /* --------------------------------------------------------- empty + reset */

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator("#wo-reset").click();
  await page.waitForTimeout(300);
  s = await read();
  check("reset clears the list", s.n === 0, s.n);
  check("reset clears the winner", s.winner === "—", s.winner);
  check("reset clears the history", s.hist === 0, s.hist);
  check("empty wheel shows a prompt",
    (await page.locator(".wo-empty").innerText()).length > 5,
    await page.locator(".wo-empty").innerText());

  await page.locator("#wo-spin").click();
  await page.waitForTimeout(300);
  s = await read();
  check("spinning an empty wheel keeps the dash", s.winner === "—", s.winner);
  const toast = await page.evaluate(() => {
    const t = document.querySelector(".tb-toast");
    return t ? t.textContent : "";
  });
  check("empty spin explains itself", /add names/i.test(toast), toast);
};
