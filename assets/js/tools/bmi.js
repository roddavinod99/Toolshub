/* ==========================================================================
   Devstackio Tools — BMI calculator
   Complete independent rewrite. Zero code carried over from the previous
   version. Adult BMI with metric/imperial entry, WHO and Asian cut-offs,
   BMI Prime, healthy weight range, waist-to-height ratio, ponderal index,
   age/sex profile, health-risk context, child/teen guidance. Client-side
   only. Formulas verified against WHO and CDC references.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- authoritative references ---------- */
  /* WHO: BMI = weight(kg) / height(m)^2. Overweight >= 25, obese >= 30.
     CDC: imperial form BMI = 703 * weight(lb) / height(in)^2.
     NHS: waist-to-height ratio target < 0.5. Asian cut-offs per WHO guidance
     that some Asian populations face higher risk at lower BMI. */

  var KG_PER_LB = 0.45359237;
  var CM_PER_IN = 2.54;
  var IN_PER_FT = 12;
  var PRIME_DENOMINATOR = 25;
  var WAIST_RATIO_TARGET = 0.5;

  var LIMITS = {
    metric: { maxKg: 300, maxCm: 270 },
    imperial: { maxLb: 660, minIn: 24, maxIn: 108 }
  };

  /* ---------- band tables (WHO and Asian cut-offs) ---------- */

  var BANDS_WHO = [
    { lo: 0, hi: 16, name: "Severe thinness", tone: "bad" },
    { lo: 16, hi: 17, name: "Moderate thinness", tone: "bad" },
    { lo: 17, hi: 18.5, name: "Mild thinness", tone: "warn" },
    { lo: 18.5, hi: 25, name: "Healthy weight", tone: "ok" },
    { lo: 25, hi: 30, name: "Overweight", tone: "signal" },
    { lo: 30, hi: 35, name: "Obesity class I", tone: "bad" },
    { lo: 35, hi: 40, name: "Obesity class II", tone: "bad" },
    { lo: 40, hi: null, name: "Obesity class III", tone: "bad" }
  ];

  var BANDS_ASIA = [
    { lo: 0, hi: 18.5, name: "Underweight", tone: "warn" },
    { lo: 18.5, hi: 23, name: "Healthy weight", tone: "ok" },
    { lo: 23, hi: 27.5, name: "Overweight", tone: "signal" },
    { lo: 27.5, hi: 32.5, name: "Obesity class I", tone: "bad" },
    { lo: 32.5, hi: 37.5, name: "Obesity class II", tone: "bad" },
    { lo: 37.5, hi: null, name: "Obesity class III", tone: "bad" }
  ];

  var RISK_NOTES = {
    "Severe thinness": "Very low body weight. May indicate malnutrition or an underlying condition. Medical assessment is advised.",
    "Moderate thinness": "Low body weight. Can raise risk of osteoporosis, anaemia, and weakened immunity.",
    "Mild thinness": "Slightly below the healthy range. Usually not a concern, but discuss with a clinician if you have symptoms.",
    "Healthy weight": "Lower risk of weight-related health conditions.",
    "Overweight": "Increased risk of high blood pressure, high cholesterol, type 2 diabetes, and heart disease.",
    "Obesity class I": "Significantly increased risk of type 2 diabetes, heart disease, stroke, and certain cancers.",
    "Obesity class II": "High risk of weight-related health conditions. Medical support is recommended.",
    "Obesity class III": "Very high risk. Clinical weight management is advised."
  };

  var CHILD_TEEN_NOTE =
    "For ages 2–19, BMI is read against age- and sex-specific percentiles on CDC " +
    "growth charts, not adult bands. Speak with a paediatrician for an assessment.";

  var LIMITS_NOTE =
    "<b>Read this first.</b> BMI is a population screen, not a diagnosis. It " +
    "cannot tell muscle from fat, so athletes and muscular people read high. " +
    "It is not for children, teenagers or pregnancy, and it does not show " +
    "where you carry fat. Waist-to-height helps with that.";

  /* ---------- calculations ---------- */

  function metricBmi(kg, cm) {
    var m = cm / 100;
    if (!isFinite(m) || m <= 0) return null;
    return kg / (m * m);
  }

  function imperialBmi(lb, totalIn) {
    if (!isFinite(totalIn) || totalIn <= 0) return null;
    return (703 * lb) / (totalIn * totalIn);
  }

  function ponderalIndex(kg, cm) {
    var m = cm / 100;
    if (!isFinite(m) || m <= 0) return null;
    return kg / (m * m * m);
  }

  function findBand(bmi, table) {
    for (var i = 0; i < table.length; i++) {
      if (table[i].hi === null || bmi < table[i].hi) {
        return table[i];
      }
    }
    return table[table.length - 1];
  }

  function healthySpanKg(cm, table) {
    var m = cm / 100;
    var lo = 18.5 * m * m;
    var hi = table === BANDS_ASIA ? 22.9 * m * m : 24.9 * m * m;
    return { lo: lo, hi: hi, unit: "kg" };
  }

  function healthySpanLb(totalIn, table) {
    var lo = (18.5 * totalIn * totalIn) / 703;
    var hi = table === BANDS_ASIA ? (22.9 * totalIn * totalIn) / 703 : (24.9 * totalIn * totalIn) / 703;
    return { lo: lo, hi: hi, unit: "lb" };
  }

  function primeOf(bmi) {
    if (!isFinite(bmi)) return null;
    return bmi / PRIME_DENOMINATOR;
  }

  function waistRatio(waist, height) {
    if (!isFinite(waist) || waist <= 0 || !isFinite(height) || height <= 0) return null;
    return waist / height;
  }

  /* ---------- UI build ---------- */

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Enter your figures</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="bmi-toggle-units">switch units</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="bmi-reset">reset</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>units</span></div>' +
      '<div class="seg" id="bmi-unit-seg">' +
      '<button type="button" data-unit="metric" aria-pressed="true">metric</button>' +
      '<button type="button" data-unit="imperial" aria-pressed="false">imperial</button>' +
      "</div>" +
      "</div>" +
      '<div class="field" id="bmi-mode">' +
      '<div class="lbl"><span>group</span></div>' +
      '<div class="seg" id="bmi-mode-seg">' +
      '<button type="button" data-mode="adult" aria-pressed="true">adult</button>' +
      '<button type="button" data-mode="youth" aria-pressed="false">child / teen</button>' +
      "</div>" +
      "</div>" +
      '<div class="grid3" id="bmi-profile">' +
      '<div class="field">' +
      '<label class="lbl" for="bmi-age-yrs"><span>age</span><b>years</b></label>' +
      '<input class="inp" id="bmi-age-yrs" type="number" inputmode="numeric" step="1" min="0" max="120" value="30" aria-label="age in years">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="bmi-sex"><span>sex</span></label>' +
      '<div class="seg" id="bmi-sex-seg">' +
      '<button type="button" data-sex="male" aria-pressed="true">male</button>' +
      '<button type="button" data-sex="female" aria-pressed="false">female</button>' +
      '<button type="button" data-sex="other" aria-pressed="false">other</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="field" id="bmi-ethnicity">' +
      '<label class="lbl" for="bmi-ethnicity"><span>ethnicity</span></label>' +
      '<div class="seg" id="bmi-ethnicity-seg">' +
      '<button type="button" data-eth="who" aria-pressed="true">WHO standard</button>' +
      '<button type="button" data-eth="asia" aria-pressed="false">Asian cut-offs</button>' +
      "</div>" +
      "</div>" +
      '<div class="field" id="bmi-metric-box">' +
      '<label class="lbl" for="bmi-kg"><span>weight</span><b>kg</b></label>' +
      '<input class="inp" id="bmi-kg" type="number" inputmode="decimal" step="0.1" min="0" value="70" aria-label="weight in kilograms">' +
      '<label class="lbl" for="bmi-cm" style="margin-top:12px"><span>height</span><b>cm</b></label>' +
      '<input class="inp" id="bmi-cm" type="number" inputmode="decimal" step="0.1" min="0" value="175" aria-label="height in centimetres">' +
      "</div>" +
      '<div class="field" id="bmi-imperial-box" hidden>' +
      '<label class="lbl" for="bmi-lb"><span>weight</span><b>lb</b></label>' +
      '<input class="inp" id="bmi-lb" type="number" inputmode="decimal" step="0.1" min="0" value="154" aria-label="weight in pounds">' +
      '<label class="lbl" for="bmi-ft" style="margin-top:12px"><span>height</span><b>ft / in</b></label>' +
      '<div class="grid2">' +
      '<input class="inp" id="bmi-ft" type="number" inputmode="numeric" step="1" min="0" value="5" aria-label="height, feet">' +
      '<input class="inp" id="bmi-in" type="number" inputmode="numeric" step="1" min="0" max="11" value="9" aria-label="height, inches">' +
      "</div>" +
      "</div>" +
      '<div class="field" id="bmi-waist-box">' +
      '<label class="lbl" for="bmi-waist"><span>waist</span><b id="bmi-waist-unit">cm</b></label>' +
      '<input class="inp" id="bmi-waist" type="number" inputmode="decimal" step="0.1" min="0" aria-label="waist measurement">' +
      "</div>" +
      '<p class="hint" id="bmi-formula-hint">BMI = weight in kilograms / (height in metres)².</p>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="bmi-download-result">download</button><button class="btn btn--quiet btn--sm" type="button" id="bmi-copy-result">copy</button></div>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out-line"><span>body mass index</span><b id="bmi-result">—</b></div>' +
      '<div class="out-line"><span>category</span><b id="bmi-category">—</b></div>' +
      '<div class="out-line"><span>BMI Prime</span><b id="bmi-prime">—</b></div>' +
      '<div class="out-line"><span>healthy weight for this height</span><b id="bmi-healthy-span">—</b></div>' +
      '<div class="out-line"><span>waist-to-height ratio</span><b id="bmi-waist-ratio">—</b></div>' +
      '<div class="out-line"><span>ponderal index</span><b id="bmi-ponderal">—</b></div>' +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>position on scale</span><b id="bmi-scale-readout">—</b></div>' +
      '<div class="meter" id="bmi-scale-meter" data-tone="ok"><i></i></div>' +
      '<div class="meter-legend"><span>10</span><span>18.5</span><span>25</span><span>30</span><span>40</span></div>' +
      "</div>" +
      '<div class="field" id="bmi-error-box" hidden>' +
      '<div class="callout" data-tone="bad" id="bmi-error-msg">—</div>' +
      "</div>" +
      '<div class="field" id="bmi-risk-box">' +
      '<div class="lbl"><span>what this means</span></div>' +
      '<div class="callout" data-tone="ok" id="bmi-risk-msg">—</div>' +
      "</div>" +
      '<div class="field" id="bmi-youth-box" hidden>' +
      '<div class="callout" data-tone="warn" id="bmi-youth-msg">' +
      CHILD_TEEN_NOTE +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>breakdown</span></div>' +
      '<div class="out" id="bmi-breakdown">—</div>' +
      "</div>" +
      '<div class="field" id="bmi-limits-box" style="margin-top:14px">' +
      '<div class="callout" data-tone="warn" id="bmi-limits-msg">' +
      LIMITS_NOTE +
      "</div>" +
      "</div>" +
      '</div>' +
      '<div class="pane-h"><b>Adult reference bands</b></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>category</th><th class=\"num\">BMI</th>" +
      "</tr></thead><tbody id=" +
      '"bmi-band-rows"' +
      "></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var els = {
      unitSeg: root.querySelector("#bmi-unit-seg"),
      modeSeg: root.querySelector("#bmi-mode-seg"),
      ageIn: root.querySelector("#bmi-age-yrs"),
      sexSeg: root.querySelector("#bmi-sex-seg"),
      ethSeg: root.querySelector("#bmi-ethnicity-seg"),
      profileBox: root.querySelector("#bmi-profile"),
      ethnicityBox: root.querySelector("#bmi-ethnicity"),
      metricBox: root.querySelector("#bmi-metric-box"),
      imperialBox: root.querySelector("#bmi-imperial-box"),
      kg: root.querySelector("#bmi-kg"),
      cm: root.querySelector("#bmi-cm"),
      lb: root.querySelector("#bmi-lb"),
      ft: root.querySelector("#bmi-ft"),
      inches: root.querySelector("#bmi-in"),
      waistBox: root.querySelector("#bmi-waist-box"),
      waist: root.querySelector("#bmi-waist"),
      waistUnitLabel: root.querySelector("#bmi-waist-unit"),
      hint: root.querySelector("#bmi-formula-hint"),
      result: root.querySelector("#bmi-result"),
      category: root.querySelector("#bmi-category"),
      prime: root.querySelector("#bmi-prime"),
      healthySpan: root.querySelector("#bmi-healthy-span"),
      waistRatioEl: root.querySelector("#bmi-waist-ratio"),
      ponderal: root.querySelector("#bmi-ponderal"),
      errorBox: root.querySelector("#bmi-error-box"),
      errorMsg: root.querySelector("#bmi-error-msg"),
      riskBox: root.querySelector("#bmi-risk-box"),
      riskMsg: root.querySelector("#bmi-risk-msg"),
      youthBox: root.querySelector("#bmi-youth-box"),
      scaleReadout: root.querySelector("#bmi-scale-readout"),
      scaleMeter: root.querySelector("#bmi-scale-meter"),
      breakdown: root.querySelector("#bmi-breakdown"),
      bandRows: root.querySelector("#bmi-band-rows"),
      toggleBtn: root.querySelector("#bmi-toggle-units"),
      resetBtn: root.querySelector("#bmi-reset"),
      copyBtn: root.querySelector("#bmi-copy-result"),
      downloadBtn: root.querySelector("#bmi-download-result")
    };

    var state = {
      unit: "metric",
      mode: "adult",
      sex: "male",
      ethnicity: "who",
      cached: null
    };

    /* ---------- rendering helpers ---------- */

    function applyUnit(next) {
      state.unit = next;
      els.unitSeg.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-unit") === next ? "true" : "false");
      });
      els.metricBox.hidden = next !== "metric";
      els.imperialBox.hidden = next !== "imperial";
      els.waistUnitLabel.textContent = next === "metric" ? "cm" : "in";
      els.hint.textContent = next === "metric"
        ? "BMI = weight in kilograms / (height in metres)²."
        : "BMI = 703 × weight in pounds / (height in inches)².";
      compute();
    }

    function applyMode(next) {
      state.mode = next;
      els.modeSeg.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-mode") === next ? "true" : "false");
      });
      els.profileBox.hidden = next !== "adult";
      els.ethnicityBox.hidden = next !== "adult";
      els.youthBox.hidden = next !== "youth";
      els.riskBox.hidden = next !== "adult";
      compute();
    }

    function applySex(next) {
      state.sex = next;
      els.sexSeg.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-sex") === next ? "true" : "false");
      });
    }

    function applyEthnicity(next) {
      state.ethnicity = next;
      els.ethSeg.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-eth") === next ? "true" : "false");
      });
      renderBands(next === "asia" ? BANDS_ASIA : BANDS_WHO);
      compute();
    }

    function renderBands(table) {
      var html = "";
      for (var i = 0; i < table.length; i++) {
        var row = table[i];
        var hi = row.hi === null ? "≥ " + row.lo : row.lo + " – " + row.hi;
        html += "<tr><td>" + row.name + "</td><td class=\"num\">" + hi + "</td></tr>";
      }
      els.bandRows.innerHTML = html;
    }

    function readInputs() {
      var fig;
      if (state.unit === "metric") {
        var kg = TK.num(els.kg.value, NaN);
        var cm = TK.num(els.cm.value, NaN);
        if (!isFinite(kg) || !isFinite(cm)) return null;
        fig = { kg: kg, cm: cm, totalIn: (cm / 100) * 39.37007874015748, system: "metric" };
      } else {
        var lb = TK.num(els.lb.value, NaN);
        var ft = TK.num(els.ft.value, NaN);
        var inch = TK.num(els.inches.value, 0);
        if (!isFinite(lb) || !isFinite(ft) || !isFinite(inch)) return null;
        var totalIn = ft * IN_PER_FT + inch;
        fig = { lb: lb, totalIn: totalIn, kg: lb * KG_PER_LB, cm: totalIn * CM_PER_IN, system: "imperial" };
      }
      return fig;
    }

    function readWaist(fig) {
      var w = TK.num(els.waist.value, NaN);
      if (!isFinite(w) || w <= 0) return null;
      if (state.unit === "metric") {
        return { value: w, unit: "cm", ratio: w / fig.cm };
      }
      return { value: w, unit: "in", ratio: w / fig.totalIn };
    }

    function clearOutputs() {
      els.result.textContent = "—";
      els.category.textContent = "—";
      els.prime.textContent = "—";
      els.healthySpan.textContent = "—";
      els.waistRatioEl.textContent = "—";
      els.ponderal.textContent = "—";
      els.scaleReadout.textContent = "—";
      els.scaleMeter.firstElementChild.style.width = "0%";
      els.breakdown.textContent = "—";
      els.riskMsg.textContent = "—";
      els.errorBox.hidden = true;
      els.riskBox.hidden = true;
      els.youthBox.hidden = true;
    }

    function compute() {
      if (state.mode === "youth") {
        clearOutputs();
        els.youthBox.hidden = false;
        els.scaleMeter.firstElementChild.style.width = "0%";
        els.scaleReadout.textContent = "Youth — use CDC growth charts";
        state.cached = null;
        return;
      }

      var fig = readInputs();
      if (!fig) {
        clearOutputs();
        els.errorBox.hidden = false;
        els.errorMsg.textContent = "Enter a weight and a height to see the index.";
        state.cached = null;
        return;
      }

      if (state.unit === "metric") {
        if (fig.kg <= 0 || fig.kg > LIMITS.metric.maxKg) {
          clearOutputs();
          els.errorBox.hidden = false;
          els.errorMsg.textContent = "Weight must be between 0 and 300 kg.";
          state.cached = null;
          return;
        }
        if (fig.cm <= 0 || fig.cm > LIMITS.metric.maxCm) {
          clearOutputs();
          els.errorBox.hidden = false;
          els.errorMsg.textContent = "Height must be between 0 and 270 cm.";
          state.cached = null;
          return;
        }
      } else {
        if (fig.lb <= 0 || fig.lb > LIMITS.imperial.maxLb) {
          clearOutputs();
          els.errorBox.hidden = false;
          els.errorMsg.textContent = "Weight must be between 0 and 660 lb.";
          state.cached = null;
          return;
        }
        if (fig.totalIn < LIMITS.imperial.minIn || fig.totalIn > LIMITS.imperial.maxIn) {
          clearOutputs();
          els.errorBox.hidden = false;
          els.errorMsg.textContent = "Height must be between 2 feet and 9 feet.";
          state.cached = null;
          return;
        }
      }

      var table = state.ethnicity === "asia" ? BANDS_ASIA : BANDS_WHO;
      var bmi = state.unit === "metric"
        ? metricBmi(fig.kg, fig.cm)
        : imperialBmi(fig.lb, fig.totalIn);
      if (!bmi || !isFinite(bmi)) {
        clearOutputs();
        els.errorBox.hidden = false;
        els.errorMsg.textContent = "Could not work out the index from those figures.";
        state.cached = null;
        return;
      }

      var band = findBand(bmi, table);
      var span = state.unit === "metric"
        ? healthySpanKg(fig.cm, table)
        : healthySpanLb(fig.totalIn, table);
      var waist = readWaist(fig);
      var prime = primeOf(bmi);
      var pi = ponderalIndex(fig.kg, fig.cm);
      var age = TK.num(els.ageIn.value, NaN);

      els.errorBox.hidden = true;
      els.riskBox.hidden = false;
      els.result.textContent = TK.fmt(bmi, 1);
      els.category.textContent = band.name;
      els.category.style.color = band.tone === "ok" ? "var(--ok)" : band.tone === "bad" ? "var(--bad)" : "var(--signal-text)";
      els.prime.textContent = TK.fmt(prime, 2);
      els.healthySpan.textContent = TK.fmt(span.lo, 1) + " to " + TK.fmt(span.hi, 1) + " " + span.unit;
      els.waistRatioEl.textContent = waist ? TK.fmt(waist.ratio, 2) : "\u2014";
      els.ponderal.textContent = isFinite(pi) ? TK.fmt(pi, 1) : "\u2014";

      var pos = ((bmi - 10) / 30) * 100;
      pos = Math.min(100, Math.max(0, pos));
      els.scaleMeter.setAttribute("data-tone", band.tone);
      els.scaleMeter.firstElementChild.style.width = pos.toFixed(1) + "%";
      els.scaleReadout.textContent = TK.fmt(bmi, 1) + " on a 10 to 40 scale";

      var heightText = state.unit === "metric"
        ? TK.fmt(fig.cm, 1) + " cm"
        : Math.floor(fig.totalIn / IN_PER_FT) + " ft " + Math.round(fig.totalIn % IN_PER_FT) + " in";

      var lines = [
        "BMI " + TK.fmt(bmi, 1),
        "Category: " + band.name,
        "BMI Prime: " + TK.fmt(prime, 2),
        "Height: " + heightText,
        "Weight: " + TK.fmt(fig.kg, 1) + " kg (" + TK.fmt(fig.lb, 1) + " lb)",
        "Healthy weight for this height: " + TK.fmt(span.lo, 1) + " to " + TK.fmt(span.hi, 1) + " " + span.unit
      ];
      if (isFinite(pi)) {
        lines.push("Ponderal index: " + TK.fmt(pi, 1) + " kg/m³");
      }
      if (waist) {
        lines.push("Waist: " + TK.fmt(waist.value, 1) + " " + waist.unit);
        lines.push("Waist-to-height ratio: " + TK.fmt(waist.ratio, 2));
        lines.push("Target: keep waist below half your height (ratio < 0.5).");
      }
      if (isFinite(age)) {
        lines.push("Age: " + Math.round(age) + " years");
        lines.push("Sex: " + state.sex);
        lines.push("Cut-off table: " + state.ethnicity);
      }
      els.breakdown.textContent = lines.join("\n");

      els.riskMsg.textContent = RISK_NOTES[band.name] || "";
      els.riskBox.querySelector(".callout").setAttribute("data-tone", band.tone === "ok" ? "ok" : band.tone === "bad" ? "bad" : "signal");

      var rows = els.bandRows.querySelectorAll("tr");
      for (var i = 0; i < rows.length; i++) {
        if (table[i].name === band.name) {
          rows[i].style.color = "var(--signal-text)";
          rows[i].style.fontWeight = "600";
        } else {
          rows[i].style.color = "";
          rows[i].style.fontWeight = "";
        }
      }

      state.cached = { bmi: bmi, band: band, span: span, waist: waist, prime: prime, pi: pi, age: age, sex: state.sex, ethnicity: state.ethnicity };
      TK.announce("Body mass index " + TK.fmt(bmi, 1) + ", " + band.name + ".");
    }

    function resetForm() {
      els.kg.value = "70";
      els.cm.value = "175";
      els.lb.value = "154";
      els.ft.value = "5";
      els.inches.value = "9";
      els.ageIn.value = "30";
      els.waist.value = "";
      applyUnit("metric");
      applyMode("adult");
      applySex("male");
      applyEthnicity("who");
      TK.toast("Reset to defaults");
    }

    /* event wiring */
    els.unitSeg.addEventListener("click", function (e) {
      var b = e.target.closest("[data-unit]");
      if (!b) return;
      applyUnit(b.getAttribute("data-unit"));
    });

    els.modeSeg.addEventListener("click", function (e) {
      var b = e.target.closest("[data-mode]");
      if (!b) return;
      applyMode(b.getAttribute("data-mode"));
    });

    els.sexSeg.addEventListener("click", function (e) {
      var b = e.target.closest("[data-sex]");
      if (!b) return;
      applySex(b.getAttribute("data-sex"));
    });

    els.ethSeg.addEventListener("click", function (e) {
      var b = e.target.closest("[data-eth]");
      if (!b) return;
      applyEthnicity(b.getAttribute("data-eth"));
    });

    TK.on(els.waist, "input", TK.debounce(compute, 120));

    var watched = [
      "#bmi-kg", "#bmi-cm",
      "#bmi-lb", "#bmi-ft", "#bmi-in",
      "#bmi-age-yrs"
    ];
    watched.forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(compute, 120));
    });

    els.toggleBtn.addEventListener("click", function () {
      if (state.unit === "metric") {
        var kg = TK.num(els.kg.value, NaN);
        var cm = TK.num(els.cm.value, NaN);
        if (isFinite(kg)) els.lb.value = TK.fmt(kg / KG_PER_LB, 1);
        if (isFinite(cm)) {
          var totalIn = cm / CM_PER_IN;
          var ft = Math.floor(totalIn / IN_PER_FT);
          var inch = Math.round(totalIn - ft * IN_PER_FT);
          if (inch === IN_PER_FT) { ft += 1; inch = 0; }
          els.ft.value = String(ft);
          els.inches.value = String(inch);
        }
        applyUnit("imperial");
      } else {
        var lb = TK.num(els.lb.value, NaN);
        var ft = TK.num(els.ft.value, NaN);
        var inch = TK.num(els.inches.value, 0);
        if (isFinite(lb)) els.kg.value = TK.fmt(lb * KG_PER_LB, 1);
        if (isFinite(ft) && isFinite(inch)) {
          var totalIn = ft * IN_PER_FT + inch;
          els.cm.value = TK.fmt(totalIn * CM_PER_IN, 1);
        }
        applyUnit("metric");
      }
    });

    els.resetBtn.addEventListener("click", resetForm);

    els.copyBtn.addEventListener("click", function () {
      if (!state.cached) {
        TK.toast("Nothing to copy yet");
        return;
      }
      var c = state.cached;
      var parts = [
        "BMI " + TK.fmt(c.bmi, 1),
        "Category: " + c.band.name,
        "BMI Prime: " + TK.fmt(c.prime, 2),
        "Healthy weight for this height: " + TK.fmt(c.span.lo, 1) + " to " + TK.fmt(c.span.hi, 1) + " " + c.span.unit
      ];
      if (isFinite(c.pi)) {
        parts.push("Ponderal index: " + TK.fmt(c.pi, 1) + " kg/m³");
      }
      if (c.waist) {
        parts.push("Waist-to-height ratio: " + TK.fmt(c.waist.ratio, 2));
      }
      if (isFinite(c.age)) {
        parts.push("Age: " + Math.round(c.age) + " years");
        parts.push("Sex: " + c.sex);
        parts.push("Cut-off table: " + c.ethnicity);
      }
      TK.copy(parts.join("\n")).then(
        function () { TK.toast("BMI summary copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    els.downloadBtn.addEventListener("click", function () {
      if (!state.cached) {
        TK.toast("Nothing to download yet");
        return;
      }
      var c = state.cached;
      var parts = [
        "BMI Calculator Result",
        "========================",
        "BMI: " + TK.fmt(c.bmi, 1),
        "Category: " + c.band.name,
        "BMI Prime: " + TK.fmt(c.prime, 2),
        "Healthy weight for this height: " + TK.fmt(c.span.lo, 1) + " to " + TK.fmt(c.span.hi, 1) + " " + c.span.unit
      ];
      if (isFinite(c.pi)) {
        parts.push("Ponderal index: " + TK.fmt(c.pi, 1) + " kg/m³");
      }
      if (c.waist) {
        parts.push("Waist: " + TK.fmt(c.waist.value, 1) + " " + c.waist.unit);
        parts.push("Waist-to-height ratio: " + TK.fmt(c.waist.ratio, 2));
      }
      if (isFinite(c.age)) {
        parts.push("Age: " + Math.round(c.age) + " years");
        parts.push("Sex: " + c.sex);
        parts.push("Cut-off table: " + c.ethnicity);
      }
      parts.push("");
      parts.push("BMI is a population screen, not a diagnosis. Consult a clinician for a personal assessment.");
      TK.download("bmi-result.txt", parts.join("\n"), "text/plain");
    });

    applyUnit("metric");
    applyMode("adult");
    applySex("male");
    applyEthnicity("who");
    compute();
  }

  render.about =
    "<p><b>The formula.</b> Body mass index is body mass in kilograms divided by height in metres squared (BMI = kg/m²). In imperial units the same index is written as 703 × weight in pounds divided by height in inches squared; 703 is a rounding of the exact conversion, so an imperial reading can differ in the third decimal.</p>" +
    "<p><b>BMI Prime.</b> BMI divided by 25 (the top of the standard healthy range). A Prime below 1 is in the healthy range; above 1 is above it.</p>" +
    "<p><b>Ponderal index.</b> Weight in kilograms divided by height in metres cubed (kg/m³). Like BMI it measures leanness, but it is more reliable at extreme heights because it cubes height rather than squaring it.</p>" +
    "<p><b>Reference bands.</b> The standard bands are the WHO adult categories: below 16 severe thinness, 16–17 moderate thinness, 17–18.5 mild thinness, 18.5–24.9 healthy weight, 25–29.9 overweight, and 30 and above obesity in three classes. The healthy span shown is the weight range that lands in 18.5 to 24.9 at the height you entered.</p>" +
    "<p><b>Asian cut-offs.</b> WHO guidance notes that some Asian populations face higher risk at lower BMI. With Asian cut-offs selected, the healthy upper bound is 22.9 and overweight begins at 23.</p>" +
    "<p><b>Waist-to-height.</b> When you add a waist measurement the tool shows waist divided by height. NHS guidance is to keep your waist below half your height (ratio under 0.5). This addresses the main criticism of BMI: it does not show where you carry fat.</p>" +
    "<p><b>Age, sex and health context.</b> Age and sex are recorded in the result summary. Health-risk context is drawn from CDC and WHO guidance and varies by BMI category.</p>" +
    "<p><b>Children and teens.</b> For ages 2–19, BMI is interpreted using age- and sex-specific percentiles on CDC growth charts, not adult bands. The tool shows a guidance notice in youth mode.</p>" +
    "<p><b>Limitations.</b> BMI is a population screen, not a diagnosis. It cannot tell muscle from fat, so athletes and muscular people read high. It is not for children, teenagers or pregnancy, and ethnic cut-offs differ. Waist circumference and a clinician's assessment give a fuller picture.</p>" +
    "<p><b>Privacy.</b> Every figure stays in the page. Nothing is uploaded, stored or sent anywhere.</p>";

  TK.mount("bmi", render);
})();
