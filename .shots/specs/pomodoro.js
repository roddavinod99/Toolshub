/* Spec: pomodoro — Pomodoro Timer */
module.exports = async function (page, check) {
  const read = () =>
    page.evaluate(() => ({
      clock: document.getElementById("pomodoro-clock").textContent,
      mode: document.getElementById("pomodoro-mode").textContent,
      startDisabled: document.getElementById("pomodoro-start").hasAttribute("disabled"),
      pauseDisabled: document.getElementById("pomodoro-pause").hasAttribute("disabled"),
      statSession: document.getElementById("pomodoro-stat-session").textContent,
      statPomodoros: document.getElementById("pomodoro-stat-pomodoros").textContent,
      statTime: document.getElementById("pomodoro-stat-time").textContent,
      progress: document.getElementById("pomodoro-progress-fill").style.width,
      work: document.getElementById("pomodoro-work").value,
      sound: document.getElementById("pomodoro-sound").checked,
      notify: document.getElementById("pomodoro-notify").checked
    }));

  /* --------------------------------------------------------------- default */

  let s = await read();
  check("the default clock shows 25:00", s.clock === "25:00", s.clock);
  check("the default mode is idle", s.mode === "idle", s.mode);
  check("the start button is enabled", s.startDisabled === false, s.startDisabled);
  check("the pause button is disabled", s.pauseDisabled === true, s.pauseDisabled);
  check("the session stat is dash", s.statSession === "—", s.statSession);
  check("the pomodoro count is zero", s.statPomodoros === "0", s.statPomodoros);
  check("the focus time is 0:00", s.statTime === "0:00", s.statTime);
  check("the progress bar is empty", s.progress === "0%", s.progress);
  check("sound is on by default", s.sound === true, s.sound);
  check("notifications are off by default", s.notify === false, s.notify);

  /* ------------------------------------------------------------- work duration */

  await page.locator("#pomodoro-work").fill("10");
  await page.waitForTimeout(300);
  s = await read();
  check("changing work minutes updates the clock when idle",
    s.clock === "10:00", s.clock);

  await page.locator("#pomodoro-work").fill("25");
  await page.waitForTimeout(300);

  /* ------------------------------------------------------------- start and pause */

  await page.locator("#pomodoro-start").click();
  await page.waitForTimeout(1500);
  s = await read();
  check("starting the timer switches to work mode", s.mode === "work", s.mode);
  check("the start button is disabled while running", s.startDisabled === true,
    s.startDisabled);
  check("the pause button is enabled while running", s.pauseDisabled === false,
    s.pauseDisabled);

  /* With a 25 minute timer, after 1.5 seconds the clock should show ~24:58. */
  check("the clock counts down from 25 minutes",
    s.clock !== "25:00" && s.clock.length === 5, s.clock);

  const startedClock = s.clock;
  await page.waitForTimeout(1500);
  s = await read();
  check("the timer keeps counting down", s.clock !== startedClock,
    s.clock + " vs " + startedClock);

  /* Pause stops the countdown. */
  await page.locator("#pomodoro-pause").click();
  await page.waitForTimeout(300);
  s = await read();
  const pausedClock = s.clock;
  await page.waitForTimeout(1500);
  s = await read();
  check("pausing freezes the clock", s.clock === pausedClock, s.clock);
  check("the start button shows resume after pause",
    await page.locator("#pomodoro-start").textContent() === "resume",
    await page.locator("#pomodoro-start").textContent());

  /* Resume continues the countdown. */
  await page.locator("#pomodoro-start").click();
  await page.waitForTimeout(1500);
  s = await read();
  check("resuming continues the countdown", s.clock !== pausedClock,
    s.clock + " vs " + pausedClock);

  /* ------------------------------------------------------------- reset */

  await page.locator("#pomodoro-reset").click();
  await page.waitForTimeout(300);
  s = await read();
  check("reset returns to idle", s.mode === "idle", s.mode);
  check("reset shows 25:00", s.clock === "25:00", s.clock);
  check("reset enables the start button", s.startDisabled === false, s.startDisabled);
  check("reset disables the pause button", s.pauseDisabled === true, s.pauseDisabled);
  check("reset clears the session stat", s.statSession === "—", s.statSession);
  check("reset clears the pomodoro count", s.statPomodoros === "0", s.statPomodoros);

  /* ------------------------------------------------------------- copy */

  await page.locator("#pomodoro-copy").click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  /* The clipboard stores CRLF; the textarea stores LF. Normalise both sides. */
  check("copy gives the stats",
    clip.replace(/\r\n/g, "\n").indexOf("Pomodoro session stats") > -1,
    clip.slice(0, 80));

  /* ------------------------------------------------------------- download */

  const download = page.waitForEvent("download");
  await page.locator("#pomodoro-download").click();
  const file = await download;
  check("the download is named pomodoro-stats.txt",
    file.suggestedFilename() === "pomodoro-stats.txt", file.suggestedFilename());
};
