/* ==========================================================================
   DevstackIO Tools — BMR and macro calculator
   Mifflin-St Jeor basal metabolic rate, an activity multiplier, daily energy
   target, macro split, BMI and a body fat estimate.
   ========================================================================== */

(function () {
  "use strict";

  var LB_PER_KG = 2.2046226218;
  var CM_PER_IN = 2.54;

  var ACTIVITY = [
    { id: "sedentary", label: "Sedentary — desk job, little exercise", factor: 1.2 },
    { id: "light", label: "Light — exercise 1 to 3 days a week", factor: 1.375 },
    { id: "moderate", label: "Moderate — exercise 3 to 5 days a week", factor: 1.55 },
    { id: "active", label: "Active — exercise 6 to 7 days a week", factor: 1.725 },
    { id: "very", label: "Very active — hard training most days", factor: 1.9 },
    { id: "athlete", label: "Athlete — training twice a day", factor: 2.05 }
  ];

  var BANDS = [
    { lo: 0, hi: 18.5, label: "Underweight" },
    { lo: 18.5, hi: 25, label: "Healthy weight" },
    { lo: 25, hi: 30, label: "Overweight" },
    { lo: 30, hi: 35, label: "Obesity class I" },
    { lo: 35, hi: 40, label: "Obesity class II" },
    { lo: 40, hi: null, label: "Obesity class III" }
  ];

  function activity(id) {
    for (var i = 0; i < ACTIVITY.length; i++) {
      if (ACTIVITY[i].id === id) return ACTIVITY[i];
    }
    return ACTIVITY[2];
  }

  function bandFor(bmi) {
    for (var i = 0; i < BANDS.length; i++) {
      if (BANDS[i].hi === null || bmi < BANDS[i].hi) return BANDS[i];
    }
    return BANDS[BANDS.length - 1];
  }

  function num(n, dp) {
    if (!isFinite(n)) return "—";
    return n
      .toFixed(dp == null ? 0 : dp)
      .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>You</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="bmr-sex"><span>sex used by the formula</span></label>' +
      '<select class="sel" id="bmr-sex">' +
      '<option value="male">male</option>' +
      '<option value="female">female</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>units</span></div>' +
      '<div class="seg" id="bmr-units">' +
      '<button type="button" data-unit="metric" aria-pressed="true">metric</button>' +
      '<button type="button" data-unit="imperial" aria-pressed="false">imperial</button>' +
      "</div>" +
      "</div>" +
      '<div class="field" id="bmr-metric">' +
      '<label class="lbl" for="bmr-weight"><span>weight</span><b>kg</b></label>' +
      '<input class="inp" id="bmr-weight" type="number" inputmode="decimal" step="0.1" min="0" value="80">' +
      '<label class="lbl" for="bmr-height" style="margin-top:12px"><span>height</span><b>cm</b></label>' +
      '<input class="inp" id="bmr-height" type="number" inputmode="decimal" step="0.1" min="0" value="180">' +
      "</div>" +
      '<div class="field" id="bmr-imperial" hidden>' +
      '<label class="lbl" for="bmr-weight-lb"><span>weight</span><b>lb</b></label>' +
      '<input class="inp" id="bmr-weight-lb" type="number" inputmode="decimal" step="0.1" min="0" value="176">' +
      '<label class="lbl" for="bmr-height-ft" style="margin-top:12px"><span>height</span><b>ft / in</b></label>' +
      '<div class="grid2">' +
      '<input class="inp" id="bmr-height-ft" type="number" inputmode="numeric" step="1" min="0" value="5">' +
      '<input class="inp" id="bmr-height-in" type="number" inputmode="numeric" step="1" min="0" max="11" value="11" aria-label="height, inches">' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="bmr-age"><span>age</span><b>years</b></label>' +
      '<input class="inp" id="bmr-age" type="number" inputmode="numeric" step="1" min="0" value="30">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="bmr-activity"><span>activity level</span></label>' +
      '<select class="sel" id="bmr-activity">' +
      ACTIVITY.map(function (a) {
        return (
          '<option value="' +
          a.id +
          '"' +
          (a.id === "moderate" ? " selected" : "") +
          ">" +
          TK.esc(a.label) +
          "</option>"
        );
      }).join("") +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>macro split</span><b id="bmr-macro-sum">100%</b></div>' +
      '<div class="grid3">' +
      '<div><label class="lbl" for="bmr-protein"><span>protein</span><b>%</b></label>' +
      '<input class="inp inp--sm" id="bmr-protein" type="number" inputmode="decimal" step="1" min="0" value="25"></div>' +
      '<div><label class="lbl" for="bmr-carbs"><span>carbs</span><b>%</b></label>' +
      '<input class="inp inp--sm" id="bmr-carbs" type="number" inputmode="decimal" step="1" min="0" value="50"></div>' +
      '<div><label class="lbl" for="bmr-fat"><span>fat</span><b>%</b></label>' +
      '<input class="inp inp--sm" id="bmr-fat" type="number" inputmode="decimal" step="1" min="0" value="25"></div>' +
      "</div>" +
      '<p class="hint">4 kcal a gram of protein or carbohydrate, 9 a gram of fat.</p>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Daily energy</b>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="bmr-copy">copy</button></div>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="bmr-tdee-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>calories a day</span><b id="bmr-tdee">—</b></div>' +
      '<div class="stat"><span>basal metabolic rate</span><b id="bmr-bmr">—</b></div>' +
      '<div class="stat"><span>body mass index</span><b id="bmr-bmi">—</b></div>' +
      '<div class="stat"><span>body fat estimate</span><b id="bmr-fatpct">—</b></div>' +
      "</div>" +
      '<div class="field" id="bmr-error" hidden>' +
      '<div class="callout" data-tone="bad" id="bmr-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>macros</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>macro</th><th class=\"num\">grams</th><th class=\"num\">calories</th>" +
      "<th class=\"num\">share</th>" +
      "</tr></thead><tbody id=\"bmr-macros\"></tbody></table></div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>healthy weight for this height</span></div>' +
      '<div class="out" id="bmr-range">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>the formula</span></div>' +
      '<div class="out" id="bmr-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      sex: root.querySelector("#bmr-sex"),
      units: root.querySelector("#bmr-units"),
      metric: root.querySelector("#bmr-metric"),
      imperial: root.querySelector("#bmr-imperial"),
      weight: root.querySelector("#bmr-weight"),
      height: root.querySelector("#bmr-height"),
      weightLb: root.querySelector("#bmr-weight-lb"),
      heightFt: root.querySelector("#bmr-height-ft"),
      heightIn: root.querySelector("#bmr-height-in"),
      age: root.querySelector("#bmr-age"),
      activity: root.querySelector("#bmr-activity"),
      protein: root.querySelector("#bmr-protein"),
      carbs: root.querySelector("#bmr-carbs"),
      fat: root.querySelector("#bmr-fat"),
      macroSum: root.querySelector("#bmr-macro-sum"),
      tdeeOut: root.querySelector("#bmr-tdee-out"),
      tdee: root.querySelector("#bmr-tdee"),
      bmr: root.querySelector("#bmr-bmr"),
      bmi: root.querySelector("#bmr-bmi"),
      fatPct: root.querySelector("#bmr-fatpct"),
      error: root.querySelector("#bmr-error"),
      errorText: root.querySelector("#bmr-error-text"),
      macros: root.querySelector("#bmr-macros"),
      range: root.querySelector("#bmr-range"),
      detail: root.querySelector("#bmr-detail"),
      copy: root.querySelector("#bmr-copy")
    };

    var unit = "metric";
    var last = null;

    function fail(msg) {
      el.tdeeOut.textContent = "—";
      el.tdee.textContent = "—";
      el.bmr.textContent = "—";
      el.bmi.textContent = "—";
      el.fatPct.textContent = "—";
      el.macros.innerHTML = "";
      el.range.textContent = "—";
      el.detail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var kg;
      var cm;
      if (unit === "metric") {
        kg = TK.num(el.weight.value, NaN);
        cm = TK.num(el.height.value, NaN);
      } else {
        var lb = TK.num(el.weightLb.value, NaN);
        var ft = TK.num(el.heightFt.value, NaN);
        var inch = TK.num(el.heightIn.value, 0);
        kg = lb / LB_PER_KG;
        cm = (ft * 12 + inch) * CM_PER_IN;
      }
      var age = TK.num(el.age.value, NaN);
      var protein = TK.num(el.protein.value, NaN);
      var carbs = TK.num(el.carbs.value, NaN);
      var fat = TK.num(el.fat.value, NaN);

      if (!isFinite(kg) || !isFinite(cm) || !isFinite(age)) {
        fail("Enter a weight, a height and an age.");
        return;
      }
      if (kg <= 0 || kg > 700) {
        fail("The weight has to be between 0 and 700 kg.");
        return;
      }
      if (cm <= 0 || cm > 260) {
        fail("The height has to be between 0 and 260 cm.");
        return;
      }
      if (age < 2 || age > 120) {
        fail("The age has to be between 2 and 120 years.");
        return;
      }
      if (!isFinite(protein) || !isFinite(carbs) || !isFinite(fat)) {
        fail("Enter the three macro percentages.");
        return;
      }
      if (protein < 0 || carbs < 0 || fat < 0) {
        fail("Macro percentages cannot be negative.");
        return;
      }

      var male = el.sex.value === "male";
      var act = activity(el.activity.value);
      var metres = cm / 100;

      /* Mifflin-St Jeor */
      var bmr = 10 * kg + 6.25 * cm - 5 * age + (male ? 5 : -161);
      if (bmr < 0) bmr = 0;
      var tdee = bmr * act.factor;

      var bmi = kg / (metres * metres);
      var band = bandFor(bmi);

      /* Deurenberg body fat estimate: 1.20 x BMI + 0.23 x age - 10.8 x sex - 5.4 */
      var fatPct = 1.2 * bmi + 0.23 * age - 10.8 * (male ? 1 : 0) - 5.4;
      if (fatPct < 0) fatPct = 0;

      var pG = (tdee * (protein / 100)) / 4;
      var cG = (tdee * (carbs / 100)) / 4;
      var fG = (tdee * (fat / 100)) / 9;
      var macroSum = protein + carbs + fat;

      el.error.hidden = true;
      el.tdeeOut.textContent = num(tdee, 0) + " calories a day";
      el.tdee.textContent = num(tdee, 0);
      el.bmr.textContent = num(bmr, 0);
      el.bmi.textContent = num(bmi, 1);
      el.fatPct.textContent = num(fatPct, 1) + "%";
      el.macroSum.textContent = num(macroSum, 0) + "%";

      el.macros.innerHTML = [
        ["protein", pG, (pG * 4), protein],
        ["carbohydrate", cG, (cG * 4), carbs],
        ["fat", fG, (fG * 9), fat]
      ]
        .map(function (row) {
          return (
            "<tr><td>" +
            row[0] +
            '</td><td class="num">' +
            num(row[1], 1) +
            ' g</td><td class="num">' +
            num(row[2], 0) +
            '</td><td class="num">' +
            num(row[3], 0) +
            "%</td></tr>"
          );
        })
        .join("");

      el.range.textContent =
        num(18.5 * metres * metres, 1) +
        " to " +
        num(24.9 * metres * metres, 1) +
        " kg (" +
        num((18.5 * metres * metres) * LB_PER_KG, 1) +
        " to " +
        num((24.9 * metres * metres) * LB_PER_KG, 1) +
        " lb)\nBMI " +
        num(bmi, 1) +
        " falls in the " +
        band.label +
        " band";

      el.detail.textContent =
        "Mifflin-St Jeor: 10 x weight(kg) + 6.25 x height(cm) - 5 x age " +
        (male ? "+ 5" : "- 161") +
        "\n= " +
        num(bmr, 0) +
        " kcal at rest" +
        "\nactivity multiplier " +
        act.factor +
        " (" +
        act.label.split("—")[0].trim().toLowerCase() +
        ")" +
        "\ntotal daily energy = " +
        num(tdee, 0) +
        " kcal" +
        "\nmacros at " +
        num(macroSum, 0) +
        "% of the calories" +
        (Math.abs(macroSum - 100) > 0.5
          ? " — the split does not add to 100%, so the totals below do not match the calorie target"
          : "");

      last = {
        kg: kg,
        cm: cm,
        age: age,
        male: male,
        factor: act.factor,
        bmr: bmr,
        tdee: tdee,
        bmi: bmi,
        fatPct: fatPct,
        pG: pG,
        cG: cG,
        fG: fG
      };
    }

    function setUnit(next) {
      unit = next;
      TK.$$("#bmr-units button").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-unit") === unit ? "true" : "false");
      });
      el.metric.hidden = unit !== "metric";
      el.imperial.hidden = unit !== "imperial";
    }

    el.units.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-unit]");
      if (!btn) return;
      setUnit(btn.getAttribute("data-unit"));
      paint();
    });

    ["#bmr-weight", "#bmr-height", "#bmr-weight-lb", "#bmr-height-ft", "#bmr-height-in",
     "#bmr-age", "#bmr-protein", "#bmr-carbs", "#bmr-fat"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 130));
    });

    TK.on(el.sex, "change", paint);
    TK.on(el.activity, "change", paint);

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Basal metabolic rate: " +
        num(last.bmr, 0) +
        " kcal\nDaily energy (TDEE): " +
        num(last.tdee, 0) +
        " kcal\nBMI: " +
        num(last.bmi, 1) +
        "\nBody fat estimate: " +
        num(last.fatPct, 1) +
        "%\nProtein " +
        num(last.pG, 1) +
        " g, carbohydrate " +
        num(last.cG, 1) +
        " g, fat " +
        num(last.fG, 1) +
        " g";
      TK.copy(text).then(
        function () {
          TK.toast("Summary copied");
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
    "<p><b>The model.</b> Basal metabolic rate comes from the Mifflin-St Jeor " +
    "equation: <code>10 x weight in kg + 6.25 x height in cm - 5 x age + 5</code> " +
    "for men and the same with <code>- 161</code> for women. It is the energy " +
    "the body uses just to stay alive. The daily total multiplies that by an " +
    "activity factor from 1.2 for a desk job to 2.05 for training twice a day.</p>" +
    "<p><b>Macros.</b> Protein and carbohydrate are 4 kcal a gram and fat is 9, " +
    "so the grams come from the calorie target and the split you set. If the " +
    "three percentages do not add to 100%, the page says so rather than " +
    "quietly rescaling them.</p>" +
    "<p><b>The rough parts.</b> The body fat figure is the Deurenberg estimate, " +
    "which is derived from BMI and age and is wrong for athletes and for people " +
    "at either end of the BMI range. It is a rough guide, not a measurement. " +
    "The calorie target is an average: real energy use moves with the day, and " +
    "no equation sees your muscle mass, your sex correctly beyond a binary " +
    "choice, or the food you actually eat.</p>" +
    "<p><b>Privacy.</b> The figures stay in the page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("bmr", render);
})();
