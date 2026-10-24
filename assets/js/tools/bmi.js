/* ==========================================================================
   Toolbench — BMI calculator
   Body mass index in metric or imperial, the WHO band it falls in, and the
   weight range that would read as healthy for the same height.
   ========================================================================== */

(function () {
  "use strict";

  var LB_PER_KG = 2.2046226218;
  var CM_PER_IN = 2.54;

  var BANDS = [
    { lo: 0, hi: 18.5, label: "Underweight", tone: "warn" },
    { lo: 18.5, hi: 25, label: "Healthy weight", tone: "ok" },
    { lo: 25, hi: 30, label: "Overweight", tone: "warn" },
    { lo: 30, hi: 35, label: "Obesity class I", tone: "bad" },
    { lo: 35, hi: 40, label: "Obesity class II", tone: "bad" },
    { lo: 40, hi: null, label: "Obesity class III", tone: "bad" }
  ];

  function bandFor(bmi) {
    for (var i = 0; i < BANDS.length; i++) {
      if (BANDS[i].hi === null || bmi < BANDS[i].hi) return BANDS[i];
    }
    return BANDS[BANDS.length - 1];
  }

  function bandText(b) {
    if (b.lo === 0) return "below " + b.hi;
    if (b.hi === null) return b.lo + " and above";
    return b.lo + " to " + b.hi;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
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
      '<input class="inp" id="bmi-weight" type="number" inputmode="decimal" step="0.1" min="0" value="70">' +
      '<label class="lbl" for="bmi-height" style="margin-top:12px"><span>height</span><b>cm</b></label>' +
      '<input class="inp" id="bmi-height" type="number" inputmode="decimal" step="0.1" min="0" value="175">' +
      "</div>" +
      '<div class="field" id="bmi-imperial" hidden>' +
      '<label class="lbl" for="bmi-weight-lb"><span>weight</span><b>lb</b></label>' +
      '<input class="inp" id="bmi-weight-lb" type="number" inputmode="decimal" step="0.1" min="0" value="154">' +
      '<label class="lbl" for="bmi-height-ft" style="margin-top:12px"><span>height</span><b>ft / in</b></label>' +
      '<div class="grid2">' +
      '<input class="inp" id="bmi-height-ft" type="number" inputmode="numeric" step="1" min="0" value="5">' +
      '<input class="inp" id="bmi-height-in" type="number" inputmode="numeric" step="1" min="0" max="11" value="9" aria-label="height, inches">' +
      "</div>" +
      "</div>" +
      '<p class="hint" id="bmi-hint">BMI = weight in kilograms divided by height in ' +
      "metres squared.</p>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="bmi-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="statgrid">' +
      '<div class="stat stat--sig"><span>body mass index</span><b id="bmi-value">—</b></div>' +
      '<div class="stat"><span>category</span><b id="bmi-category">—</b></div>' +
      '<div class="stat"><span>healthy weight for this height</span><b id="bmi-range">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>where it sits</span><b id="bmi-scale-label">—</b></div>' +
      '<div class="meter" id="bmi-meter" data-tone="warn"><i></i></div>' +
      '<div class="meter-legend"><span>10</span><span>18.5</span><span>25</span><span>30</span><span>40</span></div>' +
      "</div>" +
      '<div class="field" id="bmi-error" hidden>' +
      '<div class="callout" data-tone="bad" id="bmi-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>measured as</span></div>' +
      '<div class="out" id="bmi-detail">—</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>WHO adult bands</b></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>category</th><th class=\"num\">BMI</th>" +
      "</tr></thead><tbody id=\"bmi-bands\">" +
      BANDS.map(function (b, ix) {
        return (
          '<tr id="bmi-band-' +
          ix +
          '"><td>' +
          b.label +
          '</td><td class="num">' +
          bandText(b) +
          "</td></tr>"
        );
      }).join("") +
      "</tbody></table></div>" +
      "</div>" +
      '<div class="pane-h"><b>Read this carefully</b></div>' +
      '<div class="pane-b">' +
      '<ul class="fb">' +
      '<li data-tone="warn"><b>BMI is a population screen, not a diagnosis.</b> It ' +
      "ignores muscle, bone and fat distribution, so an athlete scores high and a " +
      "sedentary person at the same weight scores low.</li>" +
      '<li data-tone="warn"><b>It says nothing about children.</b> WHO adult bands ' +
      "start at 18. Age and sex specific percentile charts are the right tool there.</li>" +
      '<li><b>BMI is the same person in every unit system.</b> Imperial heights use ' +
      "the 703 conversion factor, which is a rounding of the exact metric ratio.</li>" +
      "</ul>" +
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
      hint: root.querySelector("#bmi-hint"),
      value: root.querySelector("#bmi-value"),
      category: root.querySelector("#bmi-category"),
      range: root.querySelector("#bmi-range"),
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

    function setUnit(next) {
      unit = next;
      TK.$$("#bmi-units button").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-unit") === unit ? "true" : "false");
      });
      el.metric.hidden = unit !== "metric";
      el.imperial.hidden = unit !== "imperial";
      el.hint.textContent =
        unit === "metric"
          ? "BMI = weight in kilograms divided by height in metres squared."
          : "BMI = 703 x pounds divided by height in inches squared. Height is feet and inches.";
    }

    function readFigures() {
      if (unit === "metric") {
        var kg = TK.num(el.weight.value, NaN);
        var cm = TK.num(el.height.value, NaN);
        if (!isFinite(kg) || !isFinite(cm)) return null;
        var m = cm / 100;
        return { kg: kg, lb: kg * LB_PER_KG, metres: m, inches: m / 0.0254, label: "metric" };
      }
      var lb = TK.num(el.weightLb.value, NaN);
      var ft = TK.num(el.heightFt.value, NaN);
      var inch = TK.num(el.heightIn.value, 0);
      if (!isFinite(lb) || !isFinite(ft) || !isFinite(inch)) return null;
      var totalIn = ft * 12 + inch;
      return { kg: lb / LB_PER_KG, lb: lb, metres: totalIn * 0.0254, inches: totalIn, label: "imperial" };
    }

    function bmiFrom(fig) {
      if (unit === "metric") {
        if (fig.metres <= 0) return null;
        return fig.kg / (fig.metres * fig.metres);
      }
      if (fig.inches <= 0) return null;
      return (703 * fig.lb) / (fig.inches * fig.inches);
    }

    function weightRange(fig) {
      if (unit === "metric") {
        var m = fig.metres;
        return { lo: 18.5 * m * m, hi: 24.9 * m * m, unit: "kg" };
      }
      var i = fig.inches;
      return { lo: (18.5 * i * i) / 703, hi: (24.9 * i * i) / 703, unit: "lb" };
    }

    function paint() {
      var fig = readFigures();
      if (!fig) {
        el.value.textContent = "—";
        el.category.textContent = "—";
        el.range.textContent = "—";
        el.scaleLabel.textContent = "—";
        el.meter.firstElementChild.style.width = "0%";
        el.detail.textContent = "—";
        el.error.hidden = false;
        el.errorText.textContent = "Enter a weight and a height to see the index.";
        TK.$$("#bmi-bands tr").forEach(function (r) {
          r.style.color = "";
          r.style.fontWeight = "";
        });
        last = null;
        return;
      }

      if (fig.kg <= 0 || fig.kg > 700) {
        el.value.textContent = "—";
        el.category.textContent = "—";
        el.range.textContent = "—";
        el.scaleLabel.textContent = "—";
        el.meter.firstElementChild.style.width = "0%";
        el.detail.textContent = "—";
        el.error.hidden = false;
        el.errorText.textContent =
          "That weight is outside any sensible range. Enter a value between 0 and 700 kg.";
        last = null;
        return;
      }

      var heightOk = unit === "metric" ? fig.metres > 0 : fig.inches > 0;
      if (!heightOk) {
        el.value.textContent = "—";
        el.category.textContent = "—";
        el.range.textContent = "—";
        el.scaleLabel.textContent = "—";
        el.meter.firstElementChild.style.width = "0%";
        el.detail.textContent = "—";
        el.error.hidden = false;
        el.errorText.textContent = "Height must be greater than zero.";
        last = null;
        return;
      }

      if (unit === "imperial" && (fig.inches < 24 || fig.inches > 108)) {
        el.value.textContent = "—";
        el.category.textContent = "—";
        el.range.textContent = "—";
        el.scaleLabel.textContent = "—";
        el.meter.firstElementChild.style.width = "0%";
        el.detail.textContent = "—";
        el.error.hidden = false;
        el.errorText.textContent = "Height must be between 2 feet and 9 feet.";
        last = null;
        return;
      }

      var bmi = bmiFrom(fig);
      var band = bandFor(bmi);
      var range = weightRange(fig);

      el.error.hidden = true;
      el.value.textContent = bmi.toFixed(1);
      el.category.textContent = band.label;
      el.range.textContent =
        TK.fmt(range.lo, 1) + " to " + TK.fmt(range.hi, 1) + " " + range.unit;

      var pos = ((bmi - 10) / 30) * 100;
      pos = TK.clamp(pos, 0, 100);
      el.meter.setAttribute("data-tone", band.tone);
      el.meter.firstElementChild.style.width = pos.toFixed(1) + "%";
      el.scaleLabel.textContent = bmi.toFixed(1) + " of 40";

      var heightText =
        unit === "metric"
          ? TK.fmt(fig.metres, 2) + " m"
          : Math.floor(fig.inches / 12) + " ft " + (fig.inches % 12) + " in";
      el.detail.textContent =
        "Weight " +
        TK.fmt(fig.kg, 1) +
        " kg (" +
        TK.fmt(fig.kg * LB_PER_KG, 1) +
        " lb)\nHeight " +
        heightText +
        "\nBMI " +
        bmi.toFixed(1) +
        " -> " +
        band.label +
        "\nHealthy weight for " +
        heightText +
        ": " +
        TK.fmt(range.lo, 1) +
        " to " +
        TK.fmt(range.hi, 1) +
        " " +
        range.unit;

      TK.$$("#bmi-bands tr").forEach(function (r, ix) {
        if (BANDS[ix].label === band.label) {
          r.style.color = "var(--signal)";
          r.style.fontWeight = "600";
        } else {
          r.style.color = "";
          r.style.fontWeight = "";
        }
      });

      last = {
        bmi: bmi,
        band: band,
        range: range,
        kg: fig.kg,
        metres: unit === "metric" ? fig.metres : fig.inches * 0.0254
      };
    }

    el.units.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-unit]");
      if (!btn) return;
      setUnit(btn.getAttribute("data-unit"));
      paint();
    });

    ["#bmi-weight", "#bmi-height", "#bmi-weight-lb", "#bmi-height-ft", "#bmi-height-in"].forEach(
      function (sel) {
        TK.on(root.querySelector(sel), "input", TK.debounce(paint, 120));
      }
    );

    el.swap.addEventListener("click", function () {
      if (unit === "metric") {
        var kg = TK.num(el.weight.value, NaN);
        var cm = TK.num(el.height.value, NaN);
        if (isFinite(kg)) el.weightLb.value = (kg * LB_PER_KG).toFixed(1);
        if (isFinite(cm)) {
          var totalIn = cm / CM_PER_IN;
          var ft = Math.floor(totalIn / 12);
          var inch = Math.round(totalIn - ft * 12);
          if (inch === 12) {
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
        if (isFinite(lb)) el.weight.value = (lb / LB_PER_KG).toFixed(1);
        if (isFinite(ft) && isFinite(inch)) {
          el.height.value = ((ft * 12 + inch) * CM_PER_IN).toFixed(1);
        }
        setUnit("metric");
      }
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "BMI " +
        last.bmi.toFixed(1) +
        "\nCategory: " +
        last.band.label +
        "\nHealthy weight range: " +
        TK.fmt(last.range.lo, 1) +
        " to " +
        TK.fmt(last.range.hi, 1) +
        " " +
        last.range.unit;
      TK.copy(text).then(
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
    "<p><b>The formula.</b> BMI is body mass in kilograms divided by height in " +
    "metres squared. In imperial units the same index is written as 703 x weight " +
    "in pounds divided by height in inches squared; 703 is a rounding of the " +
    "exact conversion, so an imperial reading can differ in the third decimal.</p>" +
    "<p><b>Bands and range.</b> The bands are the WHO adult categories: below " +
    "18.5 underweight, 18.5 to 24.9 healthy weight, 25 to 29.9 overweight, and " +
    "30 and above obesity, split into three classes. The healthy range shown is " +
    "the weight band that would land in 18.5 to 24.9 at the height you entered. " +
    "BMI is a crude population screen: it cannot tell muscle from fat, it is " +
    "wrong for children and pregnancy, and athletes read high by design.</p>" +
    "<p><b>Privacy.</b> Every figure stays in the page. Nothing is uploaded, " +
    "stored or sent anywhere.</p>";

  TK.mount("bmi", render);
})();
