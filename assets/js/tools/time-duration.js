/* ==========================================================================
   DevstackIO Tools — Time Duration Calculator
   The gap between two clock times, with an optional break and an overnight
   rule. It is a timesheet tool, not a time-zone converter.
   ========================================================================== */

(function () {
  "use strict";

  function parseTime(value) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(value || ""));
    if (!m) return NaN;
    var h = parseInt(m[1], 10);
    var min = parseInt(m[2], 10);
    if (h > 23 || min > 59) return NaN;
    return h * 60 + min;
  }

  function clock(minutes) {
    if (!isFinite(minutes)) return "—";
    var m = ((minutes % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60);
    var mm = Math.round(m % 60);
    if (mm === 60) {
      h = (h + 1) % 24;
      mm = 0;
    }
    return (h < 10 ? "0" : "") + h + ":" + (mm < 10 ? "0" : "") + mm;
  }

  function duration(minutes) {
    if (!isFinite(minutes)) return "—";
    var sign = minutes < 0 ? "-" : "";
    var abs = Math.abs(minutes);
    var h = Math.floor(abs / 60);
    var m = Math.round(abs % 60);
    if (m === 60) {
      h += 1;
      m = 0;
    }
    return sign + h + " h " + (m < 10 ? "0" : "") + m + " min";
  }

  function decimal(minutes) {
    return isFinite(minutes) ? (minutes / 60).toFixed(4).replace(/0+$/, "").replace(/\.$/, "") : "—";
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>The shift</b></div>' +
      '<div class="pane-b">' +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="td-start"><span>start time</span></label>' +
      '<input class="inp" id="td-start" type="time" value="09:00">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="td-end"><span>end time</span></label>' +
      '<input class="inp" id="td-end" type="time" value="17:30">' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="td-break"><span>unpaid break</span><b>minutes</b></label>' +
      '<input class="inp" id="td-break" type="number" inputmode="decimal" step="any" min="0" value="30">' +
      '<p class="hint">Subtracted from the time between the two clocks.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="td-overnight" checked> ' +
      "if the end is earlier, it is the next day</label>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="td-samples">' +
      '<button type="button" data-s="09:00" data-e="17:30" data-b="30" data-o="1">09:00 to 17:30</button>' +
      '<button type="button" data-s="22:00" data-e="06:00" data-b="0" data-o="1">overnight 22:00 to 06:00</button>' +
      '<button type="button" data-s="08:15" data-e="16:45" data-b="45" data-o="1">08:15 to 16:45</button>' +
      '<button type="button" data-s="12:00" data-e="12:30" data-b="0" data-o="0">half an hour</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Time worked</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="td-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="td-net-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>decimal hours</span><b id="td-decimal-out">—</b></div>' +
      '<div class="stat"><span>gross</span><b id="td-gross-out">—</b></div>' +
      '<div class="stat"><span>break</span><b id="td-break-out">—</b></div>' +
      '<div class="stat"><span>end</span><b id="td-end-out">—</b></div>' +
      "</div>" +
      '<div class="field" id="td-error" hidden>' +
      '<div class="callout" data-tone="bad" id="td-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>the arithmetic</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>line</th><th class="num">time</th>' +
      '</tr></thead><tbody id="td-rows"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="td-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      start: root.querySelector("#td-start"),
      end: root.querySelector("#td-end"),
      breakMin: root.querySelector("#td-break"),
      overnight: root.querySelector("#td-overnight"),
      samples: root.querySelector("#td-samples"),
      netOut: root.querySelector("#td-net-out"),
      decimalOut: root.querySelector("#td-decimal-out"),
      grossOut: root.querySelector("#td-gross-out"),
      breakOut: root.querySelector("#td-break-out"),
      endOut: root.querySelector("#td-end-out"),
      error: root.querySelector("#td-error"),
      errorText: root.querySelector("#td-error-text"),
      rows: root.querySelector("#td-rows"),
      detail: root.querySelector("#td-detail"),
      copy: root.querySelector("#td-copy")
    };

    var last = null;

    function fail(msg) {
      el.netOut.textContent = "—";
      el.decimalOut.textContent = "—";
      el.grossOut.textContent = "—";
      el.breakOut.textContent = "—";
      el.endOut.textContent = "—";
      el.rows.innerHTML = "";
      el.detail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var start = parseTime(el.start.value);
      var end = parseTime(el.end.value);
      var breakMin = TK.num(el.breakMin.value, NaN);
      var overnight = el.overnight.checked;

      if (!isFinite(start)) {
        fail("Enter a valid start time.");
        return;
      }
      if (!isFinite(end)) {
        fail("Enter a valid end time.");
        return;
      }
      if (!isFinite(breakMin) || breakMin < 0) {
        fail("The break must be zero or more minutes.");
        return;
      }

      var gross = end - start;
      var nextDay = false;
      if (gross < 0 || (gross === 0 && overnight)) {
        if (!overnight) {
          fail("The end time is earlier than the start time. Tick the next-day box, or swap the times.");
          return;
        }
        gross += 1440;
        nextDay = true;
      }

      if (breakMin > gross) {
        fail("The break is longer than the time between the two clocks.");
        return;
      }

      var net = gross - breakMin;
      var endClock = clock(start + gross);

      el.error.hidden = true;
      el.netOut.textContent = duration(net);
      el.decimalOut.textContent = decimal(net);
      el.grossOut.textContent = duration(gross);
      el.breakOut.textContent = duration(breakMin);
      el.endOut.textContent = endClock + (nextDay ? " (+1 day)" : "");

      el.rows.innerHTML = [
        ["start", clock(start)],
        ["end", endClock + (nextDay ? " next day" : "")],
        ["gross duration", duration(gross)],
        ["break", "-" + duration(breakMin)],
        ["net duration", duration(net)],
        ["decimal hours", decimal(net)]
      ]
        .map(function (row) {
          return '<tr><td>' + row[0] + '</td><td class="num">' + row[1] + "</td></tr>";
        })
        .join("");

      el.detail.textContent =
        "gross = end - start = " + duration(gross) +
        (nextDay ? " (start and end cross midnight)" : "") +
        "\nnet = gross - break = " + duration(gross) + " - " + duration(breakMin) + " = " + duration(net) +
        "\ndecimal hours = " + decimal(net) +
        " = " + Math.round(net) + " minutes / 60" +
        "\nclock times only; time-zone changes and daylight saving are not applied";

      last = {
        start: start,
        end: end,
        gross: gross,
        breakMin: breakMin,
        net: net,
        nextDay: nextDay,
        endClock: endClock
      };
    }

    ["#td-start", "#td-end", "#td-break", "#td-overnight"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", paint);
      TK.on(root.querySelector(sel), "change", paint);
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-s]");
      if (!btn) return;
      el.start.value = btn.getAttribute("data-s");
      el.end.value = btn.getAttribute("data-e");
      el.breakMin.value = btn.getAttribute("data-b");
      el.overnight.checked = btn.getAttribute("data-o") === "1";
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Start: " + clock(last.start) +
        "\nEnd: " + clock(last.end) + (last.nextDay ? " (next day)" : "") +
        "\nGross: " + duration(last.gross) +
        "\nBreak: " + duration(last.breakMin) +
        "\nNet: " + duration(last.net) +
        "\nDecimal hours: " + decimal(last.net);
      TK.copy(text).then(
        function () { TK.toast("Duration copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    paint();
  }

  render.about =
    "<p><b>It works on clock time, not dates.</b> The start and end are read " +
    "as local wall-clock times. If the end is earlier than the start, the " +
    "next-day box adds 24 hours, so 22:00 to 06:00 is eight hours. The break " +
    "is subtracted after that.</p>" +
    "<p><b>What it does not do.</b> There is no time-zone conversion and no " +
    "daylight-saving adjustment. A shift that crosses a DST change can be an " +
    "hour longer or shorter in real time, which a clock-only tool cannot know. " +
    "The result is the number a timesheet uses for a local start and end " +
    "time.</p>" +
    "<p><b>Privacy.</b> The times stay in this page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("time-duration", render);
})();
