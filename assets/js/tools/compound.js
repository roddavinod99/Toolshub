/* ==========================================================================
   Devstackio Tools — compound interest
   Future value on a compounding balance with an optional monthly payment,
   worked out on a monthly grid so the compounding frequency stays exact.
   ========================================================================== */

(function () {
  "use strict";

  var PERIODS = [
    { id: "monthly", label: "monthly", perYear: 12 },
    { id: "quarterly", label: "quarterly", perYear: 4 },
    { id: "annual", label: "annual", perYear: 1 },
    { id: "continuous", label: "continuous", perYear: 0 }
  ];

  /* Effective monthly rate for the chosen compounding frequency.
     (1 + r/m)^(1/(12/m)) - 1 keeps the principal exact: raising it to 12 years
     gives back (1 + r/m)^m exactly. Continuous uses e^(r/12) - 1. */
  function monthlyRate(rate, perYear) {
    var r = rate / 100;
    if (r === 0) return 0;
    if (perYear === 0) return Math.exp(r / 12) - 1;
    return Math.pow(1 + r / perYear, 1 / (12 / perYear)) - 1;
  }

  function money(n, dp) {
    if (!isFinite(n)) return "—";
    /* Separators go on the integer part only, never inside the decimals. */
    var parts = n.toFixed(dp == null ? 2 : dp).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }

  function run(principal, rate, years, perYear, contribution) {
    var i = monthlyRate(rate, perYear);
    var n = Math.round(years * 12);
    var balance = principal;
    var rows = [];
    var yearInterest = 0;
    var yearOpening = balance;
    var totalInterest = 0;

    for (var m = 1; m <= n; m++) {
      var interest = balance * i;
      balance += interest + contribution;
      yearInterest += interest;
      totalInterest += interest;
      if (m % 12 === 0) {
        rows.push({
          year: m / 12,
          opening: yearOpening,
          interest: yearInterest,
          contribution: contribution * 12,
          closing: balance
        });
        yearInterest = 0;
        yearOpening = balance;
      }
    }

    var totalContributed = contribution * n;
    var fv = balance;

    /* Simple interest over the same term: the principal earns rate x time and
       each monthly payment earns simple interest for the time it is left. */
    var t = years;
    var simpleInterest =
      principal * (rate / 100) * t +
      contribution * (rate / 100) * ((n - 1) * n / 2 / 12);
    var simpleTotal = principal + totalContributed + simpleInterest;

    return {
      rows: rows,
      months: n,
      monthlyRate: i,
      fv: fv,
      totalInterest: totalInterest,
      totalContributed: totalContributed,
      simpleInterest: simpleInterest,
      simpleTotal: simpleTotal,
      difference: fv - simpleTotal
    };
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Deposit</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ci-principal"><span>starting amount</span></label>' +
      '<input class="inp" id="ci-principal" type="number" inputmode="decimal" step="100" min="0" value="10000">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ci-contrib"><span>monthly payment</span><b>optional</b></label>' +
      '<input class="inp" id="ci-contrib" type="number" inputmode="decimal" step="10" min="0" value="200">' +
      '<p class="hint">Added at the end of every month. Put zero for a lump sum.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ci-rate"><span>annual rate</span><b>% per year</b></label>' +
      '<input class="inp" id="ci-rate" type="number" inputmode="decimal" step="0.01" min="0" value="7">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ci-years"><span>term</span><b>years</b></label>' +
      '<input class="inp" id="ci-years" type="number" inputmode="decimal" step="1" min="0" value="10">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ci-period"><span>compounding</span></label>' +
      '<select class="sel" id="ci-period">' +
      PERIODS.map(function (p) {
        return '<option value="' + p.id + '">' + p.label + "</option>";
      }).join("") +
      "</select>" +
      "<p class=\"hint\">Interest is credited monthly in the model, using the " +
      "effective rate for the frequency you pick.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="ci-samples">' +
      '<button type="button" data-p="10000" data-c="0" data-r="7" data-y="10" data-f="monthly">10k, 7%, 10y</button>' +
      '<button type="button" data-p="10000" data-c="0" data-r="7" data-y="30" data-f="monthly">10k, 7%, 30y</button>' +
      '<button type="button" data-p="10000" data-c="0" data-r="0" data-y="10" data-f="annual">10k, 0%, 10y</button>' +
      '<button type="button" data-p="0" data-c="500" data-r="5" data-y="20" data-f="monthly">500/mo, 5%, 20y</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ci-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="ci-fv-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>future value</span><b id="ci-fv">—</b></div>' +
      '<div class="stat"><span>total interest</span><b id="ci-interest">—</b></div>' +
      '<div class="stat"><span>total paid in</span><b id="ci-contributed">—</b></div>' +
      '<div class="stat"><span>simple interest would give</span><b id="ci-simple">—</b></div>' +
      "</div>" +
      '<div class="field" id="ci-error" hidden>' +
      '<div class="callout" data-tone="bad" id="ci-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>compounding against simple interest</span>' +
      '<b id="ci-diff-label">—</b></div>' +
      '<div class="meter" id="ci-meter" data-tone="ok"><i></i></div>' +
      '<div class="meter-legend"><span>simple</span><span>compound</span></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="ci-detail">—</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Year by year</b>' +
      '<span id="ci-rows-note">—</span></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>year</th><th class=\"num\">opening</th><th class=\"num\">interest</th>" +
      "<th class=\"num\">paid in</th><th class=\"num\">closing</th>" +
      "</tr></thead><tbody id=\"ci-rows\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      principal: root.querySelector("#ci-principal"),
      contrib: root.querySelector("#ci-contrib"),
      rate: root.querySelector("#ci-rate"),
      years: root.querySelector("#ci-years"),
      period: root.querySelector("#ci-period"),
      samples: root.querySelector("#ci-samples"),
      fvOut: root.querySelector("#ci-fv-out"),
      fv: root.querySelector("#ci-fv"),
      interest: root.querySelector("#ci-interest"),
      contributed: root.querySelector("#ci-contributed"),
      simple: root.querySelector("#ci-simple"),
      error: root.querySelector("#ci-error"),
      errorText: root.querySelector("#ci-error-text"),
      diffLabel: root.querySelector("#ci-diff-label"),
      meter: root.querySelector("#ci-meter"),
      detail: root.querySelector("#ci-detail"),
      rows: root.querySelector("#ci-rows"),
      rowsNote: root.querySelector("#ci-rows-note"),
      copy: root.querySelector("#ci-copy")
    };

    var last = null;

    function fail(msg) {
      el.fvOut.textContent = "—";
      el.fv.textContent = "—";
      el.interest.textContent = "—";
      el.contributed.textContent = "—";
      el.simple.textContent = "—";
      el.diffLabel.textContent = "—";
      el.meter.firstElementChild.style.width = "0%";
      el.detail.textContent = "—";
      el.rows.innerHTML = "";
      el.rowsNote.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var P = TK.num(el.principal.value, NaN);
      var C = TK.num(el.contrib.value, NaN);
      var rate = TK.num(el.rate.value, NaN);
      var years = TK.num(el.years.value, NaN);
      var perYear = 12;
      PERIODS.forEach(function (p) {
        if (p.id === el.period.value) perYear = p.perYear;
      });

      if (!isFinite(P) || !isFinite(C) || !isFinite(rate) || !isFinite(years)) {
        fail("Enter an amount, a rate and a term.");
        return;
      }
      if (P < 0 || C < 0) {
        fail("Amounts cannot be negative.");
        return;
      }
      if (P > 1e12 || C > 1e9) {
        fail("That amount is too large for this calculator.");
        return;
      }
      if (rate < 0) {
        fail("The rate cannot be negative.");
        return;
      }
      if (rate > 100) {
        fail("A rate above 100% is not a real investment.");
        return;
      }
      if (years <= 0) {
        fail("The term must be at least one month.");
        return;
      }
      if (years > 100) {
        fail("The term is capped at 100 years.");
        return;
      }
      if (P === 0 && C === 0) {
        fail("Put in a starting amount, a monthly payment, or both.");
        return;
      }

      var r = run(P, rate, years, perYear, C);

      el.error.hidden = true;
      el.fvOut.textContent = money(r.fv, 2);
      el.fv.textContent = money(r.fv, 2);
      el.interest.textContent = money(r.totalInterest, 2);
      el.contributed.textContent = money(r.totalContributed, 2);
      el.simple.textContent = money(r.simpleTotal, 2);
      el.diffLabel.textContent =
        (r.difference >= 0 ? "+" : "") + money(r.difference, 2);

      var ratio = r.simpleTotal > 0 ? (r.fv / r.simpleTotal) * 100 : 100;
      el.meter.setAttribute("data-tone", ratio > 130 ? "ok" : ratio > 105 ? "warn" : "bad");
      el.meter.firstElementChild.style.width = TK.clamp(ratio / 2, 0, 100).toFixed(1) + "%";

      el.detail.textContent =
        "months " +
        r.months +
        "\neffective monthly rate " +
        (r.monthlyRate * 100).toFixed(6) +
        "%\nfinal balance " +
        money(r.fv, 2) +
        "\npaid in " +
        money(r.totalContributed, 2) +
        ", interest earned " +
        money(r.totalInterest, 2) +
        "\nsimple interest over the same term would give " +
        money(r.simpleTotal, 2) +
        "\ncompounding is worth " +
        (r.difference >= 0 ? "+" : "") +
        money(r.difference, 2);

      el.rows.innerHTML = r.rows
        .map(function (row) {
          return (
            "<tr><td>" +
            row.year +
            '</td><td class="num">' +
            money(row.opening, 2) +
            '</td><td class="num">' +
            money(row.interest, 2) +
            '</td><td class="num">' +
            money(row.contribution, 2) +
            '</td><td class="num">' +
            money(row.closing, 2) +
            "</td></tr>"
          );
        })
        .join("");
      el.rowsNote.textContent = r.rows.length + " years";

      last = { P: P, C: C, rate: rate, years: years, r: r };
    }

    ["#ci-principal", "#ci-contrib", "#ci-rate", "#ci-years"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 140));
    });
    TK.on(el.period, "change", paint);

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-p]");
      if (!btn) return;
      el.principal.value = btn.getAttribute("data-p");
      el.contrib.value = btn.getAttribute("data-c");
      el.rate.value = btn.getAttribute("data-r");
      el.years.value = btn.getAttribute("data-y");
      el.period.value = btn.getAttribute("data-f");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Future value: " +
        money(last.r.fv, 2) +
        "\nTotal paid in: " +
        money(last.r.totalContributed, 2) +
        "\nTotal interest: " +
        money(last.r.totalInterest, 2) +
        "\nSimple interest would give: " +
        money(last.r.simpleTotal, 2);
      TK.copy(text).then(
        function () {
          TK.toast("Summary copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>How the balance is built.</b> The model runs month by month. Each " +
    "month the balance earns interest at the effective monthly rate and the " +
    "monthly payment is added at the end of the month. The effective rate is " +
    "<code>(1 + r/m)^(1/(12/m)) - 1</code> for m compounding periods a year, " +
    "which keeps the principal exact: raised over twelve years it returns " +
    "<code>(1 + r/m)^m</code>. Continuous compounding uses <code>e^(r/12) - 1</code>.</p>" +
    "<p><b>The simple interest comparison.</b> Simple interest is " +
    "<code>principal x rate x years</code>, with each monthly payment earning " +
    "simple interest for the time it is left to run. That is the fairest like " +
    "for like comparison, and the gap between the two bars is what compounding " +
    "buys you. It is not free: tax on interest, fees and inflation are all left " +
    "out.</p>" +
    "<p><b>Privacy.</b> The figures stay in the page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("compound", render);
})();
