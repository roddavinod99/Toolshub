/* ==========================================================================
   DevstackIO Tools — Timestamp Converter
   Turn a Unix timestamp into a date, or a date into a timestamp, in UTC and
   in the browser's own time zone. Handles dates before 1970 and past 2038.
   ========================================================================== */

(function () {
  "use strict";

  var MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function pad(n, len) {
    var s = String(Math.abs(n));
    while (s.length < (len || 2)) s = "0" + s;
    return (n < 0 ? "-" : "") + s;
  }

  /* A number below this is read as seconds, above it as milliseconds.
     1e11 seconds is the year 5138, 1e11 milliseconds is 1973. */
  var SECOND_LIMIT = 1e11;

  function offsetText(d) {
    var mins = -d.getTimezoneOffset();
    var sign = mins < 0 ? "-" : "+";
    var m = Math.abs(mins);
    return "UTC" + sign + pad(Math.floor(m / 60)) + ":" + pad(m % 60);
  }

  function localIso(d) {
    return (
      d.getFullYear() +
      "-" +
      pad(d.getMonth() + 1) +
      "-" +
      pad(d.getDate()) +
      "T" +
      pad(d.getHours()) +
      ":" +
      pad(d.getMinutes()) +
      ":" +
      pad(d.getSeconds()) +
      "." +
      pad(d.getMilliseconds(), 3) +
      offsetText(d).replace("UTC", "")
    );
  }

  function localLong(d) {
    return (
      DAYS[d.getDay()] +
      ", " +
      MONTHS[d.getMonth()] +
      " " +
      d.getDate() +
      ", " +
      d.getFullYear() +
      " " +
      pad(d.getHours()) +
      ":" +
      pad(d.getMinutes()) +
      ":" +
      pad(d.getSeconds()) +
      " " +
      offsetText(d)
    );
  }

  /* Read whatever the user typed into a Date. */
  function readInput(text, unit) {
    var raw = String(text == null ? "" : text).trim();
    if (!raw) return { ok: false, error: "Nothing to convert yet." };

    var asNumber = /^-?\d+(\.\d+)?$/.test(raw);

    if (asNumber) {
      var n = parseFloat(raw);
      var millis;
      if (unit === "s") millis = n * 1000;
      else if (unit === "ms") millis = n;
      else millis = Math.abs(n) < SECOND_LIMIT ? n * 1000 : n;
      if (!isFinite(millis)) return { ok: false, error: "That number is too large to be a timestamp." };
      var d = new Date(millis);
      if (isNaN(d.getTime())) return { ok: false, error: "That is not a timestamp the calendar can hold." };
      return { ok: true, date: d, unit: unit === "auto" ? (Math.abs(n) < SECOND_LIMIT ? "s" : "ms") : unit };
    }

    /* Not a number: read it as a date. An ISO string that names a zone is
       handed to the browser's own parser so the offset is honoured; the rest
       go through the shared date helper, which reads bare dates as local. */
    var zoned = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})$/i.test(raw);
    var parsed = null;
    if (zoned) {
      var native = new Date(raw.replace(" ", "T"));
      if (!isNaN(native.getTime())) parsed = native;
    }
    if (!parsed) parsed = TDA.parse(raw);
    if (!parsed) return { ok: false, error: "That is neither a timestamp nor a date I can read." };
    var local = new Date(parsed.getTime());
    if (isNaN(local.getTime())) return { ok: false, error: "That date is out of range." };
    return { ok: true, date: local, unit: "date" };
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input</b><span id="ts-unit-out" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ts-input"><span>timestamp or date</span></label>' +
      '<input class="inp" id="ts-input" type="text" value="" spellcheck="false" ' +
      'autocomplete="off" placeholder="1710000000, 1710000000000 or 2024-03-09T16:00:00Z">' +
      '<p class="hint">Leave it empty for a live clock. A whole number is read as a Unix timestamp; anything else is read as a date.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ts-unit"><span>read the number as</span></label>' +
      '<select class="sel" id="ts-unit">' +
      '<option value="auto">auto detect</option>' +
      '<option value="s">seconds</option>' +
      '<option value="ms">milliseconds</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ts-epoch"><span>epoch milliseconds</span></label>' +
      '<input class="inp" id="ts-epoch" type="text" spellcheck="false" autocomplete="off" ' +
      'placeholder="paste milliseconds here">' +
      '<p class="hint">Paste milliseconds and the date above updates.</p>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--sm" type="button" id="ts-now">use now</button>' +
      '<button class="btn btn--sm" type="button" id="ts-epoch-now">epoch now</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="ts-zone" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="out out--big" id="ts-headline">—</div>' +
      '<div class="statgrid" id="ts-stats" style="margin-top:14px">' +
      '<div class="stat"><span>epoch seconds</span><b id="ts-seconds">—</b></div>' +
      '<div class="stat"><span>epoch millis</span><b id="ts-millis">—</b></div>' +
      '<div class="stat"><span>day of week</span><b id="ts-dow">—</b></div>' +
      '<div class="stat"><span>week number</span><b id="ts-week">—</b></div>' +
      '<div class="stat"><span>day of year</span><b id="ts-doy">—</b></div>' +
      '<div class="stat"><span>utc offset</span><b id="ts-offset">—</b></div>' +
      '<div class="stat"><span>leap year</span><b id="ts-leap">—</b></div>' +
      '<div class="stat"><span>days in month</span><b id="ts-dim">—</b></div>' +
      "</div>" +
      '<div class="out-line" style="margin-top:10px"><span>iso 8601 utc</span>' +
      '<b class="mono" id="ts-iso">—</b>' +
      '<button class="copy" type="button" data-copy="iso">copy</button></div>' +
      '<div class="out-line"><span>iso 8601 local</span>' +
      '<b class="mono" id="ts-isolocal">—</b>' +
      '<button class="copy" type="button" data-copy="isolocal">copy</button></div>' +
      '<div class="out-line"><span>rfc 1123</span>' +
      '<b class="mono" id="ts-rfc">—</b>' +
      '<button class="copy" type="button" data-copy="rfc">copy</button></div>' +
      '<div class="out-line"><span>local form</span>' +
      '<b class="mono" id="ts-local">—</b>' +
      '<button class="copy" type="button" data-copy="local">copy</button></div>' +
      "</div>" +
      '<div class="pane-h"><b>Live clock</b><span id="ts-live-date" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="out out--big" id="ts-live">—</div>' +
      '<div class="out-line" style="margin-top:10px"><span>epoch seconds</span>' +
      '<b class="mono" id="ts-live-seconds">—</b>' +
      '<button class="copy" type="button" data-copy="live-seconds">copy</button></div>' +
      '<div class="out-line"><span>epoch millis</span>' +
      '<b class="mono" id="ts-live-millis">—</b></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#ts-input"),
      unit: root.querySelector("#ts-unit"),
      unitOut: root.querySelector("#ts-unit-out"),
      epoch: root.querySelector("#ts-epoch"),
      now: root.querySelector("#ts-now"),
      epochNow: root.querySelector("#ts-epoch-now"),
      headline: root.querySelector("#ts-headline"),
      zone: root.querySelector("#ts-zone"),
      seconds: root.querySelector("#ts-seconds"),
      millis: root.querySelector("#ts-millis"),
      iso: root.querySelector("#ts-iso"),
      isoLocal: root.querySelector("#ts-isolocal"),
      rfc: root.querySelector("#ts-rfc"),
      local: root.querySelector("#ts-local"),
      dow: root.querySelector("#ts-dow"),
      week: root.querySelector("#ts-week"),
      doy: root.querySelector("#ts-doy"),
      offset: root.querySelector("#ts-offset"),
      leap: root.querySelector("#ts-leap"),
      dim: root.querySelector("#ts-dim"),
      live: root.querySelector("#ts-live"),
      liveDate: root.querySelector("#ts-live-date"),
      liveSeconds: root.querySelector("#ts-live-seconds"),
      liveMillis: root.querySelector("#ts-live-millis")
    };

    function blank() {
      el.headline.textContent = "—";
      el.seconds.textContent = "—";
      el.millis.textContent = "—";
      el.iso.textContent = "—";
      el.isoLocal.textContent = "—";
      el.rfc.textContent = "—";
      el.local.textContent = "—";
      el.dow.textContent = "—";
      el.week.textContent = "—";
      el.doy.textContent = "—";
      el.offset.textContent = "—";
      el.leap.textContent = "—";
      el.dim.textContent = "—";
      el.zone.textContent = "—";
      el.unitOut.textContent = "—";
    }

    function paint(snapshotMs) {
      var raw = el.input.value;
      var live = !String(raw).trim();
      var res;

      if (live) {
        res = {
          ok: true,
          date: new Date(snapshotMs == null ? Date.now() : snapshotMs),
          unit: "live"
        };
      } else {
        res = readInput(raw, el.unit.value);
      }

      if (!res.ok) {
        blank();
        el.headline.textContent = res.error;
        el.headline.style.color = "var(--bad)";
        el.headline.style.fontSize = "";
        return;
      }
      el.headline.style.color = "";
      el.headline.style.fontSize = "";
      var d = res.date;
      var ms = d.getTime();
      var secs = Math.floor(ms / 1000);

      if (live) paintLive(d);

      el.headline.textContent = localLong(d);
      el.zone.textContent = offsetText(d);
      el.unitOut.textContent =
        res.unit === "live" ? "live clock" : res.unit === "date" ? "read as a date" : "read as " + res.unit;
      el.seconds.textContent = String(secs);
      el.millis.textContent = String(ms);
      el.iso.textContent = d.toISOString();
      el.isoLocal.textContent = localIso(d);
      el.rfc.textContent = d.toUTCString();
      el.local.textContent = d.toString();
      el.dow.textContent = DAYS[d.getDay()];
      var wk = TDA.isoWeek(d);
      el.week.textContent = wk.week + " of " + wk.year;
      el.doy.textContent = TDA.dayOfYear(d) + " of " + TDA.daysInYear(d.getFullYear());
      el.offset.textContent = offsetText(d);
      el.leap.textContent = TDA.isLeap(d.getFullYear()) ? "yes" : "no";
      el.dim.textContent = String(TDA.daysInMonth(d.getFullYear(), d.getMonth()));

      if (!live) {
        TK.announce("Converted: " + el.headline.textContent + ", " + el.zone.textContent);
      }
    }

    var update = TK.debounce(function () {
      paint(Date.now());
    }, 90);

    el.input.addEventListener("input", update);
    el.unit.addEventListener("change", function () {
      paint(Date.now());
    });
    el.epoch.addEventListener(
      "input",
      TK.debounce(function () {
        var v = el.epoch.value.trim();
        if (!v) return;
        el.input.value = v;
        el.unit.value = "ms";
        paint();
      }, 120)
    );
    el.now.addEventListener("click", function () {
      el.input.value = "";
      el.epoch.value = "";
      el.unit.value = "auto";
      paint(Date.now());
    });
    el.epochNow.addEventListener("click", function () {
      el.input.value = String(Date.now());
      el.unit.value = "ms";
      paint();
    });

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      var what = btn.getAttribute("data-copy");
      if (what === "live-seconds") TK.copyFrom(btn, el.liveSeconds.textContent);
      else if (what === "iso") TK.copyFrom(btn, el.iso.textContent);
      else if (what === "isolocal") TK.copyFrom(btn, el.isoLocal.textContent);
      else if (what === "rfc") TK.copyFrom(btn, el.rfc.textContent);
      else if (what === "local") TK.copyFrom(btn, el.local.textContent);
    });

    function paintLive(d) {
      el.live.textContent =
        d.getFullYear() +
        "-" +
        pad(d.getMonth() + 1) +
        "-" +
        pad(d.getDate()) +
        " " +
        pad(d.getHours()) +
        ":" +
        pad(d.getMinutes()) +
        ":" +
        pad(d.getSeconds()) +
        "  " +
        offsetText(d);
      el.liveDate.textContent = DAYS[d.getDay()];
      el.liveSeconds.textContent = String(Math.floor(d.getTime() / 1000));
      el.liveMillis.textContent = String(d.getTime());
    }

    /* One snapshot per tick drives the reference clock and, when the input is
       empty, every result row. Each tick reads the device clock instead of
       counting intervals, so a throttled tab catches up when it returns. */
    function tick() {
      if (document.hidden) return;
      var nowMs = Date.now();
      if (!el.input.value.trim()) {
        paint(nowMs);
      } else {
        paintLive(new Date(nowMs));
      }
    }

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) tick();
    });

    if (el.input.value.trim()) paint();
    tick();
    setInterval(tick, 1000);
  }

  render.about =
    "<p><b>What a timestamp is.</b> A Unix timestamp counts seconds since " +
    "1970-01-01T00:00:00Z, the moment the epoch began. A timestamp of zero is " +
    "the epoch itself, negative numbers are before it, and the counter has no " +
    "upper bound, so years past 2038 are ordinary numbers rather than a " +
    "special case. A millisecond timestamp is the same instant counted in " +
    "thousandths, which is what JavaScript's <code>Date</code> stores.</p>" +
    "<p><b>Reading the input.</b> Leave the field empty and the tool runs as a " +
    "live clock, rebuilding every row from one snapshot of the device clock " +
    "each second. Type a timestamp or a date to pin the result; clear the " +
    "field to go live again. A whole number is read as a timestamp and " +
    "anything else is handed to the date parser. With auto detect on, a " +
    "number below one hundred billion is read as seconds and a larger one as " +
    "milliseconds, which separates the two for every date between 1973 and " +
    "the year 5138. The offset shown is the browser's own zone, so the same " +
    "page reads differently in Berlin and in Singapore.</p>" +
    "<p><b>Privacy.</b> Everything is computed in this tab. The clock is driven " +
    "by the browser's timer and no request leaves the page.</p>";

  TK.mount("timestamp", render);
})();
