/* ==========================================================================
   Devstackio Tools — Stripe Fee Calculator
   Stripe transaction fees for standard, express, and custom pricing,
   with net/gross calculation. Calculate Stripe fees for payments,
   refunds, and international cards.
   ========================================================================== */

(function () {
  "use strict";

  /* Stripe fee structures (2024) */
  var STRIPE_FEES = {
    /* Standard pricing (US) */
    "US-standard": {
      name: "US Standard",
      domestic: { fixed: 0.30, percent: 2.9 },
      international: { fixed: 0.30, percent: 3.9 },
      currencyConversion: 1.0
    },
    "US-express": {
      name: "US Express",
      domestic: { fixed: 0.30, percent: 2.9 },
      international: { fixed: 0.30, percent: 3.9 },
      currencyConversion: 1.0
    },
    /* Custom pricing - user enters their rates */
    "custom": {
      name: "Custom Pricing",
      domestic: { fixed: 0, percent: 0 },
      international: { fixed: 0, percent: 0 },
      currencyConversion: 1.0
    },
    /* UK */
    "UK": {
      name: "United Kingdom",
      domestic: { fixed: 0.20, percent: 1.4 },
      european: { fixed: 0.20, percent: 2.9 },
      international: { fixed: 0.20, percent: 2.9 },
      currencyConversion: 1.0
    },
    /* EU */
    "EU": {
      name: "European Union (Euro)",
      domestic: { fixed: 0.25, percent: 1.4 },
      european: { fixed: 0.25, percent: 2.9 },
      international: { fixed: 0.25, percent: 2.9 },
      currencyConversion: 1.0
    },
    /* Canada */
    "CA": {
      name: "Canada",
      domestic: { fixed: 0.30, percent: 2.9 },
      international: { fixed: 0.30, percent: 3.9 },
      currencyConversion: 1.0
    },
    /* Australia */
    "AU": {
      name: "Australia",
      domestic: { fixed: 0.30, percent: 1.75 },
      international: { fixed: 0.30, percent: 2.9 },
      currencyConversion: 1.0
    }
  };

  var CURRENCIES = [
    "USD", "EUR", "GBP", "CAD", "AUD", "JPY", "CHF", "SEK", "NOK", "DKK",
    "PLN", "CZK", "HUF", "RON", "BGN", "HRK", "SGD", "HKD", "NZD", "MXN",
    "BRL", "INR", "ZAR", "TRY", "ILS", "AED", "SAR", "THB", "MYR", "PHP"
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

  function calculateFee(amount, fee) {
    var feeAmount = round2(amount * fee.percent / 100 + fee.fixed);
    var net = round2(amount - feeAmount);
    return { gross: amount, fee: feeAmount, net: net, rate: fee.percent, fixed: fee.fixed };
  }

  function calculateGross(net, fee) {
    var gross = round2((net + fee.fixed) / (1 - fee.percent / 100));
    var feeAmount = round2(gross - net);
    return { gross: gross, fee: feeAmount, net: net, rate: fee.percent, fixed: fee.fixed };
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--even">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Calculate</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="sf-mode"><span>mode</span></label>' +
      '<select class="sel" id="sf-mode">' +
      '<option value="gross-to-net">Gross → Net (you receive)</option>' +
      '<option value="net-to-gross">Net → Gross (charge customer)</option>' +
      '</select>' +
      '<p class="hint">Gross = amount customer pays. Net = amount you receive.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="sf-amount"><span>amount</span></label>' +
      '<input class="inp" id="sf-amount" type="number" step="0.01" min="0" placeholder="100.00">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="sf-currency"><span>currency</span></label>' +
      '<select class="sel" id="sf-currency">' +
      CURRENCIES.map(function(c) { return '<option value="'+c+'"'+(c==="USD"?" selected":"")+'>'+c+'</option>'; }).join('') +
      '</select>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="sf-pricing"><span>pricing tier</span></label>' +
      '<select class="sel" id="sf-pricing">' +
      Object.keys(STRIPE_FEES).map(function(k) { return '<option value="'+k+'">'+STRIPE_FEES[k].name+'</option>'; }).join('') +
      '</select>' +
      '<p class="hint" id="sf-pricing-hint">Select your Stripe pricing tier.</p>' +
      '</div>' +

      '<div class="field" id="sf-custom-rates" hidden>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="sf-dom-fixed"><span>domestic fixed fee</span></label><input class="inp" id="sf-dom-fixed" type="number" step="0.01" min="0" placeholder="0.30"></div>' +
      '<div class="field"><label class="lbl" for="sf-dom-pct"><span>domestic % fee</span></label><input class="inp" id="sf-dom-pct" type="number" step="0.01" min="0" max="10" placeholder="2.90"></div>' +
      '<div class="field"><label class="lbl" for="sf-intl-fixed"><span>international fixed fee</span></label><input class="inp" id="sf-intl-fixed" type="number" step="0.01" min="0" placeholder="0.30"></div>' +
      '<div class="field"><label class="lbl" for="sf-intl-pct"><span>international % fee</span></label><input class="inp" id="sf-intl-pct" type="number" step="0.01" min="0" max="10" placeholder="3.90"></div>' +
      '</div>' +
      '<p class="hint">Enter your negotiated Stripe custom pricing rates.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="sf-card-type"><span>card type</span></label>' +
      '<select class="sel" id="sf-card-type">' +
      '<option value="domestic">Domestic</option>' +
      '<option value="international">International</option>' +
      '<option value="european">European (UK/EU only)</option>' +
      '</select>' +
      '<p class="hint">International cards incur higher fees. European option for UK/EU accounts.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="sf-currency-conv"> currency conversion</label>' +
      '<p class="hint">Add 1% for currency conversion (if customer pays in different currency).</p>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="sf-calc">Calculate</button>' +
      '<button class="btn" type="button" id="sf-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="sf-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Fees based on Stripe\'s published 2024 pricing. ' +
      'Volume discounts, custom pricing, and Connect fees not included. ' +
      'Always verify with your Stripe dashboard.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" id="sf-result" hidden>' +
      '<div class="stat"><span>Gross amount</span><b id="sf-gross">—</b></div>' +
      '<div class="stat"><span>Stripe fee</span><b id="sf-fee">—</b></div>' +
      '<div class="stat"><span>Net amount</span><b id="sf-net">—</b></div>' +
      '<div class="stat"><span>Effective rate</span><b id="sf-effective">—</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="sf-breakdown" hidden>' +
      '<strong>Fee Breakdown</strong>' +
      '<div class="statgrid" id="sf-breakdown-grid"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="sf-empty">' +
      'Enter an amount and select pricing tier to calculate Stripe fees.' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="sf-bulk"><span>bulk calculate (one amount per line)</span></label>' +
      '<textarea class="tinp" id="sf-bulk" rows="6" placeholder="100&#10;250.50&#10;1000"></textarea>' +
      '<p class="hint">Uses the currently selected pricing tier and card type.</p>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="sf-bulk-calc">Calculate all</button>' +
      '<button class="btn" type="button" id="sf-bulk-copy">Copy results</button>' +
      '</div>' +

      '<div class="out" id="sf-bulk-out" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      mode: root.querySelector("#sf-mode"),
      amount: root.querySelector("#sf-amount"),
      currency: root.querySelector("#sf-currency"),
      pricing: root.querySelector("#sf-pricing"),
      customRates: root.querySelector("#sf-custom-rates"),
      domFixed: root.querySelector("#sf-dom-fixed"),
      domPct: root.querySelector("#sf-dom-pct"),
      intlFixed: root.querySelector("#sf-intl-fixed"),
      intlPct: root.querySelector("#sf-intl-pct"),
      cardType: root.querySelector("#sf-card-type"),
      currencyConv: root.querySelector("#sf-currency-conv"),
      calc: root.querySelector("#sf-calc"),
      reset: root.querySelector("#sf-reset"),
      disclaimer: root.querySelector("#sf-disclaimer"),
      result: root.querySelector("#sf-result"),
      gross: root.querySelector("#sf-gross"),
      fee: root.querySelector("#sf-fee"),
      net: root.querySelector("#sf-net"),
      effective: root.querySelector("#sf-effective"),
      breakdown: root.querySelector("#sf-breakdown"),
      breakdownGrid: root.querySelector("#sf-breakdown-grid"),
      empty: root.querySelector("#sf-empty"),
      bulk: root.querySelector("#sf-bulk"),
      bulkCalc: root.querySelector("#sf-bulk-calc"),
      bulkCopy: root.querySelector("#sf-bulk-copy"),
      bulkOut: root.querySelector("#sf-bulk-out"),
      pricingHint: root.querySelector("#sf-pricing-hint")
    };

    function getFees() {
      var tier = el.pricing.value;
      var fees = STRIPE_FEES[tier];

      if (tier === "custom") {
        fees = {
          name: "Custom",
          domestic: {
            fixed: parseFloat(el.domFixed.value) || 0,
            percent: parseFloat(el.domPct.value) || 0
          },
          international: {
            fixed: parseFloat(el.intlFixed.value) || 0,
            percent: parseFloat(el.intlPct.value) || 0
          },
          currencyConversion: 1.0
        };
      }

      var cardType = el.cardType.value;
      var fee;
      if (cardType === "domestic") fee = fees.domestic;
      else if (cardType === "european" && fees.european) fee = fees.european;
      else fee = fees.international;

      var conv = el.currencyConv.checked ? (fees.currencyConversion || 1.0) : 0;
      return { fee: fee, conv: conv };
    }

    function showResult(res, fee, conv) {
      el.empty.hidden = true;
      el.result.hidden = false;
      el.gross.textContent = fmt(res.gross, el.currency.value);
      el.fee.textContent = fmt(res.fee, el.currency.value);
      el.net.textContent = fmt(res.net, el.currency.value);
      el.effective.textContent = ((res.fee / res.gross) * 100).toFixed(2) + "%";
      el.disclaimer.hidden = false;

      var html = '';
      html += '<div class="stat"><span>Gross</span><b>' + fmt(res.gross, el.currency.value) + '</b></div>';
      html += '<div class="stat"><span>Stripe fee (' + fee.percent + '% + ' + fmt(fee.fixed, el.currency.value) + ')</span><b>' + fmt(res.fee, el.currency.value) + '</b></div>';
      if (conv > 0) {
        var convAmt = round2(res.gross * conv / 100);
        html += '<div class="stat"><span>Currency conversion (' + conv + '%)</span><b>' + fmt(convAmt, el.currency.value) + '</b></div>';
        html += '<div class="stat"><span>Total fees</span><b>' + fmt(res.fee + convAmt, el.currency.value) + '</b></div>';
      }
      html += '<div class="stat"><span>Net</span><b>' + fmt(res.net, el.currency.value) + '</b></div>';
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

      var fees = getFees();
      var fee = fees.fee;
      var conv = fees.conv;

      var res;
      if (el.mode.value === "gross-to-net") {
        res = calculateFee(amount, fee);
        if (conv > 0) {
          var convAmt = round2(amount * conv / 100);
          res.fee = round2(res.fee + convAmt);
          res.net = round2(res.net - convAmt);
        }
      } else {
        res = calculateGross(amount, fee);
        if (conv > 0) {
          // For net-to-gross with conversion, it's complex - approximate
          var baseGross = res.gross;
          var convAmt = round2(baseGross * conv / 100);
          res.gross = round2(baseGross + convAmt);
          res.fee = round2(res.gross - amount);
        }
      }
      showResult(res, fee, conv);
    }

    function bulkCalculate() {
      var lines = el.bulk.value.trim().split(/\n+/);
      var fees = getFees();
      var fee = fees.fee;
      var conv = fees.conv;

      var results = [];
      lines.forEach(function (line, i) {
        var amount = parseFloat(line.trim());
        if (isNaN(amount)) return;

        var res = (el.mode.value === "gross-to-net")
          ? calculateFee(amount, fee)
          : calculateGross(amount, fee);

        if (conv > 0) {
          var convAmt = round2(res.gross * conv / 100);
          if (el.mode.value === "gross-to-net") {
            res.fee = round2(res.fee + convAmt);
            res.net = round2(res.net - convAmt);
          } else {
            res.gross = round2(res.gross + convAmt);
            res.fee = round2(res.gross - amount);
          }
        }

        results.push({
          line: i + 1,
          input: fmt(amount, el.currency.value),
          gross: fmt(res.gross, el.currency.value),
          fee: fmt(res.fee, el.currency.value),
          net: fmt(res.net, el.currency.value)
        });
      });

      if (!results.length) {
        TK.toast("No valid amounts found");
        return;
      }

      var out = results.map(function (r) {
        return r.line + "\t" + r.input + "\t" + r.gross + "\t" + r.fee + "\t" + r.net;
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
      el.mode.value = "gross-to-net";
      el.currency.value = "USD";
      el.pricing.value = "US-standard";
      el.customRates.hidden = true;
      el.domFixed.value = "";
      el.domPct.value = "";
      el.intlFixed.value = "";
      el.intlPct.value = "";
      el.cardType.value = "domestic";
      el.currencyConv.checked = false;
      el.result.hidden = true;
      el.breakdown.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
      el.bulk.value = "";
      el.bulkOut.hidden = true;
      el.bulkOut.textContent = "";
    }

    el.pricing.addEventListener("change", function () {
      el.customRates.hidden = (el.pricing.value !== "custom");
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

  TK.mount("stripe-fee-calculator", render);
})();