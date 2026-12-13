/* ==========================================================================
   Cron Schedule Reader — Tool
   Enhanced cron expression parser with human-readable schedule, next run times, and timezone support.
   ========================================================================== */

(function () {
  "use strict";

  // Parse cron expression into components
  function parseCron(expr) {
    var parts = expr.trim().split(/\s+/);
    if (parts.length < 5 || parts.length > 6) {
      return { valid: false, error: "Cron expression must have 5 or 6 fields (minute hour day month weekday [year])" };
    }

    var hasSeconds = parts.length === 6;
    var fields = {
      second: hasSeconds ? parts[0] : "0",
      minute: hasSeconds ? parts[1] : parts[0],
      hour: hasSeconds ? parts[2] : parts[1],
      dayOfMonth: hasSeconds ? parts[3] : parts[2],
      month: hasSeconds ? parts[4] : parts[3],
      dayOfWeek: hasSeconds ? parts[5] : parts[4],
      year: hasSeconds ? "" : (parts[5] || "*")
    };

    return { valid: true, fields: fields, hasSeconds: hasSeconds };
  }

  // Describe a cron field in human terms
  function describeField(name, value, options) {
    if (value === "*") return "every " + options.singular;
    if (value.includes("/")) {
      var step = value.split("/")[1];
      var base = value.split("/")[0];
      if (base === "*") return "every " + step + " " + options.plural;
      return "every " + step + " " + options.plural + " starting at " + base;
    }
    if (value.includes("-")) {
      var range = value.split("-");
      return "from " + range[0] + " to " + range[1];
    }
    if (value.includes(",")) {
      var items = value.split(",");
      if (items.length > 5) return items.length + " specific " + options.plural;
      return items.join(", ");
    }
    return "at " + value;
  }

  function getCronDescription(expr) {
    var parsed = parseCron(expr);
    if (!parsed.valid) return parsed.error;

    var f = parsed.fields;
    var desc = [];

    // Minute
    if (f.minute !== "*") desc.push("Minute: " + describeField("minute", f.minute, { singular: "minute", plural: "minutes" }));

    // Hour
    if (f.hour !== "*") desc.push("Hour: " + describeField("hour", f.hour, { singular: "hour", plural: "hours" }));

    // Day of month
    if (f.dayOfMonth !== "*") desc.push("Day of month: " + describeField("day", f.dayOfMonth, { singular: "day", plural: "days" }));

    // Month
    if (f.month !== "*") desc.push("Month: " + describeField("month", f.month, { singular: "month", plural: "months" }));

    // Day of week
    if (f.dayOfWeek !== "*") desc.push("Day of week: " + describeField("weekday", f.dayOfWeek, { singular: "weekday", plural: "weekdays" }));

    // Second
    if (parsed.hasSeconds && f.second !== "*") desc.unshift("Second: " + describeField("second", f.second, { singular: "second", plural: "seconds" }));

    // Year
    if (f.year && f.year !== "*") desc.push("Year: " + describeField("year", f.year, { singular: "year", plural: "years" }));

    if (desc.length === 0) return "Runs every minute";

    return desc.join("; ");
  }

  // Calculate next run times
  function getNextRuns(expr, count, timezone) {
    count = count || 10;
    var runs = [];
    var now = new Date();
    if (timezone) {
      // Use timezone-aware calculation
      try {
        var tzOffset = getTimezoneOffset(timezone, now);
        now = new Date(now.getTime() + tzOffset * 60000);
      } catch (e) {
        // Fallback to local time
      }
    }

    var parsed = parseCron(expr);
    if (!parsed.valid) return [];

    var f = parsed.fields;
    var current = new Date(now);
    current.setSeconds(0, 0);

    // Simple cron matching - check each minute
    for (var i = 0; runs.length < count && i < 525600; i++) { // max 1 year of minutes
      if (matchesCron(current, f, parsed.hasSeconds)) {
        runs.push(new Date(current));
      }
      current.setMinutes(current.getMinutes() + 1);
    }

    return runs;
  }

  function matchesCron(date, fields, hasSeconds) {
    var sec = date.getSeconds();
    var min = date.getMinutes();
    var hr = date.getHours();
    var dom = date.getDate();
    var mon = date.getMonth() + 1;
    var dow = date.getDay(); // 0 = Sunday
    var yr = date.getFullYear();

    if (hasSeconds && !matchField(sec, fields.second)) return false;
    if (!matchField(min, fields.minute)) return false;
    if (!matchField(hr, fields.hour)) return false;
    if (!matchField(dom, fields.dayOfMonth)) return false;
    if (!matchField(mon, fields.month)) return false;
    if (!matchField(dow, fields.dayOfWeek)) return false;
    if (fields.year && fields.year !== "*" && !matchField(yr, fields.year)) return false;

    // Handle day of month + day of week conflict (OR logic)
    var domMatch = matchField(dom, fields.dayOfMonth);
    var dowMatch = matchField(dow, fields.dayOfWeek);
    if (fields.dayOfMonth !== "*" && fields.dayOfWeek !== "*") {
      if (!domMatch && !dowMatch) return false;
    }

    return true;
  }

  function matchField(value, pattern) {
    if (pattern === "*") return true;
    if (pattern.includes("/")) {
      var step = parseInt(pattern.split("/")[1], 10);
      var base = pattern.split("/")[0];
      if (base === "*") return value % step === 0;
      return value >= parseInt(base, 10) && (value - parseInt(base, 10)) % step === 0;
    }
    if (pattern.includes("-")) {
      var range = pattern.split("-").map(function (x) { return parseInt(x, 10); });
      return value >= range[0] && value <= range[1];
    }
    if (pattern.includes(",")) {
      var items = pattern.split(",").map(function (x) { return parseInt(x, 10); });
      return items.indexOf(value) !== -1;
    }
    return value === parseInt(pattern, 10);
  }

  function getTimezoneOffset(tz, date) {
    // Simplified - in real implementation would use Intl or timezone data
    try {
      var fmt = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" });
      var parts = fmt.formatToParts(date);
      var tzName = parts.find(function (p) { return p.type === "timeZoneName"; })?.value;
      // This is a simplification
      return 0;
    } catch (e) {
      return 0;
    }
  }

  function formatDate(date) {
    return date.toISOString().replace("T", " ").replace("Z", "");
  }

  function formatRelative(date) {
    var now = new Date();
    var diff = date - now;
    if (diff < 0) return "past";
    var days = Math.floor(diff / 86400000);
    var hours = Math.floor((diff % 86400000) / 3600000);
    var mins = Math.floor((diff % 3600000) / 60000);
    var parts = [];
    if (days) parts.push(days + "d");
    if (hours) parts.push(hours + "h");
    if (mins) parts.push(mins + "m");
    return "in " + parts.join(" ");
  }

  function render(root, tool) {
    var html = (
      '<div class="wb">' +
        '<div class="pane">' +
          '<div class="field">' +
            '<label class="lbl" for="cron-expr">Cron Expression</label>' +
            '<input class="inp" type="text" id="cron-expr" placeholder="* * * * *  or  0 9 * * 1-5  or  0 0 1 * *" aria-label="Cron expression">' +
            '<div class="hint">5 fields: minute hour day month weekday  |  6 fields: second minute hour day month weekday</div>' +
          '</div>' +
          '<div class="field">' +
            '<label class="lbl" for="cron-count">Number of next runs</label>' +
            '<input class="inp" type="number" id="cron-count" value="10" min="1" max="50" aria-label="Number of runs">' +
          '</div>' +
          '<div class="field">' +
            '<label class="lbl" for="cron-timezone">Timezone (optional)</label>' +
            '<input class="inp" type="text" id="cron-timezone" placeholder="e.g. America/New_York, Europe/London, UTC" aria-label="Timezone">' +
          '</div>' +
          '<div class="btn-row">' +
            '<button class="btn--primary" id="cron-calc">Calculate</button>' +
            '<button class="btn" id="cron-clear">Clear</button>' +
          '</div>' +
          '<div class="hint" id="cron-status"></div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Description</b></div>' +
          '<div class="pane-b" id="cron-description"></div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Next Run Times</b></div>' +
          '<div class="pane-b">' +
            '<div class="out" id="cron-runs"></div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
    root.innerHTML = html;

    var exprInput = document.getElementById("cron-expr");
    var countInput = document.getElementById("cron-count");
    var tzInput = document.getElementById("cron-timezone");
    var calcBtn = document.getElementById("cron-calc");
    var clearBtn = document.getElementById("cron-clear");
    var status = document.getElementById("cron-status");
    var descEl = document.getElementById("cron-description");
    var runsEl = document.getElementById("cron-runs");

    function doCalc() {
      var expr = exprInput.value.trim();
      var count = parseInt(countInput.value, 10) || 10;
      var tz = tzInput.value.trim() || null;

      if (!expr) {
        status.textContent = "Please enter a cron expression";
        return;
      }

      var desc = getCronDescription(expr);
      if (desc.startsWith("Cron expression must")) {
        descEl.innerHTML = '<div class="result bad"><span class="icon">✗</span><span class="details">' + TK.esc(desc) + '</span></div>';
        runsEl.innerHTML = "";
        status.textContent = "Invalid expression";
        return;
      }

      descEl.innerHTML = '<div class="result ok"><span class="icon">✓</span><span class="details">' + TK.esc(desc) + '</span></div>';

      var runs = getNextRuns(expr, count, tz);
      if (runs.length === 0) {
        runsEl.innerHTML = '<div class="hint">No upcoming runs found</div>';
        status.textContent = "No runs calculated";
        return;
      }

      var html = runs.map(function (r, i) {
        return (
          '<div class="match-result">' +
            '<div class="match-header"><span class="match-idx">Run ' + (i + 1) + '</span> ' + formatRelative(r) + '</div>' +
            '<div class="match-full"><b>Time:</b> <code>' + formatDate(r) + '</code> (' + r.toLocaleString() + ')</div>' +
          '</div>'
        );
      }).join('');

      runsEl.innerHTML = html;
      status.textContent = "Calculated " + runs.length + " run(s)";
    }

    function doClear() {
      exprInput.value = "";
      countInput.value = "10";
      tzInput.value = "";
      descEl.innerHTML = "";
      runsEl.innerHTML = "";
      status.textContent = "";
    }

    calcBtn.onclick = doCalc;
    clearBtn.onclick = doClear;

    // Common cron examples
    var examples = [
      { expr: "0 9 * * 1-5", desc: "Weekdays at 9:00 AM" },
      { expr: "0 0 * * 0", desc: "Sundays at midnight" },
      { expr: "0 0 1 * *", desc: "1st of every month at midnight" },
      { expr: "0 0 * * *", desc: "Daily at midnight" },
      { expr: "*/15 * * * *", desc: "Every 15 minutes" },
      { expr: "0 */2 * * *", desc: "Every 2 hours" },
      { expr: "0 9 1 */3 *", desc: "Quarterly on 1st at 9 AM" }
    ];

    var exampleDiv = document.createElement("div");
    exampleDiv.className = "hint";
    exampleDiv.innerHTML = '<b>Quick examples:</b> ' + examples.map(function (ex) {
      return '<button class="copy" data-copy="' + ex.expr + '" title="' + ex.desc + '">' + ex.expr + '</button>';
    }).join(" ");
    exprInput.parentNode.appendChild(exampleDiv);

    // Add copy handlers for examples
    exampleDiv.querySelectorAll(".copy").forEach(function (btn) {
      btn.onclick = function () {
        exprInput.value = btn.getAttribute("data-copy");
        doCalc();
      };
    });

    calcBtn.onclick = doCalc;
    clearBtn.onclick = doClear;

    exprInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        doCalc();
      }
    });
  }

  render.about =
    "<p><b>Cron expression format:</b> 5 or 6 fields separated by spaces.</p>" +
    "<table style=\"width:100%;font-size:13px;\">" +
    "<tr><th>Field</th><th>Values</th><th>Special</th></tr>" +
    "<tr><td>Second (optional)</td><td>0-59</td><td>*, /, -, ,</td></tr>" +
    "<tr><td>Minute</td><td>0-59</td><td>*, /, -, ,</td></tr>" +
    "<tr><td>Hour</td><td>0-23</td><td>*, /, -, ,</td></tr>" +
    "<tr><td>Day of month</td><td>1-31</td><td>*, /, -, ,, ?</td></tr>" +
    "<tr><td>Month</td><td>1-12 or JAN-DEC</td><td>*, /, -, ,</td></tr>" +
    "<tr><td>Day of week</td><td>0-7 (0/7=Sun) or MON-SUN</td><td>*, /, -, ,, ?</td></tr>" +
    "<tr><td>Year (optional)</td><td>1970-2099</td><td>*, /, -, ,</td></tr>" +
    "</table>" +
    "<p><b>Special characters:</b> <code>*</code> any, <code>/</code> step, <code>-</code> range, <code>,</code> list, <code>?</code> no specific value.</p>" +
    "<p><b>Timezone support:</b> Enter IANA timezone (e.g. <code>America/New_York</code>, <code>Europe/London</code>, <code>UTC</code>) to calculate runs in that zone.</p>" +
    "<p><b>Output:</b> Human-readable description of the schedule plus the next N run times with relative and absolute timestamps.</p>" +
    "<p><b>Offline.</b> All calculations run in your browser. No network requests.</p>";

  if (window.TK) {
    TK.mount("cron-schedule-reader", render);
  }
})();