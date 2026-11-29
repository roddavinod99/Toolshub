/* ==========================================================================
   Devstackio Tools — Salary Converter
   One pay figure in, six common pay periods out. The working year is set by
   the hours, days and weeks controls rather than hidden in the tool.
   ========================================================================== */

(function () {
  "use strict";

  var PERIODS = [
    { id: "year", label: "per year" },
    { id: "month", label: "per month" },
    { id: "week", label: "per week" },
    { id: "day", label: "per day" },
    { id: "hour", label: "per hour" }
  ];

  function money(n) {
    return isFinite(n) ? TK.fmt(n, 2) : "—";
  }

  function plain(n, dp) {
    if (!isFinite(n)) return "—";
    var s = n.toFixed(dp == null ? 2 : dp);
    if (s.indexOf(".") !== -1) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Your pay</b></div>' +
      '<div class="pane-b">' +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="sal-amount"><span>amount</span></label>' +
      '<input class="inp" id="sal-amount" type="number" inputmode="decimal" step="0.01" min="0" value="60000">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="sal-period"><span>paid</span></label>' +
      '<select class="sel" id="sal-period">' +
      PERIODS.map(function (p) {
        return '<option value="' + p.id + '">' + p.label + "</option>";
      }).join("") +
      "</select>" +
      "</div>" +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="sal-hours"><span>hours per week</span></label>' +
      '<input class="inp" id="sal-hours" type="number" inputmode="decimal" step="any" min="0" value="40">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="sal-days"><span>days per week</span></label>' +
      '<input class="inp" id="sal-days" type="number" inputmode="decimal" step="any" min="0" value="5">' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="sal-weeks"><span>weeks per year</span></label>' +
      '<input class="inp" id="sal-weeks" type="number" inputmode="decimal" step="any" min="0" value="52">' +
      '<p class="hint">Use 52 for a full year, or fewer to account for unpaid leave.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="sal-samples">' +
      '<button type="button" data-a="60000" data-p="year" data-h="40" data-d="5" data-w="52">60,000 a year</button>' +
      '<button type="button" data-a="25" data-p="hour" data-h="40" data-d="5" data-w="52">25 an hour</button>' +
      '<button type="button" data-a="5000" data-p="month" data-h="40" data-d="5" data-w="52">5,000 a month</button>' +
      '<button type="button" data-a="60000" data-p="year" data-h="40" data-d="5" data-w="48">48 paid weeks</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Annual pay</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sal-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="sal-year-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>per month</span><b id="sal-month-out">—</b></div>' +
      '<div class="stat"><span>per hour</span><b id="sal-hour-out">—</b></div>' +
      '<div class="stat"><span>hours per year</span><b id="sal-hours-year">—</b></div>' +
      '<div class="stat"><span>paid weeks</span><b id="sal-weeks-out">—</b></div>' +
      "</div>" +
      '<div class="field" id="sal-error" hidden>' +
      '<div class="callout" data-tone="bad" id="sal-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>all periods</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>period</th><th class="num">amount</th>' +
      '</tr></thead><tbody id="sal-rows"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="sal-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      amount: root.querySelector("#sal-amount"),
      period: root.querySelector("#sal-period"),
      hours: root.querySelector("#sal-hours"),
      days: root.querySelector("#sal-days"),
      weeks: root.querySelector("#sal-weeks"),
      samples: root.querySelector("#sal-samples"),
      yearOut: root.querySelector("#sal-year-out"),
      monthOut: root.querySelector("#sal-month-out"),
      hourOut: root.querySelector("#sal-hour-out"),
      hoursYear: root.querySelector("#sal-hours-year"),
      weeksOut: root.querySelector("#sal-weeks-out"),
      error: root.querySelector("#sal-error"),
      errorText: root.querySelector("#sal-error-text"),
      rows: root.querySelector("#sal-rows"),
      detail: root.querySelector("#sal-detail"),
      copy: root.querySelector("#sal-copy")
    };

    var last = null;

    function fail(msg) {
      el.yearOut.textContent = "—";
      el.monthOut.textContent = "—";
      el.hourOut.textContent = "—";
      el.hoursYear.textContent = "—";
      el.weeksOut.textContent = "—";
      el.rows.innerHTML = "";
      el.detail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var amount = TK.num(el.amount.value, NaN);
      var period = el.period.value;
      var hours = TK.num(el.hours.value, NaN);
      var days = TK.num(el.days.value, NaN);
      var weeks = TK.num(el.weeks.value, NaN);

      if (!isFinite(amount) || !isFinite(hours) || !isFinite(days) || !isFinite(weeks)) {
        fail("Enter the pay and the working-year figures.");
        return;
      }
      if (amount < 0) {
        fail("Pay cannot be negative.");
        return;
      }
      if (hours <= 0 || days <= 0 || weeks <= 0) {
        fail("Hours, days and weeks must all be more than zero.");
        return;
      }

      var annual = amount;
      if (period === "month") annual = amount * 12;
      if (period === "week") annual = amount * weeks;
      if (period === "day") annual = amount * days * weeks;
      if (period === "hour") annual = amount * hours * weeks;

      var monthly = annual / 12;
      var biweekly = (annual * 2) / weeks;
      var weekly = annual / weeks;
      var daily = annual / (days * weeks);
      var hourly = annual / (hours * weeks);

      el.error.hidden = true;
      el.yearOut.textContent = money(annual);
      el.monthOut.textContent = money(monthly);
      el.hourOut.textContent = money(hourly);
      el.hoursYear.textContent = plain(hours * weeks, 2);
      el.weeksOut.textContent = plain(weeks, 2);

      el.rows.innerHTML = [
        ["per year", money(annual)],
        ["per month", money(monthly)],
        ["per two weeks", money(biweekly)],
        ["per week", money(weekly)],
        ["per day", money(daily)],
        ["per hour", money(hourly)]
      ]
        .map(function (row) {
          return '<tr><td>' + row[0] + '</td><td class="num">' + row[1] + "</td></tr>";
        })
        .join("");

      el.detail.textContent =
        "annual = " + money(amount) + " " + period +
        "\nmonthly = annual / 12 = " + money(monthly) +
        "\nweekly = annual / " + plain(weeks, 2) + " = " + money(weekly) +
        "\ndaily = annual / (" + plain(days, 2) + " days x " + plain(weeks, 2) + " weeks) = " + money(daily) +
        "\nhourly = annual / (" + plain(hours, 2) + " hours x " + plain(weeks, 2) + " weeks) = " + money(hourly) +
        "\nthis is gross pay; tax, pension and other deductions are not included";

      last = {
        amount: amount,
        period: period,
        hours: hours,
        days: days,
        weeks: weeks,
        annual: annual,
        monthly: monthly,
        biweekly: biweekly,
        weekly: weekly,
        daily: daily,
        hourly: hourly
      };
    }

    ["#sal-amount", "#sal-period", "#sal-hours", "#sal-days", "#sal-weeks"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 130));
      TK.on(root.querySelector(sel), "change", paint);
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-a]");
      if (!btn) return;
      el.amount.value = btn.getAttribute("data-a");
      el.period.value = btn.getAttribute("data-p");
      el.hours.value = btn.getAttribute("data-h");
      el.days.value = btn.getAttribute("data-d");
      el.weeks.value = btn.getAttribute("data-w");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Annual: " + money(last.annual) +
        "\nMonthly: " + money(last.monthly) +
        "\nBiweekly: " + money(last.biweekly) +
        "\nWeekly: " + money(last.weekly) +
        "\nDaily: " + money(last.daily) +
        "\nHourly: " + money(last.hourly) +
        "\nBased on " + plain(last.hours, 2) + " hours and " + plain(last.days, 2) +
        " days per week, " + plain(last.weeks, 2) + " weeks per year";
      TK.copy(text).then(
        function () { TK.toast("Salary breakdown copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    paint();
  }

  render.about =
    "<p><b>Gross pay only.</b> The converter changes the pay period; it does " +
    "not take out income tax, pension, insurance or any other deduction. The " +
    "number you enter and the numbers you get back are gross figures.</p>" +
    "<p><b>Why the working year is visible.</b> An annual salary only becomes " +
    "an hourly rate when you decide how many hours are paid. A 60,000 salary " +
    "over 40 hours x 52 weeks is 28.85 an hour; over 48 paid weeks it is 31.25. " +
    "The tool shows the hours and weeks it used rather than assuming a full " +
    "year. Biweekly means every two weeks, not twice a week.</p>" +
    "<p><b>Privacy.</b> The figures stay in this page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("salary", render);
})();
