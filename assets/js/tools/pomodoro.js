/* ==========================================================================
   Devstackio Tools — Pomodoro Timer
   A work and break timer for the Pomodoro technique. Configure work and
   break intervals, run sessions, and track completed pomodoros. Audio and
   browser notifications are opt-in and run entirely in this tab.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- audio */

  var AUDIO_CTX = null;

  function ensureAudio() {
    if (AUDIO_CTX) return AUDIO_CTX;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      AUDIO_CTX = new Ctx();
    } catch (e) {
      return null;
    }
    return AUDIO_CTX;
  }

  function beep(freq, duration) {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playSessionSound() {
    beep(523.25, 0.15);
    setTimeout(function () { beep(659.25, 0.15); }, 180);
  }

  /* -------------------------------------------------------------- formats */

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatSeconds(seconds) {
    var m = Math.floor(seconds / 60);
    var s = seconds % 60;
    return pad(m) + ":" + pad(s);
  }

  function secondsFromMinutes(minutes) {
    return Math.round(minutes * 60);
  }

  /* -------------------------------------------------------------- notify */

  function requestNotificationPermission() {
    if (!window.Notification) return Promise.resolve(false);
    if (window.Notification.permission === "granted") return Promise.resolve(true);
    if (window.Notification.permission === "denied") return Promise.resolve(false);
    return window.Notification.requestPermission().then(function (perm) {
      return perm === "granted";
    });
  }

  function showNotification(title, body) {
    if (!window.Notification || window.Notification.permission !== "granted") return;
    try {
      new Notification(title, { body: body });
    } catch (e) {
      /* Notification blocked silently. */
    }
  }

  /* -------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Timer</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="pomodoro-work"><span>work (minutes)</span></label>' +
      '<input class="inp" id="pomodoro-work" type="number" min="1" max="120" step="1" value="25">' +
      '<p class="hint">Length of a focused work session.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="pomodoro-short"><span>short break (minutes)</span></label>' +
      '<input class="inp" id="pomodoro-short" type="number" min="1" max="60" step="1" value="5">' +
      '<p class="hint">Short break between work sessions.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="pomodoro-long"><span>long break (minutes)</span></label>' +
      '<input class="inp" id="pomodoro-long" type="number" min="1" max="120" step="1" value="15">' +
      '<p class="hint">Long break after every fourth work session.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="pomodoro-target"><span>session target</span></label>' +
      '<input class="inp" id="pomodoro-target" type="number" min="0" max="50" step="1" value="4">' +
      '<p class="hint">Work sessions before the timer stops. Zero means unlimited.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="pomodoro-sound" checked> sound on session end</label>' +
      '<label class="chk" style="margin-left:14px"><input type="checkbox" id="pomodoro-notify"> browser notifications</label>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:14px">' +
      '<button class="btn btn--primary" type="button" id="pomodoro-start">start</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="pomodoro-pause" disabled>pause</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="pomodoro-reset">reset</button>' +
      '</div>' +

      '</div>' +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Session</b><span id="pomodoro-mode" class="dat">idle</span></div>' +
      '<div class="pane-b">' +

      '<div id="pomodoro-clock" style="font-family:var(--ff-mono);font-size:72px;line-height:1;text-align:center;margin:26px 0;letter-spacing:-0.05em">25:00</div>' +

      '<div id="pomodoro-progress" style="width:100%;height:12px;background:var(--panel-2);border-radius:6px;overflow:hidden;margin-bottom:14px">' +
      '<div id="pomodoro-progress-fill" style="width:0%;height:100%;background:var(--signal);transition:width 1s linear"></div>' +
      '</div>' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="pomodoro-stat-session">—</b><span>session</span></div>' +
      '<div class="stat"><b id="pomodoro-stat-pomodoros">0</b><span>pomodoros</span></div>' +
      '<div class="stat"><b id="pomodoro-stat-time">0:00</b><span>focus time</span></div>' +
      "</div>" +

      '<div class="note">A pomodoro is 25 minutes of focused work followed by a 5 minute break. After four pomodoros, take a longer break.</div>' +

      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="pomodoro-copy">copy stats</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="pomodoro-download">download stats</button>' +
      '</div>' +

      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      work: root.querySelector("#pomodoro-work"),
      short: root.querySelector("#pomodoro-short"),
      long: root.querySelector("#pomodoro-long"),
      target: root.querySelector("#pomodoro-target"),
      sound: root.querySelector("#pomodoro-sound"),
      notify: root.querySelector("#pomodoro-notify"),
      start: root.querySelector("#pomodoro-start"),
      pause: root.querySelector("#pomodoro-pause"),
      reset: root.querySelector("#pomodoro-reset"),
      copy: root.querySelector("#pomodoro-copy"),
      download: root.querySelector("#pomodoro-download"),
      clock: root.querySelector("#pomodoro-clock"),
      mode: root.querySelector("#pomodoro-mode"),
      progressFill: root.querySelector("#pomodoro-progress-fill"),
      statSession: root.querySelector("#pomodoro-stat-session"),
      statPomodoros: root.querySelector("#pomodoro-stat-pomodoros"),
      statTime: root.querySelector("#pomodoro-stat-time")
    };

    /* ------------------------------------------------------------- state */

    var state = {
      running: false,
      mode: "idle",
      timeLeft: 0,
      totalTime: 0,
      pomodoros: 0,
      sessionIndex: 0,
      intervalId: null,
      startTime: null,
      pausedAt: null,
      totalWorkSeconds: 0,
      lastWorkTick: null
    };

    function modeLabel(mode) {
      if (mode === "work") return "work";
      if (mode === "short") return "short break";
      if (mode === "long") return "long break";
      return "idle";
    }

    function secondsForMode(mode) {
      if (mode === "work") return secondsFromMinutes(Number(el.work.value) || 25);
      if (mode === "short") return secondsFromMinutes(Number(el.short.value) || 5);
      if (mode === "long") return secondsFromMinutes(Number(el.long.value) || 15);
      return 0;
    }

    function nextMode(currentMode) {
      if (currentMode === "work") {
        var pomodoros = state.pomodoros + 1;
        var target = Number(el.target.value) || 0;
        if (target > 0 && pomodoros % target === 0) return "long";
        return "short";
      }
      return "work";
    }

    function updateStats() {
      el.statSession.textContent = state.sessionIndex === 0 ? "—" : String(state.sessionIndex);
      el.statPomodoros.textContent = String(state.pomodoros);
      var focusMinutes = Math.floor(state.totalWorkSeconds / 60);
      var focusSeconds = state.totalWorkSeconds % 60;
      el.statTime.textContent = focusMinutes + ":" + pad(focusSeconds);
    }

    function startSession(mode) {
      state.mode = mode;
      state.timeLeft = secondsForMode(mode);
      state.totalTime = state.timeLeft;
      state.running = true;
      state.intervalId = null;
      state.startTime = Date.now();
      state.pausedAt = null;
      state.lastWorkTick = null;

      el.mode.textContent = modeLabel(mode);
      el.start.setAttribute("disabled", "disabled");
      el.start.textContent = "start";
      el.pause.removeAttribute("disabled");
      el.work.disabled = true;
      el.short.disabled = true;
      el.long.disabled = true;
      el.target.disabled = true;

      tick();
      scheduleTick();
    }

    function pauseSession() {
      if (!state.running) return;
      state.running = false;
      state.pausedAt = Date.now();
      if (state.intervalId) {
        clearInterval(state.intervalId);
        state.intervalId = null;
      }
      el.start.removeAttribute("disabled");
      el.start.textContent = "resume";
      el.pause.setAttribute("disabled", "disabled");
    }

    function resumeSession() {
      if (state.running) return;
      state.running = true;
      state.startTime = Date.now() - (state.totalTime - state.timeLeft) * 1000;
      state.pausedAt = null;
      state.lastWorkTick = null;
      el.start.setAttribute("disabled", "disabled");
      el.start.textContent = "start";
      el.pause.removeAttribute("disabled");
      scheduleTick();
    }

    function resetSession() {
      if (state.intervalId) {
        clearInterval(state.intervalId);
        state.intervalId = null;
      }
      state.running = false;
      state.mode = "idle";
      state.timeLeft = 0;
      state.totalTime = 0;
      state.pomodoros = 0;
      state.sessionIndex = 0;
      state.totalWorkSeconds = 0;
      state.startTime = null;
      state.pausedAt = null;
      state.lastWorkTick = null;

      el.mode.textContent = "idle";
      el.clock.textContent = formatSeconds(secondsForMode("work"));
      el.progressFill.style.width = "0%";
      el.statSession.textContent = "—";
      el.statPomodoros.textContent = "0";
      el.statTime.textContent = "0:00";

      el.start.removeAttribute("disabled");
      el.start.textContent = "start";
      el.pause.setAttribute("disabled", "disabled");
      el.work.disabled = false;
      el.short.disabled = false;
      el.long.disabled = false;
      el.target.disabled = false;
    }

    function tick() {
      if (!state.running) return;
      var now = Date.now();
      var elapsed = Math.floor((now - state.startTime) / 1000);
      var remaining = state.totalTime - elapsed;
      if (remaining < 0) remaining = 0;
      state.timeLeft = remaining;

      el.clock.textContent = formatSeconds(remaining);
      var pct = state.totalTime > 0 ? Math.round((1 - remaining / state.totalTime) * 100) : 0;
      el.progressFill.style.width = pct + "%";

      if (state.mode === "work") {
        if (state.lastWorkTick === null) state.lastWorkTick = now;
        var workElapsed = Math.floor((now - state.lastWorkTick) / 1000);
        if (workElapsed > 0) {
          state.totalWorkSeconds += workElapsed;
          state.lastWorkTick = now;
        }
      } else {
        state.lastWorkTick = null;
      }

      if (remaining <= 0) {
        sessionComplete();
        return;
      }
    }

    function scheduleTick() {
      if (state.intervalId) clearInterval(state.intervalId);
      state.intervalId = setInterval(tick, 250);
    }

    function sessionComplete() {
      if (state.intervalId) {
        clearInterval(state.intervalId);
        state.intervalId = null;
      }
      state.running = false;

      if (state.mode === "work") {
        state.pomodoros++;
        state.sessionIndex++;
      } else {
        state.sessionIndex++;
      }

      var target = Number(el.target.value) || 0;
      if (target > 0 && state.pomodoros >= target) {
        el.mode.textContent = "complete";
        el.clock.textContent = "0:00";
        el.progressFill.style.width = "100%";
        el.start.setAttribute("disabled", "disabled");
        el.pause.setAttribute("disabled", "disabled");
        el.statSession.textContent = "complete";
        el.statPomodoros.textContent = String(state.pomodoros);
        var focusMinutes = Math.floor(state.totalWorkSeconds / 60);
        var focusSeconds = state.totalWorkSeconds % 60;
        el.statTime.textContent = focusMinutes + ":" + pad(focusSeconds);
        if (state.sound.checked) playSessionSound();
        requestNotificationPermission().then(function (granted) {
          if (granted) showNotification("Pomodoro complete", "You reached your session target of " + target + " pomodoros.");
        });
        return;
      }

      var next = nextMode(state.mode);
      if (state.sound.checked) playSessionSound();
      requestNotificationPermission().then(function (granted) {
        if (granted) {
          var title = next === "work" ? "Break over — time to focus" : "Session complete — " + modeLabel(next);
          var body = next === "work" ? "Start your next work session." : "Your " + modeLabel(next) + " is ready.";
          showNotification(title, body);
        }
      });

      setTimeout(function () {
        startSession(next);
      }, 1500);

      updateStats();
    }

    /* ------------------------------------------------------------- events */

    el.start.addEventListener("click", function () {
      if (state.running) {
        resumeSession();
        return;
      }
      if (state.mode === "idle") {
        startSession("work");
      } else {
        resumeSession();
      }
    });

    el.pause.addEventListener("click", function () {
      pauseSession();
    });

    el.reset.addEventListener("click", function () {
      resetSession();
    });

    [el.work, el.short, el.long, el.target].forEach(function (node) {
      node.addEventListener("input", function () {
        if (!state.running && state.mode === "idle") {
          el.clock.textContent = formatSeconds(secondsForMode("work"));
          el.progressFill.style.width = "0%";
        }
      });
    });

    el.copy.addEventListener("click", function () {
      var text =
        "Pomodoro session stats\n" +
        "======================\n" +
        "Work duration: " + el.work.value + " minutes\n" +
        "Short break: " + el.short.value + " minutes\n" +
        "Long break: " + el.long.value + " minutes\n" +
        "Session target: " + (el.target.value || "unlimited") + "\n" +
        "Sessions completed: " + state.sessionIndex + "\n" +
        "Pomodoros completed: " + state.pomodoros + "\n" +
        "Focus time: " + el.statTime.textContent + "\n";
      TK.copyFrom(el.copy, text);
    });

    el.download.addEventListener("click", function () {
      var text =
        "Pomodoro session stats\n" +
        "======================\n" +
        "Work duration: " + el.work.value + " minutes\n" +
        "Short break: " + el.short.value + " minutes\n" +
        "Long break: " + el.long.value + " minutes\n" +
        "Session target: " + (el.target.value || "unlimited") + "\n" +
        "Sessions completed: " + state.sessionIndex + "\n" +
        "Pomodoros completed: " + state.pomodoros + "\n" +
        "Focus time: " + el.statTime.textContent + "\n";
      TK.download("pomodoro-stats.txt", text, "text/plain;charset=utf-8");
    });

    /* Initialise the clock display. */
    el.clock.textContent = formatSeconds(secondsForMode("work"));

    /* Request notification permission on load (silent if denied). */
    requestNotificationPermission();
  }

  render.about =
    "<p><b>How it works.</b> A pomodoro is a block of focused work followed by "
    + "a short break. After every fourth pomodoro you take a longer break. "
    + "Set the work and break lengths, choose how many sessions to run, then "
    + "press start. The timer counts down and switches sessions automatically.</p>"
    + "<p><b>Audio and notifications.</b> When a session ends, the timer can "
    + "play a two-tone beep and show a browser notification. Both are opt-in: "
    + "sound is on by default, notifications require your permission and never "
    + "send data anywhere.</p>"
    + "<p><b>Privacy.</b> The timer runs entirely in this tab. Nothing is "
    + "uploaded or stored.</p>";

  TK.mount("pomodoro", render);
})();
