/* ==========================================================================
   Devstackio Tools — Simple Interest Calculator
   Interest on the original principal only, with the time in years, months
   or days and a year-by-year balance table.
   ========================================================================== */

(function () {
  "use strict";

  function money(n) {
    return isFinite(n) ? TK.fmt(n, 2) : "—";
  }

  function plain(n, dp) {
    if (!isFinite(n)) return "—";
    var s = n.toFixed(dp == null ? 4 : dp);
    if (s.indexOf(".") !== -1) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Loan or deposit</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="si-principal"><span>principal</span></label>' +
      '<input class="inp" id="si-principal" type="number" inputmode="decimal" step="0.01" min="0" value="10000">' +
      '<p class="hint">The starting amount, before any interest.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="si-rate"><span>annual interest rate</span><b>%</b></label>' +
      '<input class="inp" id="si-rate" type="number" inputmode="decimal" step="any" min="0" value="7.5">' +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="si-time"><span>time</span></label>' +
      '<input class="inp" id="si-time" type="number" inputmode="decimal" step="any" min="0" value="3">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="si-unit"><span>unit</span></label>' +
      '<select class="sel" id="si-unit">' +
      '<option value="years">years</option>' +
      '<option value="months">months</option>' +
      '<option value="days">days (365-day year)</option>' +
      "</select>" +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="si-samples">' +
      '<button type="button" data-p="10000" data-r="7.5" data-t="3" data-u="years">3 years at 7.5%</button>' +
      '<button type="button" data-p="2500" data-r="6" data-t="18" data-u="months">18 months at 6%</button>' +
      '<button type="button" data-p="5000" data-r="4.25" data-t="90" data-u="days">90 days at 4.25%</button>' +
      '<button type="button" data-p="1200" data-r="0" data-t="5" data-u="years">no interest</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Total at the end</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="si-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="si-total-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>interest</span><b id="si-interest">—</b></div>' +
      '<div class="stat"><span>per year</span><b id="si-peryear">—</b></div>' +
      '<div class="stat"><span>time in years</span><b id="si-years">—</b></div>' +
      '<div class="stat"><span>total</span><b id="si-total-stat">—</b></div>' +
      "</div>" +
      '<div class="field" id="si-error" hidden>' +
      '<div class="callout" data-tone="bad" id="si-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>year by year</span><b id="si-table-note"></b></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>period</th><th class="num">opening</th><th class="num">interest</th><th class="num">closing</th>' +
      '</tr></thead><tbody id="si-rows"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="si-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      principal: root.querySelector("#si-principal"),
      rate: root.querySelector("#si-rate"),
      time: root.querySelector("#si-time"),
      unit: root.querySelector("#si-unit"),
      samples: root.querySelector("#si-samples"),
      totalOut: root.querySelector("#si-total-out"),
      interest: root.querySelector("#si-interest"),
      perYear: root.querySelector("#si-peryear"),
      years: root.querySelector("#si-years"),
      totalStat: root.querySelector("#si-total-stat"),
      error: root.querySelector("#si-error"),
      errorText: root.querySelector("#si-error-text"),
      tableNote: root.querySelector("#si-table-note"),
      rows: root.querySelector("#si-rows"),
      detail: root.querySelector("#si-detail"),
      copy: root.querySelector("#si-copy")
    };

    var last = null;

    function fail(msg) {
      el.totalOut.textContent = "—";
      el.interest.textContent = "—";
      el.perYear.textContent = "—";
      el.years.textContent = "—";
      el.totalStat.textContent = "—";
      el.rows.innerHTML = "";
      el.tableNote.textContent = "";
      el.detail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var principal = TK.num(el.principal.value, NaN);
      var rate = TK.num(el.rate.value, NaN);
      var time = TK.num(el.time.value, NaN);
      var unit = el.unit.value;

      if (!isFinite(principal) || !isFinite(rate) || !isFinite(time)) {
        fail("Enter a principal, a rate and a time.");
        return;
      }
      if (principal < 0) {
        fail("The principal cannot be negative.");
        return;
      }
      if (rate < 0) {
        fail("The interest rate cannot be negative.");
        return;
      }
      if (time < 0) {
        fail("The time cannot be negative.");
        return;
      }

      var years = time;
      if (unit === "months") years = time / 12;
      if (unit === "days") years = time / 365;

      var interest = (principal * rate * years) / 100;
      var total = principal + interest;
      var perYear = (principal * rate) / 100;

      el.error.hidden = true;
      el.totalOut.textContent = money(total);
      el.interest.textContent = money(interest);
      el.perYear.textContent = money(perYear);
      el.years.textContent = plain(years, 4);
      el.totalStat.textContent = money(total);

      var rows = [];
      var whole = Math.floor(years + 1e-12);
      var fraction = years - whole;
      var shown = Math.min(whole, 50);
      var opening = principal;

      for (var i = 1; i <= shown; i++) {
        var earned = perYear;
        var closing = opening + earned;
        rows.push(
          "<tr><td>year " + i + '</td><td class="num">' + money(opening) +
          '</td><td class="num">' + money(earned) + '</td><td class="num">' + money(closing) + "</td></tr>"
        );
        opening = closing;
      }

      if (fraction > 1e-12 && years <= 50) {
        var part = perYear * fraction;
        rows.push(
          "<tr><td>final " + plain(fraction, 4) + ' year</td><td class="num">' + money(opening) +
          '</td><td class="num">' + money(part) + '</td><td class="num">' + money(opening + part) + "</td></tr>"
        );
      }

      if (years > 50) {
        el.tableNote.textContent = "showing the first 50 years";
      } else {
        el.tableNote.textContent = "";
      }

      if (!rows.length) {
        rows.push('<tr><td>no time</td><td class="num">' + money(principal) +
          '</td><td class="num">0.00</td><td class="num">' + money(principal) + "</td></tr>");
      }
      el.rows.innerHTML = rows.join("");

      el.detail.textContent =
        "simple interest = principal x rate x time\n" +
        "                 = " + money(principal) + " x " + plain(rate, 4) + "% x " + plain(years, 4) +
        "\n                 = " + money(interest) +
        "\ntotal = principal + interest = " + money(total) +
        "\ninterest is charged on the original principal only; it is not added back to the principal";

      last = {
        principal: principal,
        rate: rate,
        time: time,
        unit: unit,
        years: years,
        interest: interest,
        total: total,
        perYear: perYear
      };
    }

    ["#si-principal", "#si-rate", "#si-time", "#si-unit"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 130));
      TK.on(root.querySelector(sel), "change", paint);
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-p]");
      if (!btn) return;
      el.principal.value = btn.getAttribute("data-p");
      el.rate.value = btn.getAttribute("data-r");
      el.time.value = btn.getAttribute("data-t");
      el.unit.value = btn.getAttribute("data-u");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Principal: " + money(last.principal) +
        "\nAnnual rate: " + plain(last.rate, 4) + "%" +
        "\nTime: " + plain(last.time, 4) + " " + last.unit +
        "\nTime in years: " + plain(last.years, 4) +
        "\nSimple interest: " + money(last.interest) +
        "\nTotal: " + money(last.total);
      TK.copy(text).then(
        function () { TK.toast("Simple interest copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    paint();
  }

  render.about =
    "<p><b>The formula.</b> Simple interest is <b>I = P × r × t</b>, where " +
    "P is the principal, r is the annual rate as a decimal and t is the time " +
    "in years. The interest is always charged on the original principal, not " +
    "on interest that has already built up. That is the difference from " +
    "compound interest, where the balance grows and the next period earns on " +
    "the larger balance.</p>" +
    "<p><b>Time units.</b> Months are converted as twelfths of a year. Days " +
    "use a 365-day year, so 365 days is exactly one year and 73 days is 0.2 " +
    "years. That is a simple convention, not a bank's day-count rule; a loan " +
    "that uses 360 days or actual/actual will differ slightly.</p>" +
    "<p><b>Privacy.</b> The numbers stay in this page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("simple-interest", render);
})();
