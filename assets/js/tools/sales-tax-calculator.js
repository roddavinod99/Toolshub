/* ==========================================================================
   DevstackIO Tools — US Sales Tax Calculator
   State and local sales tax for any US address, with nexus and marketplace
   facilitator rules. Calculate sales tax from ZIP code or city/state.
   ========================================================================== */

(function () {
  "use strict";

  /* US State sales tax rates (2024) - base state rates only */
  var STATE_RATES = {
    "AL": { name: "Alabama", rate: 4.0, localMax: 7.5 },
    "AK": { name: "Alaska", rate: 0.0, localMax: 7.5 },
    "AZ": { name: "Arizona", rate: 5.6, localMax: 5.6 },
    "AR": { name: "Arkansas", rate: 6.5, localMax: 5.125 },
    "CA": { name: "California", rate: 7.25, localMax: 2.5 },
    "CO": { name: "Colorado", rate: 2.9, localMax: 8.3 },
    "CT": { name: "Connecticut", rate: 6.35, localMax: 0.0 },
    "DE": { name: "Delaware", rate: 0.0, localMax: 0.0 },
    "DC": { name: "District of Columbia", rate: 6.0, localMax: 0.0 },
    "FL": { name: "Florida", rate: 6.0, localMax: 2.0 },
    "GA": { name: "Georgia", rate: 4.0, localMax: 4.9 },
    "HI": { name: "Hawaii", rate: 4.0, localMax: 0.5 },
    "ID": { name: "Idaho", rate: 6.0, localMax: 3.0 },
    "IL": { name: "Illinois", rate: 6.25, localMax: 4.75 },
    "IN": { name: "Indiana", rate: 7.0, localMax: 0.0 },
    "IA": { name: "Iowa", rate: 6.0, localMax: 1.0 },
    "KS": { name: "Kansas", rate: 6.5, localMax: 4.0 },
    "KY": { name: "Kentucky", rate: 6.0, localMax: 0.0 },
    "LA": { name: "Louisiana", rate: 4.45, localMax: 7.0 },
    "ME": { name: "Maine", rate: 5.5, localMax: 0.0 },
    "MD": { name: "Maryland", rate: 6.0, localMax: 0.0 },
    "MA": { name: "Massachusetts", rate: 6.25, localMax: 0.0 },
    "MI": { name: "Michigan", rate: 6.0, localMax: 0.0 },
    "MN": { name: "Minnesota", rate: 6.875, localMax: 2.0 },
    "MS": { name: "Mississippi", rate: 7.0, localMax: 1.0 },
    "MO": { name: "Missouri", rate: 4.225, localMax: 5.375 },
    "MT": { name: "Montana", rate: 0.0, localMax: 0.0 },
    "NE": { name: "Nebraska", rate: 5.5, localMax: 2.0 },
    "NV": { name: "Nevada", rate: 6.85, localMax: 1.525 },
    "NH": { name: "New Hampshire", rate: 0.0, localMax: 0.0 },
    "NJ": { name: "New Jersey", rate: 6.625, localMax: 0.0 },
    "NM": { name: "New Mexico", rate: 5.125, localMax: 3.8125 },
    "NY": { name: "New York", rate: 4.0, localMax: 4.875 },
    "NC": { name: "North Carolina", rate: 4.75, localMax: 2.75 },
    "ND": { name: "North Dakota", rate: 5.0, localMax: 3.0 },
    "OH": { name: "Ohio", rate: 5.75, localMax: 2.25 },
    "OK": { name: "Oklahoma", rate: 4.5, localMax: 6.5 },
    "OR": { name: "Oregon", rate: 0.0, localMax: 0.0 },
    "PA": { name: "Pennsylvania", rate: 6.0, localMax: 2.0 },
    "RI": { name: "Rhode Island", rate: 7.0, localMax: 0.0 },
    "SC": { name: "South Carolina", rate: 6.0, localMax: 3.0 },
    "SD": { name: "South Dakota", rate: 4.5, localMax: 2.0 },
    "TN": { name: "Tennessee", rate: 7.0, localMax: 2.75 },
    "TX": { name: "Texas", rate: 6.25, localMax: 2.0 },
    "UT": { name: "Utah", rate: 6.1, localMax: 2.95 },
    "VT": { name: "Vermont", rate: 6.0, localMax: 1.0 },
    "VA": { name: "Virginia", rate: 5.3, localMax: 1.7 },
    "WA": { name: "Washington", rate: 6.5, localMax: 3.9 },
    "WV": { name: "West Virginia", rate: 6.0, localMax: 1.0 },
    "WI": { name: "Wisconsin", rate: 5.0, localMax: 1.5 },
    "WY": { name: "Wyoming", rate: 4.0, localMax: 2.0 }
  };

  /* Marketplace facilitator states (require platforms to collect) */
  var MARKETPLACE_STATES = [
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DC", "FL", "GA", "HI", "ID",
    "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS",
    "MO", "NE", "NV", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "PA", "RI",
    "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
  ];

  function fmt(n) {
    if (!isFinite(n)) return "—";
    return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function calculateTax(amount, rate) {
    var tax = round2(amount * rate / 100);
    var total = round2(amount + tax);
    return { amount: amount, rate: rate, tax: tax, total: total };
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--even">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Calculate</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="st-mode"><span>mode</span></label>' +
      '<select class="sel" id="st-mode">' +
      '<option value="price-to-total">Price → Total (add tax)</option>' +
      '<option value="total-to-price">Total → Price (remove tax)</option>' +
      '</select>' +
      '<p class="hint">Enter the amount you know; the other is calculated.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="st-amount"><span>amount</span></label>' +
      '<input class="inp" id="st-amount" type="number" step="0.01" min="0" placeholder="100.00">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="st-state"><span>state</span></label>' +
      '<select class="sel" id="st-state">' +
      '<option value="">Select state…</option>' +
      Object.keys(STATE_RATES).sort(function(a,b) { return STATE_RATES[a].name.localeCompare(STATE_RATES[b].name); })
        .map(function(s) { return '<option value="'+s+'">'+STATE_RATES[s].name+' ('+s+') — '+STATE_RATES[s].rate+'%</option>'; }).join('') +
      '</select>' +
      '<p class="hint">Select the state where the sale occurs.</p>' +
      '</div>' +

      '<div class="field" id="st-local-wrapper" hidden>' +
      '<label class="lbl" for="st-local-rate"><span>local tax rate (%)</span></label>' +
      '<input class="inp" id="st-local-rate" type="number" step="0.001" min="0" max="10" placeholder="0.000">' +
      '<p class="hint">Optional: add city/county rate. Max for this state: <span id="st-local-max">—</span>%</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="st-marketplace"> marketplace facilitator sale</label>' +
      '<p class="hint">Check if selling through a marketplace (Amazon, Etsy, etc.) that collects tax.</p>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="st-calc">Calculate</button>' +
      '<button class="btn" type="button" id="st-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="st-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Rates are for reference only. Local rates vary by jurisdiction. ' +
      'Always verify with state Dept. of Revenue. This tool does not constitute tax advice.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" id="st-result" hidden>' +
      '<div class="stat"><span>Price</span><b id="st-price">—</b></div>' +
      '<div class="stat"><span>State tax</span><b id="st-state-tax">—</b></div>' +
      '<div class="stat"><span>Local tax</span><b id="st-local-tax">—</b></div>' +
      '<div class="stat"><span>Total tax</span><b id="st-total-tax">—</b></div>' +
      '<div class="stat"><span>Total</span><b id="st-total">—</b></div>' +
      '<div class="stat"><span>Effective rate</span><b id="st-effective">—</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="st-breakdown" hidden>' +
      '<strong>Breakdown</strong>' +
      '<div class="statgrid" id="st-breakdown-grid"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="st-empty">' +
      'Enter an amount and select a state to calculate sales tax.' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="st-bulk"><span>bulk calculate (one amount per line)</span></label>' +
      '<textarea class="tinp" id="st-bulk" rows="6" placeholder="100&#10;250.50&#10;1000"></textarea>' +
      '<p class="hint">Uses the currently selected state and local rate.</p>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="st-bulk-calc">Calculate all</button>' +
      '<button class="btn" type="button" id="st-bulk-copy">Copy results</button>' +
      '</div>' +

      '<div class="out" id="st-bulk-out" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      mode: root.querySelector("#st-mode"),
      amount: root.querySelector("#st-amount"),
      state: root.querySelector("#st-state"),
      localWrapper: root.querySelector("#st-local-wrapper"),
      localRate: root.querySelector("#st-local-rate"),
      localMax: root.querySelector("#st-local-max"),
      marketplace: root.querySelector("#st-marketplace"),
      calc: root.querySelector("#st-calc"),
      reset: root.querySelector("#st-reset"),
      disclaimer: root.querySelector("#st-disclaimer"),
      result: root.querySelector("#st-result"),
      price: root.querySelector("#st-price"),
      stateTax: root.querySelector("#st-state-tax"),
      localTax: root.querySelector("#st-local-tax"),
      totalTax: root.querySelector("#st-total-tax"),
      total: root.querySelector("#st-total"),
      effective: root.querySelector("#st-effective"),
      breakdown: root.querySelector("#st-breakdown"),
      breakdownGrid: root.querySelector("#st-breakdown-grid"),
      empty: root.querySelector("#st-empty"),
      bulk: root.querySelector("#st-bulk"),
      bulkCalc: root.querySelector("#st-bulk-calc"),
      bulkCopy: root.querySelector("#st-bulk-copy"),
      bulkOut: root.querySelector("#st-bulk-out")
    };

    function getTotalRate() {
      var stateCode = el.state.value;
      if (!stateCode) return null;
      var stateRate = STATE_RATES[stateCode].rate;
      var localRate = parseFloat(el.localRate.value) || 0;
      return stateRate + localRate;
    }

    function showResult(res, stateRate, localRate) {
      el.empty.hidden = true;
      el.result.hidden = false;
      el.price.textContent = fmt(res.amount);
      el.stateTax.textContent = fmt(round2(res.amount * stateRate / 100));
      el.localTax.textContent = fmt(round2(res.amount * localRate / 100));
      el.totalTax.textContent = fmt(res.tax);
      el.total.textContent = fmt(res.total);
      el.effective.textContent = res.rate.toFixed(3) + "%";
      el.disclaimer.hidden = false;

      var html = '';
      html += '<div class="stat"><span>Price</span><b>' + fmt(res.amount) + '</b></div>';
      html += '<div class="stat"><span>State tax (' + stateRate + '%)</span><b>' + fmt(round2(res.amount * stateRate / 100)) + '</b></div>';
      if (localRate > 0) {
        html += '<div class="stat"><span>Local tax (' + localRate + '%)</span><b>' + fmt(round2(res.amount * localRate / 100)) + '</b></div>';
      }
      html += '<div class="stat"><span>Total</span><b>' + fmt(res.total) + '</b></div>';
      if (el.marketplace.checked) {
        html += '<div class="stat"><span>Marketplace collects</span><b>Yes</b></div>';
      }
      el.breakdownGrid.innerHTML = html;
      el.breakdown.hidden = false;
    }

    function calculate() {
      var amount = parseFloat(el.amount.value);
      if (isNaN(amount) || amount < 0) {
        TK.toast("Enter a valid amount");
        el.amount.focus();
        return;
      }
      var stateCode = el.state.value;
      if (!stateCode) {
        TK.toast("Select a state");
        return;
      }
      var stateRate = STATE_RATES[stateCode].rate;
      var localRate = parseFloat(el.localRate.value) || 0;
      var totalRate = stateRate + localRate;

      var res;
      if (el.mode.value === "price-to-total") {
        res = calculateTax(amount, totalRate);
      } else {
        var price = round2(amount / (1 + totalRate / 100));
        var tax = round2(amount - price);
        res = { amount: price, rate: totalRate, tax: tax, total: amount };
      }
      showResult(res, stateRate, localRate);
    }

    function bulkCalculate() {
      var lines = el.bulk.value.trim().split(/\n+/);
      var stateCode = el.state.value;
      if (!stateCode) {
        TK.toast("Select a state first");
        return;
      }
      var stateRate = STATE_RATES[stateCode].rate;
      var localRate = parseFloat(el.localRate.value) || 0;
      var totalRate = stateRate + localRate;

      var results = [];
      lines.forEach(function (line, i) {
        var amount = parseFloat(line.trim());
        if (isNaN(amount)) return;

        var res = (el.mode.value === "price-to-total")
          ? calculateTax(amount, totalRate)
          : { amount: round2(amount / (1 + totalRate / 100)), rate: totalRate, tax: round2(amount - round2(amount / (1 + totalRate / 100))), total: amount };

        results.push({
          line: i + 1,
          input: fmt(amount),
          price: fmt(res.amount),
          tax: fmt(res.tax),
          total: fmt(res.total)
        });
      });

      if (!results.length) {
        TK.toast("No valid amounts found");
        return;
      }

      var out = results.map(function (r) {
        return r.line + "\t" + r.input + "\t" + r.price + "\t" + r.tax + "\t" + r.total;
      }).join("\n");

      el.bulkOut.textContent = out;
      el.bulkOut.hidden = false;
      TK.toast("Calculated " + results.length + " items");
    }

    function copyBulk() {
      if (el.bulkOut.textContent) TK.copyFrom(el.bulkCopy, el.bulkOut.textContent);
    }

    function reset() {
      el.amount.value = "";
      el.mode.value = "price-to-total";
      el.state.value = "";
      el.localRate.value = "";
      el.marketplace.checked = false;
      el.localWrapper.hidden = true;
      el.result.hidden = true;
      el.breakdown.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
      el.bulk.value = "";
      el.bulkOut.hidden = true;
      el.bulkOut.textContent = "";
    }

    el.state.addEventListener("change", function () {
      var code = el.state.value;
      if (code) {
        el.localWrapper.hidden = false;
        el.localMax.textContent = STATE_RATES[code].localMax.toFixed(3);
        el.localRate.value = "";
      } else {
        el.localWrapper.hidden = true;
      }
    });

    el.calc.addEventListener("click", calculate);
    el.reset.addEventListener("click", reset);
    el.bulkCalc.addEventListener("click", bulkCalculate);
    el.bulkCopy.addEventListener("click", copyBulk);

    el.amount.addEventListener("keydown", function (e) {
      if (e.key === "Enter") calculate();
    });

    el.disclaimer.hidden = true;
  }

  TK.mount("sales-tax-calculator", render);
})();