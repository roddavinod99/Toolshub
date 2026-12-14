/* ==========================================================================
   DevstackIO Tools — Timesheet Calculator
   Track hours worked across days and projects. Calculates daily totals,
   weekly totals, regular hours, overtime and break deductions.
   Everything runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function escAttr(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function escText(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function parseTime(s) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(s));
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function formatMinutes(minutes) {
    if (!isFinite(minutes) || minutes < 0) return "0:00";
    var h = Math.floor(minutes / 60);
    var m = minutes % 60;
    return h + ":" + pad(m);
  }

  function formatCurrency(n) {
    return (Math.round(n * 100) / 100).toFixed(2);
  }

  /* -------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Entries</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="ts-hourly"><span>hourly rate</span></label>' +
      '<input class="inp" id="ts-hourly" type="number" min="0" step="0.01" value="0" placeholder="0.00">' +
      '<p class="hint">Optional hourly rate for calculating earnings.</p>' +
      '</div>' +

      '<div class="field" id="ts-entries-field" style="margin-top:14px">' +
      '<div class="lbl"><span>time entries</span></div>' +
      '<div id="ts-entries"></div>' +
      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ts-add-row">add day</button>' +
      '</div>' +
      '</div>' +

      '<div class="samples" style="margin-top:14px">' +
      '<button class="chip" type="button" data-ts-sample="week">sample week</button>' +
      '</div>' +

      '</div>' +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Totals</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="ts-stat-regular">0:00</b><span>regular hours</span></div>' +
      '<div class="stat"><b id="ts-stat-overtime">0:00</b><span>overtime hours</span></div>' +
      '<div class="stat"><b id="ts-stat-total">0:00</b><span>total hours</span></div>' +
      '<div class="stat"><b id="ts-stat-earnings">0.00</b><span>earnings</span></div>' +
      '</div>' +

      '<div class="note">Overtime is anything over 40 hours per week. Breaks are deducted from daily totals.</div>' +

      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ts-copy">copy totals</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ts-download">download timesheet</button>' +
      '</div>' +

      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      hourly: root.querySelector("#ts-hourly"),
      entries: root.querySelector("#ts-entries"),
      statRegular: root.querySelector("#ts-stat-regular"),
      statOvertime: root.querySelector("#ts-stat-overtime"),
      statTotal: root.querySelector("#ts-stat-total"),
      statEarnings: root.querySelector("#ts-stat-earnings"),
      addRow: root.querySelector("#ts-add-row"),
      copy: root.querySelector("#ts-copy"),
      download: root.querySelector("#ts-download")
    };

    /* ------------------------------------------------------------- state */

    var state = {
      entries: [
        { date: "", timeIn: "", timeOut: "", breakMin: 0, project: "" },
        { date: "", timeIn: "", timeOut: "", breakMin: 0, project: "" },
        { date: "", timeIn: "", timeOut: "", breakMin: 0, project: "" },
        { date: "", timeIn: "", timeOut: "", breakMin: 0, project: "" },
        { date: "", timeIn: "", timeOut: "", breakMin: 0, project: "" }
      ]
    };

    function renderEntries() {
      var html = "";
      state.entries.forEach(function (entry, index) {
        html +=
          '<div class="field" id="ts-entry-' + index + '" style="margin-top:10px">' +
          '<div class="grid2">' +
          '<div class="field" style="margin-bottom:0">' +
          '<label class="lbl" for="ts-date-' + index + '"><span>date</span></label>' +
          '<input class="inp" id="ts-date-' + index + '" type="date" value="' + escAttr(entry.date) + '">' +
          '</div>' +
          '<div class="field" style="margin-bottom:0">' +
          '<label class="lbl" for="ts-timein-' + index + '"><span>time in</span></label>' +
          '<input class="inp" id="ts-timein-' + index + '" type="time" step="60" value="' + escAttr(entry.timeIn) + '">' +
          '</div>' +
          '</div>' +
          '<div class="grid2" style="margin-top:8px">' +
          '<div class="field" style="margin-bottom:0">' +
          '<label class="lbl" for="ts-timeout-' + index + '"><span>time out</span></label>' +
          '<input class="inp" id="ts-timeout-' + index + '" type="time" step="60" value="' + escAttr(entry.timeOut) + '">' +
          '</div>' +
          '<div class="field" style="margin-bottom:0">' +
          '<label class="lbl" for="ts-break-' + index + '"><span>break (min)</span></label>' +
          '<input class="inp--sm" id="ts-break-' + index + '" type="number" min="0" max="480" step="15" value="' + entry.breakMin + '">' +
          '</div>' +
          '<div class="field" style="margin-bottom:0">' +
          '<label class="lbl" for="ts-project-' + index + '"><span>project</span></label>' +
          '<input class="inp" id="ts-project-' + index + '" type="text" placeholder="optional" value="' + escAttr(entry.project) + '">' +
          '</div>' +
          '</div>' +
          '<div class="btn-row" style="margin-top:6px">' +
          '<button class="btn btn--quiet btn--sm" type="button" id="ts-remove-' + index + '">remove</button>' +
          '</div>' +
          '</div>';
      });
      el.entries.innerHTML = html;

      state.entries.forEach(function (_, index) {
        var inputs = ["date", "timein", "timeout", "break", "project"];
        inputs.forEach(function (field) {
          document.getElementById("ts-" + field + "-" + index).addEventListener("input", computeTotals);
        });
        document.getElementById("ts-remove-" + index).addEventListener("click", function () {
          state.entries.splice(index, 1);
          renderEntries();
          computeTotals();
        });
      });
    }

    function addRow() {
      state.entries.push({ date: "", timeIn: "", timeOut: "", breakMin: 0, project: "" });
      renderEntries();
      computeTotals();
    }

    function computeTotals() {
      state.entries.forEach(function (entry, index) {
        var dateIn = document.getElementById("ts-date-" + index);
        var timeIn = document.getElementById("ts-timein-" + index);
        var timeOut = document.getElementById("ts-timeout-" + index);
        var breakMin = document.getElementById("ts-break-" + index);
        var project = document.getElementById("ts-project-" + index);

        if (dateIn) entry.date = dateIn.value;
        if (timeIn) entry.timeIn = timeIn.value;
        if (timeOut) entry.timeOut = timeOut.value;
        if (breakMin) entry.breakMin = Number(breakMin.value) || 0;
        if (project) entry.project = project.value;
      });

      var totalMinutes = 0;
      state.entries.forEach(function (entry) {
        var inMinutes = parseTime(entry.timeIn);
        var outMinutes = parseTime(entry.timeOut);
        if (inMinutes !== null && outMinutes !== null && outMinutes > inMinutes) {
          var worked = outMinutes - inMinutes - entry.breakMin;
          if (worked > 0) totalMinutes += worked;
        }
      });

      var regularMinutes = Math.min(totalMinutes, 40 * 60);
      var overtimeMinutes = Math.max(0, totalMinutes - 40 * 60);
      var hourlyRate = Number(el.hourly.value) || 0;
      var earnings = totalMinutes / 60 * hourlyRate;

      el.statRegular.textContent = formatMinutes(regularMinutes);
      el.statOvertime.textContent = formatMinutes(overtimeMinutes);
      el.statTotal.textContent = formatMinutes(totalMinutes);
      el.statEarnings.textContent = formatCurrency(earnings);
    }

    /* ------------------------------------------------------------- events */

    el.hourly.addEventListener("input", computeTotals);
    el.addRow.addEventListener("click", function () {
      addRow();
      computeTotals();
    });

    root.querySelector("[data-ts-sample='week']").addEventListener("click", function () {
      state.entries = [
        { date: "2026-12-07", timeIn: "09:00", timeOut: "12:00", breakMin: 30, project: "Project A" },
        { date: "2026-12-07", timeIn: "13:00", timeOut: "17:00", breakMin: 0, project: "Project A" },
        { date: "2026-12-08", timeIn: "09:30", timeOut: "12:30", breakMin: 15, project: "Project B" },
        { date: "2026-12-08", timeIn: "13:30", timeOut: "17:30", breakMin: 0, project: "Project B" },
        { date: "2026-12-09", timeIn: "08:00", timeOut: "12:00", breakMin: 0, project: "Project A" },
        { date: "2026-12-09", timeIn: "13:00", timeOut: "18:00", breakMin: 30, project: "Project C" },
        { date: "2026-12-10", timeIn: "09:00", timeOut: "17:00", breakMin: 60, project: "Project A" },
        { date: "2026-12-11", timeIn: "10:00", timeOut: "14:00", breakMin: 0, project: "Project B" },
        { date: "2026-12-12", timeIn: "", timeOut: "", breakMin: 0, project: "" },
        { date: "2026-12-13", timeIn: "", timeOut: "", breakMin: 0, project: "" }
      ];
      renderEntries();
      computeTotals();
    });

    el.copy.addEventListener("click", function () {
      var lines = ["Timesheet", "========", ""];
      lines.push("Hourly rate: $" + formatCurrency(Number(el.hourly.value) || 0));
      lines.push("");
      lines.push("Date\tTime In\tTime Out\tBreak\tProject\tHours");
      state.entries.forEach(function (entry) {
        var inMinutes = parseTime(entry.timeIn);
        var outMinutes = parseTime(entry.timeOut);
        var hours = "";
        if (inMinutes !== null && outMinutes !== null && outMinutes > inMinutes) {
          var worked = Math.max(0, outMinutes - inMinutes - entry.breakMin);
          hours = formatMinutes(worked);
        }
        lines.push(entry.date + "\t" + entry.timeIn + "\t" + entry.timeOut + "\t" + entry.breakMin + "\t" + entry.project + "\t" + hours);
      });
      lines.push("");
      lines.push("Regular: " + el.statRegular.textContent);
      lines.push("Overtime: " + el.statOvertime.textContent);
      lines.push("Total: " + el.statTotal.textContent);
      lines.push("Earnings: $" + el.statEarnings.textContent);
      TK.copyFrom(el.copy, lines.join("\n"));
    });

    el.download.addEventListener("click", function () {
      var html =
        '<!DOCTYPE html>\n' +
        '<html lang="en">\n' +
        '<head>\n' +
        '  <meta charset="utf-8">\n' +
        '  <title>Timesheet</title>\n' +
        '  <style>\n' +
        '    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #1c1c1c; }\n' +
        '    .timesheet { max-width: 800px; margin: 40px auto; }\n' +
        '    table { width: 100%; border-collapse: collapse; }\n' +
        '    th, td { border: 1px solid #ccc; padding: 8px; text-align: left; }\n' +
        '    th { background: #f5f5f5; }\n' +
        '    .total { font-weight: 700; }\n' +
        '  </style>\n' +
        '</head>\n' +
        '<body>\n' +
        '  <div class="timesheet">\n' +
        '    <h1>Timesheet</h1>\n' +
        '    <p><b>Hourly rate:</b> $' + formatCurrency(Number(el.hourly.value) || 0) + '</p>\n' +
        '    <table>\n' +
        '      <thead><tr><th>Date</th><th>Time In</th><th>Time Out</th><th>Break (min)</th><th>Project</th><th>Hours</th></tr></thead>\n' +
        '      <tbody>';

      state.entries.forEach(function (entry) {
        var inMinutes = parseTime(entry.timeIn);
        var outMinutes = parseTime(entry.timeOut);
        var hours = "";
        if (inMinutes !== null && outMinutes !== null && outMinutes > inMinutes) {
          var worked = Math.max(0, outMinutes - inMinutes - entry.breakMin);
          hours = formatMinutes(worked);
        }
        html += '<tr><td>' + escText(entry.date) + '</td><td>' + escText(entry.timeIn) + '</td><td>' + escText(entry.timeOut) + '</td><td>' + entry.breakMin + '</td><td>' + escText(entry.project) + '</td><td>' + hours + '</td></tr>';
      });

      html +=
        '      </tbody>\n' +
        '      <tfoot>\n' +
        '        <tr class="total"><td colspan="5">Regular Hours</td><td>' + el.statRegular.textContent + '</td></tr>\n' +
        '        <tr class="total"><td colspan="5">Overtime Hours</td><td>' + el.statOvertime.textContent + '</td></tr>\n' +
        '        <tr class="total"><td colspan="5">Total Hours</td><td>' + el.statTotal.textContent + '</td></tr>\n' +
        '        <tr class="total"><td colspan="5">Earnings</td><td>$' + el.statEarnings.textContent + '</td></tr>\n' +
        '      </tfoot>\n' +
        '    </table>\n' +
        '  </div>\n' +
        '</body>\n' +
        '</html>\n';

      TK.download("timesheet.html", html, "text/html;charset=utf-8");
    });

    /* Initialise */
    renderEntries();
    computeTotals();
  }

  render.about =
    "<p><b>What it does.</b> Track hours worked across multiple days. Enter "
    + "the date, time in, time out and break duration for each day. The tool "
    + "calculates daily totals, weekly regular hours (up to 40), overtime "
    + "(anything over 40) and total earnings if you set an hourly rate.</p>"
    + "<p><b>Breaks.</b> Enter the break duration in minutes. It is subtracted "
    + "from the time between time in and time out for each day.</p>"
    + "<p><b>Privacy.</b> The timesheet is calculated in this tab. Nothing is "
    + "uploaded or stored.</p>";

  TK.mount("timesheet", render);
})();
