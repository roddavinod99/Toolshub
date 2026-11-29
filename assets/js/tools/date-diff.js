/* ==========================================================================
   Devstackio Tools — date difference
   Days, weeks, calendar months, working days, and every date in between.
   ========================================================================== */

(function () {
  "use strict";

  var LIMIT = 400;

  function midnight(d) {
    var out = new Date(d.getTime());
    out.setHours(0, 0, 0, 0);
    return out;
  }

  function calendarHtml(date, other) {
    var y = date.getFullYear();
    var m = date.getMonth();
    var cells = TDA.monthGrid(y, m);
    var head = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
    var self = TDA.iso(date);
    var otherIso = other ? TDA.iso(other) : "";
    var rows = [];
    for (var i = 0; i < cells.length; i += 7) {
      rows.push(
        "<tr>" +
          cells
            .slice(i, i + 7)
            .map(function (c) {
              if (!c) return '<td style="text-align:center"></td>';
              var iso = TDA.iso(c);
              var dow = c.getDay();
              var weekend = dow === 0 || dow === 6;
              var style = "text-align:center";
              if (iso === self) {
                style += ";background:var(--signal-soft);color:var(--signal-text);font-weight:600";
              } else if (iso === otherIso) {
                style += ";color:var(--ink);font-weight:600";
              } else if (weekend) {
                style += ";color:var(--ink-faint)";
              }
              return '<td style="' + style + '">' + c.getDate() + "</td>";
            })
            .join("") +
          "</tr>"
      );
    }
    return (
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      head
        .map(function (h) {
          return '<th style="text-align:center">' + h + "</th>";
        })
        .join("") +
      "</tr></thead><tbody>" +
      rows.join("") +
      "</tbody></table></div>" +
      '<p class="hint">' +
      TDA.MONTHS[m] +
      " " +
      y +
      "</p>"
    );
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Range</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="dd-from"><span>from</span></label>' +
      '<input class="inp" id="dd-from" type="date" value="2026-01-01">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="dd-to"><span>to</span></label>' +
      '<input class="inp" id="dd-to" type="date" value="2026-12-31">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="dd-samples">' +
      '<button type="button" data-f="2026-01-01" data-t="2026-12-31">a year</button>' +
      '<button type="button" data-f="2026-03-01" data-t="2026-04-30">two months</button>' +
      '<button type="button" data-f="2026-06-01" data-t="2026-06-01">same day</button>' +
      '<button type="button" data-f="2026-12-31" data-t="2026-01-01">backwards</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Difference</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="dd-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="dd-headline">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>total days</span><b id="dd-days">—</b></div>' +
      '<div class="stat"><span>weeks and days</span><b id="dd-weeks">—</b></div>' +
      '<div class="stat"><span>months and days</span><b id="dd-months">—</b></div>' +
      '<div class="stat"><span>business days</span><b id="dd-biz">—</b></div>' +
      '<div class="stat"><span>working weeks</span><b id="dd-work">—</b></div>' +
      '<div class="stat"><span>weekend days</span><b id="dd-weekend">—</b></div>' +
      "</div>" +
      '<div class="field" id="dd-error" hidden>' +
      '<div class="callout" data-tone="bad" id="dd-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>how it is counted</span></div>' +
      '<div class="out" id="dd-detail">—</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Calendars</b></div>' +
      '<div class="pane-b">' +
      '<div class="grid2" id="dd-calendars"></div>' +
      '<p class="hint">The highlighted cell is the start date. Weekend days are ' +
      "dimmed.</p>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Every date in the range</b>' +
      '<span id="dd-list-note">—</span></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>date</th><th>weekday</th><th>day of year</th><th>working day</th>" +
      "</tr></thead><tbody id=\"dd-list\"></tbody></table></div>" +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="dd-copy-list">copy list</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      from: root.querySelector("#dd-from"),
      to: root.querySelector("#dd-to"),
      samples: root.querySelector("#dd-samples"),
      headline: root.querySelector("#dd-headline"),
      days: root.querySelector("#dd-days"),
      weeks: root.querySelector("#dd-weeks"),
      months: root.querySelector("#dd-months"),
      biz: root.querySelector("#dd-biz"),
      work: root.querySelector("#dd-work"),
      weekend: root.querySelector("#dd-weekend"),
      error: root.querySelector("#dd-error"),
      errorText: root.querySelector("#dd-error-text"),
      detail: root.querySelector("#dd-detail"),
      calendars: root.querySelector("#dd-calendars"),
      list: root.querySelector("#dd-list"),
      listNote: root.querySelector("#dd-list-note"),
      copy: root.querySelector("#dd-copy"),
      copyList: root.querySelector("#dd-copy-list")
    };

    var last = null;

    function fail(msg) {
      el.headline.textContent = "—";
      el.days.textContent = "—";
      el.weeks.textContent = "—";
      el.months.textContent = "—";
      el.biz.textContent = "—";
      el.work.textContent = "—";
      el.weekend.textContent = "—";
      el.detail.textContent = "—";
      el.list.innerHTML = "";
      el.listNote.textContent = "—";
      el.calendars.innerHTML = "";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var a = TDA.parse(el.from.value);
      var b = TDA.parse(el.to.value);
      if (!a || !b) {
        fail("Enter both dates.");
        return;
      }
      a = midnight(a);
      b = midnight(b);

      var backwards = b.getTime() < a.getTime();
      var from = backwards ? b : a;
      var to = backwards ? a : b;

      var totalDays = TDA.daysBetween(from, to);
      var weeks = Math.floor(totalDays / 7);
      var leftover = totalDays % 7;
      var cal = TDA.calendarDiff(from, to);
      var biz = TDA.businessDays(from, to);
      var weekends = 0;
      var range = TDA.range(from, to, 100000);

      for (var i = 0; i < range.length; i++) {
        var dow = range[i].getDay();
        if (dow === 0 || dow === 6) weekends++;
      }

      el.error.hidden = true;
      el.days.textContent = TK.fmt(totalDays, 0);
      el.weeks.textContent = TK.fmt(weeks, 0) + " w " + leftover + " d";
      el.months.textContent = cal.months + " mo " + cal.days + " d";
      el.biz.textContent = TK.fmt(biz, 0);
      el.work.textContent = TK.fmt(Math.floor(biz / 5), 0) + " w " + (biz % 5) + " d";
      el.weekend.textContent = TK.fmt(weekends, 0);
      el.headline.textContent =
        TK.fmt(totalDays, 0) + " days" + (backwards ? " (reversed)" : "");

      el.detail.textContent =
        "from " +
        TDA.long(from) +
        "\nto " +
        TDA.long(to) +
        "\n" +
        TK.fmt(totalDays, 0) +
        " days = " +
        TK.fmt(weeks, 0) +
        " weeks and " +
        leftover +
        " days" +
        "\ncalendar months: " +
        cal.years +
        " y " +
        cal.months +
        " m " +
        cal.days +
        " d" +
        "\nworking days: " +
        TK.fmt(biz, 0) +
        " of " +
        TK.fmt(totalDays + 1, 0) +
        " dates in the range" +
        "\nboth ends of the range are counted";

      if (
        from.getFullYear() === to.getFullYear() &&
        from.getMonth() === to.getMonth()
      ) {
        el.calendars.innerHTML = calendarHtml(from, to);
      } else {
        el.calendars.innerHTML =
          '<div>' + calendarHtml(from, to) + "</div>" +
          '<div>' + calendarHtml(to, from) + "</div>";
      }

      var shown = range.slice(0, LIMIT);
      el.list.innerHTML = shown
        .map(function (d) {
          var dow = d.getDay();
          var working = dow !== 0 && dow !== 6;
          return (
            "<tr><td>" +
            TDA.iso(d) +
            "</td><td>" +
            TDA.weekdayName(d) +
            "</td><td class=\"num\">" +
            TDA.dayOfYear(d) +
            "</td><td>" +
            (working ? "yes" : "no") +
            "</td></tr>"
          );
        })
        .join("");
      el.listNote.textContent =
        shown.length < range.length
          ? "showing " + shown.length + " of " + range.length
          : range.length + " dates";

      last = {
        from: from,
        to: to,
        days: totalDays,
        weeks: weeks,
        cal: cal,
        biz: biz,
        range: range
      };
    }

    TK.on(el.from, "input", TK.debounce(paint, 100));
    TK.on(el.to, "input", TK.debounce(paint, 100));

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-f]");
      if (!btn) return;
      el.from.value = btn.getAttribute("data-f");
      el.to.value = btn.getAttribute("data-t");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "From " +
        TDA.iso(last.from) +
        " to " +
        TDA.iso(last.to) +
        "\nTotal days: " +
        TK.fmt(last.days, 0) +
        "\nWeeks: " +
        TK.fmt(last.weeks, 0) +
        "\nCalendar: " +
        last.cal.years +
        " y " +
        last.cal.months +
        " m " +
        last.cal.days +
        " d" +
        "\nBusiness days: " +
        TK.fmt(last.biz, 0);
      TK.copy(text).then(
        function () {
          TK.toast("Summary copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    el.copyList.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text = last.range
        .map(function (d) {
          return TDA.iso(d) + " " + TDA.weekdayName(d);
        })
        .join("\n");
      TK.copy(text).then(
        function () {
          TK.toast("Date list copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>Three different measures.</b> Total days is the plain count of " +
    "midnights between the two dates, including both ends of the range. Weeks " +
    "and days is that count split into seven-day blocks. Months and days is a " +
    "calendar difference: whole months from the start date, then the leftover " +
    "days, so 1 January to 1 March is two months even though February is short.</p>" +
    "<p><b>Working days.</b> Business days count Monday to Friday and ignore " +
    "public holidays, which are not in the browser's calendar. Working weeks " +
    "are those business days divided by five. The list of every date in the " +
    "range is capped so a very long range cannot lock the page up; the count " +
    "next to the heading tells you when it was cut.</p>" +
    "<p><b>Privacy.</b> Everything is computed in the page from the shared date " +
    "library. Nothing is uploaded and no network request is made.</p>";

  TK.mount("date-diff", render);
})();
