/* ==========================================================================
   Devstackio Tools — Electricity Cost Calculator
   Energy in kilowatt-hours from power and time, then the cost at a rate.
   Formula checked against the US Energy Information Administration:
   kWh = watts x hours / 1000, and cost = kWh x price per kWh.
   ========================================================================== */

(function () {
  "use strict";

  var SYMBOLS = ["$", "€", "£", "₹", "¥"];

  function money(n, symbol) {
    return isFinite(n) ? (symbol || "$") + TK.fmt(n, 2) : "—";
  }

  function plain(n, dp) {
    if (!isFinite(n)) return "—";
    var s = n.toFixed(dp == null ? 2 : dp);
    if (s.indexOf(".") !== -1) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>The appliance</b></div>' +
      '<div class="pane-b">' +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="elec-watts"><span>power</span></label>' +
      '<input class="inp" id="elec-watts" type="number" inputmode="decimal" step="any" min="0" value="1500">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="elec-unit"><span>unit</span></label>' +
      '<select class="sel" id="elec-unit">' +
      '<option value="w">watts</option>' +
      '<option value="kw">kilowatts</option>' +
      "</select>" +
      "</div>" +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="elec-qty"><span>how many</span></label>' +
      '<input class="inp" id="elec-qty" type="number" inputmode="decimal" step="1" min="0" value="1">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="elec-hours"><span>hours per day</span></label>' +
      '<input class="inp" id="elec-hours" type="number" inputmode="decimal" step="any" min="0" value="2">' +
      "</div>" +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="elec-days"><span>days per week</span></label>' +
      '<input class="inp" id="elec-days" type="number" inputmode="decimal" step="any" min="0" max="7" value="7">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="elec-weeks"><span>weeks per year</span></label>' +
      '<input class="inp" id="elec-weeks" type="number" inputmode="decimal" step="any" min="0" max="52" value="52">' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="elec-duty"><span>duty cycle</span><b>%</b></label>' +
      '<input class="inp" id="elec-duty" type="number" inputmode="decimal" step="any" min="0" max="100" value="100">' +
      '<p class="hint">A fridge or air conditioner cycles on and off. Use 100 for a device that runs whenever it is on.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="elec-samples">' +
      '<button type="button" data-w="9" data-u="w" data-q="1" data-h="5" data-d="7" data-k="52" data-y="100" data-r="0.16">LED bulb</button>' +
      '<button type="button" data-w="150" data-u="w" data-q="1" data-h="24" data-d="7" data-k="52" data-y="30" data-r="0.16">fridge</button>' +
      '<button type="button" data-w="1200" data-u="w" data-q="1" data-h="8" data-d="7" data-k="52" data-y="60" data-r="0.16">air conditioner</button>' +
      '<button type="button" data-w="2.4" data-u="kw" data-q="1" data-h="3" data-d="5" data-k="48" data-y="100" data-r="0.16">2.4 kW heater</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Cost per year</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="elec-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="elec-year-cost">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>kWh per day used</span><b id="elec-day-kwh">—</b></div>' +
      '<div class="stat"><span>kWh per year</span><b id="elec-year-kwh">—</b></div>' +
      '<div class="stat"><span>cost per day used</span><b id="elec-day-cost">—</b></div>' +
      '<div class="stat"><span>cost per month</span><b id="elec-month-cost">—</b></div>' +
      "</div>" +
      '<div class="field" id="elec-error" hidden>' +
      '<div class="callout" data-tone="bad" id="elec-error-text">—</div>' +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="elec-rate"><span>price per kWh</span></label>' +
      '<input class="inp" id="elec-rate" type="number" inputmode="decimal" step="any" min="0" value="0.16">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="elec-currency"><span>currency</span></label>' +
      '<select class="sel" id="elec-currency">' +
      SYMBOLS.map(function (s) {
        return '<option value="' + s + '">' + s + "</option>";
      }).join("") +
      "</select>" +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>the bill</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>period</th><th class="num">kWh</th><th class="num">cost</th>' +
      '</tr></thead><tbody id="elec-rows"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="elec-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      watts: root.querySelector("#elec-watts"),
      unit: root.querySelector("#elec-unit"),
      qty: root.querySelector("#elec-qty"),
      hours: root.querySelector("#elec-hours"),
      days: root.querySelector("#elec-days"),
      weeks: root.querySelector("#elec-weeks"),
      duty: root.querySelector("#elec-duty"),
      rate: root.querySelector("#elec-rate"),
      currency: root.querySelector("#elec-currency"),
      samples: root.querySelector("#elec-samples"),
      yearCost: root.querySelector("#elec-year-cost"),
      dayKwh: root.querySelector("#elec-day-kwh"),
      yearKwh: root.querySelector("#elec-year-kwh"),
      dayCost: root.querySelector("#elec-day-cost"),
      monthCost: root.querySelector("#elec-month-cost"),
      error: root.querySelector("#elec-error"),
      errorText: root.querySelector("#elec-error-text"),
      rows: root.querySelector("#elec-rows"),
      detail: root.querySelector("#elec-detail"),
      copy: root.querySelector("#elec-copy")
    };

    var last = null;

    function fail(msg) {
      el.yearCost.textContent = "—";
      el.dayKwh.textContent = "—";
      el.yearKwh.textContent = "—";
      el.dayCost.textContent = "—";
      el.monthCost.textContent = "—";
      el.rows.innerHTML = "";
      el.detail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var watts = TK.num(el.watts.value, NaN);
      var qty = TK.num(el.qty.value, NaN);
      var hours = TK.num(el.hours.value, NaN);
      var days = TK.num(el.days.value, NaN);
      var weeks = TK.num(el.weeks.value, NaN);
      var duty = TK.num(el.duty.value, NaN);
      var rate = TK.num(el.rate.value, NaN);
      var symbol = el.currency.value || "$";

      if (!isFinite(watts) || !isFinite(qty) || !isFinite(hours) ||
          !isFinite(days) || !isFinite(weeks) || !isFinite(duty) || !isFinite(rate)) {
        fail("Enter a power, a quantity, a time and a price per kWh.");
        return;
      }
      if (watts < 0 || qty < 0 || hours < 0 || days < 0 || weeks < 0 || rate < 0) {
        fail("Power, quantity, time and price cannot be negative.");
        return;
      }
      if (duty < 0 || duty > 100) {
        fail("The duty cycle must be between 0 and 100%.");
        return;
      }
      if (days > 7) {
        fail("Days per week cannot be more than seven.");
        return;
      }
      if (weeks > 52) {
        fail("Weeks per year cannot be more than 52.");
        return;
      }

      var kw = el.unit.value === "kw" ? watts : watts / 1000;
      var unitName = el.unit.value === "kw" ? "kW" : "W";
      var dutyFactor = duty / 100;
      var dayKwh = kw * hours * qty * dutyFactor;
      var weekKwh = dayKwh * days;
      var yearKwh = weekKwh * weeks;
      var monthKwh = yearKwh / 12;
      var dayCost = dayKwh * rate;
      var weekCost = weekKwh * rate;
      var monthCost = monthKwh * rate;
      var yearCost = yearKwh * rate;

      el.error.hidden = true;
      el.yearCost.textContent = money(yearCost, symbol);
      el.dayKwh.textContent = plain(dayKwh, 3);
      el.yearKwh.textContent = plain(yearKwh, 2);
      el.dayCost.textContent = money(dayCost, symbol);
      el.monthCost.textContent = money(monthCost, symbol);

      el.rows.innerHTML = [
        ["per day used", plain(dayKwh, 3), money(dayCost, symbol)],
        ["per week", plain(weekKwh, 3), money(weekCost, symbol)],
        ["per month (average)", plain(monthKwh, 2), money(monthCost, symbol)],
        ["per year", plain(yearKwh, 2), money(yearCost, symbol)]
      ]
        .map(function (row) {
          return "<tr><td>" + row[0] + '</td><td class="num">' + row[1] +
            '</td><td class="num">' + row[2] + "</td></tr>";
        })
        .join("");

      el.detail.textContent =
        "kWh per day = power in kW x hours x quantity x duty cycle\n" +
        "           = " + plain(kw, 4) + " kW x " + plain(hours, 4) +
        " h x " + plain(qty, 4) + " x " + plain(duty, 2) + "%" +
        "\n           = " + plain(dayKwh, 4) + " kWh" +
        "\n           (entered as " + plain(watts, 4) + " " + unitName + ")" +
        "\nkWh per year = " + plain(dayKwh, 4) + " x " + plain(days, 4) + " days x " +
        plain(weeks, 4) + " weeks = " + plain(yearKwh, 4) +
        "\ncost = kWh x price = " + plain(yearKwh, 4) + " x " + money(rate, symbol) +
        " = " + money(yearCost, symbol) +
        "\nstanding charges, taxes and time-of-use prices are not included";

      last = {
        watts: watts,
        unit: el.unit.value,
        qty: qty,
        hours: hours,
        days: days,
        weeks: weeks,
        duty: duty,
        rate: rate,
        symbol: symbol,
        dayKwh: dayKwh,
        weekKwh: weekKwh,
        monthKwh: monthKwh,
        yearKwh: yearKwh,
        dayCost: dayCost,
        weekCost: weekCost,
        monthCost: monthCost,
        yearCost: yearCost
      };
    }

    ["#elec-watts", "#elec-unit", "#elec-qty", "#elec-hours", "#elec-days",
      "#elec-weeks", "#elec-duty", "#elec-rate", "#elec-currency"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 130));
      TK.on(root.querySelector(sel), "change", paint);
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-w]");
      if (!btn) return;
      el.watts.value = btn.getAttribute("data-w");
      el.unit.value = btn.getAttribute("data-u");
      el.qty.value = btn.getAttribute("data-q");
      el.hours.value = btn.getAttribute("data-h");
      el.days.value = btn.getAttribute("data-d");
      el.weeks.value = btn.getAttribute("data-k");
      el.duty.value = btn.getAttribute("data-y");
      el.rate.value = btn.getAttribute("data-r");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Appliance: " + plain(last.watts, 4) + " " + (last.unit === "kw" ? "kW" : "W") +
        " x " + plain(last.qty, 4) +
        "\nDuty cycle: " + plain(last.duty, 2) + "%" +
        "\nUsed: " + plain(last.hours, 4) + " hours/day, " +
        plain(last.days, 4) + " days/week, " + plain(last.weeks, 4) + " weeks/year" +
        "\nEnergy: " + plain(last.dayKwh, 4) + " kWh/day, " +
        plain(last.yearKwh, 4) + " kWh/year" +
        "\nPrice: " + money(last.rate, last.symbol) + " per kWh" +
        "\nCost: " + money(last.dayCost, last.symbol) + "/day used, " +
        money(last.monthCost, last.symbol) + "/month, " +
        money(last.yearCost, last.symbol) + "/year";
      TK.copy(text).then(
        function () { TK.toast("Electricity cost copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    paint();
  }

  render.about =
    "<p><b>The formula.</b> A watt is a rate of power; a kilowatt-hour is " +
    "one kilowatt used for one hour. The energy is <b>kWh = watts / 1000 x " +
    "hours</b>, and the cost is <b>kWh x price per kWh</b>. That is the " +
    "formula the US Energy Information Administration uses to explain a " +
    "utility bill.</p>" +
    "<p><b>The controls that make it useful.</b> Quantity multiplies the " +
    "load for several identical devices. The duty cycle handles a compressor, " +
    "fridge or air conditioner that cycles on and off: 30% means it draws its " +
    "rated power for about 30% of the time. Days per week and weeks per year " +
    "let a season or a five-day week change the annual figure instead of " +
    "assuming 365 days.</p>" +
    "<p><b>What is missing.</b> A real bill also has standing charges, taxes, " +
    "time-of-use bands and sometimes a demand charge. The rate you enter is " +
    "the marginal price of one kWh. The result is an estimate, not a " +
    "replacement for the meter.</p>" +
    "<p><b>Privacy.</b> The figures stay in this page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("electricity", render);
})();
