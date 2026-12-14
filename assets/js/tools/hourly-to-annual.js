/* ==========================================================================
   DevstackIO Tools — Hourly to Annual Salary
   Convert hourly wage to annual, monthly, weekly, daily with overtime and
   benefits factor. Complements salary to hourly conversion.
   ========================================================================== */

(function () {
  "use strict";

  var CURRENCIES = [
    "USD", "EUR", "GBP", "CAD", "AUD", "JPY", "CHF", "SEK", "NOK", "DKK"
  ];

  function fmt(n, currency) {
    if (!isFinite(n)) return "—";
    var sym = { USD: "$", EUR: "€", GBP: "£", CAD: "C$", AUD: "A$", JPY: "¥" };
    var s = sym[currency] || currency + " ";
    return s + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function calculate(hourly, hoursPerWeek, weeksPerYear, overtimeHours, overtimeMultiplier, benefitsPercent) {
    var regularHours = hoursPerWeek * weeksPerYear;
    var overtimePay = overtimeHours * weeksPerYear * hourly * overtimeMultiplier;
    var regularPay = regularHours * hourly;
    var grossAnnual = round2(regularPay + overtimePay);
    var benefitsValue = round2(grossAnnual * benefitsPercent / 100);
    var totalCompensation = round2(grossAnnual + benefitsValue);

    return {
      hourly: hourly,
      hoursPerWeek: hoursPerWeek,
      weeksPerYear: weeksPerYear,
      regularHours: regularHours,
      overtimeHours: overtimeHours * weeksPerYear,
      overtimeMultiplier: overtimeMultiplier,
      regularPay: regularPay,
      overtimePay: overtimePay,
      grossAnnual: grossAnnual,
      benefitsPercent: benefitsPercent,
      benefitsValue: benefitsValue,
      totalCompensation: totalCompensation,
      monthly: round2(grossAnnual / 12),
      weekly: round2(grossAnnual / weeksPerYear),
      daily: round2(grossAnnual / (weeksPerYear * 5))
    };
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--even">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="h2a-currency"><span>currency</span></label>' +
      '<select class="sel" id="h2a-currency">' +
      CURRENCIES.map(function(c) { return '<option value="'+c+'"'+(c==="USD"?" selected":"")+'>'+c+'</option>'; }).join('') +
      '</select>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="h2a-hourly"><span>hourly wage</span></label>' +
      '<input class="inp" id="h2a-hourly" type="number" step="0.01" min="0" placeholder="25.00">' +
      '</div>' +

      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="h2a-hours-week"><span>hours per week</span></label><input class="inp" id="h2a-hours-week" type="number" step="0.5" min="0" max="80" value="40"></div>' +
      '<div class="field"><label class="lbl" for="h2a-weeks-year"><span>weeks per year</span></label><input class="inp" id="h2a-weeks-year" type="number" step="1" min="0" max="52" value="52"></div>' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="h2a-overtime"><span>overtime hours/week</span></label>' +
      '<input class="inp" id="h2a-overtime" type="number" step="0.5" min="0" max="40" value="0">' +
      '<p class="hint">Average overtime hours per week (if any).</p>' +
      '</div>' +

      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="h2a-ot-multiplier"><span>overtime multiplier</span></label><input class="inp" id="h2a-ot-multiplier" type="number" step="0.1" min="1" max="3" value="1.5"></div>' +
      '<div class="field"><label class="lbl" for="h2a-benefits"><span>benefits (%)</span></label><input class="inp" id="h2a-benefits" type="number" step="1" min="0" max="100" value="0"></div>' +
      '</div>' +
      '<p class="hint" style="margin-top:4px">Benefits: employer-paid health insurance, 401k match, etc. as % of gross.</p>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="h2a-calc">Calculate</button>' +
      '<button class="btn" type="button" id="h2a-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="h2a-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Calculations assume consistent hours year-round. ' +
      'Actual pay may vary with unpaid time off, shift differentials, bonuses, and tax withholdings.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Annual Equivalent</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" id="h2a-result" hidden>' +
      '<div class="stat stat--sig"><span>Annual gross</span><b id="h2a-annual">—</b></div>' +
      '<div class="stat"><span>Monthly</span><b id="h2a-monthly">—</b></div>' +
      '<div class="stat"><span>Weekly</span><b id="h2a-weekly">—</b></div>' +
      '<div class="stat"><span>Daily</span><b id="h2a-daily">—</b></div>' +
      '<div class="stat"><span>Hourly (effective)</span><b id="h2a-effective-hourly">—</b></div>' +
      '<div class="stat"><span>Total compensation</span><b id="h2a-total-comp">—</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="h2a-breakdown" hidden>' +
      '<strong>Breakdown</strong>' +
      '<div class="statgrid" id="h2a-breakdown-grid"></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="h2a-overtime-breakdown" hidden>' +
      '<strong>Overtime Impact</strong>' +
      '<div class="statgrid" id="h2a-ot-grid"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="h2a-empty">' +
      'Enter your hourly wage and click Calculate.' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="h2a-bulk"><span>compare rates (one per line)</span></label>' +
      '<textarea class="tinp" id="h2a-bulk" rows="6" placeholder="15&#10;20&#10;25&#10;30&#10;40&#10;50"></textarea>' +
      '<p class="hint">Shows annual equivalent for each hourly rate using current settings.</p>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="h2a-bulk-calc">Compare all</button>' +
      '<button class="btn" type="button" id="h2a-bulk-copy">Copy table</button>' +
      '</div>' +

      '<div class="out" id="h2a-bulk-out" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      currency: root.querySelector("#h2a-currency"),
      hourly: root.querySelector("#h2a-hourly"),
      hoursWeek: root.querySelector("#h2a-hours-week"),
      weeksYear: root.querySelector("#h2a-weeks-year"),
      overtime: root.querySelector("#h2a-overtime"),
      otMultiplier: root.querySelector("#h2a-ot-multiplier"),
      benefits: root.querySelector("#h2a-benefits"),
      calc: root.querySelector("#h2a-calc"),
      reset: root.querySelector("#h2a-reset"),
      disclaimer: root.querySelector("#h2a-disclaimer"),
      result: root.querySelector("#h2a-result"),
      annual: root.querySelector("#h2a-annual"),
      monthly: root.querySelector("#h2a-monthly"),
      weekly: root.querySelector("#h2a-weekly"),
      daily: root.querySelector("#h2a-daily"),
      effectiveHourly: root.querySelector("#h2a-effective-hourly"),
      totalComp: root.querySelector("#h2a-total-comp"),
      breakdown: root.querySelector("#h2a-breakdown"),
      breakdownGrid: root.querySelector("#h2a-breakdown-grid"),
      otBreakdown: root.querySelector("#h2a-overtime-breakdown"),
      otGrid: root.querySelector("#h2a-ot-grid"),
      empty: root.querySelector("#h2a-empty"),
      bulk: root.querySelector("#h2a-bulk"),
      bulkCalc: root.querySelector("#h2a-bulk-calc"),
      bulkCopy: root.querySelector("#h2a-bulk-copy"),
      bulkOut: root.querySelector("#h2a-bulk-out")
    };

    function showResult(res) {
      el.empty.hidden = true;
      el.result.hidden = false;
      el.annual.textContent = fmt(res.grossAnnual, el.currency.value);
      el.monthly.textContent = fmt(res.monthly, el.currency.value);
      el.weekly.textContent = fmt(res.weekly, el.currency.value);
      el.daily.textContent = fmt(res.daily, el.currency.value);
      el.effectiveHourly.textContent = fmt(round2(res.grossAnnual / (res.hoursPerWeek * res.weeksPerYear)), el.currency.value);
      el.totalComp.textContent = fmt(res.totalCompensation, el.currency.value);
      el.disclaimer.hidden = false;

      var html = '';
      html += '<div class="stat"><span>Regular pay</span><b>' + fmt(res.regularPay, el.currency.value) + '</b></div>';
      if (res.overtimePay > 0) {
        html += '<div class="stat"><span>Overtime pay</span><b>' + fmt(res.overtimePay, el.currency.value) + '</b></div>';
      }
      html += '<div class="stat"><span>Gross annual</span><b>' + fmt(res.grossAnnual, el.currency.value) + '</b></div>';
      if (res.benefitsValue > 0) {
        html += '<div class="stat"><span>Benefits value (' + res.benefitsPercent + '%)</span><b>' + fmt(res.benefitsValue, el.currency.value) + '</b></div>';
      }
      html += '<div class="stat"><span>Total compensation</span><b>' + fmt(res.totalCompensation, el.currency.value) + '</b></div>';
      el.breakdownGrid.innerHTML = html;
      el.breakdown.hidden = false;

      if (res.overtimePay > 0) {
        var otHtml = '';
        otHtml += '<div class="stat"><span>Overtime hours/year</span><b>' + fmtInt(res.overtimeHours) + '</b></div>';
        otHtml += '<div class="stat"><span>Overtime pay</span><b>' + fmt(res.overtimePay, el.currency.value) + '</b></div>';
        otHtml += '<div class="stat"><span>% of gross</span><b>' + round2(res.overtimePay / res.grossAnnual * 100) + '%</b></div>';
        otHtml += '<div class="stat"><span>Without overtime</span><b>' + fmt(round2(res.grossAnnual - res.overtimePay), el.currency.value) + '</b></div>';
        el.otGrid.innerHTML = otHtml;
        el.otBreakdown.hidden = false;
      }
    }

    function calculate() {
      var hourly = parseFloat(el.hourly.value);
      if (isNaN(hourly) || hourly < 0) {
        TK.toast("Enter a valid hourly wage");
        el.hourly.focus();
        return;
      }

      var hoursPerWeek = parseFloat(el.hoursWeek.value) || 40;
      var weeksPerYear = parseFloat(el.weeksYear.value) || 52;
      var overtimeHours = parseFloat(el.overtime.value) || 0;
      var overtimeMultiplier = parseFloat(el.otMultiplier.value) || 1.5;
      var benefitsPercent = parseFloat(el.benefits.value) || 0;

      var res = calculate(hourly, hoursPerWeek, weeksPerYear, overtimeHours, overtimeMultiplier, benefitsPercent);
      showResult(res);
    }

    function bulkCalculate() {
      var lines = el.bulk.value.trim().split(/\n+/);
      var rates = lines.map(function (l) { return parseFloat(l.trim()); }).filter(function (n) { return !isNaN(n) && n >= 0; });
      if (!rates.length) {
        TK.toast("No valid rates found");
        return;
      }

      var hoursPerWeek = parseFloat(el.hoursWeek.value) || 40;
      var weeksPerYear = parseFloat(el.weeksYear.value) || 52;
      var overtimeHours = parseFloat(el.overtime.value) || 0;
      var overtimeMultiplier = parseFloat(el.otMultiplier.value) || 1.5;
      var benefitsPercent = parseFloat(el.benefits.value) || 0;

      var header = "Hourly\tAnnual\tMonthly\tWeekly\tDaily\tEffective Hourly\tTotal Comp";
      var rows = [header];

      rates.forEach(function (rate) {
        var res = calculate(rate, hoursPerWeek, weeksPerYear, overtimeHours, overtimeMultiplier, benefitsPercent);
        rows.push(
          fmt(rate, el.currency.value) + "\t" +
          fmt(res.grossAnnual, el.currency.value) + "\t" +
          fmt(res.monthly, el.currency.value) + "\t" +
          fmt(res.weekly, el.currency.value) + "\t" +
          fmt(res.daily, el.currency.value) + "\t" +
          fmt(round2(res.grossAnnual / (hoursPerWeek * weeksPerYear)), el.currency.value) + "\t" +
          fmt(res.totalCompensation, el.currency.value)
        );
      });

      el.bulkOut.textContent = rows.join("\n");
      el.bulkOut.hidden = false;
      TK.toast("Compared " + rates.length + " hourly rates");
    }

    function copyBulk() {
      if (el.bulkOut.textContent) TK.copyFrom(el.bulkCopy, el.bulkOut.textContent);
    }

    function reset() {
      el.hourly.value = "";
      el.hoursWeek.value = "40";
      el.weeksYear.value = "52";
      el.overtime.value = "0";
      el.otMultiplier.value = "1.5";
      el.benefits.value = "0";
      el.result.hidden = true;
      el.breakdown.hidden = true;
      el.otBreakdown.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
      el.bulk.value = "";
      el.bulkOut.hidden = true;
      el.bulkOut.textContent = "";
    }

    el.calc.addEventListener("click", calculate);
    el.reset.addEventListener("click", reset);
    el.bulkCalc.addEventListener("click", bulkCalculate);
    el.bulkCopy.addEventListener("click", copyBulk);

    el.hourly.addEventListener("keydown", function (e) {
      if (e.key === "Enter") calculate();
    });

    el.disclaimer.hidden = true;
  }

  TK.mount("hourly-to-annual", render);
})();