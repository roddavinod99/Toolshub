/* ==========================================================================
   Devstackio Tools — Carbon Footprint Calculator
   Personal carbon footprint from transport, home energy, diet, and consumption
   with reduction tips. Calculate CO2e emissions and offset options.
   ========================================================================== */

(function () {
  "use strict";

  /* Emission factors (kg CO2e per unit) - 2024 estimates */
  var EMISSIONS = {
    transport: {
      car: { petrol: 0.192, diesel: 0.171, hybrid: 0.120, electric: 0.053 }, // per km
      flight: { domestic: 0.255, shortHaul: 0.154, longHaul: 0.149 }, // per km
      train: { national: 0.041, lightRail: 0.035, underground: 0.028 }, // per km
      bus: { local: 0.103, coach: 0.027 }, // per km
      taxi: 0.209, // per km
      motorbike: 0.114 // per km
    },
    home: {
      electricity: { coal: 0.820, gas: 0.350, solar: 0.048, wind: 0.011, hydro: 0.024, nuclear: 0.012, mixed: 0.400 }, // per kWh
      gas: 0.184, // per kWh
      oil: 0.267, // per kWh
      wood: 0.015 // per kg
    },
    diet: {
      highMeat: 2.6, // kg CO2e per day
      mediumMeat: 2.0,
      lowMeat: 1.7,
      vegetarian: 1.4,
      vegan: 1.1
    },
    consumption: {
      clothing: 1.5, // kg CO2e per $100 spent
      electronics: 3.0,
      furniture: 1.2,
      other: 0.8
    }
  };

  var COUNTRIES = [
    { code: "US", name: "United States", electricityFactor: "mixed" },
    { code: "CA", name: "Canada", electricityFactor: "hydro" },
    { code: "GB", name: "United Kingdom", electricityFactor: "mixed" },
    { code: "AU", name: "Australia", electricityFactor: "coal" },
    { code: "DE", name: "Germany", electricityFactor: "mixed" },
    { code: "FR", name: "France", electricityFactor: "nuclear" },
    { code: "IN", name: "India", electricityFactor: "coal" },
    { code: "CN", name: "China", electricityFactor: "coal" },
    { code: "BR", name: "Brazil", electricityFactor: "hydro" },
    { code: "ZA", name: "South Africa", electricityFactor: "coal" },
    { code: "JP", name: "Japan", electricityFactor: "mixed" },
    { code: "OTHER", name: "Other / Custom", electricityFactor: "mixed" }
  ];

  function fmt(n) {
    if (!isFinite(n)) return "—";
    return n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  function fmtInt(n) {
    if (!isFinite(n)) return "—";
    return n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function calculateTransport(carKm, carType, flightDomestic, flightShort, flightLong, trainKm, busKm, taxiKm, motorbikeKm) {
    var carEf = EMISSIONS.transport.car[carType] || EMISSIONS.transport.car.petrol;
    var total = 0;
    total += carKm * carEf;
    total += flightDomestic * EMISSIONS.transport.flight.domestic;
    total += flightShort * EMISSIONS.transport.flight.shortHaul;
    total += flightLong * EMISSIONS.transport.flight.longHaul;
    total += trainKm * EMISSIONS.transport.train.national;
    total += busKm * EMISSIONS.transport.bus.local;
    total += taxiKm * EMISSIONS.transport.taxi;
    total += motorbikeKm * EMISSIONS.transport.motorbike;
    return round1(total);
  }

  function calculateHome(electricity, electricityType, gas, oil, wood) {
    var elecEf = EMISSIONS.home.electricity[electricityType] || EMISSIONS.home.electricity.mixed;
    var total = 0;
    total += electricity * elecEf;
    total += gas * EMISSIONS.home.gas;
    total += oil * EMISSIONS.home.oil;
    total += wood * EMISSIONS.home.wood;
    return round1(total);
  }

  function calculateDiet(dietType, people) {
    var dietEf = EMISSIONS.diet[dietType] || EMISSIONS.diet.mediumMeat;
    return round1(dietEf * people * 365);
  }

  function calculateConsumption(clothing, electronics, furniture, other) {
    var total = 0;
    total += (clothing / 100) * EMISSIONS.consumption.clothing;
    total += (electronics / 100) * EMISSIONS.consumption.electronics;
    total += (furniture / 100) * EMISSIONS.consumption.furniture;
    total += (other / 100) * EMISSIONS.consumption.other;
    return round1(total);
  }

  function getReductionTips(breakdown) {
    var tips = [];
    var total = breakdown.transport + breakdown.home + breakdown.diet + breakdown.consumption;

    if (breakdown.transport > total * 0.3) {
      tips.push({
        title: "Reduce car travel",
        impact: "High",
        desc: "Switch to public transport, cycle, or carpool for commutes. Consider an EV for your next vehicle."
      });
    }
    if (breakdown.home > total * 0.25) {
      tips.push({
        title: "Improve home energy efficiency",
        impact: "High",
        desc: "Switch to renewable energy provider, add insulation, use LED bulbs, lower thermostat by 1°C."
      });
    }
    if (breakdown.diet > total * 0.2) {
      tips.push({
        title: "Shift toward plant-based meals",
        impact: "Medium",
        desc: "Try Meatless Mondays, reduce beef/lamb, choose poultry or plant proteins. Food waste reduction also helps."
      });
    }
    if (breakdown.consumption > total * 0.15) {
      tips.push({
        title: "Buy less, buy better",
        impact: "Medium",
        desc: "Repair instead of replace, buy second-hand, choose durable goods. Avoid fast fashion and unnecessary electronics."
      });
    }
    tips.push({
      title: "Offset remaining emissions",
      impact: "Variable",
      desc: "Support verified carbon offset projects (reforestation, renewable energy, methane capture). Look for Gold Standard or VCS certification."
    });
    return tips;
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--even">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Your Lifestyle</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="cf-country"><span>country</span></label>' +
      '<select class="sel" id="cf-country">' +
      COUNTRIES.map(function(c) { return '<option value="'+c.code+'"'+(c.code==="US"?" selected":"")+'>'+c.name+'</option>'; }).join('') +
      '</select>' +
      '</div>' +

      '<div class="field" id="cf-household-wrapper">' +
      '<label class="lbl" for="cf-household"><span>household size</span></label>' +
      '<input class="inp" id="cf-household" type="number" step="1" min="1" max="20" value="1">' +
      '<p class="hint">Results are per person. Household emissions are divided equally.</p>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>Transport</span></div>' +
      '<div class="seg-b">' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="cf-car-km"><span>car km/year</span></label><input class="inp" id="cf-car-km" type="number" step="100" min="0" placeholder="15000"></div>' +
      '<div class="field"><label class="lbl" for="cf-car-type"><span>car type</span></label><select class="sel" id="cf-car-type"><option value="petrol">Petrol</option><option value="diesel">Diesel</option><option value="hybrid">Hybrid</option><option value="electric">Electric</option></select></div>' +
      '</div>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="cf-flight-dom"><span>domestic flight km</span></label><input class="inp" id="cf-flight-dom" type="number" step="100" min="0" placeholder="0"></div>' +
      '<div class="field"><label class="lbl" for="cf-flight-short"><span>short-haul flight km (<3700km)</span></label><input class="inp" id="cf-flight-short" type="number" step="100" min="0" placeholder="0"></div>' +
      '</div>' +
      '<div class="field"><label class="lbl" for="cf-flight-long"><span>long-haul flight km (>3700km)</span></label><input class="inp" id="cf-flight-long" type="number" step="100" min="0" placeholder="0"></div>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="cf-train"><span>train km/year</span></label><input class="inp" id="cf-train" type="number" step="100" min="0" placeholder="0"></div>' +
      '<div class="field"><label class="lbl" for="cf-bus"><span>bus km/year</span></label><input class="inp" id="cf-bus" type="number" step="100" min="0" placeholder="0"></div>' +
      '</div>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="cf-taxi"><span>taxi/ride-share km</span></label><input class="inp" id="cf-taxi" type="number" step="10" min="0" placeholder="0"></div>' +
      '<div class="field"><label class="lbl" for="cf-motorbike"><span>motorbike km</span></label><input class="inp" id="cf-motorbike" type="number" step="100" min="0" placeholder="0"></div>' +
      '</div>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>Home Energy</span></div>' +
      '<div class="seg-b">' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="cf-electricity"><span>electricity (kWh/year)</span></label><input class="inp" id="cf-electricity" type="number" step="100" min="0" placeholder="5000"></div>' +
      '<div class="field"><label class="lbl" for="cf-elec-type"><span>grid type</span></label><select class="sel" id="cf-elec-type"><option value="coal">Coal-heavy</option><option value="gas">Gas-heavy</option><option value="mixed" selected>Mixed (avg)</option><option value="solar">Solar</option><option value="wind">Wind</option><option value="hydro">Hydro</option><option value="nuclear">Nuclear</option></select></div>' +
      '</div>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="cf-gas"><span>natural gas (kWh/year)</span></label><input class="inp" id="cf-gas" type="number" step="100" min="0" placeholder="0"></div>' +
      '<div class="field"><label class="lbl" for="cf-oil"><span>heating oil (liters/year)</span></label><input class="inp" id="cf-oil" type="number" step="10" min="0" placeholder="0"></div>' +
      '</div>' +
      '<div class="field"><label class="lbl" for="cf-wood"><span>wood/pellets (kg/year)</span></label><input class="inp" id="cf-wood" type="number" step="10" min="0" placeholder="0"></div>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>Diet</span></div>' +
      '<div class="seg-b">' +
      '<div class="field">' +
      '<label class="lbl" for="cf-diet"><span>diet type</span></label>' +
      '<select class="sel" id="cf-diet">' +
      '<option value="highMeat">High meat (daily beef/lamb)</option>' +
      '<option value="mediumMeat" selected>Medium meat (regular meat)</option>' +
      '<option value="lowMeat">Low meat (occasional meat)</option>' +
      '<option value="vegetarian">Vegetarian</option>' +
      '<option value="vegan">Vegan</option>' +
      '</select>' +
      '<p class="hint">Per person in household.</p>' +
      '</div>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>Consumption (annual spend)</span></div>' +
      '<div class="seg-b">' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="cf-clothing"><span>clothing ($)</span></label><input class="inp" id="cf-clothing" type="number" step="10" min="0" placeholder="500"></div>' +
      '<div class="field"><label class="lbl" for="cf-electronics"><span>electronics ($)</span></label><input class="inp" id="cf-electronics" type="number" step="10" min="0" placeholder="500"></div>' +
      '</div>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="cf-furniture"><span>furniture ($)</span></label><input class="inp" id="cf-furniture" type="number" step="10" min="0" placeholder="200"></div>' +
      '<div class="field"><label class="lbl" for="cf-other"><span>other goods ($)</span></label><input class="inp" id="cf-other" type="number" step="10" min="0" placeholder="1000"></div>' +
      '</div>' +
      '</div>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="cf-calc">Calculate Footprint</button>' +
      '<button class="btn" type="button" id="cf-copy">Copy result</button>' +
      '<button class="btn" type="button" id="cf-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="cf-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Estimates based on 2024 IPCC and national emission factors. ' +
      'Actual footprint varies by specific habits, locations, and supply chains. ' +
      'Use as a guide for reduction priorities.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Your Carbon Footprint</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" id="cf-result" hidden>' +
      '<div class="stat stat--sig"><span>Total CO₂e</span><b id="cf-total">—</b></div>' +
      '<div class="stat"><span>Transport</span><b id="cf-transport">—</b></div>' +
      '<div class="stat"><span>Home Energy</span><b id="cf-home">—</b></div>' +
      '<div class="stat"><span>Diet</span><b id="cf-diet-out">—</b></div>' +
      '<div class="stat"><span>Consumption</span><b id="cf-consumption">—</b></div>' +
      '<div class="stat"><span>Per capita (household)</span><b id="cf-per-capita">—</b></div>' +
      '</div>' +

      '<div class="meter" id="cf-meter" data-tone="warn" style="margin-top:12px"><i></i></div>' +
      '<div class="meter-legend"><span>0 t</span><span>Avg: 16 t</span><span>Target: 2 t</span></div>' +

      '<div class="callout" data-tone="ok" id="cf-breakdown" hidden>' +
      '<strong>Breakdown (% of total)</strong>' +
      '<div class="statgrid" id="cf-breakdown-grid"></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="cf-tips" hidden>' +
      '<strong>Reduction Tips</strong>' +
      '<div id="cf-tips-list"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="cf-empty">' +
      'Fill in your lifestyle details and click Calculate Footprint.' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="cf-offset"><span>carbon offset cost (estimate)</span></label>' +
      '<div class="statgrid" id="cf-offset" hidden>' +
      '<div class="stat"><span>At $15/t</span><b id="cf-offset-15">—</b></div>' +
      '<div class="stat"><span>At $25/t</span><b id="cf-offset-25">—</b></div>' +
      '<div class="stat"><span>At $50/t</span><b id="cf-offset-50">—</b></div>' +
      '</div>' +
      '<p class="hint">Typical verified offset prices. Choose Gold Standard/VCS projects.</p>' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      country: root.querySelector("#cf-country"),
      household: root.querySelector("#cf-household"),
      carKm: root.querySelector("#cf-car-km"),
      carType: root.querySelector("#cf-car-type"),
      flightDom: root.querySelector("#cf-flight-dom"),
      flightShort: root.querySelector("#cf-flight-short"),
      flightLong: root.querySelector("#cf-flight-long"),
      train: root.querySelector("#cf-train"),
      bus: root.querySelector("#cf-bus"),
      taxi: root.querySelector("#cf-taxi"),
      motorbike: root.querySelector("#cf-motorbike"),
      electricity: root.querySelector("#cf-electricity"),
      elecType: root.querySelector("#cf-elec-type"),
      gas: root.querySelector("#cf-gas"),
      oil: root.querySelector("#cf-oil"),
      wood: root.querySelector("#cf-wood"),
      diet: root.querySelector("#cf-diet"),
      clothing: root.querySelector("#cf-clothing"),
      electronics: root.querySelector("#cf-electronics"),
      furniture: root.querySelector("#cf-furniture"),
      other: root.querySelector("#cf-other"),
      calc: root.querySelector("#cf-calc"),
      copy: root.querySelector("#cf-copy"),
      reset: root.querySelector("#cf-reset"),
      disclaimer: root.querySelector("#cf-disclaimer"),
      result: root.querySelector("#cf-result"),
      total: root.querySelector("#cf-total"),
      transport: root.querySelector("#cf-transport"),
      home: root.querySelector("#cf-home"),
      dietOut: root.querySelector("#cf-diet-out"),
      consumption: root.querySelector("#cf-consumption"),
      perCapita: root.querySelector("#cf-per-capita"),
      meter: root.querySelector("#cf-meter"),
      breakdown: root.querySelector("#cf-breakdown"),
      breakdownGrid: root.querySelector("#cf-breakdown-grid"),
      tips: root.querySelector("#cf-tips"),
      tipsList: root.querySelector("#cf-tips-list"),
      empty: root.querySelector("#cf-empty"),
      offset: root.querySelector("#cf-offset"),
      offset15: root.querySelector("#cf-offset-15"),
      offset25: root.querySelector("#cf-offset-25"),
      offset50: root.querySelector("#cf-offset-50")
    };

    function getNum(id) {
      return parseFloat(el[id].value) || 0;
    }

    function calculate() {
      var household = parseInt(el.household.value) || 1;

      var transport = calculateTransport(
        getNum("carKm"), el.carType.value,
        getNum("flightDom"), getNum("flightShort"), getNum("flightLong"),
        getNum("train"), getNum("bus"), getNum("taxi"), getNum("motorbike")
      );

      var country = COUNTRIES.find(function(c) { return c.code === el.country.value; });
      var elecType = country ? country.electricityFactor : el.elecType.value;
      if (["coal","gas","solar","wind","hydro","nuclear","mixed"].includes(el.elecType.value)) {
        elecType = el.elecType.value;
      }

      var home = calculateHome(
        getNum("electricity"), elecType,
        getNum("gas"), getNum("oil"), getNum("wood")
      );

      var diet = calculateDiet(el.diet.value, household);

      var consumption = calculateConsumption(
        getNum("clothing"), getNum("electronics"), getNum("furniture"), getNum("other")
      );

      var total = round1(transport + home + diet + consumption);
      var perCapita = household > 1 ? round1(total / household) : total;

      showResult({
        total: total,
        transport: transport,
        home: home,
        diet: diet,
        consumption: consumption,
        perCapita: perCapita,
        household: household
      });

      showBreakdown({ transport: transport, home: home, diet: diet, consumption: consumption }, total);
      showTips({ transport: transport, home: home, diet: diet, consumption: consumption }, total);
      showOffset(total);
    }

    function showResult(res) {
      el.empty.hidden = true;
      el.result.hidden = false;
      el.total.textContent = fmt(res.total) + " kg CO₂e/yr";
      el.transport.textContent = fmt(res.transport) + " kg";
      el.home.textContent = fmt(res.home) + " kg";
      el.dietOut.textContent = fmt(res.diet) + " kg";
      el.consumption.textContent = fmt(res.consumption) + " kg";
      el.perCapita.textContent = fmt(res.perCapita) + " kg";

      var pct = Math.min(100, (res.perCapita / 2000) * 100); // Target 2t = 2000 kg
      el.meter.querySelector("i").style.width = pct + "%";
      if (res.perCapita <= 2000) el.meter.dataset.tone = "ok";
      else if (res.perCapita <= 8000) el.meter.dataset.tone = "warn";
      else el.meter.dataset.tone = "bad";

      el.disclaimer.hidden = false;
      el.offset.hidden = false;
    }

    function showBreakdown(b, total) {
      if (total === 0) return;
      var html = '';
      html += '<div class="stat"><span>Transport</span><b>' + fmt(b.transport) + ' kg (' + round1(b.transport/total*100) + '%)</b></div>';
      html += '<div class="stat"><span>Home Energy</span><b>' + fmt(b.home) + ' kg (' + round1(b.home/total*100) + '%)</b></div>';
      html += '<div class="stat"><span>Diet</span><b>' + fmt(b.diet) + ' kg (' + round1(b.diet/total*100) + '%)</b></div>';
      html += '<div class="stat"><span>Consumption</span><b>' + fmt(b.consumption) + ' kg (' + round1(b.consumption/total*100) + '%)</b></div>';
      el.breakdownGrid.innerHTML = html;
      el.breakdown.hidden = false;
    }

    function showTips(breakdown, total) {
      var tips = getReductionTips(breakdown);
      var html = tips.map(function(t) {
        return '<div class="callout" data-tone="ok" style="margin-bottom:8px;padding:10px">' +
          '<strong>' + t.title + ' (' + t.impact + ' impact)</strong><br>' +
          t.desc + '</div>';
      }).join('');
      el.tipsList.innerHTML = html;
      el.tips.hidden = false;
    }

    function showOffset(total) {
      var tonnes = total / 1000;
      el.offset15.textContent = "$" + fmt(round1(tonnes * 15)) + "/yr";
      el.offset25.textContent = "$" + fmt(round1(tonnes * 25)) + "/yr";
      el.offset50.textContent = "$" + fmt(round1(tonnes * 50)) + "/yr";
    }

    function reset() {
      el.carKm.value = ""; el.flightDom.value = ""; el.flightShort.value = ""; el.flightLong.value = "";
      el.train.value = ""; el.bus.value = ""; el.taxi.value = ""; el.motorbike.value = "";
      el.electricity.value = ""; el.gas.value = ""; el.oil.value = ""; el.wood.value = "";
      el.clothing.value = ""; el.electronics.value = ""; el.furniture.value = ""; el.other.value = "";
      el.household.value = "1";
      el.result.hidden = true;
      el.breakdown.hidden = true;
      el.tips.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
      el.offset.hidden = true;
      el.meter.querySelector("i").style.width = "0%";
      el.meter.dataset.tone = "warn";
    }

    el.calc.addEventListener("click", calculate);
    el.copy.addEventListener("click", function () {
      if (!el.result.hidden) TK.copyFrom(el.copy, "Carbon footprint: " + el.total.textContent);
    });
    el.reset.addEventListener("click", reset);

    [el.carKm, el.flightDom, el.flightShort, el.flightLong, el.train, el.bus, el.electricity].forEach(function(input) {
      input.addEventListener("keydown", function(e) { if (e.key === "Enter") calculate(); });
    });

    el.disclaimer.hidden = true;
    el.offset.hidden = true;
  }

  TK.mount("carbon-footprint", render);
})();
