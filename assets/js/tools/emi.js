/* ==========================================================================
   Toolbench — loan & EMI calculator
   Standard amortisation: fixed monthly payment, running balance, and the
   interest the bank keeps.
   ========================================================================== */

(function () {
  "use strict";

  var CURRENCIES = [
    { id: "usd", symbol: "$", name: "US dollar" },
    { id: "eur", symbol: "€", name: "Euro" },
    { id: "gbp", symbol: "£", name: "Pound sterling" },
    { id: "inr", symbol: "₹", name: "Indian rupee" },
    { id: "jpy", symbol: "¥", name: "Japanese yen" },
    { id: "aud", symbol: "A$", name: "Australian dollar" },
    { id: "cad", symbol: "C$", name: "Canadian dollar" },
    { id: "sek", symbol: "kr", name: "Swedish krona" },
    { id: "chf", symbol: "CHF ", name: "Swiss franc" },
    { id: "none", symbol: "", name: "no symbol" }
  ];

  function currency(id) {
    for (var i = 0; i < CURRENCIES.length; i++) {
      if (CURRENCIES[i].id === id) return CURRENCIES[i];
    }
    return CURRENCIES[0];
  }

  /* Full amortisation schedule. Every row is what actually happens to the
     balance: interest first, then the rest of the payment against principal. */
  function schedule(principal, annualRate, months) {
    var r = annualRate / 100 / 12;
    var payment;
    if (r === 0) {
      payment = principal / months;
    } else {
      var growth = Math.pow(1 + r, months);
      payment = (principal * r * growth) / (growth - 1);
    }

    var rows = [];
    var balance = principal;
    var totalInterest = 0;
    var totalPrincipal = 0;

    for (var m = 1; m <= months; m++) {
      var interest = balance * r;
      var principalPart = payment - interest;
      var pay = payment;
      if (m === months) {
        principalPart = balance;
        pay = balance + interest;
      }
      balance -= principalPart;
      if (Math.abs(balance) < 0.005) balance = 0;
      if (balance < 0) balance = 0;
      totalInterest += interest;
      totalPrincipal += principalPart;
      rows.push({
        month: m,
        payment: pay,
        interest: interest,
        principal: principalPart,
        balance: balance
      });
    }

    return {
      rows: rows,
      payment: payment,
      totalInterest: totalInterest,
      totalPaid: totalInterest + totalPrincipal,
      monthlyRate: r
    };
  }

  function money(n, sym, dp) {
    var sign = n < 0 ? "-" : "";
    return sign + sym + TK.fmt(Math.abs(n), dp == null ? 2 : dp);
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Loan</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="emi-reset">reset</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="emi-principal"><span>principal</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="emi-cur">$</button></label>' +
      '<input class="inp" id="emi-principal" type="number" inputmode="decimal" step="1000" min="0" value="200000">' +
      '<p class="hint">The amount borrowed. Everything else works off this number.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="emi-rate"><span>annual interest rate</span><b>% per year</b></label>' +
      '<input class="inp" id="emi-rate" type="number" inputmode="decimal" step="0.01" min="0" value="6">' +
      '<p class="hint">A nominal annual rate. The monthly rate is this divided by 12.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="emi-years"><span>term</span><b>years</b></label>' +
      '<input class="inp" id="emi-years" type="number" inputmode="decimal" step="1" min="0" value="30">' +
      '<p class="hint">Fractional years work. 15.5 means 15 years and 6 months.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>currency</span></div>' +
      '<select class="sel" id="emi-currency" aria-label="currency">' +
      CURRENCIES.map(function (c) {
        return (
          '<option value="' +
          c.id +
          '"' +
          (c.id === "usd" ? " selected" : "") +
          ">" +
          TK.esc(c.name + (c.symbol ? " (" + c.symbol.trim() + ")" : "")) +
          "</option>"
        );
      }).join("") +
      "</select>" +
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
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="emi-copy">copy summary</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="statgrid">' +
      '<div class="stat stat--sig"><span>monthly payment</span><b id="emi-payment">—</b></div>' +
      '<div class="stat"><span>total interest</span><b id="emi-interest">—</b></div>' +
      '<div class="stat"><span>total payable</span><b id="emi-total">—</b></div>' +
      '<div class="stat"><span>interest as share of loan</span><b id="emi-share">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>interest against principal</span><b id="emi-share-label">—</b></div>' +
      '<div class="meter" id="emi-meter" data-tone="warn"><i></i></div>' +
      '<div class="meter-legend"><span>principal</span><span>interest</span></div>' +
      "</div>" +
      '<div class="field" id="emi-error" hidden>' +
      '<div class="callout" data-tone="bad" id="emi-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>worked out</span></div>' +
      '<div class="out" id="emi-detail">—</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>First 12 months</b>' +
      '<span id="emi-sched-note">—</span></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>month</th><th class=\"num\">payment</th><th class=\"num\">interest</th>" +
      "<th class=\"num\">principal</th><th class=\"num\">balance</th>" +
      "</tr></thead><tbody id=\"emi-schedule\"></tbody></table></div>" +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="emi-copy-sched">copy full schedule</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="emi-csv">download CSV</button>' +
      "</div>" +
      '<p class="hint">The table shows the first 12 payments. The last payment is ' +
      "trimmed so the balance lands exactly on zero.</p>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      principal: root.querySelector("#emi-principal"),
      rate: root.querySelector("#emi-rate"),
      years: root.querySelector("#emi-years"),
      currency: root.querySelector("#emi-currency"),
      cur: root.querySelector("#emi-cur"),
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
      schedule: root.querySelector("#emi-schedule"),
      schedNote: root.querySelector("#emi-sched-note"),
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
      el.schedNote.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var sym = currency(el.currency.value).symbol;
      el.cur.textContent = sym ? sym.trim() : "¤";

      var P = TK.num(el.principal.value, NaN);
      var rate = TK.num(el.rate.value, NaN);
      var years = TK.num(el.years.value, NaN);

      if (!isFinite(P) || !isFinite(rate) || !isFinite(years)) {
        fail("Enter a principal, an interest rate and a term.");
        return;
      }
      if (P <= 0) {
        fail("The principal must be more than zero.");
        return;
      }
      if (P > 1e12) {
        fail("That principal is too large for this calculator.");
        return;
      }
      if (rate < 0) {
        fail("The interest rate cannot be negative.");
        return;
      }
      if (rate > 100) {
        fail("An annual rate above 100% is not a loan. Check the figure.");
        return;
      }
      if (years <= 0) {
        fail("The term must be at least one month.");
        return;
      }
      if (years > 80) {
        fail("The term is capped at 80 years.");
        return;
      }

      var months = Math.round(years * 12);
      if (months < 1) months = 1;

      var s = schedule(P, rate, months);

      el.error.hidden = true;
      el.payment.textContent = money(s.payment, sym);
      el.interest.textContent = money(s.totalInterest, sym);
      el.total.textContent = money(s.totalPaid, sym);
      var share = P > 0 ? (s.totalInterest / s.totalPaid) * 100 : 0;
      el.share.textContent = share.toFixed(1) + "%";
      el.shareLabel.textContent = money(s.totalInterest, sym) + " of " + money(s.totalPaid, sym);

      var interestPct = s.totalPaid > 0 ? (s.totalInterest / s.totalPaid) * 100 : 0;
      el.meter.setAttribute("data-tone", interestPct > 45 ? "bad" : interestPct > 25 ? "warn" : "ok");
      el.meter.firstElementChild.style.width = interestPct.toFixed(1) + "%";

      var rows = s.rows.slice(0, 12);
      el.schedule.innerHTML = rows
        .map(function (r) {
          return (
            "<tr><td>" +
            r.month +
            '</td><td class="num">' +
            money(r.payment, sym) +
            '</td><td class="num">' +
            money(r.interest, sym) +
            '</td><td class="num">' +
            money(r.principal, sym) +
            '</td><td class="num">' +
            money(r.balance, sym) +
            "</td></tr>"
          );
        })
        .join("");
      el.schedNote.textContent = months + " payments";

      el.detail.textContent =
        "Monthly rate " +
        (s.monthlyRate * 100).toFixed(4) +
        "%\nPayments " +
        months +
        " x " +
        money(s.payment, sym) +
        "\nTotal paid " +
        money(s.totalPaid, sym) +
        "\nOf which interest " +
        money(s.totalInterest, sym) +
        "\nLast payment " +
        money(s.rows[months - 1].payment, sym) +
        ", balance " +
        money(s.rows[months - 1].balance, sym);

      last = { P: P, rate: rate, months: months, s: s, sym: sym };
    }

    function scheduleText() {
      if (!last) return "";
      var out = ["Month\tPayment\tInterest\tPrincipal\tBalance"];
      last.s.rows.forEach(function (r) {
        out.push(
          [
            r.month,
            r.payment.toFixed(2),
            r.interest.toFixed(2),
            r.principal.toFixed(2),
            r.balance.toFixed(2)
          ].join("\t")
        );
      });
      return out.join("\n");
    }

    [el.principal, el.rate, el.years].forEach(function (input) {
      TK.on(input, "input", TK.debounce(paint, 140));
    });

    TK.on(el.currency, "change", paint);

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-p]");
      if (!btn) return;
      el.principal.value = btn.getAttribute("data-p");
      el.rate.value = btn.getAttribute("data-r");
      el.years.value = btn.getAttribute("data-y");
      paint();
    });

    el.reset.addEventListener("click", function () {
      el.principal.value = "200000";
      el.rate.value = "6";
      el.years.value = "30";
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Monthly payment: " +
        money(last.s.payment, last.sym) +
        "\nTotal interest: " +
        money(last.s.totalInterest, last.sym) +
        "\nTotal payable: " +
        money(last.s.totalPaid, last.sym) +
        "\nPrincipal: " +
        money(last.P, last.sym) +
        "\nRate: " +
        last.rate +
        "% over " +
        last.months +
        " months";
      TK.copy(text).then(
        function () {
          TK.toast("Summary copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    el.copySched.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copy(scheduleText()).then(
        function () {
          TK.toast("Schedule copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    el.csv.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to download yet");
      var lines = ["Month,Payment,Interest,Principal,Balance"];
      last.s.rows.forEach(function (r) {
        lines.push(
          [
            r.month,
            r.payment.toFixed(2),
            r.interest.toFixed(2),
            r.principal.toFixed(2),
            r.balance.toFixed(2)
          ].join(",")
        );
      });
      TK.download("amortisation-" + last.months + "months.csv", lines.join("\n"), "text/csv");
    });

    paint();
  }

  render.about =
    "<p><b>The maths.</b> The monthly payment comes from the standard " +
    "amortisation formula: <code>P x r x (1+r)^n / ((1+r)^n - 1)</code>, where " +
    "<code>P</code> is the principal, <code>r</code> is the monthly rate and " +
    "<code>n</code> is the number of payments. At zero interest the formula " +
    "degenerates, so the payment is simply the principal spread over the term. " +
    "Each month, interest is charged on the balance still outstanding and the " +
    "rest of the payment knocks that balance down, which is why early payments " +
    "are mostly interest and late ones are mostly principal.</p>" +
    "<p><b>What it leaves out.</b> This is a fixed-rate loan with no fees, no " +
    "insurance and no early repayment charge. Real mortgages add arrangement " +
    "fees, and variable rates move the payment. The rate used here is a nominal " +
    "annual rate; a lender quoting an effective annual rate will look different " +
    "over a year of compounding.</p>" +
    "<p><b>Privacy.</b> The numbers stay in the page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("emi", render);
})();
