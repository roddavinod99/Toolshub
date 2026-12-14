/* ==========================================================================
   DevstackIO Tools — date library  (global: TDA)
   Parsing, arithmetic, formatting and calendar facts shared by the date
   tools. Plain script, no modules, so tool pages work from file:// too.

   All dates are handled as local-time Date objects. The library never
   mutates its arguments.
   ========================================================================== */

(function () {
  "use strict";

  var TDA = {};

  var MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  var DAYS = [
    "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"
  ];

  TDA.MONTHS = MONTHS;
  TDA.DAYS = DAYS;

  function pad(n, len) {
    var s = String(Math.abs(n));
    while (s.length < (len || 2)) s = "0" + s;
    return (n < 0 ? "-" : "") + s;
  }

  TDA.pad = pad;

  TDA.isLeap = function (y) {
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  };

  TDA.daysInMonth = function (y, m) {
    return [31, TDA.isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m];
  };

  TDA.daysInYear = function (y) {
    return TDA.isLeap(y) ? 366 : 365;
  };

  /* ----------------------------------------------------------- formatting */

  TDA.iso = function (d) {
    return (
      d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate())
    );
  };

  TDA.isoTime = function (d) {
    return (
      TDA.iso(d) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()) +
      ":" + pad(d.getSeconds())
    );
  };

  TDA.us = function (d) {
    return (
      pad(d.getMonth() + 1) + "/" + pad(d.getDate()) + "/" + d.getFullYear()
    );
  };

  TDA.long = function (d) {
    return DAYS[d.getDay()] + ", " + MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear();
  };

  TDA.medium = function (d) {
    return MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear();
  };

  TDA.short = function (d) {
    return MONTHS[d.getMonth()].slice(0, 3) + " " + d.getDate() + ", " + d.getFullYear();
  };

  TDA.time = function (d) {
    var h = d.getHours();
    var ampm = h >= 12 ? "PM" : "AM";
    var hh = h % 12;
    if (hh === 0) hh = 12;
    return hh + ":" + pad(d.getMinutes()) + " " + ampm;
  };

  TDA.stamp = function (d) {
    return TDA.medium(d) + " at " + TDA.time(d);
  };

  /* RFC 1123, used by HTTP dates. */
  TDA.rfc = function (d) {
    return DAYS[d.getDay()].slice(0, 3) + ", " + pad(d.getDate()) + " " +
      MONTHS[d.getMonth()].slice(0, 3) + " " + d.getFullYear() + " " +
      pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()) + " GMT";
  };

  /* ---------------------------------------------------------------- parse */

  var MONTH_LOOKUP = {};
  MONTHS.forEach(function (m, i) {
    MONTH_LOOKUP[m.toLowerCase()] = i;
    MONTH_LOOKUP[m.toLowerCase().slice(0, 3)] = i;
  });

  /* Accepts:
     YYYY-MM-DD, YYYY/MM/DD, DD-MM-YYYY, MM/DD/YYYY, "Mar 3, 2024",
     "3 March 2024", ISO timestamps with time and zone, "now", "today". */
  TDA.parse = function (input) {
    if (input == null) return null;
    if (input instanceof Date) return isNaN(input.getTime()) ? null : new Date(input.getTime());

    var s = String(input).trim();
    if (!s) return null;

    var low = s.toLowerCase();
    if (low === "now" || low === "today") {
      var n = new Date();
      n.setHours(0, 0, 0, 0);
      return n;
    }

    var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/);
    if (m) {
      var d = new Date(
        Number(m[1]), Number(m[2]) - 1, Number(m[3]),
        Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0),
        Number((m[7] || "0").padEnd(3, "0"))
      );
      if (m[8]) {
        var off = m[8] === "Z" ? 0 : zoneOffset(m[8]);
        d = new Date(d.getTime() - off * 60000);
      }
      return isNaN(d.getTime()) ? null : d;
    }

    m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (m) {
      var a = Number(m[1]), b = Number(m[2]);
      var month = a > 12 ? b : a;
      var day = a > 12 ? a : b;
      return valid(Number(m[3]), month, day) ? new Date(Number(m[3]), month - 1, day) : null;
    }

    m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,})\.?\s+(\d{4})$/);
    if (m && MONTH_LOOKUP[m[2].toLowerCase()] !== undefined) {
      var mi = MONTH_LOOKUP[m[2].toLowerCase()];
      return valid(Number(m[3]), mi + 1, Number(m[1]))
        ? new Date(Number(m[3]), mi, Number(m[1]))
        : null;
    }

    m = s.match(/^([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})$/);
    if (m && MONTH_LOOKUP[m[1].toLowerCase()] !== undefined) {
      var mi2 = MONTH_LOOKUP[m[1].toLowerCase()];
      return valid(Number(m[3]), mi2 + 1, Number(m[2]))
        ? new Date(Number(m[3]), mi2, Number(m[2]))
        : null;
    }

    var fallback = new Date(s);
    return isNaN(fallback.getTime()) ? null : fallback;
  };

  function zoneOffset(z) {
    var sign = z[0] === "-" ? -1 : 1;
    var body = z.slice(1).replace(":", "");
    return sign * (Number(body.slice(0, 2)) * 60 + Number(body.slice(2, 4)));
  }

  function valid(y, m, d) {
    if (m < 1 || m > 12) return false;
    if (d < 1 || d > TDA.daysInMonth(y, m - 1)) return false;
    return true;
  }

  TDA.valid = valid;

  /* ------------------------------------------------------------ arithmetic */

  TDA.startOfDay = function (d) {
    var out = new Date(d.getTime());
    out.setHours(0, 0, 0, 0);
    return out;
  };

  TDA.endOfDay = function (d) {
    var out = new Date(d.getTime());
    out.setHours(23, 59, 59, 999);
    return out;
  };

  TDA.addDays = function (d, n) {
    var out = new Date(d.getTime());
    out.setDate(out.getDate() + n);
    return out;
  };

  TDA.addMonths = function (d, n) {
    var out = new Date(d.getTime());
    var day = out.getDate();
    out.setDate(1);
    out.setMonth(out.getMonth() + n);
    out.setDate(Math.min(day, TDA.daysInMonth(out.getFullYear(), out.getMonth())));
    return out;
  };

  TDA.addYears = function (d, n) {
    return TDA.addMonths(d, n * 12);
  };

  /* Whole days between two dates, ignoring the time of day. */
  TDA.daysBetween = function (a, b) {
    var da = TDA.startOfDay(a).getTime();
    var db = TDA.startOfDay(b).getTime();
    return Math.round((db - da) / 86400000);
  };

  /* Calendar-aware difference: whole years, months and leftover days. */
  TDA.calendarDiff = function (from, to) {
    var sign = to.getTime() < from.getTime() ? -1 : 1;
    var a = sign < 0 ? to : from;
    var b = sign < 0 ? from : to;

    var years = b.getFullYear() - a.getFullYear();
    var months = b.getMonth() - a.getMonth();
    var days = b.getDate() - a.getDate();

    if (days < 0) {
      months -= 1;
      var prevMonth = new Date(b.getFullYear(), b.getMonth(), 0).getDate();
      days += prevMonth;
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    return { years: years * sign, months: months * sign, days: days * sign };
  };

  /* Saturday and Sunday removed, holidays optionally supplied. */
  TDA.businessDays = function (from, to, holidays) {
    var start = TDA.startOfDay(from);
    var end = TDA.startOfDay(to);
    var dir = end < start ? -1 : 1;
    var a = dir > 0 ? start : end;
    var b = dir > 0 ? end : start;
    var set = {};
    (holidays || []).forEach(function (h) {
      var d = TDA.parse(h);
      if (d) set[TDA.iso(d)] = true;
    });
    var count = 0;
    for (var cur = new Date(a.getTime()); cur <= b; cur = TDA.addDays(cur, 1)) {
      var dow = cur.getDay();
      if (dow === 0 || dow === 6) continue;
      if (set[TDA.iso(cur)]) continue;
      count++;
    }
    return count * dir;
  };

  TDA.weekday = function (d) {
    return d.getDay();
  };

  TDA.weekdayName = function (d) {
    return DAYS[d.getDay()];
  };

  TDA.monthName = function (d) {
    return MONTHS[d.getMonth()];
  };

  /* ISO 8601 week number (weeks start on Monday, week 1 holds Jan 4). */
  TDA.isoWeek = function (d) {
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var dayNum = (t.getDay() + 6) % 7;
    t.setDate(t.getDate() - dayNum + 3);
    var firstThursday = new Date(t.getFullYear(), 0, 4);
    var fdayNum = (firstThursday.getDay() + 6) % 7;
    firstThursday.setDate(firstThursday.getDate() - fdayNum + 3);
    return {
      week: 1 + Math.round((t.getTime() - firstThursday.getTime()) / (7 * 86400000)),
      year: firstThursday.getFullYear()
    };
  };

  TDA.dayOfYear = function (d) {
    var start = new Date(d.getFullYear(), 0, 1);
    return Math.floor((TDA.startOfDay(d) - start) / 86400000) + 1;
  };

  /* Days in the current month, laid out Mon-first with blanks for padding. */
  TDA.monthGrid = function (year, month) {
    var first = new Date(year, month, 1);
    var lead = (first.getDay() + 6) % 7;
    var total = TDA.daysInMonth(year, month);
    var cells = [];
    var i;
    for (i = 0; i < lead; i++) cells.push(null);
    for (i = 1; i <= total; i++) cells.push(new Date(year, month, i));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  };

  /* List every date between two dates, inclusive. */
  TDA.range = function (from, to, limit) {
    var out = [];
    var cur = TDA.startOfDay(from);
    var end = TDA.startOfDay(to);
    var max = limit || 400;
    while (cur <= end && out.length < max) {
      out.push(new Date(cur.getTime()));
      cur = TDA.addDays(cur, 1);
    }
    return out;
  };

  /* Rough reading time for a block of text, at 225 words per minute. */
  TDA.readingTime = function (text, wpm) {
    var words = String(text).trim().split(/\s+/).filter(Boolean).length;
    var rate = wpm || 225;
    var minutes = words / rate;
    return { words: words, minutes: minutes, seconds: Math.round(minutes * 60) };
  };

  TDA.epochSeconds = function (d) {
    return Math.floor(d.getTime() / 1000);
  };

  TDA.epochMillis = function (d) {
    return d.getTime();
  };

  TDA.fromEpoch = function (ms) {
    return new Date(ms);
  };

  /* "3 days ago", "in 2 hours" — relative to now. */
  TDA.relative = function (d, now) {
    var ref = now || new Date();
    var diff = d.getTime() - ref.getTime();
    var future = diff > 0;
    var secs = Math.abs(diff) / 1000;
    var units = [
      [31557600, "year"],
      [2629800, "month"],
      [604800, "week"],
      [86400, "day"],
      [3600, "hour"],
      [60, "minute"]
    ];
    var out;
    if (secs < 60) {
      out = Math.round(secs) + " second" + (Math.round(secs) === 1 ? "" : "s");
    } else {
      out = null;
      for (var i = 0; i < units.length; i++) {
        if (secs >= units[i][0]) {
          var v = secs / units[i][0];
          var s = v >= 10 ? String(Math.round(v)) : v.toFixed(1);
          out = s + " " + units[i][1] + (s === "1" ? "" : "s");
          break;
        }
      }
      if (!out) out = Math.round(secs / 60) + " minutes";
    }
    return future ? "in " + out : out + " ago";
  };

  window.TDA = TDA;
})();
