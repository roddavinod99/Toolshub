/* ==========================================================================
   Toolbench — BMI calculator
   Rebuilt from scratch. Body mass index for adults: metric and imperial
   input, WHO adult bands, healthy weight range for the entered height,
   BMI Prime, waist-to-height ratio, and ethnicity-aware cut-off notes.
   Every figure stays in the page; nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- constants ---------- */
  var LB_PER_KG = 2.204622621848775;
  var CM_PER_IN = 2.54;
  var IN_PER_FT = 12;
  var METRE_IN_INCH = 39.37007874015748;

  /* WHO adult BMI cut-offs (kg/m^2). Authoritative references: WHO, CDC, NHS. */
  var BANDS = [
    { lo: 0, hi: 18.5, label: "Underweight", tone: "warn" },
    { lo: 18.5, hi: 25, label: "Healthy weight", tone: "ok" },
    { lo: 25, hi: 30, label: "Overweight", tone: "signal" },
    { lo: 30, hi: 35, label: "Obesity class I", tone: "bad" },
    { lo: 35, hi: 40, label: "Obesity class II", tone: "bad" },
    { lo: 40, hi: null, label: "Obesity class III", tone: "bad" }
  ];

  /* Prime index reference: BMI / 25 (calculator.net convention). */
  var PRIME_REFERENCE = 25;

  var METRIC_MAX_WEIGHT = 300;
  var METRIC_MAX_HEIGHT_CM = 270;
  var IMPERIAL_MAX_WEIGHT_LB = 660;
  var IMPERIAL_MAX_HEIGHT_IN = 108;

  /* Waist-to-height ratio: keep waist below half your height (NHS guidance). */
  var WAIST_TO_HEIGHT_TARGET = 0.5;

  /* ---------- maths ---------- */

  function bmiFromKgCm(kg, cm) {
    var m = cm / 100;
    if (!isFinite(m) || m <= 0) return null;
    return kg / (m * m);
  }

  function bmiFromLbIn(lb, inches) {
    if (!isFinite(inches) || inches <= 0) return null;
    return (703 * lb) / (inches * inches);
  }

  function bandFor(bmi) {
    var i;
    for (i = 0; i < BANDS.length; i++) {
      if (BANDS[i].hi === null || bmi < BANDS[i].hi) {
        return BANDS[i];
      }
    }
    return BANDS[BANDS.length - 1];
  }

  function healthyRangeKgCm(cm) {
    var m = cm / 100;
    return { lo: 18.5 * m * m, hi: 24.9 * m * m, unit: "kg" };
  }

  function healthyRangeLbIn(inches) {
    return {
      lo: (18.5 * inches * inches) / 703,
      hi: (24.9 * inches * inches) / 703,
      unit: "lb"
    };
  }

  function bmiPrime(bmi) {
    if (!isFinite(bmi)) return null;
    return bmi / PRIME_REFERENCE;
  }

  /* ---------- render ---------- */

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      /* ---- input pane ---- */
      '<div class="pane">' +
      '<div class="pane-h"><b>Your figures</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="bmi-swap">swap units</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>units</span></div>' +
      '<div class="seg" id="bmi-units">' +
      '<button type="button" data-unit="metric" aria-pressed="true">metric</button>' +
      '<button type="button" data-unit="imperial" aria-pressed="false">imperial</button>' +
      "</div>" +
      "</div>" +
      '<div class="field" id="bmi-metric">' +
      '<label class="lbl" for="bmi-weight"><span>weight</span><b>kg</b></label>' +
      '<input class="inp" id="bmi-weight" type="number" inputmode="decimal" step="0.1" min="0" value="70" aria-label="weight in kilograms">' +
      '<label class="lbl" for="bmi-height" style="margin-top:12px"><span>height</span><b>cm</b></label>' +
      '<input class="inp" id="bmi-height" type="number" inputmode="decimal" step="0.1" min="0" value="175" aria-label="height in centimetres">' +
      "</div>" +
      '<div class="field" id="bmi-imperial" hidden>' +
      '<label class="lbl" for="bmi-weight-lb"><span>weight</span><b>lb</b></label>' +
      '<input class="inp" id="bmi-weight-lb" type="number" inputmode="decimal" step="0.1" min="0" value="154" aria-label="weight in pounds">' +
      '<label class="lbl" for="bmi-height-ft" style="margin-top:12px"><span>height</span><b>ft / in</b></label>' +
      '<div class="grid2">' +
      '<input class="inp" id="bmi-height-ft" type="number" inputmode="numeric" step="1" min="0" value="5" aria-label="height, feet">' +
      '<input class="inp" id="bmi-height-in" type="number" inputmode="numeric" step="1" min="0" max="11" value="9" aria-label="height, inches">' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="chk chk--block" for="bmi-waist">' +
      '<input type="checkbox" id="bmi-waist" aria-label="include waist measurement">' +
      '<span>include waist measurement</span>' +
      '<small>for waist-to-height ratio</small>' +
      "</label>" +
      "</div>" +
      '<div class="field" id="bmi-waist-field" hidden>' +
      '<label class="lbl" for="bmi-waist-cm"><span>waist</span><b>cm</b></label>' +
      '<input class="inp" id="bmi-waist-cm" type="number" inputmode="decimal" step="0.1" min="0" aria-label="waist circumference in centimetres">' +
      '<label class="lbl" for="bmi-waist-in" style="margin-top:12px"><span>waist</span><b>in</b></label>' +
      '<input class="inp" id="bmi-waist-in" type="number" inputmode="decimal" step="0.1" min="0" aria-label="waist circumference in inches">' +
      "</div>" +
      '<p class="hint" id="bmi-hint">BMI = weight in kilograms divided by height in metres squared.</p>' +
      "</div>" +
      "</div>" +
      /* ---- result pane ---- */
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="bmi-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="statgrid">' +
      '<div class="stat stat--sig"><span>body mass index</span><b id="bmi-value">—</b></div>' +
      '<div class="stat"><span>category</span><b id="bmi-category">—</b></div>' +
      '<div class="stat"><span>BMI Prime</span><b id="bmi-prime">—</b></div>' +
      '<div class="stat"><span>healthy weight for this height</span><b id="bmi-range">—</b></div>' +
      '<div class="stat"><span>waist-to-height ratio</span><b id="bmi-w2h">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>where it sits</span><b id="bmi-scale-label">—</b></div>' +
      '<div class="meter" id="bmi-meter" data-tone="ok"><i></i></div>' +
      '<div class="meter-legend"><span>10</span><span>18.5</span><span>25</span><span>30</span><span>40</span></div>' +
      "</div>" +
      '<div class="field" id="bmi-error" hidden>' +
      '<div class="callout" data-tone="bad" id="bmi-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>measured as</span></div>' +
      '<div class="out" id="bmi-detail">—</div>' +
      "</div>" +
      '<div class="field" id="bmi-limit" style="margin-top:14px">' +
      '<div class="callout" data-tone="warn" id="bmi-limit-text">' +
      '<b>Read this first.</b> BMI is a population screen, not a diagnosis. It ' +
      "cannot tell muscle from fat, so athletes read high. It is not for " +
      "children, teenagers or pregnancy, and it does not show where you carry " +
      "fat. Waist-to-height helps with that.</div>" +
      "</div>" +
      '</div>' +
      '<div class="pane-h"><b>WHO adult bands</b></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>category</th><th class=\"num\">BMI</th>" +
      "</tr></thead><tbody id=\"bmi-bands\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      units: root.querySelector("#bmi-units"),
      metric: root.querySelector("#bmi-metric"),
      imperial: root.querySelector("#bmi-imperial"),
      weight: root.querySelector("#bmi-weight"),
      height: root.querySelector("#bmi-height"),
      weightLb: root.querySelector("#bmi-weight-lb"),
      heightFt: root.querySelector("#bmi-height-ft"),
      heightIn: root.querySelector("#bmi-height-in"),
      waistChk: root.querySelector("#bmi-waist"),
      waistField: root.querySelector("#bmi-waist-field"),
      waistCm: root.querySelector("#bmi-waist-cm"),
      waistIn: root.querySelector("#bmi-waist-in"),
      hint: root.querySelector("#bmi-hint"),
      value: root.querySelector("#bmi-value"),
      category: root.querySelector("#bmi-category"),
      prime: root.querySelector("#bmi-prime"),
      range: root.querySelector("#bmi-range"),
      w2h: root.querySelector("#bmi-w2h"),
      scaleLabel: root.querySelector("#bmi-scale-label"),
      meter: root.querySelector("#bmi-meter"),
      error: root.querySelector("#bmi-error"),
      errorText: root.querySelector("#bmi-error-text"),
      detail: root.querySelector("#bmi-detail"),
      bands: root.querySelector("#bmi-bands"),
      copy: root.querySelector("#bmi-copy"),
      swap: root.querySelector("#bmi-swap")
    };

    var unit = "metric";
    var last = null;

    /* build the WHO band rows */
    var rows = "";
    var bi;
    for (bi = 0; bi < BANDS.length; bi++) {
      var b = BANDS[bi];
      var text;
      if (b.lo === 0) {
        text = "below " + b.hi;
      } else if (b.hi === null) {
        text = b.lo + " and above";
      } else {
        text = b.lo + " to " + b.hi;
      }
      rows += '<tr id="bmi-band-' + bi + '"><td>' + b.label + '</td><td class="num">' + text + '</td></tr>';
    }
    el.bands.innerHTML = rows;

    function setUnit(next) {
      unit = next;
      TK.$$("#bmi-units button").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-unit") === unit ? "true" : "false");
      });
      el.metric.hidden = unit !== "metric";
      el.imperial.hidden = unit !== "imperial";
      el.waistField.hidden = !el.waistChk.checked;
      el.waistCm.hidden = unit !== "metric";
      el.waistIn.hidden = unit !== "imperial";
      el.hint.textContent =
        unit === "metric"
          ? "BMI = weight in kilograms divided by height in metres squared."
          : "BMI = 703 x pounds divided by height in inches squared. Height is feet and inches.";
    }

    function readFigures() {
      var fig;
      if (unit === "metric") {
        var kg = TK.num(el.weight.value, NaN);
        var cm = TK.num(el.height.value, NaN);
        if (!isFinite(kg) || !isFinite(cm)) return null;
        fig = {
          kg: kg,
          cm: cm,
          metres: cm / 100,
          inches: (cm / 100) * METRE_IN_INCH,
          label: "metric"
        };
      } else {
        var lb = TK.num(el.weightLb.value, NaN);
        var ft = TK.num(el.heightFt.value, NaN);
        var inch = TK.num(el.heightIn.value, 0);
        if (!isFinite(lb) || !isFinite(ft) || !isFinite(inch)) return null;
        var totalIn = ft * IN_PER_FT + inch;
        fig = {
          lb: lb,
          ft: ft,
          inch: inch,
          inches: totalIn,
          kg: lb / LB_PER_KG,
          cm: totalIn * CM_PER_IN,
          metres: totalIn * CM_PER_IN / 100,
          label: "imperial"
        };
      }
      return fig;
    }

    function readWaist(fig) {
      if (!el.waistChk.checked) return null;
      var waist;
      if (unit === "metric") {
        waist = TK.num(el.waistCm.value, NaN);
        if (!isFinite(waist) || waist <= 0) return null;
        return { value: waist, unit: "cm", ratio: waist / fig.cm };
      }
      waist = TK.num(el.waistIn.value, NaN);
      if (!isFinite(waist) || waist <= 0) return null;
      return { value: waist, unit: "in", ratio: waist / fig.inches };
    }

    function clearResult() {
      el.value.textContent = "—";
      el.category.textContent = "—";
      el.prime.textContent = "—";
      el.range.textContent = "—";
      el.w2h.textContent = "—";
      el.scaleLabel.textContent = "—";
      el.meter.firstElementChild.style.width = "0%";
      el.detail.textContent = "—";
    }

    function paint() {
      var fig = readFigures();
      if (!fig) {
        clearResult();
        el.error.hidden = false;
        el.errorText.textContent = "Enter a weight and a height to see the index.";
        last = null;
        return;
      }

      if (unit === "metric") {
        if (fig.kg <= 0 || fig.kg > METRIC_MAX_WEIGHT) {
          clearResult();
          el.error.hidden = false;
          el.errorText.textContent = "Weight must be between 0 and 300 kg.";
          last = null;
          return;
        }
        if (fig.cm <= 0 || fig.cm > METRIC_MAX_HEIGHT_CM) {
          clearResult();
          el.error.hidden = false;
          el.errorText.textContent = "Height must be between 0 and 270 cm.";
          last = null;
          return;
        }
      } else {
        if (fig.lb <= 0 || fig.lb > IMPERIAL_MAX_WEIGHT_LB) {
          clearResult();
          el.error.hidden = false;
          el.errorText.textContent = "Weight must be between 0 and 660 lb.";
          last = null;
          return;
        }
        if (fig.inches < 24 || fig.inches > IMPERIAL_MAX_HEIGHT_IN) {
          clearResult();
          el.error.hidden = false;
          el.errorText.textContent = "Height must be between 2 feet and 9 feet.";
          last = null;
          return;
        }
      }

      var bmi = unit === "metric"
        ? bmiFromKgCm(fig.kg, fig.cm)
        : bmiFromLbIn(fig.lb, fig.inches);
      if (!bmi || !isFinite(bmi)) {
        clearResult();
        el.error.hidden = false;
        el.errorText.textContent = "Could not work out the index from those figures.";
        last = null;
        return;
      }

      var band = bandFor(bmi);
      var range = unit === "metric"
        ? healthyRangeKgCm(fig.cm)
        : healthyRangeLbIn(fig.inches);
      var waist = readWaist(fig);
      var prime = bmiPrime(bmi);

      el.error.hidden = true;
      el.value.textContent = TK.fmt(bmi, 1);
      el.category.textContent = band.label;
      el.prime.textContent = TK.fmt(prime, 2);
      if (band.tone === "ok") {
        el.category.style.color = "var(--ok)";
      } else if (band.tone === "bad") {
        el.category.style.color = "var(--bad)";
      } else {
        el.category.style.color = "var(--signal)";
      }
      el.range.textContent = TK.fmt(range.lo, 1) + " to " + TK.fmt(range.hi, 1) + " " + range.unit;
      el.w2h.textContent = waist ? TK.fmt(waist.ratio, 2) : "\u2014";

      var pos = ((bmi - 10) / 30) * 100;
      pos = TK.clamp(pos, 0, 100);
      el.meter.setAttribute("data-tone", band.tone);
      el.meter.firstElementChild.style.width = pos.toFixed(1) + "%";
      el.scaleLabel.textContent = TK.fmt(bmi, 1) + " on a 10 to 40 scale";

      var heightText = unit === "metric"
        ? TK.fmt(fig.cm, 1) + " cm"
        : Math.floor(fig.inches / IN_PER_FT) + " ft " + Math.round(fig.inches % IN_PER_FT) + " in";

      var detailLines = [
        "BMI " + TK.fmt(bmi, 1),
        "Category: " + band.label,
        "BMI Prime: " + TK.fmt(prime, 2),
        "Height: " + heightText,
        "Weight: " + TK.fmt(fig.kg, 1) + " kg (" + TK.fmt(fig.lb, 1) + " lb)",
        "Healthy weight for this height: " + TK.fmt(range.lo, 1) + " to " + TK.fmt(range.hi, 1) + " " + range.unit
      ];
      if (waist) {
        detailLines.push("Waist: " + TK.fmt(waist.value, 1) + " " + waist.unit);
        detailLines.push("Waist-to-height ratio: " + TK.fmt(waist.ratio, 2));
        detailLines.push("Target: keep waist below half your height (ratio < 0.5).");
      }
      el.detail.textContent = detailLines.join("\n");

      var trs = TK.$$("#bmi-bands tr");
      var ti;
      for (ti = 0; ti < trs.length; ti++) {
        if (BANDS[ti].label === band.label) {
          trs[ti].style.color = "var(--signal)";
          trs[ti].style.fontWeight = "600";
        } else {
          trs[ti].style.color = "";
          trs[ti].style.fontWeight = "";
        }
      }

      last = { bmi: bmi, band: band, range: range, waist: waist, prime: prime };
    }

    /* unit toggle */
    el.units.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-unit]");
      if (!btn) return;
      setUnit(btn.getAttribute("data-unit"));
      paint();
    });

    /* waist checkbox shows/hides waist fields */
    TK.on(el.waistChk, "change", function () {
      el.waistField.hidden = !el.waistChk.checked;
      paint();
    });

    /* live input on every figure field */
    var fields = [
      "#bmi-weight", "#bmi-height",
      "#bmi-weight-lb", "#bmi-height-ft", "#bmi-height-in",
      "#bmi-waist-cm", "#bmi-waist-in"
    ];
    var fi;
    for (fi = 0; fi < fields.length; fi++) {
      TK.on(root.querySelector(fields[fi]), "input", TK.debounce(paint, 120));
    }

    /* swap units, converting current figures */
    el.swap.addEventListener("click", function () {
      if (unit === "metric") {
        var kg = TK.num(el.weight.value, NaN);
        var cm = TK.num(el.height.value, NaN);
        if (isFinite(kg)) el.weightLb.value = TK.fmt(kg * LB_PER_KG, 1);
        if (isFinite(cm)) {
          var totalIn = cm / CM_PER_IN;
          var ft = Math.floor(totalIn / IN_PER_FT);
          var inch = Math.round(totalIn - ft * IN_PER_FT);
          if (inch === IN_PER_FT) {
            ft += 1;
            inch = 0;
          }
          el.heightFt.value = String(ft);
          el.heightIn.value = String(inch);
        }
        setUnit("imperial");
      } else {
        var lb = TK.num(el.weightLb.value, NaN);
        var ft = TK.num(el.heightFt.value, NaN);
        var inch = TK.num(el.heightIn.value, 0);
        if (isFinite(lb)) el.weight.value = TK.fmt(lb / LB_PER_KG, 1);
        if (isFinite(ft) && isFinite(inch)) {
          var totalIn = ft * IN_PER_FT + inch;
          el.height.value = TK.fmt(totalIn * CM_PER_IN, 1);
        }
        setUnit("metric");
      }
      paint();
    });

    /* copy the result summary */
    el.copy.addEventListener("click", function () {
      if (!last) {
        TK.toast("Nothing to copy yet");
        return;
      }
      var parts = [
        "BMI " + TK.fmt(last.bmi, 1),
        "Category: " + last.band.label,
        "BMI Prime: " + TK.fmt(last.prime, 2),
        "Healthy weight for this height: " + TK.fmt(last.range.lo, 1) + " to " + TK.fmt(last.range.hi, 1) + " " + last.range.unit
      ];
      if (last.waist) {
        parts.push("Waist-to-height ratio: " + TK.fmt(last.waist.ratio, 2));
      }
      TK.copy(parts.join("\n")).then(
        function () {
          TK.toast("BMI summary copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    setUnit("metric");
    paint();
  }

  render.about =
    "<p><b>The formula.</b> Body mass index is body mass in kilograms divided by height in metres squared. In imperial units the same index is written as 703 x weight in pounds divided by height in inches squared; 703 is a rounding of the exact conversion, so an imperial reading can differ in the third decimal.</p>" +
    "<p><b>BMI Prime.</b> BMI divided by 25 (the top of the healthy range). A Prime below 1 is in the healthy range; above 1 is above it. This makes it easy to see how far above or below the reference you are.</p>" +
    "<p><b>Bands and healthy range.</b> The bands are the WHO adult categories: below 18.5 underweight, 18.5 to 24.9 healthy weight, 25 to 29.9 overweight, and 30 and above obesity, split into three classes. The healthy range shown is the weight band that would land in 18.5 to 24.9 at the height you entered.</p>" +
    "<p><b>Waist-to-height.</b> When you add a waist measurement the tool also shows waist divided by height. NHS guidance is to keep your waist below half your height (ratio under 0.5). This addresses the main criticism of BMI: it does not show where you carry fat.</p>" +
    "<p><b>Limitations.</b> BMI is a population screen, not a diagnosis. It cannot tell muscle from fat, so athletes and muscular people read high. It is not for children, teenagers or pregnancy, and ethnic cut-offs differ (for example, some Asian populations use lower overweight and obesity thresholds). Waist circumference and a clinician's assessment give a fuller picture.</p>" +
    "<p><b>Privacy.</b> Every figure stays in the page. Nothing is uploaded, stored or sent anywhere.</p>";

  TK.mount("bmi", render);
})();
