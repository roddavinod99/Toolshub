/* ==========================================================================
   DevstackIO Tools — Loan Calculator
   Amortization schedule with extra payments, balloon payment, and loan comparison.
   Calculate mortgage, auto, and personal loan payments with full breakdown.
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

  function fmtInt(n) {
    if (!isFinite(n)) return "—";
    return n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function calculatePayment(principal, annualRate, months) {
    var monthlyRate = annualRate / 100 / 12;
    if (monthlyRate === 0) return round2(principal / months);
    var payment = principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
    return round2(payment);
  }

  function generateSchedule(principal, annualRate, months, extraPayment, balloonPayment) {
    var monthlyRate = annualRate / 100 / 12;
    var payment = calculatePayment(principal, annualRate, months);
    var balance = principal;
    var schedule = [];
    var totalInterest = 0;
    var totalPrincipal = 0;

    for (var m = 1; m <= months; m++) {
      if (balance <= 0) break;

      var interest = round2(balance * monthlyRate);
      var principalPaid = round2(payment - interest);

      // Handle last payment or balloon
      if (m === months && balloonPayment > 0) {
        principalPaid = round2(balance - balloonPayment);
        payment = round2(principalPaid + interest);
      }

      // Extra payment
      if (extraPayment > 0 && balance > extraPayment) {
        principalPaid = round2(principalPaid + extraPayment);
      }

      // Cap at remaining balance
      if (principalPaid > balance) principalPaid = balance;

      balance = round2(balance - principalPaid);
      totalInterest += interest;
      totalPrincipal += principalPaid;

      schedule.push({
        month: m,
        payment: round2(payment),
        principal: principalPaid,
        interest: interest,
        balance: balance > 0 ? balance : 0,
        extra: extraPayment
      });

      if (balance <= 0) break;
    }

    return { schedule: schedule, payment: payment, totalInterest: totalInterest, totalPrincipal: totalPrincipal, monthsPaid: schedule.length };
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--even">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Loan Details</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="lc-type"><span>loan type</span></label>' +
      '<select class="sel" id="lc-type">' +
      '<option value="mortgage">Mortgage</option>' +
      '<option value="auto">Auto Loan</option>' +
      '<option value="personal">Personal Loan</option>' +
      '<option value="student">Student Loan</option>' +
      '<option value="custom">Custom</option>' +
      '</select>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="lc-currency"><span>currency</span></label>' +
      '<select class="sel" id="lc-currency">' +
      CURRENCIES.map(function(c) { return '<option value="'+c+'"'+(c==="USD"?" selected":"")+'>'+c+'</option>'; }).join('') +
      '</select>' +
      '</div>' +

      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="lc-principal"><span>loan amount</span></label><input class="inp" id="lc-principal" type="number" step="0.01" min="0" placeholder="250000.00"></div>' +
      '<div class="field"><label class="lbl" for="lc-rate"><span>annual rate (%)</span></label><input class="inp" id="lc-rate" type="number" step="0.001" min="0" max="30" placeholder="6.5"></div>' +
      '</div>' +

      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="lc-term-years"><span>term (years)</span></label><input class="inp" id="lc-term-years" type="number" step="1" min="1" max="50" placeholder="30"></div>' +
      '<div class="field"><label class="lbl" for="lc-term-months"><span>additional months</span></label><input class="inp" id="lc-term-months" type="number" step="1" min="0" max="11" placeholder="0"></div>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="lc-extra"><span>extra monthly payment</span></label>' +
      '<input class="inp" id="lc-extra" type="number" step="0.01" min="0" placeholder="0.00">' +
      '<p class="hint">Additional principal paid each month. Reduces total interest and loan term.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="lc-balloon"><span>balloon payment</span></label>' +
      '<input class="inp" id="lc-balloon" type="number" step="0.01" min="0" placeholder="0.00">' +
      '<p class="hint">Lump sum due at end of term. Enter 0 for fully amortizing loan.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="lc-start"><span>start date</span></label>' +
      '<input class="inp" id="lc-start" type="date">' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="lc-calc">Calculate</button>' +
      '<button class="btn" type="button" id="lc-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="lc-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> This calculator provides estimates only. Actual loan terms may include fees, insurance, ' +
      'and rounding differences. Consult your lender for exact figures.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Summary</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" id="lc-summary" hidden>' +
      '<div class="stat"><span>Monthly payment</span><b id="lc-payment">—</b></div>' +
      '<div class="stat"><span>Total interest</span><b id="lc-total-interest">—</b></div>' +
      '<div class="stat"><span>Total paid</span><b id="lc-total-paid">—</b></div>' +
      '<div class="stat"><span>Payoff date</span><b id="lc-payoff-date">—</b></div>' +
      '<div class="stat"><span>Time saved</span><b id="lc-time-saved">—</b></div>' +
      '<div class="stat"><span>Interest saved</span><b id="lc-interest-saved">—</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="lc-breakdown" hidden>' +
      '<strong>Payment Breakdown</strong>' +
      '<div class="statgrid" id="lc-breakdown-grid"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="lc-empty">' +
      'Enter loan details and click Calculate.' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="lc-compare"><span>compare loans (one per line: amount,rate,years)</span></label>' +
      '<textarea class="tinp" id="lc-compare" rows="6" placeholder="250000,6.5,30&#10;250000,6.0,30&#10;250000,6.5,15"></textarea>' +
      '<p class="hint">Quick comparison of different loan scenarios.</p>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="lc-compare-btn">Compare</button>' +
      '<button class="btn" type="button" id="lc-compare-copy">Copy table</button>' +
      '</div>' +

      '<div class="out" id="lc-compare-out" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      type: root.querySelector("#lc-type"),
      currency: root.querySelector("#lc-currency"),
      principal: root.querySelector("#lc-principal"),
      rate: root.querySelector("#lc-rate"),
      termYears: root.querySelector("#lc-term-years"),
      termMonths: root.querySelector("#lc-term-months"),
      extra: root.querySelector("#lc-extra"),
      balloon: root.querySelector("#lc-balloon"),
      start: root.querySelector("#lc-start"),
      calc: root.querySelector("#lc-calc"),
      reset: root.querySelector("#lc-reset"),
      disclaimer: root.querySelector("#lc-disclaimer"),
      summary: root.querySelector("#lc-summary"),
      payment: root.querySelector("#lc-payment"),
      totalInterest: root.querySelector("#lc-total-interest"),
      totalPaid: root.querySelector("#lc-total-paid"),
      payoffDate: root.querySelector("#lc-payoff-date"),
      timeSaved: root.querySelector("#lc-time-saved"),
      interestSaved: root.querySelector("#lc-interest-saved"),
      breakdown: root.querySelector("#lc-breakdown"),
      breakdownGrid: root.querySelector("#lc-breakdown-grid"),
      empty: root.querySelector("#lc-empty"),
      compare: root.querySelector("#lc-compare"),
      compareBtn: root.querySelector("#lc-compare-btn"),
      compareCopy: root.querySelector("#lc-compare-copy"),
      compareOut: root.querySelector("#lc-compare-out")
    };

    var baseResult = null;

    function getMonths() {
      return (parseInt(el.termYears.value) || 0) * 12 + (parseInt(el.termMonths.value) || 0);
    }

    function formatDate(date) {
      return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
    }

    function showResult(res) {
      el.empty.hidden = true;
      el.summary.hidden = false;
      el.payment.textContent = fmt(res.payment, el.currency.value);
      el.totalInterest.textContent = fmt(res.totalInterest, el.currency.value);
      el.totalPaid.textContent = fmt(res.totalPrincipal + res.totalInterest, el.currency.value);

      var startDate = el.start.value ? new Date(el.start.value) : new Date();
      var payoffDate = new Date(startDate);
      payoffDate.setMonth(payoffDate.getMonth() + res.monthsPaid);
      el.payoffDate.textContent = formatDate(payoffDate);

      if (res.monthsPaid < getMonths()) {
        var saved = getMonths() - res.monthsPaid;
        var years = Math.floor(saved / 12);
        var months = saved % 12;
        el.timeSaved.textContent = (years > 0 ? years + "y " : "") + months + "mo";
      } else {
        el.timeSaved.textContent = "—";
      }
      el.interestSaved.textContent = "—"; // Would need base comparison
      el.disclaimer.hidden = false;

      var html = '';
      html += '<div class="stat"><span>Principal</span><b>' + fmt(res.totalPrincipal, el.currency.value) + '</b></div>';
      html += '<div class="stat"><span>Interest</span><b>' + fmt(res.totalInterest, el.currency.value) + '</b></div>';
      html += '<div class="stat"><span>Total</span><b>' + fmt(res.totalPrincipal + res.totalInterest, el.currency.value) + '</b></div>';
      html += '<div class="stat"><span>Monthly payment</span><b>' + fmt(res.payment, el.currency.value) + '</b></div>';
      if (res.balloonPayment > 0) {
        html += '<div class="stat"><span>Balloon payment</span><b>' + fmt(res.balloonPayment, el.currency.value) + '</b></div>';
      }
      el.breakdownGrid.innerHTML = html;
      el.breakdown.hidden = false;

      baseResult = res;
    }

    function calculate() {
      var principal = parseFloat(el.principal.value);
      var rate = parseFloat(el.rate.value);
      var months = getMonths();
      var extra = parseFloat(el.extra.value) || 0;
      var balloon = parseFloat(el.balloon.value) || 0;

      if (isNaN(principal) || principal <= 0) {
        TK.toast("Enter a valid loan amount");
        el.principal.focus();
        return;
      }
      if (isNaN(rate) || rate < 0) {
        TK.toast("Enter a valid interest rate");
        el.rate.focus();
        return;
      }
      if (months <= 0) {
        TK.toast("Enter a valid term");
        el.termYears.focus();
        return;
      }

      var res = generateSchedule(principal, rate, months, extra, balloon);
      res.balloonPayment = balloon;
      showResult(res);
    }

    function compareLoans() {
      var lines = el.compare.value.trim().split(/\n+/);
      var loans = [];

      lines.forEach(function (line, i) {
        var parts = line.split(",").map(function (p) { return parseFloat(p.trim()); });
        if (parts.length >= 3 && parts.every(function (n) { return !isNaN(n); })) {
          loans.push({ principal: parts[0], rate: parts[1], years: parts[2] });
        }
      });

      if (!loans.length) {
        TK.toast("No valid loans to compare");
        return;
      }

      var header = "Loan\tPrincipal\tRate\tTerm\tPayment\tTotal Interest\tTotal Paid";
      var rows = [header];

      loans.forEach(function (loan, i) {
        var months = loan.years * 12;
        var res = generateSchedule(loan.principal, loan.rate, months, 0, 0);
        rows.push(
          "Loan " + (i + 1) + "\t" +
          fmt(loan.principal, el.currency.value) + "\t" +
          loan.rate + "%\t" +
          loan.years + "y\t" +
          fmt(res.payment, el.currency.value) + "\t" +
          fmt(res.totalInterest, el.currency.value) + "\t" +
          fmt(res.totalPrincipal + res.totalInterest, el.currency.value)
        );
      });

      el.compareOut.textContent = rows.join("\n");
      el.compareOut.hidden = false;
      TK.toast("Compared " + loans.length + " loans");
    }

    function copyCompare() {
      if (el.compareOut.textContent) TK.copyFrom(el.compareCopy, el.compareOut.textContent);
    }

    function reset() {
      el.principal.value = "";
      el.rate.value = "";
      el.termYears.value = "";
      el.termMonths.value = "";
      el.extra.value = "";
      el.balloon.value = "";
      el.start.value = "";
      el.summary.hidden = true;
      el.breakdown.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
      el.compare.value = "";
      el.compareOut.hidden = true;
      el.compareOut.textContent = "";
      baseResult = null;
    }

    el.calc.addEventListener("click", calculate);
    el.reset.addEventListener("click", reset);
    el.compareBtn.addEventListener("click", compareLoans);
    el.compareCopy.addEventListener("click", copyCompare);

    [el.principal, el.rate, el.termYears, el.termMonths].forEach(function (input) {
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") calculate();
      });
    });

    // Set default start date to today
    var today = new Date();
    var yyyy = today.getFullYear();
    var mm = String(today.getMonth() + 1).padStart(2, "0");
    var dd = String(today.getDate()).padStart(2, "0");
    el.start.value = yyyy + "-" + mm + "-" + dd;

    el.disclaimer.hidden = true;
  }

  TK.mount("loan-calculator", render);
})();