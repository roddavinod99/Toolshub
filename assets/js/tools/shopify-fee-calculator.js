/* ==========================================================================
   DevstackIO Tools — Shopify Fee Calculator
   Shopify plan fees, transaction fees, and credit card rates for all plan tiers.
   Calculate Shopify fees including subscription, transaction, and card rates.
   ========================================================================== */

(function () {
  "use strict";

  /* Shopify plans (2024 USD pricing) */
  var SHOPIFY_PLANS = {
    "starter": {
      name: "Starter",
      monthly: 5,
      onlineRate: 2.9,
      onlineFixed: 0.30,
      inPersonRate: 2.7,
      inPersonFixed: 0,
      transactionFee: 2.0,
      staffAccounts: 1
    },
    "basic": {
      name: "Basic",
      monthly: 39,
      onlineRate: 2.9,
      onlineFixed: 0.30,
      inPersonRate: 2.7,
      inPersonFixed: 0,
      transactionFee: 2.0,
      staffAccounts: 2
    },
    "shopify": {
      name: "Shopify",
      monthly: 105,
      onlineRate: 2.6,
      onlineFixed: 0.30,
      inPersonRate: 2.5,
      inPersonFixed: 0,
      transactionFee: 1.0,
      staffAccounts: 5
    },
    "advanced": {
      name: "Advanced",
      monthly: 399,
      onlineRate: 2.4,
      onlineFixed: 0.30,
      inPersonRate: 2.4,
      inPersonFixed: 0,
      transactionFee: 0.5,
      staffAccounts: 15
    },
    "plus": {
      name: "Plus (Enterprise)",
      monthly: 2300,
      onlineRate: 2.15,
      onlineFixed: 0.30,
      inPersonRate: 2.15,
      inPersonFixed: 0,
      transactionFee: 0.15,
      staffAccounts: "unlimited"
    }
  };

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

  function calculateMonthly(sales, plan, channel, useShopifyPayments) {
    var p = SHOPIFY_PLANS[plan];
    var monthly = p.monthly;

    /* Transaction fees (only if not using Shopify Payments) */
    var transactionFee = 0;
    if (!useShopifyPayments) {
      transactionFee = round2(sales * p.transactionFee / 100);
    }

    /* Credit card fees */
    var ccRate, ccFixed;
    if (channel === "online") {
      ccRate = p.onlineRate;
      ccFixed = p.onlineFixed;
    } else {
      ccRate = p.inPersonRate;
      ccFixed = p.inPersonFixed;
    }
    var ccFee = round2(sales * ccRate / 100 + ccFixed);

    return {
      plan: p.name,
      monthly: monthly,
      transactionFee: transactionFee,
      ccFee: ccFee,
      total: round2(monthly + transactionFee + ccFee),
      effectiveRate: sales > 0 ? ((transactionFee + ccFee) / sales * 100).toFixed(2) : "0.00"
    };
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--even">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Calculate</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="sf-plan"><span>plan</span></label>' +
      '<select class="sel" id="sf-plan">' +
      Object.keys(SHOPIFY_PLANS).map(function(k) {
        var p = SHOPIFY_PLANS[k];
        return '<option value="'+k+'">'+p.name+' — $'+p.monthly+'/mo</option>';
      }).join('') +
      '</select>' +
      '<p class="hint">Select your Shopify subscription plan.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="sf-sales"><span>monthly sales volume</span></label>' +
      '<input class="inp" id="sf-sales" type="number" step="0.01" min="0" placeholder="10000.00">' +
      '<p class="hint">Expected or actual monthly gross sales.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="sf-channel"><span>sales channel</span></label>' +
      '<select class="sel" id="sf-channel">' +
      '<option value="online">Online store</option>' +
      '<option value="in-person">In-person (POS)</option>' +
      '<option value="mixed">Mixed (50/50)</option>' +
      '</select>' +
      '<p class="hint">Affects credit card rates.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="sf-shopify-payments" checked> using Shopify Payments</label>' +
      '<p class="hint">Uncheck if using a third-party gateway (adds transaction fees).</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="sf-currency"><span>currency</span></label>' +
      '<select class="sel" id="sf-currency">' +
      CURRENCIES.map(function(c) { return '<option value="'+c+'"'+(c==="USD"?" selected":"")+'>'+c+'</option>'; }).join('') +
      '</select>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="sf-calc">Calculate</button>' +
      '<button class="btn" type="button" id="sf-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="sf-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Based on Shopify\'s 2024 US pricing. ' +
      'International pricing, Shopify Plus custom rates, and app fees not included. ' +
      'Always verify with your Shopify admin.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" id="sf-result" hidden>' +
      '<div class="stat"><span>Plan</span><b id="sf-plan-name">—</b></div>' +
      '<div class="stat"><span>Monthly subscription</span><b id="sf-monthly">—</b></div>' +
      '<div class="stat"><span>Transaction fees</span><b id="sf-trans-fee">—</b></div>' +
      '<div class="stat"><span>Credit card fees</span><b id="sf-cc-fee">—</b></div>' +
      '<div class="stat"><span>Total monthly cost</span><b id="sf-total">—</b></div>' +
      '<div class="stat"><span>Effective rate</span><b id="sf-effective">—</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="sf-breakdown" hidden>' +
      '<strong>Cost Breakdown</strong>' +
      '<div class="statgrid" id="sf-breakdown-grid"></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="sf-comparison" hidden>' +
      '<strong>Plan Comparison (at this sales volume)</strong>' +
      '<div class="statgrid" id="sf-comparison-grid"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="sf-empty">' +
      'Enter monthly sales and select a plan to calculate Shopify fees.' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="sf-bulk"><span>compare plans at volumes (one per line)</span></label>' +
      '<textarea class="tinp" id="sf-bulk" rows="6" placeholder="1000&#10;5000&#10;10000&#10;50000&#10;100000"></textarea>' +
      '<p class="hint">Shows total monthly cost for each plan at each volume.</p>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="sf-bulk-calc">Compare all</button>' +
      '<button class="btn" type="button" id="sf-bulk-copy">Copy table</button>' +
      '</div>' +

      '<div class="out" id="sf-bulk-out" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      plan: root.querySelector("#sf-plan"),
      sales: root.querySelector("#sf-sales"),
      channel: root.querySelector("#sf-channel"),
      shopifyPayments: root.querySelector("#sf-shopify-payments"),
      currency: root.querySelector("#sf-currency"),
      calc: root.querySelector("#sf-calc"),
      reset: root.querySelector("#sf-reset"),
      disclaimer: root.querySelector("#sf-disclaimer"),
      result: root.querySelector("#sf-result"),
      planName: root.querySelector("#sf-plan-name"),
      monthly: root.querySelector("#sf-monthly"),
      transFee: root.querySelector("#sf-trans-fee"),
      ccFee: root.querySelector("#sf-cc-fee"),
      total: root.querySelector("#sf-total"),
      effective: root.querySelector("#sf-effective"),
      breakdown: root.querySelector("#sf-breakdown"),
      breakdownGrid: root.querySelector("#sf-breakdown-grid"),
      comparison: root.querySelector("#sf-comparison"),
      comparisonGrid: root.querySelector("#sf-comparison-grid"),
      empty: root.querySelector("#sf-empty"),
      bulk: root.querySelector("#sf-bulk"),
      bulkCalc: root.querySelector("#sf-bulk-calc"),
      bulkCopy: root.querySelector("#sf-bulk-copy"),
      bulkOut: root.querySelector("#sf-bulk-out")
    };

    function showResult(res) {
      el.empty.hidden = true;
      el.result.hidden = false;
      el.planName.textContent = res.plan;
      el.monthly.textContent = fmt(res.monthly, el.currency.value);
      el.transFee.textContent = fmt(res.transactionFee, el.currency.value);
      el.ccFee.textContent = fmt(res.ccFee, el.currency.value);
      el.total.textContent = fmt(res.total, el.currency.value);
      el.effective.textContent = res.effectiveRate + "%";
      el.disclaimer.hidden = false;

      var html = '';
      html += '<div class="stat"><span>Monthly subscription</span><b>' + fmt(res.monthly, el.currency.value) + '</b></div>';
      html += '<div class="stat"><span>Transaction fees</span><b>' + fmt(res.transactionFee, el.currency.value) + '</b></div>';
      html += '<div class="stat"><span>Credit card fees</span><b>' + fmt(res.ccFee, el.currency.value) + '</b></div>';
      html += '<div class="stat"><span>Total</span><b>' + fmt(res.total, el.currency.value) + '</b></div>';
      el.breakdownGrid.innerHTML = html;
      el.breakdown.hidden = false;

      /* Comparison table */
      var compHtml = '<div class="stat"><span>Plan</span><b>Total/mo</b><div class="stat"><span>Eff. rate</span></div>';
      Object.keys(SHOPIFY_PLANS).forEach(function (k) {
        var r = calculateMonthly(parseFloat(el.sales.value), k, el.channel.value, el.shopifyPayments.checked);
        var isCurrent = k === el.plan.value;
        html += '<div class="stat'+(isCurrent?" stat--sig":"")+'"><span>'+SHOPIFY_PLANS[k].name+'</span><b>'+fmt(r.total, el.currency.value)+'</b></div>';
        html += '<div class="stat'+(isCurrent?" stat--sig":"")+'"><span></span><b>'+r.effectiveRate+'%</b></div>';
      });
      el.comparisonGrid.innerHTML = html;
      el.comparison.hidden = false;
    }

    function calculate() {
      var sales = parseFloat(el.sales.value);
      if (isNaN(sales) || sales < 0) {
        TK.toast("Enter a valid sales volume");
        el.sales.focus();
        return;
      }

      var res = calculateMonthly(sales, el.plan.value, el.channel.value, el.shopifyPayments.checked);
      showResult(res);
    }

    function bulkCalculate() {
      var lines = el.bulk.value.trim().split(/\n+/);
      var volumes = lines.map(function (l) { return parseFloat(l.trim()); }).filter(function (n) { return !isNaN(n) && n >= 0; });
      if (!volumes.length) {
        TK.toast("No valid volumes found");
        return;
      }

      var header = "Volume\t" + Object.keys(SHOPIFY_PLANS).map(function(k) { return SHOPIFY_PLANS[k].name + " ($" + SHOPIFY_PLANS[k].monthly + "/mo)"; }).join("\t");
      var rows = [header];

      volumes.forEach(function (vol) {
        var row = [fmt(vol, el.currency.value)];
        Object.keys(SHOPIFY_PLANS).forEach(function (k) {
          var r = calculateMonthly(vol, k, el.channel.value, el.shopifyPayments.checked);
          row.push(fmt(r.total, el.currency.value));
        });
        rows.push(row.join("\t"));
      });

      el.bulkOut.textContent = rows.join("\n");
      el.bulkOut.hidden = false;
      TK.toast("Compared " + volumes.length + " volumes across " + Object.keys(SHOPIFY_PLANS).length + " plans");
    }

    function copyBulk() {
      if (el.bulkOut.textContent) TK.copyFrom(el.bulkCopy, el.bulkOut.textContent);
    }

    function reset() {
      el.sales.value = "";
      el.plan.value = "basic";
      el.channel.value = "online";
      el.shopifyPayments.checked = true;
      el.currency.value = "USD";
      el.result.hidden = true;
      el.breakdown.hidden = true;
      el.comparison.hidden = true;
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

    el.sales.addEventListener("keydown", function (e) {
      if (e.key === "Enter") calculate();
    });

    el.disclaimer.hidden = true;
  }

  TK.mount("shopify-fee-calculator", render);
})();