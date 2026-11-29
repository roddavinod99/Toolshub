/* ==========================================================================
   Devstackio Tools — Cron Expression Parser
   Read a crontab line, say what each field means in plain English and walk
   the clock forward to show when the job would actually run.
   ========================================================================== */

(function () {
  "use strict";

  var FIELD_DEFS = [
    { key: "second", label: "second", min: 0, max: 59 },
    { key: "minute", label: "minute", min: 0, max: 59 },
    { key: "hour", label: "hour", min: 0, max: 23 },
    { key: "dom", label: "day of month", min: 1, max: 31 },
    { key: "month", label: "month", min: 1, max: 12 },
    { key: "dow", label: "day of week", min: 0, max: 7 }
  ];

  var MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  var DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  var ALIASES = {
    "@yearly": "0 0 1 1 *",
    "@annually": "0 0 1 1 *",
    "@monthly": "0 0 1 * *",
    "@weekly": "0 0 * * 0",
    "@daily": "0 0 * * *",
    "@midnight": "0 0 * * *",
    "@hourly": "0 * * * *"
  };

  var ALIAS_TEXT = {
    "@yearly": "once a year, at midnight on 1 January",
    "@annually": "once a year, at midnight on 1 January",
    "@monthly": "once a month, at midnight on the first",
    "@weekly": "once a week, at midnight on Sunday",
    "@daily": "once a day, at midnight",
    "@midnight": "once a day, at midnight",
    "@hourly": "once an hour, on the hour"
  };

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  /* The local time written as ISO 8601 with the zone offset. */
  function localIso(d) {
    var mins = -d.getTimezoneOffset();
    var sign = mins < 0 ? "-" : "+";
    var m = Math.abs(mins);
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
      sign +
      pad(Math.floor(m / 60)) +
      ":" +
      pad(m % 60)
    );
  }

  /* The local wall clock without the offset, for the live from label. */
  function stamp(d) {
    return (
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
      pad(d.getSeconds())
    );
  }

  /* ------------------------------------------------------------- the parser */

  function parseField(text, def) {
    var out = {
      raw: text,
      def: def,
      values: [],
      restricted: false,
      every: false,
      list: [],
      hasLast: false,
      lastOffset: 0,
      hasNearest: false,
      nearest: 0,
      nth: null,
      lastDow: false,
      dowValue: null,
      error: null
    };

    if (text === "?") {
      out.restricted = false;
      out.every = true;
      return out;
    }

    if (text === "*") {
      out.every = true;
      for (var v = def.min; v <= def.max; v++) out.values.push(v);
      return out;
    }

    var pieces = text.split(",");
    for (var p = 0; p < pieces.length; p++) {
      var piece = pieces[p];
      if (!piece) {
        out.error = "empty item in the " + def.label + " field";
        return out;
      }
      if (piece === "*") {
        for (var s = def.min; s <= def.max; s++) out.values.push(s);
        continue;
      }

      /* the last weekday of the month, and the nth weekday */
      if (def.key === "dow" && /^\d+l$/i.test(piece)) {
        out.lastDow = true;
        out.dowValue = parseInt(piece, 10) % 7;
        out.restricted = true;
        continue;
      }
      if (def.key === "dow" && /^\d+#\d+$/.test(piece)) {
        var bits = piece.split("#");
        out.nth = { dow: parseInt(bits[0], 10) % 7, n: parseInt(bits[1], 10) };
        out.restricted = true;
        continue;
      }
      /* the last day of the month, with an optional offset */
      if (def.key === "dom" && /^l(-\d+)?$/i.test(piece)) {
        out.hasLast = true;
        out.lastOffset = piece.length > 1 ? parseInt(piece.slice(2), 10) : 0;
        out.restricted = true;
        continue;
      }
      /* the weekday nearest to a day of the month */
      if (def.key === "dom" && /^\d+w$/i.test(piece)) {
        out.hasNearest = true;
        out.nearest = parseInt(piece, 10);
        out.restricted = true;
        continue;
      }
      if (def.key === "dom" && /^lw$/i.test(piece)) {
        out.hasNearest = true;
        out.nearest = 0;
        out.restricted = true;
        continue;
      }

      var step = 1;
      var body = piece;
      var slash = piece.indexOf("/");
      if (slash >= 0) {
        body = piece.slice(0, slash);
        step = parseInt(piece.slice(slash + 1), 10);
        if (!isFinite(step) || step < 1) {
          out.error = "the step in " + def.label + " has to be a positive number";
          return out;
        }
      }

      var from;
      var to;
      if (body === "*") {
        from = def.min;
        to = def.max;
      } else if (body.indexOf("-") > 0) {
        var ends = body.split("-");
        from = parseInt(ends[0], 10);
        to = parseInt(ends[1], 10);
      } else {
        from = parseInt(body, 10);
        to = slash >= 0 ? def.max : from;
      }

      if (!isFinite(from) || !isFinite(to)) {
        out.error = '"' + piece + '" is not a number I can read';
        return out;
      }
      if (def.key === "dow" && from === 7) from = 0;
      if (def.key === "dow" && to === 7) to = 0;
      if (from < def.min || to > def.max || from > to) {
        out.error =
          def.label + " must be between " + def.min + " and " + def.max + ", and " + piece + " is not";
        return out;
      }
      for (var n = from; n <= to; n += step) out.values.push(n);
      out.restricted = true;
    }

    if (!out.values.length && !out.hasLast && !out.hasNearest && !out.nth && !out.lastDow) {
      out.error = "the " + def.label + " field matches nothing";
      return out;
    }
    out.values = out.values.filter(function (v, i, a) {
      return a.indexOf(v) === i;
    });
    out.values.sort(function (a, b) {
      return a - b;
    });
    out.list = out.values;
    return out;
  }

  function parseCron(text) {
    var raw = String(text == null ? "" : text).trim();
    var res = { ok: false, error: null, fields: [], hasSeconds: false, alias: null };
    if (!raw) {
      res.error = "Type a cron expression to read.";
      return res;
    }

    var body = raw;
    var lower = raw.toLowerCase();
    if (lower.charAt(0) === "@") {
      if (!ALIASES[lower]) {
        res.error =
          '"' + raw + '" is not one of the usual shorthands. Try @daily, @hourly, @weekly, @monthly or @yearly.';
        return res;
      }
      res.alias = lower;
      body = ALIASES[lower];
    }

    var parts = body.split(/\s+/).filter(function (p) {
      return p.length;
    });
    if (parts.length === 5) {
      res.hasSeconds = false;
    } else if (parts.length === 6) {
      res.hasSeconds = true;
    } else {
      res.error =
        "A cron expression has five fields, or six when the seconds come first. This one has " +
        parts.length +
        ".";
      return res;
    }

    var defs = res.hasSeconds ? FIELD_DEFS : FIELD_DEFS.slice(1);
    for (var i = 0; i < defs.length; i++) {
      var field = parseField(parts[i], defs[i]);
      if (field.error) {
        res.error = field.error;
        return res;
      }
      res.fields.push(field);
      res[defs[i].key] = field;
    }
    res.ok = true;
    res.raw = body;
    return res;
  }

  /* ------------------------------------------------------- the day matcher */

  function domMatches(spec, day) {
    var dom = spec.dom;
    var last = daysInMonth(day.getFullYear(), day.getMonth());
    var d = day.getDate();
    if (dom.hasLast) {
      if (d === last - dom.lastOffset) return true;
      if (!dom.values.length) return false;
    }
    if (dom.hasNearest) {
      var target = dom.nearest === 0 ? last : dom.nearest;
      if (target > last) return false;
      var wd = day.getDay();
      if (wd === 0) {
        if (target !== 1) return false;
        if (d !== target - 1 && d !== target + 1) return false;
        return true;
      }
      if (wd === 6) {
        if (target !== last) return false;
        if (d !== target - 1 && d !== target + 1) return false;
        return true;
      }
      if (d !== target) return false;
    }
    if (!dom.values.length) return dom.hasLast || dom.hasNearest;
    return dom.values.indexOf(d) >= 0;
  }

  function daysInMonth(year, month) {
    return [31, isLeap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month];
  }

  function isLeap(y) {
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  }

  function dowMatches(spec, day) {
    var dow = spec.dow;
    var wd = day.getDay();
    var last = daysInMonth(day.getFullYear(), day.getMonth());

    if (dow.nth) {
      if (wd !== dow.nth.dow) return false;
      var nth = Math.ceil(day.getDate() / 7);
      return nth === dow.nth.n;
    }
    if (dow.lastDow) {
      if (wd !== dow.dowValue) return false;
      return day.getDate() + 7 > last;
    }
    if (!dow.values.length) return true;
    return dow.values.indexOf(wd) >= 0;
  }

  function dayMatches(spec, day) {
    if (spec.month.values.indexOf(day.getMonth() + 1) < 0) return false;
    var domOk = domMatches(spec, day);
    var dowOk = dowMatches(spec, day);
    var domSet = spec.dom.restricted;
    var dowSet = spec.dow.restricted;
    if (domSet && dowSet) return domOk || dowOk;
    if (domSet) return domOk;
    if (dowSet) return dowOk;
    return true;
  }

  function timesFor(spec, day) {
    var out = [];
    var hours = spec.hour.values;
    var minutes = spec.minute.values;
    var seconds = spec.hasSeconds ? spec.second.values : [0];
    for (var h = 0; h < hours.length; h++) {
      for (var m = 0; m < minutes.length; m++) {
        for (var s = 0; s < seconds.length; s++) {
          out.push(new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours[h], minutes[m], seconds[s]));
        }
      }
    }
    out.sort(function (a, b) {
      return a.getTime() - b.getTime();
    });
    return out;
  }

  function nextRuns(spec, from, count) {
    var out = [];
    var start = new Date(from.getTime());
    start.setMilliseconds(0);
    if (start.getTime() <= from.getTime()) start.setSeconds(start.getSeconds() + 1);
    var day = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    var guard = 0;
    while (out.length < count && guard < 366 * 8) {
      guard++;
      if (dayMatches(spec, day)) {
        var times = timesFor(spec, day);
        for (var i = 0; i < times.length; i++) {
          if (times[i].getTime() >= start.getTime()) {
            out.push(times[i]);
            if (out.length >= count) break;
          }
        }
      }
      day.setDate(day.getDate() + 1);
    }
    return out;
  }

  /* --------------------------------------------------------- the explanation */

  function dayName(v) {
    return DAY_NAMES[v % 7];
  }

  function describe(spec) {
    var lines = [];
    for (var i = 0; i < spec.fields.length; i++) {
      var f = spec.fields[i];
      var text;
      if (f.raw === "?") {
        text = "no specific value, the other day field decides";
      } else if (f.raw === "*") {
        text = "every " + f.def.label;
      } else if (f.hasLast) {
        text = f.lastOffset
          ? f.def.label + " " + (f.def.label === "day of month" ? "before the last day" : "last")
          : "the last day of the month";
      } else if (f.hasNearest) {
        text = f.nearest
          ? "the weekday nearest to day " + f.nearest + " of the month"
          : "the last weekday of the month";
      } else if (f.nth) {
        text =
          "the " +
          ["first", "second", "third", "fourth", "fifth"][f.nth.n - 1] +
          " " +
          dayName(f.nth.dow) +
          " of the month";
      } else if (f.lastDow) {
        text = "the last " + dayName(f.dowValue) + " of the month";
      } else if (f.values.length === f.def.max - f.def.min + 1) {
        text = "every " + f.def.label;
      } else if (f.values.length === 1) {
        text = "at " + f.def.label + " " + f.values[0];
      } else if (f.values.length > 12) {
        text = "at " + f.values.length + " of the " + f.def.label + "s";
      } else {
        var names = f.values.map(function (v) {
          if (f.def.key === "month") return MONTH_NAMES[v - 1];
          if (f.def.key === "dow") return DAY_SHORT[v];
          return String(v);
        });
        text = "at " + names.join(", ");
      }
      lines.push({ label: f.def.label, raw: f.raw, text: text });
    }
    return lines;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Expression</b><span id="cron-kind" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="cron-expr"><span>cron expression</span></label>' +
      '<input class="inp" id="cron-expr" type="text" value="*/15 9-17 * * 1-5" spellcheck="false" ' +
      'autocomplete="off" placeholder="*/15 9-17 * * 1-5">' +
      '<p class="hint">Five fields, or six when the seconds come first. @daily and friends work too.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="cron-samples">' +
      '<button type="button" data-cron="*/15 9-17 * * 1-5">every 15 min, work hours</button>' +
      '<button type="button" data-cron="0 0 * * *">midnight</button>' +
      '<button type="button" data-cron="30 2 * * 0">sunday 02:30</button>' +
      '<button type="button" data-cron="0 9 1 * *">first of the month</button>' +
      '<button type="button" data-cron="0 0 L * *">last day of the month</button>' +
      '<button type="button" data-cron="0 0 * * 5#3">third friday</button>' +
      '<button type="button" data-cron="0 12 15W * *">nearest weekday to the 15th</button>' +
      '<button type="button" data-cron="@daily">@daily</button>' +
      '<button type="button" data-cron="@hourly">@hourly</button>' +
      '<button type="button" data-cron="0 */5 * * *">every five minutes</button>' +
      '<button type="button" data-cron="*/10 * * * * *">with seconds</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>What it means</b><span id="cron-summary" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="cron-error"></div>' +
      '<div id="cron-alias"></div>' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      "<th>field</th><th>value</th><th>in plain english</th><th></th>" +
      "</tr></thead><tbody id=\"cron-fields\"></tbody></table></div>" +
      '<div id="cron-warn"></div>' +
      "</div>" +
      '<div class="pane-h"><b>Next ten runs</b>' +
      '<span><span id="cron-from" class="dat">—</span> ' +
      '<button class="copy" type="button" id="cron-copy-runs">copy</button></span></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      "<th>#</th><th>local time</th><th>local iso</th><th>utc time</th><th>iso 8601 utc</th>" +
      "</tr></thead><tbody id=\"cron-runs\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      expr: root.querySelector("#cron-expr"),
      samples: root.querySelector("#cron-samples"),
      kind: root.querySelector("#cron-kind"),
      summary: root.querySelector("#cron-summary"),
      error: root.querySelector("#cron-error"),
      alias: root.querySelector("#cron-alias"),
      fields: root.querySelector("#cron-fields"),
      warn: root.querySelector("#cron-warn"),
      runs: root.querySelector("#cron-runs"),
      from: root.querySelector("#cron-from")
    };

    var lastKey = "";

    function paint() {
      var spec = parseCron(el.expr.value);
      if (!spec.ok) {
        el.error.innerHTML =
          '<div class="callout" data-tone="bad">' + TK.esc(spec.error) + "</div>";
        el.fields.innerHTML = "";
        el.runs.innerHTML = "";
        el.warn.innerHTML = "";
        el.alias.innerHTML = "";
        el.kind.textContent = "not valid";
        el.summary.textContent = "—";
        el.from.textContent = "—";
        return;
      }

      el.error.innerHTML = "";
      el.kind.textContent = spec.hasSeconds ? "six fields" : "five fields";

      if (spec.alias) {
        el.alias.innerHTML =
          '<div class="callout" data-tone="ok"><b>' + TK.esc(spec.alias) + "</b> means " +
          TK.esc(ALIAS_TEXT[spec.alias]) + ". It is shorthand for <code>" +
          TK.esc(spec.raw) + "</code>.</div>";
      } else {
        el.alias.innerHTML = "";
      }

      var lines = describe(spec);
      el.fields.innerHTML = lines
        .map(function (l) {
          return (
            "<tr><td>" + TK.esc(l.label) + '</td><td class="mono">' + TK.esc(l.raw) + "</td><td>" +
            TK.esc(l.text) + '</td><td><button class="copy" type="button" data-field="' +
            TK.esc(l.raw) + '">copy</button></td></tr>'
          );
        })
        .join("");

      /* the classic trap */
      if (spec.dom.restricted && spec.dow.restricted) {
        el.warn.innerHTML =
          '<div class="callout" data-tone="bad"><b>The day fields are combined with OR, not AND.</b> ' +
          "Because both the day of month and the day of week are set, the job runs on " +
          "every day that matches <i>either</i> field, not only the days that match both. " +
          "A job set for <code>0 0 13 * 5</code> runs on the 13th of every month " +
          "<i>and</i> on every Friday. Leave one of the two fields as <code>*</code> " +
          "when you want only one of them.</div>";
      } else {
        el.warn.innerHTML = "";
      }

      var now = new Date();
      var runs = nextRuns(spec, now, 10);
      lastKey = spec.hasSeconds
        ? String(Math.floor(now.getTime() / 1000))
        : String(Math.floor(now.getTime() / 60000));
      el.from.textContent = "from " + stamp(now);
      el.runs.innerHTML = runs
        .map(function (d, i) {
          return (
            "<tr><td>" + (i + 1) + "</td><td>" + TK.esc(d.toString()) + "</td><td>" +
            TK.esc(localIso(d)) + "</td><td>" + TK.esc(d.toUTCString()) + "</td><td>" +
            TK.esc(d.toISOString()) + "</td></tr>"
          );
        })
        .join("");

      var first = runs.length ? runs[0] : null;
      el.summary.textContent = first
        ? "next run " + first.toLocaleString()
        : "no run in the next eight years";
    }

    var update = TK.debounce(paint, 120);
    el.expr.addEventListener("input", update);    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-cron]");
      if (!btn) return;
      el.expr.value = btn.getAttribute("data-cron");
      paint();
    });

    el.fields.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-field]");
      if (!btn) return;
      TK.copyFrom(btn, btn.getAttribute("data-field"));
    });

    root.querySelector("#cron-copy-runs").addEventListener("click", function () {
      var list = [];
      var rows = TK.$$("#cron-runs tr", root);
      rows.forEach(function (r) {
        var cells = r.querySelectorAll("td");
        if (cells.length > 4) list.push(cells[4].textContent);
      });
      if (!list.length) return TK.toast("No run times to copy yet");
      TK.copyFrom(this, list.join("\n"));
    });

    paint();

    function tick() {
      if (document.hidden) return;
      var now = new Date();
      el.from.textContent = "from " + stamp(now);
      if (document.activeElement === el.expr) return;
      var spec = parseCron(el.expr.value);
      var key = spec.ok && spec.hasSeconds
        ? String(Math.floor(now.getTime() / 1000))
        : String(Math.floor(now.getTime() / 60000));
      if (key === lastKey) return;
      lastKey = key;
      paint();
    }

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) tick();
    });

    setInterval(tick, 1000);
  }

  render.about =
    "<p><b>How cron reads a line.</b> A cron expression is five fields: " +
    "minute, hour, day of month, month and day of week. Some systems put the " +
    "seconds in front, which gives six. Each field is a set of times: an " +
    "asterisk means every value, a dash is a range, a comma is a list, a slash " +
    "is a step and a question mark means the field does not decide. The " +
    "shapes <code>L</code> for the last day of the month, <code>15W</code> for " +
    "the weekday nearest the fifteenth and <code>5#3</code> for the third " +
    "Friday are extensions that Vixie cron, Quartz and systemd all accept " +
    "in their own way.</p>" +
    "<p><b>The day trap.</b> When both the day of month and the day of week " +
    "are set, the day matches if <i>either</i> field matches, not both. That " +
    "is the historical behaviour of Vixie cron and every descendant of it, " +
    "and it is the single most common surprise in a crontab.</p>" +
    "<p><b>The run times.</b> The list is computed by walking the calendar " +
    "forward from now, one day at a time, and testing each day against the " +
    "expression, then testing every hour, minute and second the expression " +
    "allows. The times are shown in the browser's own zone and in UTC, which " +
    "differ when the machine is not set to Greenwich.</p>" +
    "<p><b>The live clock.</b> The from clock ticks once a second. The ten-run " +
    "list is recomputed when the minute changes, or every second when the " +
    "expression has a seconds field.</p>" +
    "<p><b>Privacy.</b> Everything is computed in this tab.</p>";

  TK.mount("cron", render);
})();
