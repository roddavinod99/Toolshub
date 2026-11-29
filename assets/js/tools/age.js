/* ==========================================================================
   Devstackio Tools — age calculator
   Exact age, days lived, the next birthday and the dates of the ages that
   matter. Dates come from the shared date library.
   ========================================================================== */

(function () {
  "use strict";

  var NOTABLE = [18, 21, 30, 40, 50, 60, 65];

  function midnight(d) {
    var out = new Date(d.getTime());
    out.setHours(0, 0, 0, 0);
    return out;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Dates</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="age-today">reference = today</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="age-dob"><span>date of birth</span></label>' +
      '<input class="inp" id="age-dob" type="date" value="1990-05-15">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="age-ref"><span>age at this date</span></label>' +
      '<input class="inp" id="age-ref" type="date">' +
      '<p class="hint">Leave it on today, or set any date to work out an age on ' +
      "a particular day.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="age-samples">' +
      '<button type="button" data-dob="2000-01-01" data-ref="2020-01-01">2000 to 2020</button>' +
      '<button type="button" data-dob="2004-02-29" data-ref="2024-02-28">leap day</button>' +
      '<button type="button" data-dob="1965-12-31" data-ref="2026-01-01">new year</button>' +
      '<button type="button" data-dob="2010-08-20" data-ref="2010-08-19">before born</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Age</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="age-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="age-exact">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>total days lived</span><b id="age-days">—</b></div>' +
      '<div class="stat"><span>total weeks</span><b id="age-weeks">—</b></div>' +
      '<div class="stat"><span>total hours</span><b id="age-hours">—</b></div>' +
      '<div class="stat"><span>born on a</span><b id="age-weekday">—</b></div>' +
      "</div>" +
      '<div class="field" id="age-error" hidden>' +
      '<div class="callout" data-tone="bad" id="age-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>next birthday</span></div>' +
      '<div class="out" id="age-next">—</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Dates you turn</b></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>age</th><th>date</th><th>weekday</th><th>status</th>" +
      "</tr></thead><tbody id=\"age-notable\"></tbody></table></div>" +
      "</div>" +
      '<div class="pane-h"><b>How it is counted</b></div>' +
      '<div class="pane-b">' +
      '<div class="out" id="age-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      dob: root.querySelector("#age-dob"),
      ref: root.querySelector("#age-ref"),
      samples: root.querySelector("#age-samples"),
      today: root.querySelector("#age-today"),
      exact: root.querySelector("#age-exact"),
      days: root.querySelector("#age-days"),
      weeks: root.querySelector("#age-weeks"),
      hours: root.querySelector("#age-hours"),
      weekday: root.querySelector("#age-weekday"),
      error: root.querySelector("#age-error"),
      errorText: root.querySelector("#age-error-text"),
      next: root.querySelector("#age-next"),
      notable: root.querySelector("#age-notable"),
      detail: root.querySelector("#age-detail"),
      copy: root.querySelector("#age-copy")
    };

    var last = null;

    function fail(msg) {
      el.exact.textContent = "—";
      el.days.textContent = "—";
      el.weeks.textContent = "—";
      el.hours.textContent = "—";
      el.weekday.textContent = "—";
      el.next.textContent = "—";
      el.notable.innerHTML = "";
      el.detail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var dob = TDA.parse(el.dob.value);
      var ref = TDA.parse(el.ref.value);

      if (!dob) {
        fail("Enter a valid date of birth.");
        return;
      }
      if (!ref) {
        fail("Enter a valid reference date.");
        return;
      }

      dob = midnight(dob);
      ref = midnight(ref);

      if (dob.getTime() > ref.getTime()) {
        fail(
          "The date of birth is after the reference date. Swap them, or pick a " +
            "reference date later than the birth."
        );
        return;
      }

      var diff = TDA.calendarDiff(dob, ref);
      var totalDays = TDA.daysBetween(dob, ref);
      var totalWeeks = Math.floor(totalDays / 7);
      var leftover = totalDays % 7;
      var totalHours = totalDays * 24;

      el.error.hidden = true;
      el.exact.textContent =
        diff.years + " years, " + diff.months + " months, " + diff.days + " days";
      el.days.textContent = TK.fmt(totalDays, 0);
      el.weeks.textContent = TK.fmt(totalWeeks, 0);
      el.hours.textContent = TK.fmt(totalHours, 0);
      el.weekday.textContent = TDA.weekdayName(dob);

      /* next birthday: the same day and month, on or after the reference date */
      var span = ref.getFullYear() - dob.getFullYear();
      var candidate = TDA.addYears(dob, span);
      if (candidate.getTime() <= ref.getTime()) {
        candidate = TDA.addYears(dob, span + 1);
      }
      var until = TDA.daysBetween(ref, candidate);
      var turns = candidate.getFullYear() - dob.getFullYear();
      var leapNote =
        dob.getMonth() === 1 && dob.getDate() === 29 && !TDA.isLeap(candidate.getFullYear())
          ? "\nThe birth date is 29 February, so in a common year the birthday falls on 28 February."
          : "";

      el.next.textContent =
        "in " +
        TK.fmt(until, 0) +
        " days, on " +
        TDA.long(candidate) +
        "\nyou turn " +
        turns +
        leapNote;

      el.notable.innerHTML = NOTABLE.map(function (age) {
        var d = TDA.addYears(dob, age);
        var passed = d.getTime() <= ref.getTime();
        return (
          "<tr><td>" +
          age +
          "</td><td>" +
          TDA.iso(d) +
          "</td><td>" +
          TDA.weekdayName(d) +
          "</td><td>" +
          (passed ? "reached" : TDA.daysBetween(ref, d) + " days") +
          "</td></tr>"
        );
      }).join("");

      el.detail.textContent =
        "born " +
        TDA.long(dob) +
        "\nreference " +
        TDA.long(ref) +
        "\ndays between " +
        TK.fmt(totalDays, 0) +
        " = " +
        TK.fmt(totalWeeks, 0) +
        " weeks and " +
        leftover +
        " days" +
        "\nhours are whole days x 24, so leap seconds and daylight saving are ignored";

      last = {
        dob: dob,
        ref: ref,
        diff: diff,
        totalDays: totalDays,
        weeks: totalWeeks,
        hours: totalHours,
        next: candidate,
        until: until
      };
    }

    function setReferenceToToday() {
      el.ref.value = TDA.iso(new Date());
      paint();
    }

    el.today.addEventListener("click", setReferenceToToday);
    el.ref.value = TDA.iso(new Date());

    TK.on(el.dob, "input", TK.debounce(paint, 100));
    TK.on(el.ref, "input", TK.debounce(paint, 100));

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-dob]");
      if (!btn) return;
      el.dob.value = btn.getAttribute("data-dob");
      el.ref.value = btn.getAttribute("data-ref");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Born " +
        TDA.iso(last.dob) +
        " (" +
        TDA.weekdayName(last.dob) +
        ")\nAge on " +
        TDA.iso(last.ref) +
        ": " +
        last.diff.years +
        " years, " +
        last.diff.months +
        " months, " +
        last.diff.days +
        " days\nDays lived: " +
        TK.fmt(last.totalDays, 0) +
        "\nWeeks lived: " +
        TK.fmt(last.weeks, 0) +
        "\nNext birthday: " +
        TDA.iso(last.next) +
        " (" +
        TDA.weekdayName(last.next) +
        "), in " +
        TK.fmt(last.until, 0) +
        " days";
      TK.copy(text).then(
        function () {
          TK.toast("Age summary copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>Exact age.</b> The years, months and days figure is a calendar " +
    "difference, not a division: months have different lengths, so counting " +
    "whole months and then whole days is the only honest way to say how old " +
    "someone is. Days lived is the number of midnights crossed between the two " +
    "dates, and the hours figure is those days times 24, so leap seconds and " +
    "daylight saving are ignored.</p>" +
    "<p><b>Next birthday.</b> The next 29 February is treated as 28 February in " +
    "a common year, which is the usual convention, and the page says so when it " +
    "applies. The dates you turn are the birth day in each year, again adjusted " +
    "for a short February.</p>" +
    "<p><b>Privacy.</b> Dates are read and calculated in the page. Nothing is " +
    "uploaded or stored, and the page makes no network request at all.</p>";

  TK.mount("age", render);
})();
