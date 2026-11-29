/* ==========================================================================
   Devstackio Tools — VAT Calculator
   VAT inclusive and exclusive prices for EU, UK, AU, NZ, CA, IN, ZA
   with current rates. Calculate VAT from net or gross amounts.
   ========================================================================== */

(function () {
  "use strict";

  /* VAT rates by country (as of 2024) */
  var VAT_RATES = {
    /* EU member states */
    "AT": { name: "Austria", standard: 20, reduced: [13, 10] },
    "BE": { name: "Belgium", standard: 21, reduced: [12, 6] },
    "BG": { name: "Bulgaria", standard: 20, reduced: [9] },
    "HR": { name: "Croatia", standard: 25, reduced: [13, 5] },
    "CY": { name: "Cyprus", standard: 19, reduced: [9, 5] },
    "CZ": { name: "Czech Republic", standard: 21, reduced: [15, 10] },
    "DK": { name: "Denmark", standard: 25, reduced: [] },
    "EE": { name: "Estonia", standard: 22, reduced: [9] },
    "FI": { name: "Finland", standard: 25.5, reduced: [14, 10] },
    "FR": { name: "France", standard: 20, reduced: [10, 5.5, 2.1] },
    "DE": { name: "Germany", standard: 19, reduced: [7] },
    "GR": { name: "Greece", standard: 24, reduced: [13, 6] },
    "HU": { name: "Hungary", standard: 27, reduced: [18, 5] },
    "IE": { name: "Ireland", standard: 23, reduced: [13.5, 9, 4.8] },
    "IT": { name: "Italy", standard: 22, reduced: [10, 5, 4] },
    "LV": { name: "Latvia", standard: 21, reduced: [12, 5] },
    "LT": { name: "Lithuania", standard: 21, reduced: [9, 5] },
    "LU": { name: "Luxembourg", standard: 17, reduced: [14, 8, 3] },
    "MT": { name: "Malta", standard: 18, reduced: [7, 5] },
    "NL": { name: "Netherlands", standard: 21, reduced: [9] },
    "PL": { name: "Poland", standard: 23, reduced: [8, 5] },
    "PT": { name: "Portugal", standard: 23, reduced: [13, 6] },
    "RO": { name: "Romania", standard: 19, reduced: [9, 5] },
    "SK": { name: "Slovakia", standard: 20, reduced: [10] },
    "SI": { name: "Slovenia", standard: 22, reduced: [9.5, 5] },
    "ES": { name: "Spain", standard: 21, reduced: [10, 4] },
    "SE": { name: "Sweden", standard: 25, reduced: [12, 6] },
    /* Non-EU */
    "GB": { name: "United Kingdom", standard: 20, reduced: [5, 0] },
    "AU": { name: "Australia (GST)", standard: 10, reduced: [] },
    "NZ": { name: "New Zealand (GST)", standard: 15, reduced: [] },
    "CA": { name: "Canada (GST/HST)", standard: 5, reduced: [] },
    "IN": { name: "India (GST)", standard: 18, reduced: [28, 12, 5, 0.25] },
    "ZA": { name: "South Africa (VAT)", standard: 15, reduced: [] }
  };

  /* Province/state rates for countries with sub-national rates */
  var CANADA_RATES = {
    "AB": { name: "Alberta", gst: 5, pst: 0, hst: 0 },
    "BC": { name: "British Columbia", gst: 5, pst: 7, hst: 0 },
    "MB": { name: "Manitoba", gst: 5, pst: 7, hst: 0 },
    "NB": { name: "New Brunswick", gst: 0, pst: 0, hst: 15 },
    "NL": { name: "Newfoundland and Labrador", gst: 0, pst: 0, hst: 15 },
    "NS": { name: "Nova Scotia", gst: 0, pst: 0, hst: 15 },
    "NT": { name: "Northwest Territories", gst: 5, pst: 0, hst: 0 },
    "NU": { name: "Nunavut", gst: 5, pst: 0, hst: 0 },
    "ON": { name: "Ontario", gst: 0, pst: 0, hst: 13 },
    "PE": { name: "Prince Edward Island", gst: 0, pst: 0, hst: 15 },
    "QC": { name: "Quebec", gst: 5, pst: 9.975, hst: 0 },
    "SK": { name: "Saskatchewan", gst: 5, pst: 6, hst: 0 },
    "YT": { name: "Yukon", gst: 5, pst: 0, hst: 0 }
  };

  var INDIA_RATES = {
    "standard": 18,
    "luxury": 28,
    "demerit": 28,
    "essential": 12,
    "basic": 5,
    "exempt": 0,
    "precious": 0.25,
    "gold": 3,
    "rough_diamond": 0.25
  };

  /* Utility functions */
  function fmt(n) {
    if (!isFinite(n)) return "—";
    return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtInt(n) {
    if (!isFinite(n)) return "—";
    return n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  /* VAT calculations */
  function calculateVAT(net, rate) {
    var vat = round2(net * rate / 100);
    var gross = round2(net + vat);
    return { net: net, rate: rate, vat: vat, gross: gross };
  }

  function calculateNet(gross, rate) {
    var net = round2(gross / (1 + rate / 100));
    var vat = round2(gross - net);
    return { net: net, rate: rate, vat: vat, gross: gross };
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--even">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Calculate</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="vc-mode"><span>mode</span></label>' +
      '<select class="sel" id="vc-mode">' +
      '<option value="net-to-gross">Net → Gross (add VAT)</option>' +
      '<option value="gross-to-net">Gross → Net (remove VAT)</option>' +
      '</select>' +
      '<p class="hint">Enter the amount you know; the other is calculated.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="vc-amount"><span>amount</span></label>' +
      '<input class="inp" id="vc-amount" type="number" step="0.01" min="0" placeholder="100.00">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="vc-country"><span>country / region</span></label>' +
      '<select class="sel" id="vc-country"></select>' +
      '<p class="hint" id="vc-country-hint">Select a country to see available VAT rates.</p>' +
      '</div>' +

      '<div class="field" id="vc-rate-wrapper" hidden>' +
      '<label class="lbl" for="vc-rate"><span>VAT rate</span></label>' +
      '<select class="sel" id="vc-rate"></select>' +
      '<p class="hint">Choose the applicable rate. Standard applies to most goods/services.</p>' +
      '</div>' +

      '<div class="field" id="vc-region-wrapper" hidden>' +
      '<label class="lbl" for="vc-region"><span>province / state</span></label>' +
      '<select class="sel" id="vc-region"></select>' +
      '<p class="hint">Select province for provincial tax breakdown.</p>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="vc-calc">Calculate</button>' +
      '<button class="btn" type="button" id="vc-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="vc-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Rates are for reference only. Always verify with official tax authorities. ' +
      'Rates may change; this tool does not constitute tax advice.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" id="vc-result" hidden>' +
      '<div class="stat"><span>Net amount</span><b id="vc-net">—</b></div>' +
      '<div class="stat"><span>VAT rate</span><b id="vc-rate-out">—</b></div>' +
      '<div class="stat"><span>VAT amount</span><b id="vc-vat">—</b></div>' +
      '<div class="stat"><span>Gross amount</span><b id="vc-gross">—</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="vc-breakdown" hidden>' +
      '<strong>Breakdown</strong>' +
      '<div class="statgrid" id="vc-breakdown-grid"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="vc-empty">' +
      'Enter an amount and select a country to calculate VAT.' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="vc-bulk"><span>bulk calculate (one amount per line)</span></label>' +
      '<textarea class="tinp" id="vc-bulk" rows="6" placeholder="100&#10;250.50&#10;1000"></textarea>' +
      '<p class="hint">Uses the currently selected country and rate.</p>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="vc-bulk-calc">Calculate all</button>' +
      '<button class="btn" type="button" id="vc-bulk-copy">Copy results</button>' +
      '</div>' +

      '<div class="out" id="vc-bulk-out" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    /* Element references */
    var el = {
      mode: root.querySelector("#vc-mode"),
      amount: root.querySelector("#vc-amount"),
      country: root.querySelector("#vc-country"),
      countryHint: root.querySelector("#vc-country-hint"),
      rateWrapper: root.querySelector("#vc-rate-wrapper"),
      rate: root.querySelector("#vc-rate"),
      regionWrapper: root.querySelector("#vc-region-wrapper"),
      region: root.querySelector("#vc-region"),
      calc: root.querySelector("#vc-calc"),
      reset: root.querySelector("#vc-reset"),
      disclaimer: root.querySelector("#vc-disclaimer"),
      result: root.querySelector("#vc-result"),
      net: root.querySelector("#vc-net"),
      rateOut: root.querySelector("#vc-rate-out"),
      vat: root.querySelector("#vc-vat"),
      gross: root.querySelector("#vc-gross"),
      breakdown: root.querySelector("#vc-breakdown"),
      breakdownGrid: root.querySelector("#vc-breakdown-grid"),
      empty: root.querySelector("#vc-empty"),
      bulk: root.querySelector("#vc-bulk"),
      bulkCalc: root.querySelector("#vc-bulk-calc"),
      bulkCopy: root.querySelector("#vc-bulk-copy"),
      bulkOut: root.querySelector("#vc-bulk-out")
    };

    var currentCountry = null;
    var currentRate = null;

    /* Populate country dropdown */
    function populateCountries() {
      var html = '<option value="">Select country…</option>';
      var codes = Object.keys(VAT_RATES).sort(function (a, b) {
        return VAT_RATES[a].name.localeCompare(VAT_RATES[b].name);
      });
      codes.forEach(function (code) {
        var c = VAT_RATES[code];
        html += '<option value="' + code + '">' + c.name + ' (' + code + ')</option>';
      });
      el.country.innerHTML = html;
    }

    /* Update rate dropdown based on country */
    function updateRates() {
      var code = el.country.value;
      if (!code || !VAT_RATES[code]) {
        el.rateWrapper.hidden = true;
        el.regionWrapper.hidden = true;
        el.countryHint.hidden = false;
        return;
      }

      currentCountry = VAT_RATES[code];
      el.countryHint.hidden = true;
      el.rateWrapper.hidden = false;

      var html = '';
      if (currentCountry.reduced && currentCountry.reduced.length) {
        html += '<option value="' + currentCountry.standard + '">Standard — ' + currentCountry.standard + '%</option>';
        currentCountry.reduced.forEach(function (r) {
          html += '<option value="' + r + '">Reduced — ' + r + '%</option>';
        });
      } else {
        html += '<option value="' + currentCountry.standard + '">Standard — ' + currentCountry.standard + '%</option>';
      }
      el.rate.innerHTML = html;

      /* Handle countries with regional rates */
      if (code === "CA") {
        el.regionWrapper.hidden = false;
        populateCanadaRegions();
      } else if (code === "IN") {
        el.regionWrapper.hidden = false;
        populateIndiaCategories();
      } else {
        el.regionWrapper.hidden = true;
      }
    }

    function populateCanadaRegions() {
      var html = '<option value="">Select province/territory…</option>';
      Object.keys(CANADA_RATES).forEach(function (code) {
        var p = CANADA_RATES[code];
        var rate = p.hst || (p.gst + p.pst);
        html += '<option value="' + code + '">' + p.name + ' (' + code + ') — ' + rate + '%</option>';
      });
      el.region.innerHTML = html;
    }

    function populateIndiaCategories() {
      var html = '<option value="">Select GST category…</option>';
      html += '<option value="standard">Standard — 18%</option>';
      html += '<option value="luxury">Luxury/Demerit — 28%</option>';
      html += '<option value="essential">Essential — 12%</option>';
      html += '<option value="basic">Basic necessities — 5%</option>';
      html += '<option value="exempt">Exempt — 0%</option>';
      html += '<option value="precious">Precious stones — 0.25%</option>';
      html += '<option value="gold">Gold — 3%</option>';
      html += '<option value="rough_diamond">Rough diamonds — 0.25%</option>';
      el.region.innerHTML = html;
    }

    function getRate() {
      var code = el.country.value;
      if (!code) return null;

      if (code === "CA" && el.region.value) {
        var p = CANADA_RATES[el.region.value];
        return p.hst || (p.gst + p.pst);
      }
      if (code === "IN" && el.region.value) {
        return INDIA_RATES[el.region.value] || INDIA_RATES.standard;
      }
      return parseFloat(el.rate.value);
    }

    function showResult(res) {
      el.empty.hidden = true;
      el.result.hidden = false;
      el.net.textContent = fmt(res.net);
      el.rateOut.textContent = res.rate + "%";
      el.vat.textContent = fmt(res.vat);
      el.gross.textContent = fmt(res.gross);
      el.disclaimer.hidden = false;
    }

    function showBreakdown(res, code) {
      var html = '';
      html += '<div class="stat"><span>Net</span><b>' + fmt(res.net) + '</b></div>';
      html += '<div class="stat"><span>VAT (' + res.rate + '%)</span><b>' + fmt(res.vat) + '</b></div>';
      html += '<div class="stat"><span>Gross</span><b>' + fmt(res.gross) + '</b></div>';

      if (code === "CA" && el.region.value) {
        var p = CANADA_RATES[el.region.value];
        if (p.hst) {
          html += '<div class="stat"><span>HST (' + p.hst + '%)</span><b>' + fmt(round2(res.net * p.hst / 100)) + '</b></div>';
        } else {
          if (p.gst) html += '<div class="stat"><span>GST (' + p.gst + '%)</span><b>' + fmt(round2(res.net * p.gst / 100)) + '</b></div>';
          if (p.pst) html += '<div class="stat"><span>PST (' + p.pst + '%)</span><b>' + fmt(round2(res.net * p.pst / 100)) + '</b></div>';
        }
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
      var rate = getRate();
      if (rate === null) {
        TK.toast("Select a country and rate");
        return;
      }

      var res;
      if (el.mode.value === "net-to-gross") {
        res = calculateVAT(amount, rate);
      } else {
        res = calculateNet(amount, rate);
      }
      currentRate = rate;
      showResult(res);
      showBreakdown(res, el.country.value);
    }

    function bulkCalculate() {
      var lines = el.bulk.value.trim().split(/\n+/);
      var rate = getRate();
      if (rate === null) {
        TK.toast("Select a country and rate first");
        return;
      }

      var results = [];
      var totalNet = 0, totalVat = 0, totalGross = 0;

      lines.forEach(function (line, i) {
        var amount = parseFloat(line.trim());
        if (isNaN(amount)) return;

        var res = (el.mode.value === "net-to-gross")
          ? calculateVAT(amount, rate)
          : calculateNet(amount, rate);

        totalNet += res.net;
        totalVat += res.vat;
        totalGross += res.gross;

        results.push({
          line: i + 1,
          input: fmt(amount),
          net: fmt(res.net),
          vat: fmt(res.vat),
          gross: fmt(res.gross)
        });
      });

      if (!results.length) {
        TK.toast("No valid amounts found");
        return;
      }

      /* Add totals row */
      results.push({
        line: "Total",
        input: "",
        net: fmt(totalNet),
        vat: fmt(totalVat),
        gross: fmt(totalGross)
      });

      var out = results.map(function (r) {
        return (r.line === "Total" ? "TOTAL" : r.line) +
          "\t" + (r.input || "") +
          "\t" + r.net +
          "\t" + r.vat +
          "\t" + r.gross;
      }).join("\n");

      el.bulkOut.textContent = out;
      el.bulkOut.hidden = false;
      TK.toast("Calculated " + (results.length - 1) + " items");
    }

    function copyBulk() {
      if (el.bulkOut.textContent) {
        TK.copyFrom(el.bulkCopy, el.bulkOut.textContent);
      }
    }

    function reset() {
      el.amount.value = "";
      el.mode.value = "net-to-gross";
      el.country.value = "";
      el.rate.value = "";
      el.region.value = "";
      el.rateWrapper.hidden = true;
      el.regionWrapper.hidden = true;
      el.countryHint.hidden = false;
      el.result.hidden = true;
      el.breakdown.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
      el.bulk.value = "";
      el.bulkOut.hidden = true;
      el.bulkOut.textContent = "";
    }

    /* Event listeners */
    el.country.addEventListener("change", updateRates);
    el.region.addEventListener("change", function () {
      if (el.region.value && (el.country.value === "CA" || el.country.value === "IN")) {
        var rate = getRate();
        if (rate) {
          el.rate.innerHTML = '<option value="' + rate + '" selected>Calculated — ' + rate + '%</option>';
        }
      }
    });
    el.calc.addEventListener("click", calculate);
    el.reset.addEventListener("click", reset);
    el.bulkCalc.addEventListener("click", bulkCalculate);
    el.bulkCopy.addEventListener("click", copyBulk);

    el.amount.addEventListener("keydown", function (e) {
      if (e.key === "Enter") calculate();
    });

    /* Initialize */
    populateCountries();
    el.disclaimer.hidden = true;
  }

  TK.mount("vat-calculator", render);
})();