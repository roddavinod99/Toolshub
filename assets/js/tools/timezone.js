/* ==========================================================================
   Devstackio Tools — time zone converter
   One wall-clock moment in a source zone, shown in eight target zones with
   the offset, abbreviation and calendar-day change. Uses the browser's own
   Intl time zone database, including daylight saving rules.
   ========================================================================== */

(function () {
  "use strict";

  var FALLBACK = [
    "UTC", "Africa/Cairo", "Africa/Johannesburg", "Africa/Lagos",
    "America/Anchorage", "America/Bogota", "America/Chicago", "America/Denver",
    "America/Los_Angeles", "America/Mexico_City", "America/New_York",
    "America/Phoenix", "America/Sao_Paulo", "America/Toronto",
    "Asia/Bangkok", "Asia/Dubai", "Asia/Hong_Kong", "Asia/Jakarta",
    "Asia/Kolkata", "Asia/Seoul", "Asia/Shanghai", "Asia/Singapore",
    "Asia/Tokyo", "Australia/Adelaide", "Australia/Brisbane",
    "Australia/Melbourne", "Australia/Perth", "Australia/Sydney",
    "Europe/Amsterdam", "Europe/Berlin", "Europe/Dublin", "Europe/Istanbul",
    "Europe/Lisbon", "Europe/London", "Europe/Madrid", "Europe/Moscow",
    "Europe/Paris", "Europe/Rome", "Europe/Stockholm", "Europe/Zurich",
    "Pacific/Auckland", "Pacific/Honolulu", "Pacific/Fiji"
  ];

  var TARGETS = [
    "UTC", "America/Los_Angeles", "America/New_York", "Europe/London",
    "Europe/Berlin", "Asia/Kolkata", "Asia/Tokyo", "Australia/Sydney"
  ];

  function zoneList() {
    var list = [];
    try {
      if (Intl.supportedValuesOf) list = Intl.supportedValuesOf("timeZone") || [];
    } catch (e) {
      list = [];
    }
    if (!list.length) list = FALLBACK.slice();
    var seen = {};
    var out = [];
    list.forEach(function (z) {
      if (!seen[z]) {
        seen[z] = true;
        out.push(z);
      }
    });
    if (!seen.UTC) out.unshift("UTC");
    /* Intl.supportedValuesOf is not the whole IANA database: browsers can omit
       the modern canonical names (Asia/Kolkata, Europe/Kyiv, America/Argentina/*)
       and enumerate superseded aliases instead. The shipped zone-country table
       holds the current names, so it is merged in to complete the list. */
    var zoneCountry = typeof window !== "undefined" ? window.TB_TZ_ZONE_COUNTRY : null;
    if (zoneCountry) {
      Object.keys(zoneCountry).forEach(function (z) {
        if (!seen[z]) {
          seen[z] = true;
          out.push(z);
        }
      });
    }
    /* Keep any target zone that is still missing (older browsers). */
    TARGETS.forEach(function (z) {
      if (!seen[z]) {
        seen[z] = true;
        out.push(z);
      }
    });
    return out;
  }

  function localZone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch (e) {
      return "UTC";
    }
  }

  var FORMATTERS = {};

  function formatter(zone) {
    if (!FORMATTERS[zone]) {
      FORMATTERS[zone] = new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
        weekday: "short",
        timeZoneName: "short"
      });
    }
    return FORMATTERS[zone];
  }

  function partsIn(date, zone) {
    var fmt = formatter(zone);
    var parts = fmt.formatToParts(date);
    var out = {};
    parts.forEach(function (p) {
      if (p.type !== "literal") out[p.type] = p.value;
    });
    out.year = Number(out.year);
    out.month = Number(out.month);
    out.day = Number(out.day);
    out.hour = Number(out.hour) % 24;
    out.minute = Number(out.minute);
    out.second = Number(out.second);
    out.tzName = out.timeZoneName || "";
    return out;
  }

  function offsetMinutes(date, zone) {
    var p = partsIn(date, zone);
    var asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    return Math.round((asUTC - date.getTime()) / 60000);
  }

  function offsetText(min) {
    var sign = min < 0 ? "-" : "+";
    var m = Math.abs(min);
    return sign + pad(Math.floor(m / 60)) + ":" + pad(m % 60);
  }

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function daysInMonth(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  function parseWall(raw) {
    var s = String(raw == null ? "" : raw).trim();
    if (!s) return { error: "Enter a date and time." };
    if (s.toLowerCase() === "now") return { now: true };
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/.exec(s);
    if (!m) {
      return { error: "Use YYYY-MM-DDTHH:mm or YYYY-MM-DD HH:mm." };
    }
    var y = Number(m[1]);
    var mo = Number(m[2]);
    var d = Number(m[3]);
    var h = Number(m[4] || 0);
    var mi = Number(m[5] || 0);
    var se = Number(m[6] || 0);
    var ms = Number((m[7] || "0").padEnd(3, "0"));
    if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) {
      return { error: "That calendar date does not exist." };
    }
    if (h > 23 || mi > 59 || se > 59) {
      return { error: "The time has to be between 00:00:00 and 23:59:59." };
    }
    return { y: y, m: mo, d: d, h: h, mi: mi, s: se, ms: ms };
  }

  function wallToUtc(y, m, d, h, mi, s, zone) {
    var target = Date.UTC(y, m - 1, d, h, mi, s);
    var guess = target;
    for (var i = 0; i < 4; i++) {
      var off = offsetMinutes(new Date(guess), zone);
      var next = target - off * 60000;
      if (next === guess) break;
      guess = next;
    }

    function matches(ms) {
      var p = partsIn(new Date(ms), zone);
      return p.year === y && p.month === m && p.day === d &&
        p.hour === h && p.minute === mi && p.second === s;
    }

    if (matches(guess)) {
      var current = offsetMinutes(new Date(guess), zone);
      var before = offsetMinutes(new Date(guess - 6 * 3600000), zone);
      var after = offsetMinutes(new Date(guess + 6 * 3600000), zone);
      if (before === current && after === current) {
        return { date: new Date(guess), gap: false, ambiguous: false };
      }
      var candidates = [];
      for (var delta = -14 * 60; delta <= 14 * 60; delta += 15) {
        var ms = target + delta * 60000;
        if (matches(ms) && candidates.indexOf(ms) === -1) candidates.push(ms);
      }
      candidates.sort(function (a, b) { return a - b; });
      return {
        date: new Date(candidates.length ? candidates[0] : guess),
        gap: false,
        ambiguous: candidates.length > 1
      };
    }

    /* The wall time is skipped by a spring-forward change. Find the
       neighbouring instants so the message can say what happened. */
    var before = new Date(target - 30 * 60000);
    var after = new Date(target + 30 * 60000);
    return {
      date: null,
      gap: true,
      before: partsIn(before, zone),
      after: partsIn(after, zone)
    };
  }

  function formatWall(p) {
    return p.year + "-" + pad(p.month) + "-" + pad(p.day) + "T" +
      pad(p.hour) + ":" + pad(p.minute) + ":" + pad(p.second);
  }

  function dayDelta(source, target) {
    var a = Date.UTC(source.year, source.month - 1, source.day);
    var b = Date.UTC(target.year, target.month - 1, target.day);
    var days = Math.round((b - a) / 86400000);
    if (days === 0) return "same day";
    if (days === 1) return "next day";
    if (days === -1) return "previous day";
    return (days > 0 ? "+" + days : String(days)) + " days";
  }

  function render(root) {
    var zones = zoneList();
    var options = zones.map(function (z) {
      return '<option value="' + TK.esc(z) + '">' + TK.esc(z) + "</option>";
    }).join("");

    var targetFields = TARGETS.map(function (zone, i) {
      return '<div class="field">' +
        '<label class="lbl" for="timezone-target-' + i + '"><span>zone ' + (i + 1) + '</span></label>' +
        '<select class="sel" id="timezone-target-' + i + '">' + options + "</select>" +
        "</div>";
    }).join("");

    var targetRows = TARGETS.map(function (zone, i) {
      return '<div class="out-line">' +
        '<span><b id="timezone-zone-' + i + '">' + TK.esc(zone) + '</b><br>' +
        '<span class="faint" id="timezone-meta-' + i + '">—</span></span>' +
        '<span class="mono" id="timezone-time-' + i + '">—</span></div>';
    }).join("");

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="timezone-source"><span>source zone</span></label>' +
      '<select class="sel" id="timezone-source">' + options + "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="timezone-value"><span>date and time</span></label>' +
      '<input class="inp" id="timezone-value" type="text" spellcheck="false" autocomplete="off" value="">' +
      '<div class="hint">Read as wall time in the source zone. Use now for the current moment. The clock ticks until you type a fixed date.</div>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="timezone-now">use now</button>' +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>target zones</span></div>' +
      targetFields +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Local times</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="timezone-copy">copy all</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="callout" data-tone="bad" id="timezone-error" hidden><span id="timezone-error-text"></span></div>' +
      '<div class="out" id="timezone-source-summary">—</div>' +
      '<div class="field" style="margin-top:12px">' +
      '<div id="timezone-results">' + targetRows + "</div>" +
      "</div>" +
      '<div class="note" id="timezone-note">The offset shown is the one in force at that moment, so it changes with daylight saving. A wall time that is skipped or repeated by a clock change is called out rather than silently shifted.</div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      source: root.querySelector("#timezone-source"),
      value: root.querySelector("#timezone-value"),
      now: root.querySelector("#timezone-now"),
      summary: root.querySelector("#timezone-source-summary"),
      error: root.querySelector("#timezone-error"),
      errorText: root.querySelector("#timezone-error-text"),
      note: root.querySelector("#timezone-note"),
      copy: root.querySelector("#timezone-copy"),
      targets: TARGETS.map(function (_, i) {
        return root.querySelector("#timezone-target-" + i);
      }),
      zone: TARGETS.map(function (_, i) {
        return root.querySelector("#timezone-zone-" + i);
      }),
      meta: TARGETS.map(function (_, i) {
        return root.querySelector("#timezone-meta-" + i);
      }),
      time: TARGETS.map(function (_, i) {
        return root.querySelector("#timezone-time-" + i);
      })
    };

    var last = null;
    var followingNow = true;
    var sourceZone = localZone();
    if (zones.indexOf(sourceZone) === -1) {
      sourceZone = "UTC";
    }
    el.source.value = sourceZone;
    TARGETS.forEach(function (zone, i) {
      el.targets[i].value = zone;
    });

    function nowWall() {
      return formatWall(partsIn(new Date(), el.source.value));
    }

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
      el.summary.textContent = "—";
      for (var i = 0; i < TARGETS.length; i++) {
        el.time[i].textContent = "—";
        el.meta[i].textContent = "—";
      }
      last = null;
    }

    function paint() {
      var zone = el.source.value;
      var raw = el.value.value;
      if (String(raw).trim().toLowerCase() === "now") {
        followingNow = true;
        raw = nowWall();
        el.value.value = raw;
      }
      var parsed = parseWall(raw);
      if (parsed.error) return showError(parsed.error);
      if (parsed.now) {
        el.value.value = nowWall();
        return paint();
      }

      var converted;
      try {
        converted = wallToUtc(parsed.y, parsed.m, parsed.d, parsed.h, parsed.mi, parsed.s, zone);
      } catch (e) {
        return showError("This browser does not know the zone " + zone + ".");
      }

      if (converted.gap) {
        el.error.hidden = false;
        el.errorText.textContent =
          "That wall time does not exist in " + zone +
          ": the clock jumps forward across it. Try a time after the change.";
        el.summary.textContent = "—";
        for (var i = 0; i < TARGETS.length; i++) {
          el.time[i].textContent = "—";
          el.meta[i].textContent = "—";
        }
        last = null;
        return;
      }

      el.error.hidden = true;
      var sourceParts = partsIn(converted.date, zone);
      var sourceOffset = offsetMinutes(converted.date, zone);
      var dst = converted.ambiguous
        ? " · ambiguous at the fall-back change; the earlier instant is used"
        : "";
      el.summary.textContent =
        formatWall(sourceParts) + " " + sourceParts.tzName +
        " (" + offsetText(sourceOffset) + ")" + dst;

      var lines = [];
      for (var j = 0; j < TARGETS.length; j++) {
        var tz = el.targets[j].value;
        var p;
        var off;
        try {
          p = partsIn(converted.date, tz);
          off = offsetMinutes(converted.date, tz);
        } catch (e) {
          el.time[j].textContent = "—";
          el.meta[j].textContent = "unknown zone";
          continue;
        }
        el.zone[j].textContent = tz;
        el.time[j].textContent =
          p.year + "-" + pad(p.month) + "-" + pad(p.day) + " " +
          pad(p.hour) + ":" + pad(p.minute) + ":" + pad(p.second);
        el.meta[j].textContent =
          offsetText(off) + " " + p.tzName + " · " + dayDelta(sourceParts, p);
        lines.push(tz + ": " + el.time[j].textContent + " (" +
          offsetText(off) + " " + p.tzName + ", " + dayDelta(sourceParts, p) + ")");
      }
      el.note.textContent = converted.ambiguous
        ? "This wall time occurs twice because the clock goes back. The earlier of the two instants is used."
        : "The offset shown is the one in force at that moment, so it changes with daylight saving. A wall time that is skipped or repeated by a clock change is called out rather than silently shifted.";
      last = { text: el.summary.textContent + "\n" + lines.join("\n") };
    }

    TK.on(el.source, "change", function () {
      if (followingNow) el.value.value = nowWall();
      paint();
    });
    var update = TK.debounce(paint, 120);
    TK.on(el.value, "input", function () {
      followingNow = false;
      update();
    });
    TK.on(el.value, "blur", function () {
      if (followingNow) tick();
    });
    el.targets.forEach(function (sel) {
      TK.on(sel, "change", paint);
    });

    el.now.addEventListener("click", function () {
      followingNow = true;
      el.value.value = nowWall();
      paint();
    });

    function tick() {
      if (!followingNow || document.hidden) return;
      if (document.activeElement === el.value) return;
      var next = nowWall();
      if (next === el.value.value) return;
      el.value.value = next;
      paint();
    }

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) tick();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, last.text);
    });

    followingNow = true;
    el.value.value = nowWall();
    paint();
    setInterval(tick, 1000);
  }

  render.about =
    "<p><b>Wall time, not a guessed offset.</b> The date you type is read " +
    "as wall-clock time in the source zone. The tool asks the browser's Intl " +
    "database for the offset in force at that instant, applies it, then asks " +
    "for the same instant in each target zone. That is why New York shows " +
    "EST in January and EDT in July without a separate daylight-saving " +
    "table.</p>" +
    "<p><b>Clock changes.</b> A spring-forward change deletes an hour, so a " +
    "wall time inside it does not exist; the tool says so instead of moving " +
    "your time silently. A fall-back change repeats an hour, so one wall time " +
    "can mean two instants; the tool uses the earlier one and labels it " +
    "ambiguous. Offsets are shown at the moment being converted, not as a " +
    "fixed property of the city.</p>" +
    "<p><b>The live clock.</b> The source field starts on the current moment " +
    "and ticks once a second, so every target clock moves with it. Type a " +
    "fixed date and time to stop the clock; Use now starts it again.</p>" +
    "<p><b>Privacy.</b> The conversion uses the time zone data already in " +
    "this browser. Nothing is uploaded or stored.</p>";

  TK.mount("timezone", render);
})();
