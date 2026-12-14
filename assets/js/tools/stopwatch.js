/* ==========================================================================
   DevstackIO Tools — Stopwatch
   Counts elapsed time up, with laps that split the run into parts. The
   elapsed time comes from performance.now(), the monotonic clock, so it
   does not jump when the system clock is changed and it does not drift.
   Everything runs in this tab.
   ========================================================================== */

(function () {
  "use strict";

  var STORE_KEY = "stopwatch.state";

  /* -------------------------------------------------------------- formats */

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function pad3(n) {
    return n < 10 ? "00" + n : n < 100 ? "0" + n : String(n);
  }

  /* "01:23.456", or "01:02:03.456" once the run passes an hour. */
  function formatClock(ms) {
    var total = Math.max(0, Math.floor(ms));
    var hours = Math.floor(total / 3600000);
    var minutes = Math.floor((total % 3600000) / 60000);
    var seconds = Math.floor((total % 60000) / 1000);
    var millis = total % 1000;
    if (hours > 0) {
      return pad2(hours) + ":" + pad2(minutes) + ":" + pad2(seconds) + "." + pad3(millis);
    }
    return pad2(minutes) + ":" + pad2(seconds) + "." + pad3(millis);
  }

  /* ---------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Stopwatch</b><span class="dat" id="sw-state">stopped</span></div>' +
      '<div class="pane-b">' +

      '<div class="out out--big" id="sw-clock" style="font-size:var(--step-3);text-align:center">' +
      "00:00.000</div>" +

      '<div class="btn-row" style="margin-top:14px">' +
      '<button class="btn btn--primary" type="button" id="sw-start">start</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sw-stop" disabled>stop</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sw-lap" disabled>lap</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sw-reset">reset</button>' +
      "</div>" +

      '<div class="field" style="margin-top:14px">' +
      '<div class="callout" data-tone="ok" id="sw-note">Press start to begin. Press lap to split the run.</div>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Laps</b>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="sw-copy">copy</button></div>' +
      "</div>" +
      '<div class="pane-b">' +

      '<p class="hint" id="sw-empty">No laps yet. A lap records the time since the last one ' +
      "and the running total.</p>" +

      '<div class="tbl-wrap" id="sw-laps-wrap" hidden>' +
      '<table class="tbl tbl--tight"><thead><tr>' +
      "<th>lap</th><th>split</th><th>total</th>" +
      "</tr></thead><tbody id=\"sw-laps\"></tbody></table>" +
      "</div>" +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      clock: root.querySelector("#sw-clock"),
      state: root.querySelector("#sw-state"),
      start: root.querySelector("#sw-start"),
      stop: root.querySelector("#sw-stop"),
      lap: root.querySelector("#sw-lap"),
      reset: root.querySelector("#sw-reset"),
      copy: root.querySelector("#sw-copy"),
      note: root.querySelector("#sw-note"),
      empty: root.querySelector("#sw-empty"),
      lapsWrap: root.querySelector("#sw-laps-wrap"),
      laps: root.querySelector("#sw-laps")
    };

    /* ---------------------------------------------------------------- state */

    var state = {
      elapsedMs: 0,
      runStartPerf: 0,
      running: false,
      laps: [],
      ticker: null
    };

    function elapsed() {
      if (!state.running) return state.elapsedMs;
      return state.elapsedMs + (performance.now() - state.runStartPerf);
    }

    function save() {
      TK.save(STORE_KEY, {
        elapsedMs: state.running ? elapsed() : state.elapsedMs,
        runStartWall: state.running ? Date.now() : 0,
        running: state.running,
        laps: state.laps
      });
    }

    function setStateLabel(text) {
      el.state.textContent = text;
    }

    function paintClock() {
      el.clock.textContent = formatClock(elapsed());
    }

    function renderLaps() {
      if (!state.laps.length) {
        el.empty.hidden = false;
        el.lapsWrap.hidden = true;
        el.laps.innerHTML = "";
        return;
      }
      el.empty.hidden = true;
      el.lapsWrap.hidden = false;
      el.laps.innerHTML = state.laps
        .map(function (lap) {
          return (
            "<tr><td>Lap " + lap.n + "</td><td>" + formatClock(lap.split) +
            "</td><td>" + formatClock(lap.total) + "</td></tr>"
          );
        })
        .join("");
    }

    function stopTicker() {
      if (state.ticker !== null) {
        window.clearInterval(state.ticker);
        state.ticker = null;
      }
    }

    function startTicker() {
      stopTicker();
      state.ticker = window.setInterval(paintClock, 50);
    }

    /* --------------------------------------------------------------- actions */

    function start() {
      if (state.running) return;
      state.running = true;
      state.runStartPerf = performance.now();
      setStateLabel("running");
      el.start.setAttribute("disabled", "disabled");
      el.stop.removeAttribute("disabled");
      el.lap.removeAttribute("disabled");
      el.note.setAttribute("data-tone", "ok");
      el.note.textContent = "Running. Press lap to split the run, stop to hold the time.";
      startTicker();
      paintClock();
      save();
      TK.announce("Stopwatch started.");
    }

    function stop() {
      if (!state.running) return;
      state.elapsedMs = elapsed();
      state.running = false;
      stopTicker();
      setStateLabel("stopped");
      el.start.removeAttribute("disabled");
      el.start.textContent = "start";
      el.stop.setAttribute("disabled", "disabled");
      el.lap.setAttribute("disabled", "disabled");
      el.note.setAttribute("data-tone", "ok");
      el.note.textContent = "Stopped at " + formatClock(state.elapsedMs) + ".";
      paintClock();
      save();
      TK.announce("Stopwatch stopped at " + formatClock(state.elapsedMs) + ".");
    }

    function lap() {
      if (!state.running) return;
      var total = elapsed();
      var previous = state.laps.length
        ? state.laps[state.laps.length - 1].total
        : 0;
      state.laps.push({
        n: state.laps.length + 1,
        split: total - previous,
        total: total
      });
      renderLaps();
      paintClock();
      save();
      var latest = state.laps[state.laps.length - 1];
      TK.announce(
        "Lap " + latest.n + ", split " + formatClock(latest.split) +
        ", total " + formatClock(latest.total) + "."
      );
    }

    function reset() {
      stopTicker();
      state.running = false;
      state.elapsedMs = 0;
      state.runStartPerf = 0;
      state.laps = [];
      setStateLabel("stopped");
      el.start.removeAttribute("disabled");
      el.start.textContent = "start";
      el.stop.setAttribute("disabled", "disabled");
      el.lap.setAttribute("disabled", "disabled");
      el.note.setAttribute("data-tone", "ok");
      el.note.textContent = "Press start to begin. Press lap to split the run.";
      renderLaps();
      paintClock();
      TK.save(STORE_KEY, null);
      TK.announce("Stopwatch reset.");
    }

    function lapsText() {
      return state.laps
        .map(function (lap) {
          return (
            "Lap " + lap.n + "  split " + formatClock(lap.split) +
            "  total " + formatClock(lap.total)
          );
        })
        .join("\n");
    }

    /* --------------------------------------------------------------- wiring */

    el.start.addEventListener("click", start);
    el.stop.addEventListener("click", stop);
    el.lap.addEventListener("click", lap);
    el.reset.addEventListener("click", reset);

    el.copy.addEventListener("click", function () {
      if (!state.laps.length) {
        TK.toast("No laps to copy yet");
        return;
      }
      TK.copy(lapsText()).then(
        function () { TK.toast("Laps copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    /* --------------------------------------------------------------- restore */

    var saved = TK.load(STORE_KEY, null);
    if (saved && typeof saved === "object") {
      state.laps = Array.isArray(saved.laps) ? saved.laps : [];
      renderLaps();
      if (saved.running) {
        /* performance.now() restarts with every document, so the time the
           stopwatch ran while the page was closed is added from the wall
           clock and the rest is measured from now on. */
        var away = saved.runStartWall ? Math.max(0, Date.now() - saved.runStartWall) : 0;
        state.elapsedMs = (saved.elapsedMs || 0) + away;
        state.runStartPerf = performance.now();
        state.running = true;
        setStateLabel("running");
        el.start.setAttribute("disabled", "disabled");
        el.stop.removeAttribute("disabled");
        el.lap.removeAttribute("disabled");
        el.note.setAttribute("data-tone", "ok");
        el.note.textContent = "Running — this stopwatch was restored after the reload.";
        startTicker();
      } else {
        state.elapsedMs = saved.elapsedMs || 0;
      }
      paintClock();
    } else {
      renderLaps();
      paintClock();
    }
  }

  render.about =
    "<p><b>What it does.</b> A stopwatch counts elapsed time up. Press start, press lap " +
    "to split the run into parts, and press stop to hold the time. Each lap shows the " +
    "time since the previous lap and the running total.</p>" +
    "<p><b>Why it does not drift.</b> The elapsed time is measured with " +
    "performance.now(), the browser's monotonic clock, not by counting ticks. Changing " +
    "the system clock or a busy tab cannot make the stopwatch jump.</p>" +
    "<p><b>If you close the tab.</b> A running stopwatch is kept in this browser, so " +
    "reopening the page picks it up and adds the time that passed while it was closed. " +
    "The laps are kept too.</p>" +
    "<p><b>Privacy.</b> The stopwatch runs in this page. Nothing is uploaded, and the " +
    "only thing kept in local storage is the stopwatch itself.</p>";

  TK.mount("stopwatch", render);
})();
