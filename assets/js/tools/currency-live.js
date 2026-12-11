/* ==========================================================================
   DevstackIO Tools — Live Currency Converter
   Converts between currencies at the latest published exchange rate. The rate
   comes from /api/convert on this site's own server, which calls the
   Frankfurter API; the base-currency table comes from /api/latest-rates.
   ========================================================================== */

(function () {
  "use strict";

  var API_BASE = (document.body.getAttribute("data-root") || "") + "api";

  /* A rate table is read with enough significant digits to be useful and no
     more, so 0.000043 EUR per IDR does not arrive as 4.2999999999999998e-5. */
  function rateText(n) {
    if (!isFinite(n)) return "—";
    return Number(n).toLocaleString("en-US", { maximumSignificantDigits: 6 });
  }

  /* Money: up to two decimals, trailing zeros dropped, so 93 stays "93" and
     93.5 stays "93.5" rather than "93.00" and "93.50". */
  function moneyText(n) {
    if (!isFinite(n)) return "—";
    return Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
  }

  function render(root) {
    var state = {
      currencies: {},
      from: "",
      to: "",
      amount: 1,
      rate: null,
      result: null,
      date: "",
      busy: false
    };

    root.innerHTML =
      '<div class="wb wb--split">' +
        /* ---- input pane ---- */
        '<div class="pane">' +
          '<div class="pane-h"><b>Convert</b></div>' +
          '<div class="pane-b">' +
            '<div class="field">' +
              '<label class="lbl" for="cl-amount"><span>amount</span>' +
              '<b id="cl-amount-code"></b></label>' +
              '<input class="inp" id="cl-amount" type="number" inputmode="decimal" ' +
              'step="any" min="0" value="1" aria-label="amount to convert">' +
            "</div>" +
            '<div class="field">' +
              '<label class="lbl" for="cl-from"><span>from</span></label>' +
              '<select class="sel" id="cl-from" aria-label="currency to convert from"></select>' +
            "</div>" +
            '<div class="field">' +
              '<label class="lbl" for="cl-to"><span>to</span></label>' +
              '<select class="sel" id="cl-to" aria-label="currency to convert to"></select>' +
            "</div>" +
            '<div class="btn-row">' +
              '<button class="btn btn--primary" type="button" id="cl-swap">swap</button>' +
              '<button class="btn btn--quiet" type="button" id="cl-reset">reset</button>' +
            "</div>" +
            '<p class="hint" id="cl-hint">Loading the currency list…</p>' +
          "</div>" +
        "</div>" +
        /* ---- result pane ---- */
        '<div class="pane">' +
          '<div class="pane-h"><b>Result</b>' +
          '<span id="cl-date" class="faint"></span></div>' +
          '<div class="pane-b">' +
            '<div class="out out--big" id="cl-result">—</div>' +
            '<div class="statgrid" style="margin-top:12px">' +
              '<div class="stat stat--sig"><span>converted</span><b id="cl-converted">—</b></div>' +
              '<div class="stat"><span>rate</span><b id="cl-rate">—</b></div>' +
              '<div class="stat"><span>rate date</span><b id="cl-rate-date">—</b></div>' +
            "</div>" +
            '<div class="field" style="margin-top:14px">' +
              '<div class="lbl"><span>as a copyable line</span></div>' +
              '<div class="out-line"><span>result</span><b class="mono" id="cl-line">—</b>' +
              '<button class="copy" type="button" id="cl-copy-line">copy</button></div>' +
            "</div>" +
            '<div class="field" id="cl-error" hidden>' +
              '<div class="callout" data-tone="bad" id="cl-error-text"></div>' +
            "</div>" +
            '<div class="field" style="margin-top:16px">' +
              '<div class="lbl"><span>rates from <b id="cl-base">—</b></span></div>' +
              '<div class="tbl-wrap"><table class="tbl tbl--tight">' +
                "<thead><tr><th>currency</th><th>name</th><th class=\"num\">per 1 " +
                '<span id="cl-base-unit">—</span></th></tr></thead>' +
                '<tbody id="cl-rates"></tbody>' +
              "</table></div>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    var el = {
      amount: root.querySelector("#cl-amount"),
      amountCode: root.querySelector("#cl-amount-code"),
      from: root.querySelector("#cl-from"),
      to: root.querySelector("#cl-to"),
      swap: root.querySelector("#cl-swap"),
      reset: root.querySelector("#cl-reset"),
      hint: root.querySelector("#cl-hint"),
      result: root.querySelector("#cl-result"),
      converted: root.querySelector("#cl-converted"),
      rate: root.querySelector("#cl-rate"),
      rateDate: root.querySelector("#cl-rate-date"),
      date: root.querySelector("#cl-date"),
      line: root.querySelector("#cl-line"),
      copyLine: root.querySelector("#cl-copy-line"),
      error: root.querySelector("#cl-error"),
      errorText: root.querySelector("#cl-error-text"),
      base: root.querySelector("#cl-base"),
      baseUnit: root.querySelector("#cl-base-unit"),
      rates: root.querySelector("#cl-rates")
    };

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
    }

    function clearError() {
      el.error.hidden = true;
      el.errorText.textContent = "";
    }

    function busy(on) {
      state.busy = on;
      el.swap.disabled = on;
      el.reset.disabled = on;
      el.amount.disabled = on;
      el.from.disabled = on;
      el.to.disabled = on;
    }

    function optionList(select, selected) {
      var html = "";
      for (var code in state.currencies) {
        if (!Object.prototype.hasOwnProperty.call(state.currencies, code)) continue;
        html +=
          '<option value="' + TK.esc(code) + '"' +
          (code === selected ? " selected" : "") + ">" +
          TK.esc(code) + " — " + TK.esc(state.currencies[code]) +
          "</option>";
      }
      select.innerHTML = html;
      select.value = selected;
    }

    function paintResult() {
      if (state.result === null) {
        el.result.textContent = "—";
        el.converted.textContent = "—";
        el.rate.textContent = "—";
        el.rateDate.textContent = "—";
        el.date.textContent = "";
        el.line.textContent = "—";
        el.copyLine.disabled = true;
        return;
      }
      var result = moneyText(state.result) + " " + state.to;
      el.result.textContent = result;
      el.converted.textContent = moneyText(state.result);
      el.rate.textContent = rateText(state.rate);
      el.rateDate.textContent = state.date || "—";
      el.date.textContent = state.date ? "as of " + state.date : "";
      el.line.textContent =
        moneyText(state.amount) + " " + state.from + " = " +
        moneyText(state.result) + " " + state.to;
      el.copyLine.disabled = false;
    }

    function paintRates(rates) {
      var html = "";
      var codes = Object.keys(rates).sort();
      for (var i = 0; i < codes.length; i++) {
        var code = codes[i];
        html +=
          "<tr><td>" + TK.esc(code) + "</td>" +
          "<td>" + TK.esc(state.currencies[code] || "—") + "</td>" +
          '<td class="num">' + TK.esc(rateText(rates[code])) + "</td></tr>";
      }
      el.rates.innerHTML = html;
      el.base.textContent = state.from;
      el.baseUnit.textContent = state.from;
    }

    function readAmount() {
      var value = TK.num(el.amount.value, NaN);
      if (!isFinite(value) || value <= 0) return null;
      return value;
    }

    function convert() {
      var amount = readAmount();
      if (amount === null) {
        clearError();
        state.result = null;
        state.rate = null;
        state.date = "";
        paintResult();
        showError("Enter an amount greater than zero.");
        return;
      }
      state.amount = amount;
      el.amountCode.textContent = state.from || "";
      clearError();
      busy(true);
      el.result.textContent = "Fetching the latest rate…";

      var url =
        API_BASE + "/convert?from=" + encodeURIComponent(state.from) +
        "&to=" + encodeURIComponent(state.to) +
        "&amount=" + encodeURIComponent(String(amount));

      fetch(url)
        .then(function (r) {
          return r.json().then(function (data) {
            return { ok: r.ok, data: data };
          });
        })
        .then(function (res) {
          if (!res.ok) {
            if (res.data && res.data.error === "missing_conversion_parameters") {
              throw new Error("Enter an amount and both currencies to convert.");
            }
            if (res.data && res.data.error === "invalid_currency_code") {
              throw new Error("Choose valid currencies before converting.");
            }
            if (res.data && res.data.error === "invalid_amount") {
              throw new Error("Enter a positive amount before converting.");
            }
            if (res.data && res.data.error === "rate_not_found") {
              throw new Error("No published rate for " + state.from + " to " + state.to + ".");
            }
            throw new Error("The rate service did not answer with a rate.");
          }
          state.rate = res.data.rate;
          state.result = res.data.result;
          state.date = res.data.date || "";
          paintResult();
          loadRates();
        })
        .catch(function (err) {
          state.result = null;
          state.rate = null;
          paintResult();
          showError(err && err.message ? err.message : "Could not reach the rate service.");
        })
        .then(function () {
          busy(false);
        });
    }

    /* The rate table is supplementary: if it fails, the conversion that was
       already on screen stays there. */
    function loadRates() {
      fetch(API_BASE + "/latest-rates?base=" + encodeURIComponent(state.from))
        .then(function (r) {
          return r.json();
        })
        .then(function (data) {
          if (data && data.rates) paintRates(data.rates);
        })
        .catch(function () {
          /* leave the table empty */
        });
    }

    function swap() {
      var tmp = state.from;
      state.from = state.to;
      state.to = tmp;
      el.from.value = state.from;
      el.to.value = state.to;
      el.amountCode.textContent = state.from;
      convert();
    }

    function reset() {
      el.amount.value = "1";
      state.amount = 1;
      if (state.currencies["USD"] && state.currencies["EUR"]) {
        state.from = "USD";
        state.to = "EUR";
      }
      el.from.value = state.from;
      el.to.value = state.to;
      el.amountCode.textContent = state.from;
      convert();
    }

    function loadCurrencies() {
      fetch(API_BASE + "/currencies")
        .then(function (r) {
          return r.json();
        })
        .then(function (data) {
          state.currencies = data || {};
          var codes = Object.keys(state.currencies);
          if (!codes.length) throw new Error("The currency list came back empty.");

          /* USD into EUR is the most useful default pair when both are
             present; otherwise the first two currencies the API lists. */
          if (state.currencies["USD"] && state.currencies["EUR"]) {
            state.from = "USD";
            state.to = "EUR";
          } else {
            state.from = codes[0];
            state.to = codes[1] || codes[0];
          }

          optionList(el.from, state.from);
          optionList(el.to, state.to);
          el.amountCode.textContent = state.from;
          el.hint.textContent =
            codes.length + " currencies. Rates are published once per working day.";
          convert();
        })
        .catch(function (err) {
          el.hint.textContent = "";
          showError(
            err && err.message
              ? err.message
              : "Could not load the currency list. The rate service may be down."
          );
        });
    }

    TK.on(el.amount, "input", TK.debounce(convert, 250));
    TK.on(el.from, "change", function () {
      state.from = el.from.value;
      el.amountCode.textContent = state.from;
      convert();
    });
    TK.on(el.to, "change", function () {
      state.to = el.to.value;
      convert();
    });
    TK.on(el.swap, "click", swap);
    TK.on(el.reset, "click", reset);
    TK.on(el.copyLine, "click", function () {
      if (state.result === null) {
        TK.toast("Nothing to copy yet");
        return;
      }
      TK.copyFrom(el.copyLine, el.line.textContent);
    });

    loadCurrencies();
  }

  render.about =
    "<p><b>What the rate is.</b> The exchange rate is the one the European " +
    "Central Bank publishes for the working day, and it is republished once " +
    "a day rather than continuously. On a weekend or a public holiday the " +
    "rate you see is the last one published on a working day, so a " +
    "conversion made on a Saturday is a working-day rate, not a live one.</p>" +
    "<p><b>How the conversion is done.</b> The rate for the pair is fetched " +
    "and the amount is multiplied by it. The rate, the converted figure and " +
    "the date of the rate all come from the same answer, so they cannot " +
    "disagree with each other.</p>" +
    "<p><b>What is not included.</b> These are reference rates. They carry " +
    "no markup and no fee, and a bank, a card issuer or a money transfer " +
    "service will add its own spread on top. They are not the rate you get " +
    "when you change money.</p>" +
    "<p><b>Privacy.</b> The request leaves this page through our own " +
    "server, which then calls the Frankfurter API. Nothing you type is " +
    "stored, and no personal data is sent.</p>";

  TK.mount("currency-live", render);
})();
