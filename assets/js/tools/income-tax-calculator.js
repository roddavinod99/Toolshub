/* ==========================================================================
   DevstackIO Tools — Income Tax Calculator
   Federal and state income tax for US, UK, CA, AU with brackets, deductions,
   and credits. Calculate take-home pay and tax liability.
   ========================================================================== */

(function () {
  "use strict";

  /* 2024 Tax Brackets - Simplified for calculator */
  var TAX_DATA = {
    "US": {
      name: "United States",
      currency: "USD",
      federal: {
        single: [
          { min: 0, max: 11600, rate: 10 },
          { min: 11600, max: 47150, rate: 12 },
          { min: 47150, max: 100525, rate: 22 },
          { min: 100525, max: 191950, rate: 24 },
          { min: 191950, max: 243725, rate: 32 },
          { min: 243725, max: 609350, rate: 35 },
          { min: 609350, max: Infinity, rate: 37 }
        ],
        married: [
          { min: 0, max: 23200, rate: 10 },
          { min: 23200, max: 94300, rate: 12 },
          { min: 94300, max: 201050, rate: 22 },
          { min: 201050, max: 383900, rate: 24 },
          { min: 383900, max: 487450, rate: 32 },
          { min: 487450, max: 731200, rate: 35 },
          { min: 731200, max: Infinity, rate: 37 }
        ]
      },
      standardDeduction: { single: 14600, married: 29200 },
      states: {
        "FL": { name: "Florida", rate: 0, type: "flat" },
        "TX": { name: "Texas", rate: 0, type: "flat" },
        "WA": { name: "Washington", rate: 0, type: "flat" },
        "NV": { name: "Nevada", rate: 0, type: "flat" },
        "AK": { name: "Alaska", rate: 0, type: "flat" },
        "SD": { name: "South Dakota", rate: 0, type: "flat" },
        "WY": { name: "Wyoming", rate: 0, type: "flat" },
        "NH": { name: "New Hampshire", rate: 0, type: "flat" },
        "TN": { name: "Tennessee", rate: 0, type: "flat" },
        "CA": { name: "California", brackets: [
          { min: 0, max: 10412, rate: 1 },
          { min: 10412, max: 24684, rate: 2 },
          { min: 24684, max: 38959, rate: 4 },
          { min: 38959, max: 54081, rate: 6 },
          { min: 54081, max: 68350, rate: 8 },
          { min: 68350, max: 349137, rate: 9.3 },
          { min: 349137, max: 418961, rate: 10.3 },
          { min: 418961, max: 698271, rate: 11.3 },
          { min: 698271, max: Infinity, rate: 12.3 }
        ]},
        "NY": { name: "New York", brackets: [
          { min: 0, max: 8500, rate: 4 },
          { min: 8500, max: 11700, rate: 4.5 },
          { min: 11700, max: 13900, rate: 5.25 },
          { min: 13900, max: 21400, rate: 5.5 },
          { min: 21400, max: 80650, rate: 6 },
          { min: 80650, max: 215400, rate: 6.85 },
          { min: 215400, max: 1077550, rate: 9.65 },
          { min: 1077550, max: Infinity, rate: 10.9 }
        ]},
        "IL": { name: "Illinois", rate: 4.95, type: "flat" },
        "MA": { name: "Massachusetts", rate: 5.0, type: "flat" },
        "CO": { name: "Colorado", rate: 4.4, type: "flat" },
        "MI": { name: "Michigan", rate: 4.25, type: "flat" },
        "PA": { name: "Pennsylvania", rate: 3.07, type: "flat" },
        "IN": { name: "Indiana", rate: 3.05, type: "flat" }
      }
    },
    "UK": {
      name: "United Kingdom",
      currency: "GBP",
      brackets: [
        { min: 0, max: 12570, rate: 0 },      // Personal Allowance
        { min: 12570, max: 50270, rate: 20 },  // Basic rate
        { min: 50270, max: 125140, rate: 40 }, // Higher rate
        { min: 125140, max: Infinity, rate: 45 } // Additional rate
      ],
      ni: [
        { min: 0, max: 12570, rate: 0 },
        { min: 12570, max: 50270, rate: 12 },
        { min: 50270, max: Infinity, rate: 2 }
      ]
    },
    "CA": {
      name: "Canada",
      currency: "CAD",
      federal: [
        { min: 0, max: 55867, rate: 15 },
        { min: 55867, max: 111733, rate: 20.5 },
        { min: 111733, max: 173205, rate: 26 },
        { min: 173205, max: 246752, rate: 29 },
        { min: 246752, max: Infinity, rate: 33 }
      ],
      provinces: {
        "ON": { name: "Ontario", brackets: [
          { min: 0, max: 49231, rate: 5.05 },
          { min: 49231, max: 98463, rate: 9.15 },
          { min: 98463, max: 150000, rate: 11.16 },
          { min: 150000, max: 220000, rate: 12.16 },
          { min: 220000, max: Infinity, rate: 13.16 }
        ]},
        "BC": { name: "British Columbia", brackets: [
          { min: 0, max: 45654, rate: 5.06 },
          { min: 45654, max: 91310, rate: 7.7 },
          { min: 91310, max: 104835, rate: 10.5 },
          { min: 104835, max: 127299, rate: 12.29 },
          { min: 127299, max: 172602, rate: 14.7 },
          { min: 172602, max: 240716, rate: 16.8 },
          { min: 240716, max: Infinity, rate: 20.5 }
        ]},
        "QC": { name: "Quebec", brackets: [
          { min: 0, max: 49275, rate: 14 },
          { min: 49275, max: 98540, rate: 19 },
          { min: 98540, max: 119910, rate: 24 },
          { min: 119910, max: Infinity, rate: 25.75 }
        ]},
        "AB": { name: "Alberta", brackets: [
          { min: 0, max: 142292, rate: 10 },
          { min: 142292, max: 170750, rate: 12 },
          { min: 170750, max: 227667, rate: 13 },
          { min: 227667, max: 341500, rate: 14 },
          { min: 341500, max: Infinity, rate: 15 }
        ]}
      }
    },
    "AU": {
      name: "Australia",
      currency: "AUD",
      brackets: [
        { min: 0, max: 18200, rate: 0 },
        { min: 18200, max: 45000, rate: 19 },
        { min: 45000, max: 120000, rate: 32.5 },
        { min: 120000, max: 180000, rate: 37 },
        { min: 180000, max: Infinity, rate: 45 }
      ],
      medicare: 2.0
    }
  };

  var CURRENCIES = ["USD", "GBP", "CAD", "AUD"];

  function fmt(n, currency) {
    if (!isFinite(n)) return "—";
    var sym = { USD: "$", GBP: "£", CAD: "C$", AUD: "A$" };
    var s = sym[currency] || currency + " ";
    return s + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function calculateTax(income, brackets, deduction) {
    var taxable = Math.max(0, income - (deduction || 0));
    var tax = 0;
    brackets.forEach(function (b) {
      var upper = b.max === Infinity ? taxable : Math.min(taxable, b.max);
      if (upper > b.min) {
        tax += (upper - b.min) * b.rate / 100;
      }
    });
    return round2(tax);
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--even">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Calculate</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="it-country"><span>country</span></label>' +
      '<select class="sel" id="it-country">' +
      Object.keys(TAX_DATA).map(function(k) { return '<option value="'+k+'">'+TAX_DATA[k].name+'</option>'; }).join('') +
      '</select>' +
      '</div>' +

      '<div class="field" id="it-filing-wrapper" hidden>' +
      '<label class="lbl" for="it-filing"><span>filing status</span></label>' +
      '<select class="sel" id="it-filing">' +
      '<option value="single">Single</option>' +
      '<option value="married">Married Filing Jointly</option>' +
      '</select>' +
      '</div>' +

      '<div class="field" id="it-state-wrapper" hidden>' +
      '<label class="lbl" for="it-state"><span>state / province</span></label>' +
      '<select class="sel" id="it-state"></select>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="it-income"><span>annual gross income</span></label>' +
      '<input class="inp" id="it-income" type="number" step="0.01" min="0" placeholder="75000.00">' +
      '</div>' +

      '<div class="field" id="it-deductions-wrapper" hidden>' +
      '<label class="lbl" for="it-deductions"><span>additional deductions</span></label>' +
      '<input class="inp" id="it-deductions" type="number" step="0.01" min="0" placeholder="0.00">' +
      '<p class="hint">Above standard deduction (e.g., mortgage interest, charity).</p>' +
      '</div>' +

      '<div class="field" id="it-credits-wrapper" hidden>' +
      '<label class="lbl" for="it-credits"><span>tax credits</span></label>' +
      '<input class="inp" id="it-credits" type="number" step="0.01" min="0" placeholder="0.00">' +
      '<p class="hint">Direct reduction of tax liability (e.g., child tax credit).</p>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="it-calc">Calculate</button>' +
      '<button class="btn" type="button" id="it-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="it-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> 2024 tax brackets. Simplified calculation — does not include all deductions, ' +
      'credits, AMT, or phase-outs. Consult a tax professional for filing.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" id="it-result" hidden>' +
      '<div class="stat"><span>Gross income</span><b id="it-gross">—</b></div>' +
      '<div class="stat"><span>Taxable income</span><b id="it-taxable">—</b></div>' +
      '<div class="stat"><span>Federal tax</span><b id="it-federal">—</b></div>' +
      '<div class="stat"><span>State/Province tax</span><b id="it-state-tax">—</b></div>' +
      '<div class="stat"><span>Total tax</span><b id="it-total-tax">—</b></div>' +
      '<div class="stat"><span>Take-home pay</span><b id="it-net">—</b></div>' +
      '<div class="stat"><span>Effective rate</span><b id="it-effective">—</b></div>' +
      '<div class="stat"><span>Marginal rate</span><b id="it-marginal">—</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="it-breakdown" hidden>' +
      '<strong>Tax Breakdown</strong>' +
      '<div class="statgrid" id="it-breakdown-grid"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="it-empty">' +
      'Select a country, enter your income, and click Calculate.' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="it-bulk"><span>compare incomes (one per line)</span></label>' +
      '<textarea class="tinp" id="it-bulk" rows="6" placeholder="50000&#10;75000&#10;100000&#10;150000&#10;200000"></textarea>' +
      '<p class="hint">Shows tax and take-home for each income level.</p>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="it-bulk-calc">Calculate all</button>' +
      '<button class="btn" type="button" id="it-bulk-copy">Copy table</button>' +
      '</div>' +

      '<div class="out" id="it-bulk-out" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      country: root.querySelector("#it-country"),
      filingWrapper: root.querySelector("#it-filing-wrapper"),
      filing: root.querySelector("#it-filing"),
      stateWrapper: root.querySelector("#it-state-wrapper"),
      state: root.querySelector("#it-state"),
      income: root.querySelector("#it-income"),
      deductionsWrapper: root.querySelector("#it-deductions-wrapper"),
      deductions: root.querySelector("#it-deductions"),
      creditsWrapper: root.querySelector("#it-credits-wrapper"),
      credits: root.querySelector("#it-credits"),
      calc: root.querySelector("#it-calc"),
      reset: root.querySelector("#it-reset"),
      disclaimer: root.querySelector("#it-disclaimer"),
      result: root.querySelector("#it-result"),
      gross: root.querySelector("#it-gross"),
      taxable: root.querySelector("#it-taxable"),
      federal: root.querySelector("#it-federal"),
      stateTax: root.querySelector("#it-state-tax"),
      totalTax: root.querySelector("#it-total-tax"),
      net: root.querySelector("#it-net"),
      effective: root.querySelector("#it-effective"),
      marginal: root.querySelector("#it-marginal"),
      breakdown: root.querySelector("#it-breakdown"),
      breakdownGrid: root.querySelector("#it-breakdown-grid"),
      empty: root.querySelector("#it-empty"),
      bulk: root.querySelector("#it-bulk"),
      bulkCalc: root.querySelector("#it-bulk-calc"),
      bulkCopy: root.querySelector("#it-bulk-copy"),
      bulkOut: root.querySelector("#it-bulk-out")
    };

    var currentCountry = null;

    function getCurrency(country) {
      return TAX_DATA[country].currency;
    }

    function updateUI() {
      var code = el.country.value;
      if (!code) {
        el.filingWrapper.hidden = true;
        el.stateWrapper.hidden = true;
        el.deductionsWrapper.hidden = true;
        el.creditsWrapper.hidden = true;
        return;
      }

      currentCountry = TAX_DATA[code];

      if (code === "US") {
        el.filingWrapper.hidden = false;
        el.stateWrapper.hidden = false;
        el.deductionsWrapper.hidden = false;
        el.creditsWrapper.hidden = false;
        populateUSStates();
      } else if (code === "CA") {
        el.filingWrapper.hidden = true;
        el.stateWrapper.hidden = false;
        el.deductionsWrapper.hidden = true;
        el.creditsWrapper.hidden = true;
        populateCAProvinces();
      } else {
        el.filingWrapper.hidden = true;
        el.stateWrapper.hidden = true;
        el.deductionsWrapper.hidden = true;
        el.creditsWrapper.hidden = true;
      }
    }

    function populateUSStates() {
      var html = '<option value="">No state tax (FL, TX, WA, etc.)</option>';
      Object.keys(TAX_DATA.US.states).forEach(function (s) {
        var st = TAX_DATA.US.states[s];
        html += '<option value="'+s+'">'+st.name+' ('+s+')</option>';
      });
      el.state.innerHTML = html;
    }

    function populateCAProvinces() {
      var html = '<option value="">Select province…</option>';
      Object.keys(TAX_DATA.CA.provinces).forEach(function (p) {
        var pr = TAX_DATA.CA.provinces[p];
        html += '<option value="'+p+'">'+pr.name+' ('+p+')</option>';
      });
      el.state.innerHTML = html;
    }

    function getMarginalRate(income, brackets, deduction) {
      var taxable = Math.max(0, income - (deduction || 0));
      for (var i = brackets.length - 1; i >= 0; i--) {
        if (taxable > brackets[i].min) return brackets[i].rate;
      }
      return 0;
    }

    function calculate() {
      var income = parseFloat(el.income.value);
      if (isNaN(income) || income < 0) {
        TK.toast("Enter a valid income");
        el.income.focus();
        return;
      }

      var code = el.country.value;
      if (!code) {
        TK.toast("Select a country");
        return;
      }

      var country = TAX_DATA[code];
      var currency = country.currency;
      var filing = el.filing.value;
      var stateCode = el.state.value;
      var deductions = parseFloat(el.deductions.value) || 0;
      var credits = parseFloat(el.credits.value) || 0;

      var federalTax = 0, stateTax = 0, marginalRate = 0;
      var standardDeduction = 0;

      if (code === "US") {
        var fedData = country.federal[filing];
        standardDeduction = country.standardDeduction[filing];
        federalTax = calculateTax(income, fedData, standardDeduction + deductions);
        federalTax = Math.max(0, federalTax - credits);
        marginalRate = getMarginalRate(income, fedData, standardDeduction + deductions);

        if (stateCode && country.states[stateCode]) {
          var st = country.states[stateCode];
          if (st.type === "flat") {
            stateTax = round2((income - standardDeduction) * st.rate / 100);
            marginalRate = Math.max(marginalRate, st.rate);
          } else if (st.brackets) {
            stateTax = calculateTax(income, st.brackets, standardDeduction);
            marginalRate = Math.max(marginalRate, getMarginalRate(income, st.brackets, standardDeduction));
          }
        }
      } else if (code === "UK") {
        federalTax = calculateTax(income, country.brackets, 0);
        var niTax = calculateTax(income, country.ni, 0);
        federalTax += niTax;
        marginalRate = getMarginalRate(income, country.brackets, 0);
        var niMarginal = getMarginalRate(income, country.ni, 0);
        marginalRate = Math.max(marginalRate, niMarginal);
      } else if (code === "CA") {
        federalTax = calculateTax(income, country.federal, 15000); // Basic personal amount
        marginalRate = getMarginalRate(income, country.federal, 15000);

        if (stateCode && country.provinces[stateCode]) {
          var prov = country.provinces[stateCode];
          stateTax = calculateTax(income, prov.brackets, 0);
          marginalRate = Math.max(marginalRate, getMarginalRate(income, prov.brackets, 0));
        }
      } else if (code === "AU") {
        federalTax = calculateTax(income, country.brackets, 18200);
        var medicare = round2(income * country.medicare / 100);
        federalTax += medicare;
        marginalRate = getMarginalRate(income, country.brackets, 18200);
        marginalRate = Math.max(marginalRate, country.medicare);
      }

      var totalTax = round2(federalTax + stateTax);
      var net = round2(income - totalTax);
      var effectiveRate = income > 0 ? round2(totalTax / income * 100) : 0;

      showResult({
        income: income,
        federalTax: federalTax,
        stateTax: stateTax,
        totalTax: totalTax,
        net: net,
        effectiveRate: effectiveRate,
        marginalRate: marginalRate,
        taxable: income - standardDeduction - deductions
      }, currency);
    }

    function showResult(res, currency) {
      el.empty.hidden = true;
      el.result.hidden = false;
      el.gross.textContent = fmt(res.income, currency);
      el.taxable.textContent = fmt(Math.max(0, res.taxable), currency);
      el.federal.textContent = fmt(res.federalTax, currency);
      el.stateTax.textContent = fmt(res.stateTax, currency);
      el.totalTax.textContent = fmt(res.totalTax, currency);
      el.net.textContent = fmt(res.net, currency);
      el.effective.textContent = res.effectiveRate.toFixed(1) + "%";
      el.marginal.textContent = res.marginalRate.toFixed(1) + "%";
      el.disclaimer.hidden = false;

      var html = '';
      html += '<div class="stat"><span>Gross income</span><b>' + fmt(res.income, currency) + '</b></div>';
      html += '<div class="stat"><span>Federal/National tax</span><b>' + fmt(res.federalTax, currency) + '</b></div>';
      if (res.stateTax > 0) {
        html += '<div class="stat"><span>State/Province tax</span><b>' + fmt(res.stateTax, currency) + '</b></div>';
      }
      html += '<div class="stat"><span>Total tax</span><b>' + fmt(res.totalTax, currency) + '</b></div>';
      html += '<div class="stat"><span>Take-home pay</span><b>' + fmt(res.net, currency) + '</b></div>';
      html += '<div class="stat"><span>Monthly take-home</span><b>' + fmt(round2(res.net / 12), currency) + '</b></div>';
      el.breakdownGrid.innerHTML = html;
      el.breakdown.hidden = false;
    }

    function bulkCalculate() {
      var lines = el.bulk.value.trim().split(/\n+/);
      var incomes = lines.map(function (l) { return parseFloat(l.trim()); }).filter(function (n) { return !isNaN(n) && n >= 0; });
      if (!incomes.length) {
        TK.toast("No valid incomes found");
        return;
      }

      var code = el.country.value;
      var country = TAX_DATA[code];
      var currency = country.currency;

      // Temporarily set income and calculate for each
      var originalIncome = el.income.value;
      var results = [];

      incomes.forEach(function (inc) {
        el.income.value = inc;
        calculate();
        // Read results from DOM
        var federal = parseFloat(el.federal.textContent.replace(/[^0-9.]/g, '')) || 0;
        var state = parseFloat(el.stateTax.textContent.replace(/[^0-9.]/g, '')) || 0;
        var total = parseFloat(el.totalTax.textContent.replace(/[^0-9.]/g, '')) || 0;
        var net = parseFloat(el.net.textContent.replace(/[^0-9.]/g, '')) || 0;
        var eff = parseFloat(el.effective.textContent.replace(/[^0-9.]/g, '')) || 0;
        var marg = parseFloat(el.marginal.textContent.replace(/[^0-9.]/g, '')) || 0;

        results.push({
          income: fmt(inc, currency),
          federal: fmt(federal, currency),
          state: fmt(state, currency),
          total: fmt(total, currency),
          net: fmt(net, currency),
          effective: eff.toFixed(1) + "%",
          marginal: marg.toFixed(1) + "%"
        });
      });

      el.income.value = originalIncome;

      var header = "Income\tFederal Tax\tState Tax\tTotal Tax\tTake-Home\tEff. Rate\tMarg. Rate";
      var rows = [header];
      results.forEach(function (r) {
        rows.push(r.income + "\t" + r.federal + "\t" + r.state + "\t" + r.total + "\t" + r.net + "\t" + r.effective + "\t" + r.marginal);
      });

      el.bulkOut.textContent = rows.join("\n");
      el.bulkOut.hidden = false;
      TK.toast("Calculated " + results.length + " income levels");
    }

    function copyBulk() {
      if (el.bulkOut.textContent) TK.copyFrom(el.bulkCopy, el.bulkOut.textContent);
    }

    function reset() {
      el.income.value = "";
      el.deductions.value = "";
      el.credits.value = "";
      el.result.hidden = true;
      el.breakdown.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
      el.bulk.value = "";
      el.bulkOut.hidden = true;
      el.bulkOut.textContent = "";
    }

    el.country.addEventListener("change", updateUI);
    el.calc.addEventListener("click", calculate);
    el.reset.addEventListener("click", reset);
    el.bulkCalc.addEventListener("click", bulkCalculate);
    el.bulkCopy.addEventListener("click", copyBulk);

    el.income.addEventListener("keydown", function (e) {
      if (e.key === "Enter") calculate();
    });

    el.disclaimer.hidden = true;
  }

  TK.mount("income-tax-calculator", render);
})();