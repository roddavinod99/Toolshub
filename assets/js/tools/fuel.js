/* ==========================================================================
   Devstackio Tools — fuel cost calculator
   Cost per trip, per 100 km and per mile, with the cost of a year on the road.
   Metric or imperial, litres or gallons.
   ========================================================================== */

(function () {
  "use strict";

  var KM_PER_MILE = 1.609344;
  var LITRES_PER_GALLON = 3.785411784;
  var L100_PER_MPG = 235.214583;

  var VEHICLES = [
    { name: "Small petrol car", l100: 6.5 },
    { name: "Family petrol car", l100: 8 },
    { name: "Diesel car", l100: 6 },
    { name: "Hybrid", l100: 4.5 },
    { name: "Large SUV", l100: 10.5 },
    { name: "Van", l100: 12 }
  ];

  /* Thousands separators go on the integer part only. Applying the separator
     to the whole string would put commas inside a three decimal figure. */
  function sep(s) {
    var parts = String(s).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }

  function money(n, dp) {
    if (!isFinite(n)) return "—";
    var d = dp == null ? 2 : dp;
    return sep(n.toFixed(d));
  }

  function num(n, dp) {
    if (!isFinite(n)) return "—";
    var d = dp == null ? 2 : dp;
    return sep(n.toFixed(d));
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Trip</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="fuel-swap">swap units</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>units</span></div>' +
      '<div class="seg" id="fuel-units">' +
      '<button type="button" data-unit="metric" aria-pressed="true">metric</button>' +
      '<button type="button" data-unit="imperial" aria-pressed="false">imperial</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fuel-distance"><span>distance per trip</span>' +
      '<b id="fuel-distance-unit">km</b></label>' +
      '<input class="inp" id="fuel-distance" type="number" inputmode="decimal" step="any" min="0" value="25">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fuel-consumption"><span>consumption</span>' +
      '<b id="fuel-consumption-unit">L/100km</b></label>' +
      '<input class="inp" id="fuel-consumption" type="number" inputmode="decimal" step="any" min="0" value="7.5">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fuel-price"><span>fuel price</span>' +
      '<b id="fuel-price-unit">per litre</b></label>' +
      '<input class="inp" id="fuel-price" type="number" inputmode="decimal" step="any" min="0" value="1.75">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fuel-speed"><span>average speed</span>' +
      '<b id="fuel-speed-unit">km/h</b></label>' +
      '<input class="inp" id="fuel-speed" type="number" inputmode="decimal" step="any" min="0" value="60">' +
      '<p class="hint">Used to work out how much fuel burns in an hour of ' +
      "driving. Put zero to leave it out.</p>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Cost</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="fuel-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="fuel-trip-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>cost per trip</span><b id="fuel-tripcost">—</b></div>' +
      '<div class="stat"><span>fuel per trip</span><b id="fuel-tripfuel">—</b></div>' +
      '<div class="stat"><span id="fuel-hundreds-label">cost per 100 km</span><b id="fuel-hundred">—</b></div>' +
      '<div class="stat"><span>cost per mile</span><b id="fuel-permile">—</b></div>' +
      "</div>" +
      '<div class="field" id="fuel-error" hidden>' +
      '<div class="callout" data-tone="bad" id="fuel-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>over time</span></div>' +
      '<div class="statgrid">' +
      '<div class="stat"><span>cost per week</span><b id="fuel-week">—</b></div>' +
      '<div class="stat"><span>cost per hour of driving</span><b id="fuel-hour">—</b></div>' +
      '<div class="stat"><span>yearly cost</span><b id="fuel-year">—</b></div>' +
      '<div class="stat"><span>fuel a year</span><b id="fuel-yearfuel">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fuel-trips"><span>trips a week</span><b id="fuel-trips-unit">trips</b></label>' +
      '<input class="inp" id="fuel-trips" type="number" inputmode="decimal" step="1" min="0" value="5">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fuel-annual"><span>distance a year</span>' +
      '<b id="fuel-annual-unit">km</b></label>' +
      '<input class="inp" id="fuel-annual" type="number" inputmode="decimal" step="any" min="0" value="15000">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>worked out</span></div>' +
      '<div class="out" id="fuel-detail">—</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Other vehicles</b>' +
      '<span>at the same price and distance</span></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>vehicle</th><th class=\"num\">consumption</th><th class=\"num\">cost per trip</th>" +
      "<th class=\"num\">cost per 100</th>" +
      "</tr></thead><tbody id=\"fuel-vehicles\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      units: root.querySelector("#fuel-units"),
      swap: root.querySelector("#fuel-swap"),
      distance: root.querySelector("#fuel-distance"),
      distanceUnit: root.querySelector("#fuel-distance-unit"),
      consumption: root.querySelector("#fuel-consumption"),
      consumptionUnit: root.querySelector("#fuel-consumption-unit"),
      price: root.querySelector("#fuel-price"),
      priceUnit: root.querySelector("#fuel-price-unit"),
      speed: root.querySelector("#fuel-speed"),
      speedUnit: root.querySelector("#fuel-speed-unit"),
      trips: root.querySelector("#fuel-trips"),
      annual: root.querySelector("#fuel-annual"),
      annualUnit: root.querySelector("#fuel-annual-unit"),
      tripOut: root.querySelector("#fuel-trip-out"),
      tripCost: root.querySelector("#fuel-tripcost"),
      tripFuel: root.querySelector("#fuel-tripfuel"),
      hundredsLabel: root.querySelector("#fuel-hundreds-label"),
      hundred: root.querySelector("#fuel-hundred"),
      perMile: root.querySelector("#fuel-permile"),
      week: root.querySelector("#fuel-week"),
      hour: root.querySelector("#fuel-hour"),
      year: root.querySelector("#fuel-year"),
      yearFuel: root.querySelector("#fuel-yearfuel"),
      error: root.querySelector("#fuel-error"),
      errorText: root.querySelector("#fuel-error-text"),
      detail: root.querySelector("#fuel-detail"),
      vehicles: root.querySelector("#fuel-vehicles"),
      copy: root.querySelector("#fuel-copy")
    };

    var unit = "metric";
    var last = null;

    function fail(msg) {
      el.tripOut.textContent = "—";
      el.tripCost.textContent = "—";
      el.tripFuel.textContent = "—";
      el.hundred.textContent = "—";
      el.perMile.textContent = "—";
      el.week.textContent = "—";
      el.hour.textContent = "—";
      el.year.textContent = "—";
      el.yearFuel.textContent = "—";
      el.detail.textContent = "—";
      el.vehicles.innerHTML = "";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var distance = TK.num(el.distance.value, NaN);
      var consumption = TK.num(el.consumption.value, NaN);
      var price = TK.num(el.price.value, NaN);
      var speed = TK.num(el.speed.value, NaN);
      var trips = TK.num(el.trips.value, NaN);
      var annual = TK.num(el.annual.value, NaN);

      if (!isFinite(distance) || !isFinite(consumption) || !isFinite(price)) {
        fail("Enter a distance, a consumption figure and a fuel price.");
        return;
      }
      if (distance <= 0) {
        fail("The distance has to be more than zero.");
        return;
      }
      if (consumption <= 0) {
        fail("The consumption has to be more than zero.");
        return;
      }
      if (price < 0) {
        fail("The fuel price cannot be negative.");
        return;
      }
      if (!isFinite(speed) || speed < 0) {
        fail("The speed cannot be negative.");
        return;
      }
      if (!isFinite(trips) || trips < 0) {
        fail("The number of trips cannot be negative.");
        return;
      }
      if (!isFinite(annual) || annual < 0) {
        fail("The yearly distance cannot be negative.");
        return;
      }

      /* Work in metric throughout, then convert for display. */
      var km;
      var l100;
      var perLitre;
      var kmh;
      var annualKm;
      if (unit === "metric") {
        km = distance;
        l100 = consumption;
        perLitre = price;
        kmh = speed;
        annualKm = annual;
      } else {
        km = distance * KM_PER_MILE;
        l100 = L100_PER_MPG / consumption;
        perLitre = price / LITRES_PER_GALLON;
        kmh = speed * KM_PER_MILE;
        annualKm = annual * KM_PER_MILE;
      }

      var litresTrip = (km * l100) / 100;
      var costTrip = litresTrip * perLitre;
      var costPerKm = km > 0 ? costTrip / km : 0;
      var costPerMile = costPerKm * KM_PER_MILE;
      /* The headline "per hundred" figure has to be per 100 km in metric and
         per 100 miles in imperial, so it is built in the display unit. */
      var costHundred =
        unit === "metric" ? l100 * perLitre : costPerMile * 100;
      var litresHour = (l100 * kmh) / 100;
      var costHour = litresHour * perLitre;
      var costWeek = costTrip * trips;
      var litresYear = (annualKm * l100) / 100;
      var costYear = litresYear * perLitre;

      var fuelLabel = unit === "metric" ? "L" : "gal";
      var hundredLabel = unit === "metric" ? "cost per 100 km" : "cost per 100 miles";

      el.error.hidden = true;
      el.hundredsLabel.textContent = hundredLabel;
      el.tripOut.textContent = money(costTrip) + " per trip";
      el.tripCost.textContent = money(costTrip);
      el.tripFuel.textContent = num(litresTrip, 2) + " " + fuelLabel;
      el.hundred.textContent = money(costHundred);
      el.perMile.textContent = money(costPerMile, 3);
      el.week.textContent = money(costWeek);
      el.hour.textContent = speed > 0 ? money(costHour) : "no speed given";
      el.year.textContent = money(costYear);
      el.yearFuel.textContent = num(litresYear, 0) + " " + fuelLabel;

      el.detail.textContent =
        (unit === "metric"
          ? "distance " + num(km, 2) + " km"
          : "distance " + num(distance, 2) + " miles (" + num(km, 2) + " km)") +
        "\nconsumption " +
        num(l100, 3) +
        " L/100km" +
        "\nprice " +
        num(perLitre, 4) +
        " per litre" +
        "\nfuel used " +
        num(litresTrip, 3) +
        " L" +
        "\ncost " +
        money(costTrip, 4) +
        "\nper kilometre " +
        money(costPerKm, 4) +
        ", per mile " +
        money(costPerMile, 4) +
        (speed > 0
          ? "\nat " + num(kmh, 1) + " km/h that is " + num(litresHour, 2) + " L an hour"
          : "");

      el.vehicles.innerHTML = VEHICLES.map(function (v) {
        var vLitres = (km * v.l100) / 100;
        var vCost = vLitres * perLitre;
        var vCons =
          unit === "metric" ? num(v.l100, 1) + " L/100km" : num(L100_PER_MPG / v.l100, 1) + " mpg";
        return (
          "<tr><td>" +
          v.name +
          '</td><td class="num">' +
          vCons +
          '</td><td class="num">' +
          money(vCost) +
          '</td><td class="num">' +
          money(v.l100 * perLitre) +
          "</td></tr>"
        );
      }).join("");

      last = {
        costTrip: costTrip,
        litresTrip: litresTrip,
        costHundred: costHundred,
        hundredLabel: hundredLabel,
        costPerMile: costPerMile,
        costWeek: costWeek,
        costHour: costHour,
        costYear: costYear,
        litresYear: litresYear,
        km: km,
        l100: l100
      };
    }

    function setUnit(next) {
      if (next === unit) return;
      var distance = TK.num(el.distance.value, NaN);
      var consumption = TK.num(el.consumption.value, NaN);
      var price = TK.num(el.price.value, NaN);
      var speed = TK.num(el.speed.value, NaN);
      var annual = TK.num(el.annual.value, NaN);

      if (next === "imperial") {
        if (isFinite(distance)) el.distance.value = (distance / KM_PER_MILE).toFixed(2);
        if (isFinite(consumption)) {
          el.consumption.value = (L100_PER_MPG / consumption).toFixed(2);
        }
        if (isFinite(price)) {
          el.price.value = (price * LITRES_PER_GALLON).toFixed(3);
        }
        if (isFinite(speed)) el.speed.value = (speed / KM_PER_MILE).toFixed(1);
        if (isFinite(annual)) el.annual.value = (annual / KM_PER_MILE).toFixed(3);
      } else {
        if (isFinite(distance)) el.distance.value = (distance * KM_PER_MILE).toFixed(2);
        if (isFinite(consumption)) {
          el.consumption.value = (L100_PER_MPG / consumption).toFixed(3);
        }
        if (isFinite(price)) {
          el.price.value = (price / LITRES_PER_GALLON).toFixed(3);
        }
        if (isFinite(speed)) el.speed.value = (speed * KM_PER_MILE).toFixed(1);
        if (isFinite(annual)) el.annual.value = (annual * KM_PER_MILE).toFixed(3);
      }

      unit = next;
      TK.$$("#fuel-units button").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-unit") === unit ? "true" : "false");
      });
      el.distanceUnit.textContent = unit === "metric" ? "km" : "miles";
      el.consumptionUnit.textContent = unit === "metric" ? "L/100km" : "mpg";
      el.priceUnit.textContent = unit === "metric" ? "per litre" : "per gallon";
      el.speedUnit.textContent = unit === "metric" ? "km/h" : "mph";
      el.annualUnit.textContent = unit === "metric" ? "km" : "miles";
    }

    el.units.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-unit]");
      if (!btn) return;
      setUnit(btn.getAttribute("data-unit"));
      paint();
    });

    el.swap.addEventListener("click", function () {
      setUnit(unit === "metric" ? "imperial" : "metric");
      paint();
    });

    ["#fuel-distance", "#fuel-consumption", "#fuel-price", "#fuel-speed",
     "#fuel-trips", "#fuel-annual"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 130));
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Cost per trip: " +
        money(last.costTrip) +
        "\nFuel per trip: " +
        num(last.litresTrip, 2) +
        " L\n" +
        last.hundredLabel +
        ": " +
        money(last.costHundred) +
        "\nCost per mile: " +
        money(last.costPerMile, 3) +
        "\nCost per week: " +
        money(last.costWeek) +
        "\nCost per hour: " +
        money(last.costHour) +
        "\nYearly cost: " +
        money(last.costYear);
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
    "<p><b>The maths.</b> Fuel used is distance times consumption divided by " +
    "100, and cost is that fuel times the price. Cost per 100 km is the " +
    "consumption figure times the price per litre, which is the number worth " +
    "comparing between cars. Cost per hour uses the average speed: at a " +
    "steady speed the engine burns consumption x speed / 100 litres an hour, " +
    "so a slower road uses more fuel an hour at the same distance.</p>" +
    "<p><b>Units.</b> The imperial figures use US gallons and US miles per " +
    "gallon. One US gallon is 3.785411784 litres and 1 mpg is 235.214583 " +
    "L/100km. British gallons and imperial mpg are different again, so a UK " +
    "figure copied from a US source will not agree.</p>" +
    "<p><b>What it leaves out.</b> Real fuel use rises with speed, load, cold " +
    "starts and traffic, so a single consumption figure is an average. The " +
    "vehicle table lists typical road figures for comparison, not test " +
    "results.</p>" +
    "<p><b>Privacy.</b> Everything is calculated in the page. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("fuel", render);
})();
