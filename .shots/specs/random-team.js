/* Spec: random-team — Random Team Maker */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      names: document.getElementById("rt-stat-names").textContent,
      teams: document.getElementById("rt-stat-teams").textContent,
      size: document.getElementById("rt-stat-size").textContent,
      teamSize: document.getElementById("rt-team-size").value,
      teamCount: document.querySelectorAll("#rt-teams .field").length
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("starts with zero names", s.names === "0", s.names);
  check("starts with zero teams", s.teams === "0", s.teams);

  /* --------------------------------------------------------------- enter names */

  await page.locator("#rt-names").fill("Alice\nBob\nCharlie\nDiana\nEve");
  await page.waitForTimeout(300);
  s = await read();
  check("five names parsed", s.names === "5", s.names);
  check("team size default 2", s.teamSize === "2", s.teamSize);
  check("three teams (2,2,1)", s.teamCount === 3, s.teamCount);

  /* --------------------------------------------------------------- change team size */

  await page.locator("#rt-team-size").fill("3");
  await page.waitForTimeout(300);
  s = await read();
  check("two teams (3,2) with size 3", s.teamCount === 2, s.teamCount);

  /* --------------------------------------------------------------- shuffle */

  await page.locator("#rt-shuffle").click();
  await page.waitForTimeout(300);
  s = await read();
  check("shuffle keeps same team count", s.teamCount === 2, s.teamCount);

  /* --------------------------------------------------------------- copy */

  await page.locator("#rt-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copy gives team list",
    clip.indexOf("Random Teams") > -1 && clip.indexOf("Team A") > -1,
    clip.slice(0, 80));
};
