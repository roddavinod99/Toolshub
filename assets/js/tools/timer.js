/* ==========================================================================
   Devstackio Tools — Countdown Timer
   A single countdown to zero: set any length of time, start it, pause it,
   and get a sound when it ends. The countdown is driven by the clock
   (Date.now), not by counting ticks, so a throttled background tab or a
   slow machine cannot make it drift. Everything runs in this tab.
   ========================================================================== */

(function () {
  "use strict";

  var STORE_KEY = "timer.state";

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
    /* The context starts suspended until the reader interacts with the
       page. Start is a click, so this resumes it. */
    if (ctx.state === "suspended" && ctx.resume) ctx.resume();
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playEndSound() {
    beep(880, 0.18);
    window.setTimeout(function () { beep(880, 0.18); }, 320);
    window.setTimeout(function () { beep(1174.66, 0.32); }, 640);
  }

  /* -------------------------------------------------------------- formats */

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatClock(totalSeconds) {
    var s = Math.max(0, Math.round(totalSeconds));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    return pad2(h) + ":" + pad2(m) + ":" + pad2(sec);
  }

  /* "4 min 32 sec" reads better than "272" in the legend. */
  function formatSpan(totalSeconds) {
    var s = Math.max(0, Math.round(totalSeconds));
    if (s < 60) return s + " sec";
    var m = Math.floor(s / 60);
    var rest = s % 60;
    if (m < 60) return m + " min" + (rest ? " " + rest + " sec" : "");
    var h = Math.floor(m / 60);
    var mins = m % 60;
    return h + " hr" + (mins ? " " + mins + " min" : "");
  }

  function formatClockTime(ms) {
    try {
      return new Date(ms).toLocaleTimeString();
    } catch (e) {
      return "";
    }
  }

  /* ---------------------------------------------------------------- render */

  function render(root) {
    var PRESETS = [
      { label: "1 min", m: 1 },
      { label: "5 min", m: 5 },
      { label: "10 min", m: 10 },
      { label: "25 min", m: 25 },
      { label: "1 hour", m: 60 }
    ];

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Set the time</b></div>' +
      '<div class="pane-b">' +

      '<div class="grid3">' +
      '<div class="field"><label class="lbl" for="timer-h"><span>hours</span></label>' +
      '<input class="inp" id="timer-h" type="number" inputmode="numeric" min="0" max="99" step="1" value="0"></div>' +
      '<div class="field"><label class="lbl" for="timer-m"><span>minutes</span></label>' +
      '<input class="inp" id="timer-m" type="number" inputmode="numeric" min="0" max="59" step="1" value="0"></div>' +
      '<div class="field"><label class="lbl" for="timer-s"><span>seconds</span></label>' +
      '<input class="inp" id="timer-s" type="number" inputmode="numeric" min="0" max="59" step="1" value="0"></div>' +
      "</div>" +
      '<p class="hint">Type the length of the countdown and press start. The timer keeps ' +
      "counting if you change tab, and picks up where it left off after a reload.</p>" +

      '<div class="field"><div class="lbl"><span>presets</span></div>' +
      '<div class="chips">' +
      PRESETS.map(function (p) {
        return '<button class="chip" type="button" data-m="' + p.m + '">' + p.label + "</button>";
      }).join("") +
      "</div></div>" +

      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="timer-sound" checked> sound when it finishes</label>' +
      "</div>" +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="timer-start">start</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="timer-pause" disabled>pause</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="timer-reset">reset</button>' +
      "</div>" +

      '<div class="field" id="timer-error-box" hidden>' +
      '<div class="callout" data-tone="bad" id="timer-error"></div>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Countdown</b><span class="dat" id="timer-state">ready</span></div>' +
      '<div class="pane-b">' +

      '<div class="out out--big" id="timer-clock" style="font-size:var(--step-3);text-align:center">' +
      "00:00:00</div>" +

      '<div class="meter" id="timer-meter" style="margin-top:12px"><i></i></div>' +
      '<div class="meter-legend"><span id="timer-elapsed">0 sec elapsed</span>' +
      '<span id="timer-ends">not running</span></div>' +

      '<div class="statgrid" style="margin-top:16px">' +
      '<div class="stat"><b id="timer-stat-left">—</b><span>left</span></div>' +
      '<div class="stat"><b id="timer-stat-elapsed">—</b><span>elapsed</span></div>' +
      '<div class="stat stat--sig"><b id="timer-stat-end">—</b><span>ends at</span></div>' +
      "</div>" +

      '<div class="field" style="margin-top:14px">' +
      '<div class="callout" data-tone="ok" id="timer-note">Type a time, then press start.</div>' +
      "</div>" +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      h: root.querySelector("#timer-h"),
      m: root.querySelector("#timer-m"),
      s: root.querySelector("#timer-s"),
      sound: root.querySelector("#timer-sound"),
      start: root.querySelector("#timer-start"),
      pause: root.querySelector("#timer-pause"),
      reset: root.querySelector("#timer-reset"),
      errorBox: root.querySelector("#timer-error-box"),
      error: root.querySelector("#timer-error"),
      clock: root.querySelector("#timer-clock"),
      state: root.querySelector("#timer-state"),
      meter: root.querySelector("#timer-meter"),
      meterFill: root.querySelector("#timer-meter i"),
      elapsed: root.querySelector("#timer-elapsed"),
      ends: root.querySelector("#timer-ends"),
      statLeft: root.querySelector("#timer-stat-left"),
      statElapsed: root.querySelector("#timer-stat-elapsed"),
      statEnd: root.querySelector("#timer-stat-end"),
      note: root.querySelector("#timer-note")
    };

    /* ---------------------------------------------------------------- state */

    var state = {
      total: 0,
      remaining: 0,
      deadline: 0,
      running: false,
      paused: false,
      ticker: null,
      releaseWakeLock: null
    };

    function save() {
      if (!state.running && state.remaining <= 0 && state.total <= 0) {
        TK.save(STORE_KEY, null);
        return;
      }
      TK.save(STORE_KEY, {
        total: state.total,
        remaining: state.remaining,
        deadline: state.deadline,
        running: state.running,
        paused: state.paused
      });
    }

    function setStateLabel(text) {
      el.state.textContent = text;
    }

    function lockInputs(locked) {
      el.h.disabled = locked;
      el.m.disabled = locked;
      el.s.disabled = locked;
    }

    function paintClock(seconds) {
      el.clock.textContent = formatClock(seconds);
    }

    function paintProgress() {
      var done = state.total > 0 ? state.total - state.remaining : 0;
      var pct = state.total > 0 ? Math.min(100, Math.max(0, (done / state.total) * 100)) : 0;
      el.meterFill.style.width = pct.toFixed(2) + "%";
      el.meter.setAttribute("data-tone", pct >= 100 ? "bad" : pct >= 75 ? "warn" : "ok");
      el.elapsed.textContent = formatSpan(done) + " elapsed";
      el.ends.textContent = state.deadline
        ? "ends at " + formatClockTime(state.deadline)
        : "not running";
      el.statLeft.textContent = state.total > 0 ? formatSpan(state.remaining) : "—";
      el.statElapsed.textContent = state.total > 0 ? formatSpan(done) : "—";
      el.statEnd.textContent = state.deadline ? formatClockTime(state.deadline) : "—";
    }

    function clearError() {
      el.errorBox.hidden = true;
      el.error.textContent = "";
    }

    function showError(text) {
      el.errorBox.hidden = false;
      el.error.textContent = text;
      TK.announce(text);
    }

    function releaseWake() {
      if (state.releaseWakeLock) {
        try {
          state.releaseWakeLock();
        } catch (e) {
          /* the lock may already be gone */
        }
        state.releaseWakeLock = null;
      }
    }

    function stopTicker() {
      if (state.ticker !== null) {
        window.clearInterval(state.ticker);
        state.ticker = null;
      }
    }

    function startTicker() {
      stopTicker();
      state.ticker = window.setInterval(tick, 200);
    }

    /* ------------------------------------------------------------ countdown */

    function secondsFromInputs() {
      var h = parseInt(el.h.value, 10);
      var m = parseInt(el.m.value, 10);
      var s = parseInt(el.s.value, 10);
      if (!isFinite(h) || h < 0) h = 0;
      if (!isFinite(m) || m < 0) m = 0;
      if (!isFinite(s) || s < 0) s = 0;
      return h * 3600 + m * 60 + s;
    }

    function tick() {
      if (!state.running) return;
      var left = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
      state.remaining = left;
      if (left <= 0) {
        finish();
        return;
      }
      paintClock(left);
      paintProgress();
    }

    function start() {
      clearError();
      if (state.running) return;

      /* A paused countdown carries on with the time that was left. A fresh
         one takes the length from the three fields. */
      var duration;
      if (state.paused && state.remaining > 0) {
        duration = state.remaining;
      } else {
        duration = secondsFromInputs();
        state.total = duration;
        state.remaining = duration;
      }

      if (duration <= 0) {
        showError("Set a time of at least one second before starting the timer.");
        setStateLabel("ready");
        return;
      }

      state.deadline = Date.now() + duration * 1000;
      state.running = true;
      state.paused = false;
      setStateLabel("running");
      el.start.setAttribute("disabled", "disabled");
      el.pause.removeAttribute("disabled");
      lockInputs(true);
      el.note.setAttribute("data-tone", "ok");
      el.note.textContent = "Counting down.";
      startTicker();
      paintClock(state.remaining);
      paintProgress();
      save();
      TK.announce("Timer started at " + formatClock(state.remaining) + ".");

      /* Keep the screen awake while the countdown runs, where the browser
         supports it. The timer works without it. */
      if (!state.releaseWakeLock && TK.wakeLock) {
        TK.wakeLock().then(function (release) {
          state.releaseWakeLock = release;
        });
      }
    }

    function pause() {
      if (!state.running) return;
      state.remaining = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
      state.running = false;
      state.paused = true;
      stopTicker();
      releaseWake();
      setStateLabel("paused");
      el.start.removeAttribute("disabled");
      el.start.textContent = "resume";
      el.pause.setAttribute("disabled", "disabled");
      lockInputs(false);
      el.note.setAttribute("data-tone", "warn");
      el.note.textContent =
        "Paused with " + formatSpan(state.remaining) + " left. Press resume to carry on.";
      paintClock(state.remaining);
      paintProgress();
      save();
      TK.announce("Timer paused with " + formatSpan(state.remaining) + " left.");
    }

    function reset() {
      stopTicker();
      releaseWake();
      state.running = false;
      state.paused = false;
      state.total = 0;
      state.remaining = 0;
      state.deadline = 0;
      setStateLabel("ready");
      el.start.removeAttribute("disabled");
      el.start.textContent = "start";
      el.pause.setAttribute("disabled", "disabled");
      lockInputs(false);
      clearError();
      el.note.setAttribute("data-tone", "ok");
      el.note.textContent = "Type a time, then press start.";
      paintClock(0);
      paintProgress();
      save();
      TK.announce("Timer reset.");
    }

    function finish() {
      stopTicker();
      releaseWake();
      state.running = false;
      state.paused = false;
      state.remaining = 0;
      state.deadline = 0;
      setStateLabel("time is up");
      el.start.removeAttribute("disabled");
      el.start.textContent = "start";
      el.pause.setAttribute("disabled", "disabled");
      lockInputs(false);
      paintClock(0);
      paintProgress();
      el.note.setAttribute("data-tone", "bad");
      el.note.textContent =
        "The countdown finished. The timer is back at zero — set a new time to run it again.";
      TK.save(STORE_KEY, null);
      if (el.sound.checked) playEndSound();
      TK.announce("Time is up. The countdown finished.");
    }

    /* --------------------------------------------------------------- wiring */

    [el.h, el.m, el.s].forEach(function (input) {
      TK.on(input, "input", function () {
        if (state.running) return;
        clearError();
        var total = secondsFromInputs();
        state.total = total;
        state.remaining = total;
        state.deadline = 0;
        state.paused = false;
        paintClock(total);
        paintProgress();
        setStateLabel("ready");
        save();
      });
    });

    root.querySelectorAll(".chip[data-m]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        if (state.running) return;
        el.h.value = "0";
        el.m.value = chip.getAttribute("data-m");
        el.s.value = "0";
        el.h.dispatchEvent(new Event("input"));
        TK.toast(chip.textContent + " set");
      });
    });

    el.start.addEventListener("click", start);
    el.pause.addEventListener("click", pause);
    el.reset.addEventListener("click", reset);

    /* --------------------------------------------------------------- restore */

    var saved = TK.load(STORE_KEY, null);
    if (saved && typeof saved === "object" && saved.total > 0) {
      state.total = saved.total;
      state.remaining = saved.remaining;
      state.deadline = saved.deadline || 0;

      if (saved.running && state.deadline > Date.now()) {
        state.running = true;
        state.paused = false;
        state.remaining = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
        setStateLabel("running");
        el.start.setAttribute("disabled", "disabled");
        el.pause.removeAttribute("disabled");
        lockInputs(true);
        el.note.setAttribute("data-tone", "ok");
        el.note.textContent = "Counting down — this timer was restored after the reload.";
        startTicker();
        paintClock(state.remaining);
        paintProgress();
        TK.announce("Timer restored and still running.");
      } else if (saved.running) {
        /* It ran out while the page was closed. */
        state.remaining = 0;
        state.deadline = 0;
        setStateLabel("ready");
        el.note.setAttribute("data-tone", "warn");
        el.note.textContent =
          "The countdown finished while this page was closed. Set a new time to run it again.";
        paintClock(0);
        paintProgress();
        TK.save(STORE_KEY, null);
      } else if (saved.paused) {
        state.paused = true;
        setStateLabel("paused");
        el.start.textContent = "resume";
        paintClock(state.remaining);
        paintProgress();
      } else {
        setStateLabel("paused");
        el.start.textContent = "resume";
        paintClock(state.remaining);
        paintProgress();
      }
    } else {
      paintClock(0);
      paintProgress();
    }
  }

  render.about =
    "<p><b>What it does.</b> A single countdown to zero. Type hours, minutes and " +
    "seconds, press start, and the clock counts down to nothing. Pause it, resume it, " +
    "or reset it to zero and set a new time.</p>" +
    "<p><b>Why it does not drift.</b> The countdown is worked out from the clock on " +
    "your device, not by counting ticks. A busy tab or a slow computer cannot make the " +
    "timer lose seconds.</p>" +
    "<p><b>If you close the tab.</b> A running countdown is kept in this browser, so " +
    "reopening the page picks it up where it stopped. If the countdown ran out while " +
    "the page was closed, the page says so instead of pretending it is still running. " +
    "A closed tab cannot make a sound.</p>" +
    "<p><b>The sound.</b> Three short tones through the Web Audio API, which every " +
    "current browser supports. Turn it off with the checkbox if you do not want it.</p>" +
    "<p><b>Privacy.</b> The timer runs in this page. Nothing is uploaded, and the " +
    "only thing kept in local storage is the countdown itself.</p>";

  TK.mount("timer", render);
})();
