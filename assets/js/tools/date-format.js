/* ==========================================================================
   Devstackio Tools — date format converter
   One parsed date, read as ISO, RFC 2822, US, long, medium, short, Unix
   time, ISO week, day of year and a custom token pattern.
   ========================================================================== */

(function () {
  "use strict";

  var DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  var TOKEN = /^(YYYY|YY|MMMM|MMM|MM|M|DDDD|DDD|Do|DD|D|dddd|ddd|dd|d|HH|H|hh|h|mm|m|ss|s|SSS|A|a|ZZ|Z|X|x|Q|Wo|W|gggg|gg)/;

  function pad(n, len) {
    return TDA.pad(n, len);
  }

  function offsetMinutes(d) {
    return -d.getTimezoneOffset();
  }

  function offsetText(d, colon) {
    var m = offsetMinutes(d);
    var sign = m < 0 ? "-" : "+";
    m = Math.abs(m);
    return sign + pad(Math.floor(m / 60)) + (colon ? ":" : "") + pad(m % 60);
  }

  function ordinal(n) {
    var mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return n + "th";
    return n + (n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th");
  }

  function customFormat(d, pattern) {
    var out = "";
    var i = 0;
    while (i < pattern.length) {
      var ch = pattern.charAt(i);
      if (ch === "'") {
        var end = pattern.indexOf("'", i + 1);
        if (end === -1) {
          out += pattern.slice(i + 1);
          break;
        }
        out += pattern.slice(i + 1, end);
        i = end + 1;
        continue;
      }
      var rest = pattern.slice(i);
      var m = TOKEN.exec(rest);
      if (!m) {
        out += ch;
        i++;
        continue;
      }
      var token = m[1];
      var h = d.getHours();
      var h12 = h % 12;
      if (h12 === 0) h12 = 12;
      var iso = TDA.isoWeek(d);
      switch (token) {
        case "YYYY": out += pad(d.getFullYear(), 4); break;
        case "YY": out += pad(d.getFullYear() % 100); break;
        case "MMMM": out += TDA.monthName(d); break;
        case "MMM": out += MONTHS_SHORT[d.getMonth()]; break;
        case "MM": out += pad(d.getMonth() + 1); break;
        case "M": out += String(d.getMonth() + 1); break;
        case "DDDD": out += pad(TDA.dayOfYear(d), 3); break;
        case "DDD": out += String(TDA.dayOfYear(d)); break;
        case "Do": out += ordinal(d.getDate()); break;
        case "DD": out += pad(d.getDate()); break;
        case "D": out += String(d.getDate()); break;
        case "dddd": out += TDA.weekdayName(d); break;
        case "ddd": out += DAYS_SHORT[d.getDay()]; break;
        case "dd": out += DAYS_SHORT[d.getDay()].slice(0, 2); break;
        case "d": out += String(d.getDay()); break;
        case "HH": out += pad(h); break;
        case "H": out += String(h); break;
        case "hh": out += pad(h12); break;
        case "h": out += String(h12); break;
        case "mm": out += pad(d.getMinutes()); break;
        case "m": out += String(d.getMinutes()); break;
        case "ss": out += pad(d.getSeconds()); break;
        case "s": out += String(d.getSeconds()); break;
        case "SSS": out += pad(d.getMilliseconds(), 3); break;
        case "A": out += h >= 12 ? "PM" : "AM"; break;
        case "a": out += h >= 12 ? "pm" : "am"; break;
        case "ZZ": out += offsetText(d, true); break;
        case "Z": out += offsetText(d, false); break;
        case "X": out += String(TDA.epochSeconds(d)); break;
        case "x": out += String(TDA.epochMillis(d)); break;
        case "Q": out += String(Math.floor(d.getMonth() / 3) + 1); break;
        case "Wo": out += "W" + pad(iso.week); break;
        case "W": out += String(iso.week); break;
        case "gggg": out += String(iso.year); break;
        case "gg": out += pad(iso.year % 100); break;
        default: out += token;
      }
      i += token.length;
    }
    return out;
  }

  function rfc2822(d) {
    return DAYS_SHORT[d.getDay()] + ", " + pad(d.getDate()) + " " +
      MONTHS_SHORT[d.getMonth()] + " " + d.getFullYear() + " " +
      pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()) +
      " " + offsetText(d, false);
  }

  function isoWithOffset(d) {
    return TDA.iso(d) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()) +
      ":" + pad(d.getSeconds()) + offsetText(d, true);
  }

  function parseDate(raw) {
    var s = String(raw == null ? "" : raw).trim();
    if (!s) return { error: "Enter a date." };
    if (s.toLowerCase() === "now") return { date: new Date() };

    var iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ]|$)/.exec(s);
    if (iso) {
      var y = Number(iso[1]);
      var m = Number(iso[2]);
      var day = Number(iso[3]);
      if (!TDA.valid(y, m, day)) {
        return { error: "That calendar date does not exist. Check the month and day." };
      }
    }

    var d = TDA.parse(s);
    if (!d || isNaN(d.getTime())) {
      return { error: "Could not read that date. Try 2024-03-15, 03/15/2024 or 15 March 2024." };
    }
    return { date: d };
  }

  function nowValue() {
    var d = new Date();
    return TDA.iso(d) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()) +
      ":" + pad(d.getSeconds());
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Date and time</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="date-format-value"><span>date</span></label>' +
      '<input class="inp" id="date-format-value" type="text" spellcheck="false" autocomplete="off" value="' + nowValue() + '">' +
      '<div class="hint">ISO, US, long form, or now. A date without a time is read at local midnight. The clock ticks until you type a fixed date.</div>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="date-format-custom"><span>custom pattern</span></label>' +
      '<input class="inp" id="date-format-custom" type="text" spellcheck="false" autocomplete="off" value="YYYY-MM-DD HH:mm:ss">' +
      '<div class="hint">YYYY, MM, DD, HH, mm, ss, dddd, MMM, Z, X and more. Quote literal text with single quotes.</div>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="date-format-now">use now</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="date-format-clear">clear</button>' +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>parsed parts</span></div>' +
      '<div class="statgrid">' +
      '<div class="stat"><b id="date-format-year">—</b><span>year</span></div>' +
      '<div class="stat"><b id="date-format-month">—</b><span>month</span></div>' +
      '<div class="stat"><b id="date-format-day">—</b><span>day</span></div>' +
      '<div class="stat"><b id="date-format-weekday">—</b><span>weekday</span></div>' +
      '<div class="stat"><b id="date-format-time">—</b><span>local time</span></div>' +
      '<div class="stat"><b id="date-format-offset">—</b><span>UTC offset</span></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Formats</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="date-format-copy-all">copy all</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="callout" data-tone="bad" id="date-format-error" hidden><span id="date-format-error-text"></span></div>' +
      '<div id="date-format-rows">' +
      '<div class="out-line"><span>ISO 8601</span><span class="mono" id="date-format-iso">—</span><button class="copy" type="button" data-date-copy="iso">copy</button></div>' +
      '<div class="out-line"><span>UTC</span><span class="mono" id="date-format-utc">—</span><button class="copy" type="button" data-date-copy="utc">copy</button></div>' +
      '<div class="out-line"><span>RFC 2822</span><span class="mono" id="date-format-rfc">—</span><button class="copy" type="button" data-date-copy="rfc">copy</button></div>' +
      '<div class="out-line"><span>US</span><span class="mono" id="date-format-us">—</span><button class="copy" type="button" data-date-copy="us">copy</button></div>' +
      '<div class="out-line"><span>long</span><span class="mono" id="date-format-long">—</span><button class="copy" type="button" data-date-copy="long">copy</button></div>' +
      '<div class="out-line"><span>medium</span><span class="mono" id="date-format-medium">—</span><button class="copy" type="button" data-date-copy="medium">copy</button></div>' +
      '<div class="out-line"><span>short</span><span class="mono" id="date-format-short">—</span><button class="copy" type="button" data-date-copy="short">copy</button></div>' +
      '<div class="out-line"><span>time, 24 hour</span><span class="mono" id="date-format-time24">—</span><button class="copy" type="button" data-date-copy="time24">copy</button></div>' +
      '<div class="out-line"><span>time, 12 hour</span><span class="mono" id="date-format-time12">—</span><button class="copy" type="button" data-date-copy="time12">copy</button></div>' +
      '<div class="out-line"><span>Unix seconds</span><span class="mono" id="date-format-epoch">—</span><button class="copy" type="button" data-date-copy="epoch">copy</button></div>' +
      '<div class="out-line"><span>Unix milliseconds</span><span class="mono" id="date-format-millis">—</span><button class="copy" type="button" data-date-copy="millis">copy</button></div>' +
      '<div class="out-line"><span>ISO week</span><span class="mono" id="date-format-week">—</span><button class="copy" type="button" data-date-copy="week">copy</button></div>' +
      '<div class="out-line"><span>day of year</span><span class="mono" id="date-format-doy">—</span><button class="copy" type="button" data-date-copy="doy">copy</button></div>' +
      '<div class="out-line"><span>relative</span><span class="mono" id="date-format-relative">—</span><button class="copy" type="button" data-date-copy="relative">copy</button></div>' +
      '<div class="out-line"><span>custom</span><span class="mono" id="date-format-custom-out">—</span><button class="copy" type="button" data-date-copy="custom">copy</button></div>' +
      "</div>" +
      '<div class="note" id="date-format-note">Times are shown in the time zone of this device. The UTC row is the same moment in UTC; it can fall on a different calendar day.</div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      value: root.querySelector("#date-format-value"),
      custom: root.querySelector("#date-format-custom"),
      now: root.querySelector("#date-format-now"),
      clear: root.querySelector("#date-format-clear"),
      error: root.querySelector("#date-format-error"),
      errorText: root.querySelector("#date-format-error-text"),
      year: root.querySelector("#date-format-year"),
      month: root.querySelector("#date-format-month"),
      day: root.querySelector("#date-format-day"),
      weekday: root.querySelector("#date-format-weekday"),
      time: root.querySelector("#date-format-time"),
      offset: root.querySelector("#date-format-offset"),
      iso: root.querySelector("#date-format-iso"),
      utc: root.querySelector("#date-format-utc"),
      rfc: root.querySelector("#date-format-rfc"),
      us: root.querySelector("#date-format-us"),
      long: root.querySelector("#date-format-long"),
      medium: root.querySelector("#date-format-medium"),
      short: root.querySelector("#date-format-short"),
      time24: root.querySelector("#date-format-time24"),
      time12: root.querySelector("#date-format-time12"),
      epoch: root.querySelector("#date-format-epoch"),
      millis: root.querySelector("#date-format-millis"),
      week: root.querySelector("#date-format-week"),
      doy: root.querySelector("#date-format-doy"),
      relative: root.querySelector("#date-format-relative"),
      customOut: root.querySelector("#date-format-custom-out"),
      note: root.querySelector("#date-format-note"),
      copyAll: root.querySelector("#date-format-copy-all")
    };

    var last = null;
    var followingNow = true;

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
      [el.year, el.month, el.day, el.weekday, el.time, el.offset, el.iso, el.utc,
        el.rfc, el.us, el.long, el.medium, el.short, el.time24, el.time12,
        el.epoch, el.millis, el.week, el.doy, el.relative, el.customOut].forEach(function (n) {
        n.textContent = "—";
      });
      last = null;
    }

    function paint() {
      if (el.value.value.trim().toLowerCase() === "now") followingNow = true;
      var parsed = parseDate(el.value.value);
      if (parsed.error) return showError(parsed.error);
      el.error.hidden = true;

      var d = parsed.date;
      var isoWeek = TDA.isoWeek(d);
      var rows = {
        iso: isoWithOffset(d),
        utc: d.toISOString(),
        rfc: rfc2822(d),
        us: TDA.us(d),
        long: TDA.long(d),
        medium: TDA.medium(d),
        short: TDA.short(d),
        time24: pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()),
        time12: TDA.time(d),
        epoch: String(TDA.epochSeconds(d)),
        millis: String(TDA.epochMillis(d)),
        week: isoWeek.year + "-W" + pad(isoWeek.week),
        doy: String(TDA.dayOfYear(d)),
        relative: TDA.relative(d, new Date()),
        custom: customFormat(d, el.custom.value)
      };

      el.year.textContent = String(d.getFullYear());
      el.month.textContent = TDA.monthName(d);
      el.day.textContent = String(d.getDate());
      el.weekday.textContent = TDA.weekdayName(d);
      el.time.textContent = rows.time24;
      el.offset.textContent = offsetText(d, true);

      el.iso.textContent = rows.iso;
      el.utc.textContent = rows.utc;
      el.rfc.textContent = rows.rfc;
      el.us.textContent = rows.us;
      el.long.textContent = rows.long;
      el.medium.textContent = rows.medium;
      el.short.textContent = rows.short;
      el.time24.textContent = rows.time24;
      el.time12.textContent = rows.time12;
      el.epoch.textContent = rows.epoch;
      el.millis.textContent = rows.millis;
      el.week.textContent = rows.week;
      el.doy.textContent = rows.doy;
      el.relative.textContent = rows.relative;
      el.customOut.textContent = rows.custom;

      last = rows;
    }

    var update = TK.debounce(paint, 100);
    TK.on(el.value, "input", function () {
      followingNow = false;
      update();
    });
    TK.on(el.value, "blur", function () {
      if (followingNow) tick();
    });
    TK.on(el.custom, "input", TK.debounce(paint, 100));

    el.now.addEventListener("click", function () {
      followingNow = true;
      el.value.value = nowValue();
      paint();
    });

    el.clear.addEventListener("click", function () {
      followingNow = false;
      el.value.value = "";
      el.value.focus();
      paint();
    });

    function tick() {
      if (!followingNow || document.hidden) return;
      if (document.activeElement === el.value) return;
      if (el.value.value.trim().toLowerCase() !== "now") {
        var next = nowValue();
        if (next === el.value.value) return;
        el.value.value = next;
      }
      paint();
    }

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) tick();
    });

    TK.$$("[data-date-copy]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-date-copy");
        if (!last || !last[key]) return TK.toast("Nothing to copy yet");
        TK.copyFrom(btn, last[key]);
      });
    });

    el.copyAll.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text = [
        "ISO 8601: " + last.iso,
        "UTC: " + last.utc,
        "RFC 2822: " + last.rfc,
        "US: " + last.us,
        "Long: " + last.long,
        "Medium: " + last.medium,
        "Short: " + last.short,
        "Time: " + last.time24,
        "Unix seconds: " + last.epoch,
        "Unix milliseconds: " + last.millis,
        "ISO week: " + last.week,
        "Day of year: " + last.doy,
        "Custom: " + last.custom
      ].join("\n");
      TK.copyFrom(el.copyAll, text);
    });

    paint();
    setInterval(tick, 1000);
  }

  render.about =
    "<p><b>One moment, many spellings.</b> The input is parsed once into a " +
    "JavaScript Date, then every row is generated from that same value. ISO " +
    "8601 is the sortable form, RFC 2822 is the mail and HTTP form, and Unix " +
    "time is the count of seconds or milliseconds since 1 January 1970 UTC. " +
    "The custom pattern uses the tokens shown under the field: YYYY, MM, DD, " +
    "HH, mm, ss, dddd, MMM, Z, X and others. Text inside single quotes is " +
    "copied literally.</p>" +
    "<p><b>Time zones and edge cases.</b> Dates without an explicit offset " +
    "are read in this device's time zone, and the UTC row shows the same " +
    "moment in UTC, which can be a different calendar day. The parser rejects " +
    "calendar dates that do not exist, such as 30 February, instead of " +
    "rolling them forward. Daylight saving changes are handled by the " +
    "browser's own date rules.</p>" +
    "<p><b>The live clock.</b> The field starts on the current moment and " +
    "ticks once a second, so the seconds and every format move with it. Type " +
    "a fixed date to stop the clock; Use now starts it again.</p>" +
    "<p><b>Privacy.</b> The date never leaves this tab. Nothing is uploaded " +
    "or stored.</p>";

  TK.mount("date-format", render);
})();
