/* ==========================================================================
   Devstackio Tools — loan & EMI calculator
   Rebuilt from scratch. Fixed-rate amortisation: monthly payment, total
   interest, total payable, a scrollable schedule showing every payment, plus
   an extra-payment mode that shows how soon the loan clears and how much
   interest is saved. Everything stays in the page; nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- constants ---------- */
  var CURRENCIES = [
    { id: "usd", symbol: "$", label: "US dollar ($)" },
    { id: "eur", symbol: "€", label: "Euro (€)" },
    { id: "gbp", symbol: "£", label: "Pound sterling (£)" },
    { id: "inr", symbol: "₹", label: "Indian rupee (₹)" },
    { id: "jpy", symbol: "¥", label: "Japanese yen (¥)" },
    { id: "aud", symbol: "A$", label: "Australian dollar (A$)" },
    { id: "cad", symbol: "C$", label: "Canadian dollar (C$)" },
    { id: "none", symbol: "", label: "no symbol" }
  ];

  var MAX_PRINCIPAL = 1e12;
  var MAX_RATE = 100;
  var MAX_YEARS = 80;

  /* ---------- money formatting ---------- */

  function money(n, sym, dp) {
    var d = dp == null ? 2 : dp;
    var abs = n < 0 ? -n : n;
    var sign = n < 0 ? "-" : "";
    return sign + sym + TK.fmt(abs, d);
  }

  /* ---------- amortisation ---------- */

  function simulate(principal, annualRate, years, extra) {
    var months = Math.max(1, Math.round(years * 12));
    var r = annualRate / 100 / 12;
    var emi;
    if (r === 0) {
      emi = principal / months;
    } else {
      var growth = Math.pow(1 + r, months);
      emi = (principal * r * growth) / (growth - 1);
    }

    var rows = [];
    var balance = principal;
    var totalInterest = 0;
    var totalPaid = 0;
    var month = 0;
    var paidOff = false;

    while (balance > 0 && month < months * 2) {
      month++;
      var interest = balance * r;
      var payment = emi + (extra || 0);
      var principalPart = payment - interest;
      if (principalPart > balance) {
        payment = balance + interest;
        principalPart = balance;
        paidOff = true;
      }
      balance = balance - principalPart;
      if (balance < 0) balance = 0;
      totalInterest += interest;
      totalPaid += payment;
      rows.push({
        month: month,
        payment: payment,
        interest: interest,
        principal: principalPart,
        balance: balance
      });
      if (paidOff) break;
    }

    return {
      months: months,
      emi: emi,
      rows: rows,
      totalInterest: totalInterest,
      totalPaid: totalPaid,
      payoffMonth: month,
      paidOff: paidOff
    };
  }

  /* ---------- render ---------- */

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      /* ---- input pane ---- */
      '<div class="pane">' +
      '<div class="pane-h"><b>Loan</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="emi-reset">reset</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="emi-principal"><span>principal</span></label>' +
      '<input class="inp" id="emi-principal" type="number" inputmode="decimal" step="1000" min="0" value="200000" aria-label="loan principal">' +
      '<p class="hint">The amount borrowed. Everything else works off this number.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="emi-rate"><span>annual interest rate</span><b>% per year</b></label>' +
      '<input class="inp" id="emi-rate" type="number" inputmode="decimal" step="0.01" min="0" value="6" aria-label="annual interest rate in percent">' +
      '<p class="hint">A nominal annual rate. The monthly rate is this divided by 12.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="emi-years"><span>term</span><b>years</b></label>' +
      '<input class="inp" id="emi-years" type="number" inputmode="decimal" step="1" min="0" value="30" aria-label="loan term in years">' +
      '<p class="hint">Fractional years work. 15.5 means 15 years and 6 months.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>currency</span></div>' +
      '<select class="sel" id="emi-currency" aria-label="currency">' +
      (function () {
        var opts = "";
        for (var c = 0; c < CURRENCIES.length; c++) {
          opts += '<option value="' + CURRENCIES[c].id + '"' +
            (CURRENCIES[c].id === "usd" ? " selected" : "") +
            ">" + TK.esc(CURRENCIES[c].label) + "</option>";
        }
        return opts;
      })() +
      "</select>" +
      "</div>" +
      '<div class="field" id="emi-extra-wrap">' +
      '<label class="chk chk--block" for="emi-extra">' +
      '<input type="checkbox" id="emi-extra" aria-label="pay extra each month">' +
      '<span>pay extra each month</span>' +
      "</label>" +
      "</div>" +
      '<div class="field" id="emi-extra-field" hidden>' +
      '<label class="lbl" for="emi-extra-amt"><span>extra per month</span></label>' +
      '<input class="inp" id="emi-extra-amt" type="number" inputmode="decimal" step="100" min="0" value="0" aria-label="extra payment per month">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="emi-samples">' +
      '<button type="button" data-p="200000" data-r="6" data-y="30">200k, 6%, 30y</button>' +
      '<button type="button" data-p="25000" data-r="11.9" data-y="5">25k, 11.9%, 5y</button>' +
      '<button type="button" data-p="12000" data-r="0" data-y="1">12k, 0%, 1y</button>' +
      '<button type="button" data-p="320000" data-r="4.25" data-y="20">320k, 4.25%, 20y</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      /* ---- result pane ---- */
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="emi-copy">copy summary</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="statgrid">' +
      '<div class="stat stat--sig"><span>monthly payment</span><b id="emi-payment">—</b></div>' +
      '<div class="stat"><span>total interest</span><b id="emi-interest">—</b></div>' +
      '<div class="stat"><span>total payable</span><b id="emi-total">—</b></div>' +
      '<div class="stat"><span>interest as share of total</span><b id="emi-share">—</b></div>' +
      '</div>' +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>interest against principal</span><b id="emi-share-label">—</b></div>' +
      '<div class="meter" id="emi-meter" data-tone="ok"><i></i></div>' +
      '<div class="meter-legend"><span>principal</span><span>interest</span></div>' +
      '</div>' +
      '<div class="field" id="emi-error" hidden>' +
      '<div class="callout" data-tone="bad" id="emi-error-text">—</div>' +
      '</div>' +
      '<div class="field">' +
      '<div class="lbl"><span>worked out</span></div>' +
      '<div class="out" id="emi-detail">—</div>' +
      '</div>' +
      '<div class="field" id="emi-sched-wrap">' +
      '<div class="lbl"><span>amortisation schedule</span><b id="emi-sched-count">—</b></div>' +
      '<div class="tbl-wrap" id="emi-sched-scroll" style="max-height:330px;overflow-y:auto">' +
      '<table class="tbl"><thead><tr>' +
      "<th>month</th><th class=\"num\">payment</th><th class=\"num\">interest</th>" +
      "<th class=\"num\">principal</th><th class=\"num\">balance</th>" +
      "</tr></thead><tbody id=\"emi-schedule\"></tbody></table>" +
      '</div>' +
      '</div>' +
      '<div class="pane-b">' +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="emi-copy-sched">copy full schedule</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="emi-csv">download CSV</button>' +
      "</div>" +
      '<p class="hint">Every payment is listed below. The last payment is trimmed so the balance lands on zero.</p>' +
      "</div>" +
      '</div>' +
      '</div>' +
      /* ---- extra payment impact pane ---- */
      '<div class="pane" id="emi-extra-pane" hidden>' +
      '<div class="pane-h"><b>With extra each month</b></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid">' +
      '<div class="stat"><span>months to pay off</span><b id="emi-extra-months">—</b></div>' +
      '<div class="stat stat--sig"><span>interest saved</span><b id="emi-extra-saved">—</b></div>' +
      '<div class="stat"><span>time saved</span><b id="emi-extra-time">—</b></div>' +
      '</div>' +
      '<div class="field">' +
      '<div class="lbl"><span>worked out</span></div>' +
      '<div class="out" id="emi-extra-detail">—</div>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</div>';

    var el = {
      principal: root.querySelector("#emi-principal"),
      rate: root.querySelector("#emi-rate"),
      years: root.querySelector("#emi-years"),
      currency: root.querySelector("#emi-currency"),
      extraChk: root.querySelector("#emi-extra"),
      extraField: root.querySelector("#emi-extra-field"),
      extraPane: root.querySelector("#emi-extra-pane"),
      extraMonths: root.querySelector("#emi-extra-months"),
      extraSaved: root.querySelector("#emi-extra-saved"),
      extraTime: root.querySelector("#emi-extra-time"),
      extraDetail: root.querySelector("#emi-extra-detail"),
      extraAmt: root.querySelector("#emi-extra-amt"),
      samples: root.querySelector("#emi-samples"),
      payment: root.querySelector("#emi-payment"),
      interest: root.querySelector("#emi-interest"),
      total: root.querySelector("#emi-total"),
      share: root.querySelector("#emi-share"),
      shareLabel: root.querySelector("#emi-share-label"),
      meter: root.querySelector("#emi-meter"),
      error: root.querySelector("#emi-error"),
      errorText: root.querySelector("#emi-error-text"),
      detail: root.querySelector("#emi-detail"),
      schedCount: root.querySelector("#emi-sched-count"),
      schedScroll: root.querySelector("#emi-sched-scroll"),
      schedule: root.querySelector("#emi-schedule"),
      copy: root.querySelector("#emi-copy"),
      copySched: root.querySelector("#emi-copy-sched"),
      csv: root.querySelector("#emi-csv"),
      reset: root.querySelector("#emi-reset")
    };

    var last = null;

    function fail(msg) {
      el.payment.textContent = "—";
      el.interest.textContent = "—";
      el.total.textContent = "—";
      el.share.textContent = "—";
      el.shareLabel.textContent = "—";
      el.meter.firstElementChild.style.width = "0%";
      el.detail.textContent = "—";
      el.schedule.innerHTML = "";
      el.schedCount.textContent = "—";
      el.extraMonths.textContent = "—";
      el.extraSaved.textContent = "—";
      el.extraTime.textContent = "—";
      el.extraDetail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function currencySymbol() {
      for (var c = 0; c < CURRENCIES.length; c++) {
        if (CURRENCIES[c].id === el.currency.value) {
          return CURRENCIES[c].symbol;
        }
      }
      return "";
    }

    function paint() {
      var sym = currencySymbol();
      var P = TK.num(el.principal.value, NaN);
      var rate = TK.num(el.rate.value, NaN);
      var years = TK.num(el.years.value, NaN);
      var extra = 0;
      if (el.extraChk.checked) {
        extra = TK.num(el.extraAmt.value, 0);
        if (!isFinite(extra) || extra < 0) extra = 0;
      }

      if (!isFinite(P) || !isFinite(rate) || !isFinite(years)) {
        fail("Enter a principal, an interest rate and a term.");
        return;
      }
      if (P <= 0) {
        fail("The principal must be more than zero.");
        return;
      }
      if (P > MAX_PRINCIPAL) {
        fail("That principal is too large for this calculator.");
        return;
      }
      if (rate < 0) {
        fail("The interest rate cannot be negative.");
        return;
      }
      if (rate > MAX_RATE) {
        fail("An annual rate above 100% is not a loan. Check the figure.");
        return;
      }
      if (years <= 0) {
        fail("The term must be at least one month.");
        return;
      }
      if (years > MAX_YEARS) {
        fail("The term is capped at 80 years.");
        return;
      }

      var base = simulate(P, rate, years, 0);
      var withExtra = simulate(P, rate, years, extra);

      var months = base.months;
      var share = base.totalPaid > 0 ? (base.totalInterest / base.totalPaid) * 100 : 0;

      el.error.hidden = true;
      el.payment.textContent = money(base.emi, sym);
      el.interest.textContent = money(base.totalInterest, sym);
      el.total.textContent = money(base.totalPaid, sym);
      el.share.textContent = share.toFixed(1) + "%";
      el.shareLabel.textContent = money(base.totalInterest, sym) + " of " + money(base.totalPaid, sym);
      el.meter.setAttribute("data-tone", share > 45 ? "bad" : share > 25 ? "warn" : "ok");
      el.meter.firstElementChild.style.width = share.toFixed(1) + "%";

      /* schedule: every row, scrollable */
      var rows = base.rows;
      var html = "";
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        html += "<tr><td>" + r.month +
          '</td><td class="num">' + money(r.payment, sym) +
          '</td><td class="num">' + money(r.interest, sym) +
          '</td><td class="num">' + money(r.principal, sym) +
          '</td><td class="num">' + money(r.balance, sym) + "</td></tr>";
      }
      el.schedule.innerHTML = html;
      el.schedCount.textContent = months + " monthly payments";

      el.detail.textContent =
        "Monthly rate " + (rate / 100 / 12 * 100).toFixed(4) + "%\n" +
        "Payments " + months + " x " + money(base.emi, sym) + "\n" +
        "Total paid " + money(base.totalPaid, sym) + "\n" +
        "Of which interest " + money(base.totalInterest, sym) + "\n" +
        "Last payment " + money(base.rows[base.rows.length - 1].payment, sym) +
        ", balance " + money(base.rows[base.rows.length - 1].balance, sym);

      /* extra payment impact */
      if (el.extraChk.checked && extra > 0) {
        el.extraPane.hidden = false;
        var saved = Math.max(0, base.totalInterest - withExtra.totalInterest);
        var timeSaved = Math.max(0, months - withExtra.payoffMonth);
        el.extraMonths.textContent = withExtra.payoffMonth;
        el.extraSaved.textContent = money(saved, sym);
        el.extraTime.textContent = timeSaved +
          (timeSaved === 1 ? " month" : " months");
        var edetail = [
          "Extra " + money(extra, sym) + " each month",
          "Loan clears in " + withExtra.payoffMonth + " months instead of " + months,
          "Interest " + money(withExtra.totalInterest, sym) + " instead of " + money(base.totalInterest, sym),
          "Saved " + money(saved, sym)
        ];
        el.extraDetail.textContent = edetail.join("\n");
      } else {
        el.extraPane.hidden = true;
      }

      last = { P: P, rate: rate, years: years, base: base, withExtra: withExtra, sym: sym, months: months };
      TK.announce("Monthly payment " + money(base.emi, sym) + ", total " + money(base.totalPaid, sym) + ".");
    }

    function scheduleText() {
      if (!last) return "";
      var lines = ["Month\tPayment\tInterest\tPrincipal\tBalance"];
      for (var i = 0; i < last.base.rows.length; i++) {
        var r = last.base.rows[i];
        lines.push(r.month + "\t" +
          r.payment.toFixed(2) + "\t" +
          r.interest.toFixed(2) + "\t" +
          r.principal.toFixed(2) + "\t" +
          r.balance.toFixed(2));
      }
      return lines.join("\n");
    }

    function csvText() {
      if (!last) return "";
      var lines = ["Month,Payment,Interest,Principal,Balance"];
      for (var i = 0; i < last.base.rows.length; i++) {
        var r = last.base.rows[i];
        lines.push(r.month + "," +
          r.payment.toFixed(2) + "," +
          r.interest.toFixed(2) + "," +
          r.principal.toFixed(2) + "," +
          r.balance.toFixed(2));
      }
      return lines.join("\n");
    }

    TK.on(el.extraChk, "change", function () {
      el.extraField.hidden = !el.extraChk.checked;
      paint();
    });

    TK.on(el.principal, "input", TK.debounce(paint, 140));
    TK.on(el.rate, "input", TK.debounce(paint, 140));
    TK.on(el.years, "input", TK.debounce(paint, 140));
    TK.on(el.extraAmt, "input", TK.debounce(paint, 140));
    TK.on(el.currency, "change", paint);

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-p]");
      if (!btn) return;
      el.principal.value = btn.getAttribute("data-p");
      el.rate.value = btn.getAttribute("data-r");
      el.years.value = btn.getAttribute("data-y");
      el.extraChk.checked = false;
      el.extraField.hidden = true;
      paint();
    });

    el.reset.addEventListener("click", function () {
      el.principal.value = "200000";
      el.rate.value = "6";
      el.years.value = "30";
      el.extraChk.checked = false;
      el.extraField.hidden = true;
      el.extraAmt.value = "0";
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) {
        TK.toast("Nothing to copy yet");
        return;
      }
      var text =
        "Monthly payment: " + money(last.base.emi, last.sym) + "\n" +
        "Total interest: " + money(last.base.totalInterest, last.sym) + "\n" +
        "Total payable: " + money(last.base.totalPaid, last.sym) + "\n" +
        "Principal: " + money(last.P, last.sym) + "\n" +
        "Rate: " + last.rate + "% over " + last.months + " months";
      TK.copy(text).then(
        function () { TK.toast("Summary copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    el.copySched.addEventListener("click", function () {
      if (!last) {
        TK.toast("Nothing to copy yet");
        return;
      }
      TK.copy(scheduleText()).then(
        function () { TK.toast("Schedule copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    el.csv.addEventListener("click", function () {
      if (!last) {
        TK.toast("Nothing to download yet");
        return;
      }
      TK.download("amortisation-" + last.months + "months.csv", csvText(), "text/csv");
    });

    paint();
  }

  render.about =
    "<p><b>The maths.</b> The monthly payment comes from the standard " +
    "amortisation formula: principal x monthly rate x (1 + monthly rate)^n / " +
    "((1 + monthly rate)^n - 1), where n is the number of payments. At zero " +
    "interest the formula degenerates, so the payment is simply the principal " +
    "spread over the term. Each month, interest is charged on the balance still " +
    "outstanding and the rest of the payment knocks that balance down, which is " +
    "why early payments are mostly interest and later ones are mostly principal.</p>" +
    "<p><b>Schedule.</b> Every payment is listed in a scrollable table so you can " +
    "see exactly how the balance falls month by month, with the final payment " +
    "trimmed so the balance lands on zero.</p>" +
    "<p><b>Extra payments.</b> When you add an extra amount each month, the tool " +
    "re-runs the schedule paying that extra against the principal. It shows the " +
    "new payoff month, the interest saved and the time shaved off the term.</p>" +
    "<p><b>What it leaves out.</b> This is a fixed-rate loan with no fees, no " +
    "insurance and no early-repayment charge. Real mortgages add arrangement " +
    "fees, and variable rates move the payment. The rate here is a nominal " +
    "annual rate; a lender quoting an effective annual rate will differ over a " +
    "year of compounding.</p>" +
    "<p><b>Privacy.</b> The numbers stay in the page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("emi", render);
})();
