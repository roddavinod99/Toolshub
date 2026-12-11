/* ==========================================================================
   Devstackio Tools — Currency Converter
   Reference rates (optional API), historical dates, and approximate
   static fallback. Converts individual or bulk amounts.
   ========================================================================== */

(function () {
  "use strict";

  /* ISO 4217 currency list (subset of 160+) */
  var CURRENCIES = [
    { code: "USD", name: "US Dollar", symbol: "$" },
    { code: "EUR", name: "Euro", symbol: "€" },
    { code: "GBP", name: "British Pound", symbol: "£" },
    { code: "JPY", name: "Japanese Yen", symbol: "¥" },
    { code: "CHF", name: "Swiss Franc", symbol: "CHF" },
    { code: "CAD", name: "Canadian Dollar", symbol: "C$" },
    { code: "AUD", name: "Australian Dollar", symbol: "A$" },
    { code: "CNY", name: "Chinese Yuan", symbol: "¥" },
    { code: "INR", name: "Indian Rupee", symbol: "₹" },
    { code: "BRL", name: "Brazilian Real", symbol: "R$" },
    { code: "MXN", name: "Mexican Peso", symbol: "$" },
    { code: "SGD", name: "Singapore Dollar", symbol: "S$" },
    { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$" },
    { code: "NZD", name: "New Zealand Dollar", symbol: "NZ$" },
    { code: "SEK", name: "Swedish Krona", symbol: "kr" },
    { code: "NOK", name: "Norwegian Krone", symbol: "kr" },
    { code: "DKK", name: "Danish Krone", symbol: "kr" },
    { code: "PLN", name: "Polish Zloty", symbol: "zł" },
    { code: "CZK", name: "Czech Koruna", symbol: "Kč" },
    { code: "HUF", name: "Hungarian Forint", symbol: "Ft" },
    { code: "RON", name: "Romanian Leu", symbol: "lei" },
    { code: "BGN", name: "Bulgarian Lev", symbol: "лв" },
    { code: "HRK", name: "Croatian Kuna", symbol: "kn" },
    { code: "TRY", name: "Turkish Lira", symbol: "₺" },
    { code: "ILS", name: "Israeli Shekel", symbol: "₪" },
    { code: "ZAR", name: "South African Rand", symbol: "R" },
    { code: "PHP", name: "Philippine Peso", symbol: "₱" },
    { code: "THB", name: "Thai Baht", symbol: "฿" },
    { code: "MYR", name: "Malaysian Ringgit", symbol: "RM" },
    { code: "IDR", name: "Indonesian Rupiah", symbol: "Rp" },
    { code: "KRW", name: "South Korean Won", symbol: "₩" },
    { code: "VND", name: "Vietnamese Dong", symbol: "₫" },
    { code: "AED", name: "UAE Dirham", symbol: "د.إ" },
    { code: "SAR", name: "Saudi Riyal", symbol: "﷼" },
    { code: "QAR", name: "Qatari Riyal", symbol: "﷼" },
    { code: "KWD", name: "Kuwaiti Dinar", symbol: "د.ك" },
    { code: "BHD", name: "Bahraini Dinar", symbol: ".د.ب" },
    { code: "OMR", name: "Omani Rial", symbol: "﷼" },
    { code: "JOD", name: "Jordanian Dinar", symbol: "د.ا" },
    { code: "EGP", name: "Egyptian Pound", symbol: "£" },
    { code: "NGN", name: "Nigerian Naira", symbol: "₦" },
    { code: "KES", name: "Kenyan Shilling", symbol: "KSh" },
    { code: "GHS", name: "Ghanaian Cedi", symbol: "₵" },
    { code: "MAD", name: "Moroccan Dirham", symbol: "د.م." },
    { code: "TND", name: "Tunisian Dinar", symbol: "د.ت" },
    { code: "ARS", name: "Argentine Peso", symbol: "$" },
    { code: "CLP", name: "Chilean Peso", symbol: "$" },
    { code: "COP", name: "Colombian Peso", symbol: "$" },
    { code: "PEN", name: "Peruvian Sol", symbol: "S/" },
    { code: "UYU", name: "Uruguayan Peso", symbol: "$U" },
    { code: "BOB", name: "Bolivian Boliviano", symbol: "Bs." },
    { code: "PYG", name: "Paraguayan Guarani", symbol: "₲" },
    { code: "CRC", name: "Costa Rican Colon", symbol: "₡" },
    { code: "GTQ", name: "Guatemalan Quetzal", symbol: "Q" },
    { code: "HNL", name: "Honduran Lempira", symbol: "L" },
    { code: "NIO", name: "Nicaraguan Cordoba", symbol: "C$" },
    { code: "DOP", name: "Dominican Peso", symbol: "RD$" },
    { code: "JMD", name: "Jamaican Dollar", symbol: "J$" },
    { code: "TTD", name: "Trinidad Dollar", symbol: "TT$" },
    { code: "BBD", name: "Barbadian Dollar", symbol: "Bds$" },
    { code: "BMD", name: "Bermudian Dollar", symbol: "$" },
    { code: "KYD", name: "Cayman Dollar", symbol: "CI$" },
    { code: "BZD", name: "Belize Dollar", symbol: "BZ$" },
    { code: "XCD", name: "East Caribbean Dollar", symbol: "$" },
    { code: "ANG", name: "Netherlands Antillean Guilder", symbol: "ƒ" },
    { code: "AWG", name: "Aruban Florin", symbol: "ƒ" },
    { code: "XPF", name: "CFP Franc", symbol: "₣" },
    { code: "WST", name: "Samoan Tala", symbol: "WS$" },
    { code: "TOP", name: "Tongan Pa'anga", symbol: "T$" },
    { code: "FJD", name: "Fiji Dollar", symbol: "FJ$" },
    { code: "SBD", name: "Solomon Islands Dollar", symbol: "SI$" },
    { code: "VUV", name: "Vanuatu Vatu", symbol: "VT" },
    { code: "PGK", name: "Papua New Guinean Kina", symbol: "K" },
    { code: "LAK", name: "Lao Kip", symbol: "₭" },
    { code: "MMK", name: "Myanmar Kyat", symbol: "K" },
    { code: "KHR", name: "Cambodian Riel", symbol: "៛" },
    { code: "MNT", name: "Mongolian Tugrik", symbol: "₮" },
    { code: "KZT", name: "Kazakhstani Tenge", symbol: "₸" },
    { code: "UZS", name: "Uzbekistani Som", symbol: "лв" },
    { code: "KGS", name: "Kyrgystani Som", symbol: "лв" },
    { code: "TJS", name: "Tajikistani Somoni", symbol: "SM" },
    { code: "TMT", name: "Turkmenistani Manat", symbol: "m" },
    { code: "AZN", name: "Azerbaijani Manat", symbol: "₼" },
    { code: "GEL", name: "Georgian Lari", symbol: "₾" },
    { code: "AMD", name: "Armenian Dram", symbol: "֏" },
    { code: "BYN", name: "Belarusian Ruble", symbol: "Br" },
    { code: "UAH", name: "Ukrainian Hryvnia", symbol: "₴" },
    { code: "MDL", name: "Moldovan Leu", symbol: "L" },
    { code: "RSD", name: "Serbian Dinar", symbol: "дин." },
    { code: "MKD", name: "Macedonian Denar", symbol: "ден" },
    { code: "ALL", name: "Albanian Lek", symbol: "Lek" },
    { code: "BAM", name: "Bosnia-Herzegovina Convertible Mark", symbol: "KM" },
    { code: "XOF", name: "West African CFA Franc", symbol: "CFA" },
    { code: "XAF", name: "Central African CFA Franc", symbol: "FCFA" },
    { code: "XPF", name: "CFP Franc", symbol: "₣" },
    { code: "CUP", name: "Cuban Peso", symbol: "₱" },
    { code: "CVE", name: "Cape Verdean Escudo", symbol: "$" },
    { code: "DJF", name: "Djiboutian Franc", symbol: "Fdj" },
    { code: "ERN", name: "Eritrean Nakfa", symbol: "Nfk" },
    { code: "ETB", name: "Ethiopian Birr", symbol: "Br" },
    { code: "GMD", name: "Gambian Dalasi", symbol: "D" },
    { code: "GNF", name: "Guinean Franc", symbol: "FG" },
    { code: "LRD", name: "Liberian Dollar", symbol: "$" },
    { code: "LYD", name: "Libyan Dinar", symbol: "LD" },
    { code: "MGA", name: "Malagasy Ariary", symbol: "Ar" },
    { code: "MWK", name: "Malawian Kwacha", symbol: "MK" },
    { code: "MRO", name: "Mauritanian Ouguiya", symbol: "UM" },
    { code: "MUR", name: "Mauritian Rupee", symbol: "₨" },
    { code: "NAD", name: "Namibian Dollar", symbol: "$" },
    { code: "RWF", name: "Rwandan Franc", symbol: "RF" },
    { code: "SCR", name: "Seychellois Rupee", symbol: "₨" },
    { code: "SDG", name: "Sudanese Pound", symbol: "£" },
    { code: "SOS", name: "Somali Shilling", symbol: "Sh" },
    { code: "STN", name: "São Tomé and Príncipe Dobra", symbol: "Db" },
    { code: "SZL", name: "Swazi Lilangeni", symbol: "E" },
    { code: "TZS", name: "Tanzanian Shilling", symbol: "TSh" },
    { code: "UGX", name: "Ugandan Shilling", symbol: "USh" },
    { code: "ZMW", name: "Zambian Kwacha", symbol: "ZK" },
    { code: "ZWL", name: "Zimbabwean Dollar", symbol: "Z$" }
  ];

  /* Static fallback rates (approximate, updated periodically) — base: USD */
  var STATIC_RATES = {
    "USD": 1, "EUR": 0.92, "GBP": 0.79, "JPY": 151.5, "CHF": 0.90,
    "CAD": 1.36, "AUD": 1.53, "CNY": 7.24, "INR": 83.1, "BRL": 4.98,
    "MXN": 17.0, "SGD": 1.34, "HKD": 7.81, "NZD": 1.64, "SEK": 10.6,
    "NOK": 10.8, "DKK": 6.91, "PLN": 4.01, "CZK": 23.2, "HUF": 361,
    "RON": 4.59, "BGN": 1.80, "HRK": 6.79, "TRY": 32.3, "ILS": 3.69,
    "ZAR": 18.8, "PHP": 56.4, "THB": 36.1, "MYR": 4.67, "IDR": 15700,
    "KRW": 1340, "VND": 24600, "AED": 3.67, "SAR": 3.75, "QAR": 3.64,
    "KWD": 0.307, "BHD": 0.376, "OMR": 0.385, "JOD": 0.709, "EGP": 30.9,
    "NGN": 1480, "KES": 153, "GHS": 15.8, "MAD": 10.0, "TND": 3.10,
    "ARS": 860, "CLP": 915, "COP": 3920, "PEN": 3.73, "UYU": 39.5,
    "BOB": 6.91, "PYG": 7350, "CRC": 510, "GTQ": 7.79, "HNL": 24.8,
    "NIO": 36.8, "DOP": 59.3, "JMD": 156, "TTD": 6.77, "BBD": 2.00,
    "BMD": 1.00, "KYD": 0.83, "BZD": 2.00, "XCD": 2.70, "ANG": 1.79,
    "AWG": 1.79, "XPF": 109, "WST": 2.76, "TOP": 2.34, "FJD": 2.24,
    "SBD": 8.42, "VUV": 119, "PGK": 3.80, "LAK": 21000, "MMK": 2100,
    "KHR": 4100, "MNT": 3440, "KZT": 448, "UZS": 12600, "KGS": 89.0,
    "TJS": 10.8, "TMT": 3.50, "AZN": 1.70, "GEL": 2.70, "AMD": 393,
    "BYN": 3.25, "UAH": 39.2, "MDL": 17.9, "RSD": 109, "MKD": 55.5,
    "ALL": 91.5, "BAM": 1.80, "XOF": 603, "XAF": 603, "XPF": 109,
    "CUP": 24.0, "CVE": 101, "DJF": 178, "ERN": 15.0, "ETB": 57.0,
    "GMD": 67.0, "GNF": 8620, "LRD": 192, "LYD": 4.80, "MGA": 4520,
    "MWK": 1680, "MRO": 39.8, "MUR": 45.5, "NAD": 18.8, "RWF": 1320,
    "SCR": 13.5, "SDG": 600, "SOS": 570, "STN": 23.0, "SZL": 18.8,
    "TZS": 2640, "UGX": 3780, "ZMW": 26.5, "ZWL": 322
  };

  var CURRENCY_MAP = {};
  CURRENCIES.forEach(function(c) { CURRENCY_MAP[c.code] = c; });

  function fmt(n, code) {
    if (!isFinite(n)) return "—";
    var c = CURRENCY_MAP[code];
    var sym = c ? c.symbol : code + " ";
    return sym + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtRate(r) {
    if (r >= 100) return r.toFixed(2);
    if (r >= 10) return r.toFixed(3);
    if (r >= 1) return r.toFixed(4);
    if (r >= 0.01) return r.toFixed(5);
    return r.toFixed(6);
  }

  function round4(n) {
    return Math.round(n * 10000) / 10000;
  }

  function getRate(from, to, rates) {
    if (from === to) return 1;
    var fromRate = rates[from];
    var toRate = rates[to];
    if (!fromRate || !toRate) return null;
    return round4(toRate / fromRate);
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--even">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Convert</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="cc-from"><span>from</span></label>' +
      '<select class="sel" id="cc-from"></select>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="cc-to"><span>to</span></label>' +
      '<select class="sel" id="cc-to"></select>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="cc-amount"><span>amount</span></label>' +
      '<input class="inp" id="cc-amount" type="number" step="0.01" min="0" placeholder="100.00">' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="cc-swap">Swap</button>' +
      '<button class="btn" type="button" id="cc-reset">Reset</button>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="cc-source"><span>rate source</span></label>' +
      '<select class="sel" id="cc-source">' +
      '<option value="static">Static (built-in, offline)</option>' +
      '<option value="api">Published reference rates (Frankfurter)</option>' +
      '</select>' +
      '<p class="hint" id="cc-source-hint">Static rates are approximate. Frankfurter publishes reference rates, not live trading quotes.</p>' +
      '</div>' +

      '<div class="field" id="cc-date-wrapper" hidden>' +
      '<label class="lbl" for="cc-date"><span>historical date</span></label>' +
      '<input class="inp" id="cc-date" type="date">' +
      '<p class="hint">Available with the reference-rate source. Static rates are current only.</p>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="cc-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Rates are for informational purposes only. ' +
      'Not financial advice. Always verify with your bank or payment processor before transactions.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" id="cc-result" hidden>' +
      '<div class="stat stat--sig"><span>Converted</span><b id="cc-converted">—</b></div>' +
      '<div class="stat"><span>Rate (1 from = to)</span><b id="cc-rate">—</b></div>' +
      '<div class="stat"><span>Inverse (1 to = from)</span><b id="cc-inverse">—</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="cc-breakdown" hidden>' +
      '<strong>Conversion Details</strong>' +
      '<div class="statgrid" id="cc-breakdown-grid"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="cc-empty">' +
      'Enter an amount and select currencies to convert.' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="cc-bulk"><span>bulk convert (one amount per line)</span></label>' +
      '<textarea class="tinp" id="cc-bulk" rows="6" placeholder="100&#10;250.50&#10;1000"></textarea>' +
      '<p class="hint">Uses the currently selected currency pair and rate source.</p>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="cc-bulk-calc">Convert all</button>' +
      '<button class="btn" type="button" id="cc-bulk-copy">Copy results</button>' +
      '</div>' +

      '<div class="out" id="cc-bulk-out" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      from: root.querySelector("#cc-from"),
      to: root.querySelector("#cc-to"),
      amount: root.querySelector("#cc-amount"),
      swap: root.querySelector("#cc-swap"),
      reset: root.querySelector("#cc-reset"),
      source: root.querySelector("#cc-source"),
      sourceHint: root.querySelector("#cc-source-hint"),
      dateWrapper: root.querySelector("#cc-date-wrapper"),
      date: root.querySelector("#cc-date"),
      disclaimer: root.querySelector("#cc-disclaimer"),
      result: root.querySelector("#cc-result"),
      converted: root.querySelector("#cc-converted"),
      rate: root.querySelector("#cc-rate"),
      inverse: root.querySelector("#cc-inverse"),
      breakdown: root.querySelector("#cc-breakdown"),
      breakdownGrid: root.querySelector("#cc-breakdown-grid"),
      empty: root.querySelector("#cc-empty"),
      bulk: root.querySelector("#cc-bulk"),
      bulkCalc: root.querySelector("#cc-bulk-calc"),
      bulkCopy: root.querySelector("#cc-bulk-copy"),
      bulkOut: root.querySelector("#cc-bulk-out")
    };

    var currentRates = STATIC_RATES;
    var lastFetched = null;
    var rateRequest = 0;

    function populateSelects() {
      var html = CURRENCIES.map(function(c) {
        return '<option value="' + c.code + '">' + c.code + ' — ' + c.name + '</option>';
      }).join('');
      el.from.innerHTML = html;
      el.to.innerHTML = html;
      el.from.value = "USD";
      el.to.value = "EUR";
    }

    function fetchRates(base, date) {
      var url = (document.body.getAttribute("data-root") || "") +
        "api/latest-rates?base=" + encodeURIComponent(base);
      if (date) url += "&date=" + encodeURIComponent(date);
      return fetch(url).then(function(res) {
        return res.json().then(function(data) {
          if (!res.ok) {
            if (data.error === "invalid_date") throw new Error("Choose a valid date in the past.");
            if (data.error === "invalid_currency_code") throw new Error("Choose a valid base currency.");
            if (data.error === "no_rates_found") throw new Error("No published rates for that date and currency.");
            throw new Error("The rate service is unavailable. Try again later.");
          }
          return data;
        });
      });
    }

    function updateRates() {
      var base = el.from.value;
      var date = el.date.value || null;
      var source = el.source.value;
      var request = ++rateRequest;

      if (source === "static") {
        currentRates = STATIC_RATES;
        lastFetched = "static (built-in)";
        el.empty.textContent = "Enter an amount and select currencies to convert.";
        TK.toast("Using static rates");
        if (el.amount.value) convert();
        return Promise.resolve();
      }

      currentRates = null;
      el.result.hidden = true;
      el.breakdown.hidden = true;
      el.disclaimer.hidden = true;
      el.bulkOut.hidden = true;
      el.empty.hidden = false;
      el.empty.textContent = "Loading published rates…";
      TK.toast("Fetching published rates…");
      return fetchRates(base, date).then(function(data) {
        if (request !== rateRequest) return;
        if (!data.rates) throw new Error("No rates in response");
        currentRates = {};
        currentRates[base] = 1;
        Object.keys(data.rates).forEach(function(k) {
          currentRates[k] = data.rates[k];
        });
        lastFetched = typeof data.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data.date)
          ? data.date : "published";
        TK.toast("Published rates loaded (" + lastFetched + ")");
        el.empty.textContent = "Enter an amount and select currencies to convert.";
        if (el.amount.value) convert();
      }).catch(function(err) {
        if (request !== rateRequest) return;
        TK.toast(err.message + " Using approximate static rates instead.");
        currentRates = STATIC_RATES;
        lastFetched = "static (fallback)";
        el.empty.textContent = "Using approximate static rates; published rates are unavailable.";
        if (el.amount.value) convert();
      });
    }

    function showResult(rate, inverse, fromCode, toCode) {
      var amount = parseFloat(el.amount.value) || 0;
      var converted = round4(amount * rate);

      el.empty.hidden = true;
      el.result.hidden = false;
      el.converted.textContent = fmt(converted, toCode);
      el.rate.textContent = "1 " + fromCode + " = " + fmtRate(rate) + " " + toCode;
      el.inverse.textContent = "1 " + toCode + " = " + fmtRate(inverse) + " " + fromCode;
      el.disclaimer.hidden = false;

      var html = '';
      html += '<div class="stat"><span>Source</span><b>' + lastFetched + '</b></div>';
      html += '<div class="stat"><span>Amount</span><b>' + fmt(parseFloat(el.amount.value) || 0, fromCode) + '</b></div>';
      html += '<div class="stat"><span>Converted</span><b>' + fmt(converted, toCode) + '</b></div>';
      html += '<div class="stat"><span>Rate</span><b>' + fmtRate(rate) + '</b></div>';
      html += '<div class="stat"><span>Inverse</span><b>' + fmtRate(inverse) + '</b></div>';
      el.breakdownGrid.innerHTML = html;
      el.breakdown.hidden = false;
    }

    function convert() {
      if (!currentRates) return;
      var fromCode = el.from.value;
      var toCode = el.to.value;
      var amount = parseFloat(el.amount.value);

      if (!fromCode || !toCode) {
        TK.toast("Select both currencies");
        return;
      }
      if (isNaN(amount) || amount < 0) {
        TK.toast("Enter a valid amount");
        el.amount.focus();
        return;
      }

      var rate = getRate(fromCode, toCode, currentRates);
      var inverse = getRate(toCode, fromCode, currentRates);

      if (!rate) {
        el.result.hidden = true;
        el.breakdown.hidden = true;
        el.disclaimer.hidden = true;
        el.bulkOut.hidden = true;
        el.empty.hidden = false;
        el.empty.textContent = "No published rate for this pair. Choose another pair or use Static (approximate) rates.";
        return;
      }

      showResult(rate, inverse, fromCode, toCode);
    }

    function bulkConvert() {
      if (!currentRates) {
        TK.toast("Wait for published rates to load");
        return;
      }
      var lines = el.bulk.value.trim().split(/\n+/);
      var amounts = lines.map(function(l) { return parseFloat(l.trim()); }).filter(function(n) { return !isNaN(n) && n >= 0; });
      if (!amounts.length) {
        TK.toast("No valid amounts");
        return;
      }

      var fromCode = el.from.value;
      var toCode = el.to.value;
      var rate = getRate(fromCode, toCode, currentRates);

      if (!rate) {
        TK.toast("Rate not available");
        return;
      }

      var header = "Amount (" + fromCode + ")\tConverted (" + toCode + ")\tRate";
      var rows = [header];
      amounts.forEach(function(amt) {
        rows.push(fmt(amt, fromCode) + "\t" + fmt(round4(amt * rate), toCode) + "\t" + fmtRate(rate));
      });

      el.bulkOut.textContent = rows.join("\n");
      el.bulkOut.hidden = false;
      TK.toast("Converted " + amounts.length + " amounts");
    }

    function copyBulk() {
      if (el.bulkOut.textContent) TK.copyFrom(el.bulkCopy, el.bulkOut.textContent);
    }

    function swap() {
      var temp = el.from.value;
      el.from.value = el.to.value;
      el.to.value = temp;
      if (el.source.value === "api") updateRates();
      else convert();
    }

    function reset() {
      el.amount.value = "";
      el.from.value = "USD";
      el.to.value = "EUR";
      el.source.value = "static";
      el.dateWrapper.hidden = true;
      el.date.value = "";
      el.result.hidden = true;
      el.breakdown.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
      el.bulk.value = "";
      el.bulkOut.hidden = true;
      el.bulkOut.textContent = "";
      updateRates();
    }

    el.source.addEventListener("change", function() {
      el.dateWrapper.hidden = (el.source.value !== "api");
      if (el.source.value === "api" && !el.date.value) {
        el.date.valueAsDate = new Date();
      }
      updateRates();
    });
    el.date.addEventListener("change", updateRates);

    el.swap.addEventListener("click", swap);
    el.reset.addEventListener("click", reset);
    el.bulkCalc.addEventListener("click", bulkConvert);
    el.bulkCopy.addEventListener("click", copyBulk);

    el.from.addEventListener("change", function() {
      if (el.source.value === "api") updateRates();
      else convert();
    });
    [el.to, el.amount].forEach(function(input) {
      input.addEventListener("change", convert);
    });
    el.amount.addEventListener("input", convert);

    el.amount.addEventListener("keydown", function(e) {
      if (e.key === "Enter") convert();
    });

    /* Initialize */
    populateSelects();
    currentRates = STATIC_RATES;
    lastFetched = "static (built-in)";
    el.disclaimer.hidden = true;
    el.empty.hidden = false;
  }

  TK.mount("currency-converter", render);
})();
