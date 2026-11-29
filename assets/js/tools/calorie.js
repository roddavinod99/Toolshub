/* ==========================================================================
   Devstackio Tools — Advanced Calorie Calculator
   Estimates daily calorie needs using Mifflin-St Jeor, Harris-Benedict and
   Katch-McArdle BMR formulas, activity multipliers, goal-based targets,
   macro distributions, ideal weight, and water intake. Everything runs in
   this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split"><style>' +
  '.btn:active, .seg button:active, .copy:active {' +
  '  transform: scale(0.96);' +
  '}' +
  '.copy.is-copied {' +
  '  background: var(--signal);' +
  '  color: var(--ink-faint);' +
  '  border-color: var(--signal);' +
  '  animation: anim-pop 220ms var(--ease);' +
  '}' +
  '@keyframes anim-pop {' +
  '  0% { transform: scale(1); }' +
  '  50% { transform: scale(0.92); opacity: 1; }' +
  '  100% { transform: scale(1); opacity: 1; }' +
  '}' +
  '.out.is-popping {' +
  '  animation: anim-result-pop 300ms var(--ease);' +
  '}' +
  '@keyframes anim-result-pop {' +
  '  0% { transform: scale(1); opacity: 0.85; }' +
  '  50% { transform: scale(1.06); opacity: 1; }' +
  '  100% { transform: scale(1); opacity: 1; }' +
  '}' +
  '.out.is-entering {' +
  '  animation: anim-result-enter 350ms var(--ease);' +
  '}' +
  '@keyframes anim-result-enter {' +
  '  0% { transform: translateY(8px); opacity: 0.6; }' +
  '  100% { transform: translateY(0); opacity: 1; }' +
  '}' +
  '.callout.is-shaking {' +
  '  animation: anim-shake 400ms var(--ease);' +
  '}' +
  '@keyframes anim-shake {' +
  '  0%, 100% { transform: translateX(0); }' +
  '  25% { transform: translateX(-5px); }' +
  '  75% { transform: translateX(5px); }' +
  '}' +
  '.callout.is-success {' +
  '  background: var(--ok);' +
  '  color: #ffffff;' +
  '  animation: anim-success 400ms var(--ease);' +
  '}' +
  '@keyframes anim-success {' +
  '  0% { background: var(--panel-2); }' +
  '  50% { background: var(--ok); }' +
  '  100% { background: var(--panel-2); }' +
  '}' +
  '@media (prefers-reduced-motion: reduce) {' +
  '  .btn:active, .seg button:active, .copy:active,' +
  '  .copy.is-copied, .out.is-popping, .out.is-entering,' +
  '  .callout.is-shaking, .callout.is-success {' +
  '    animation: none !important;' +
  '    transform: none !important;' +
  '    opacity: 1 !important;' +
  '  }' +
  '}' +
  '</style>' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Profile</b></div>' +
      '<div class="pane-b">' +

      /* Weight */
      '<div class="field">' +
      '<label class="lbl" for="cal-weight"><span>Weight</span><b>kg</b></label>' +
      '<input class="inp" id="cal-weight" type="number" inputmode="decimal" step="0.1" min="0" value="70">' +
      '<label class="chk" style="margin-left:10px"><input type="checkbox" id="cal-weight-lbs"> pounds</label>' +
      '<p class="hint">Enter body weight. Switch to pounds if you prefer.</p>' +
      "</div>" +

      /* Height */
      '<div class="field">' +
      '<label class="lbl" for="cal-height"><span>Height</span><b>cm</b></label>' +
      '<input class="inp" id="cal-height" type="number" inputmode="decimal" step="0.1" min="0" value="170">' +
      '<label class="chk" style="margin-left:10px"><input type="checkbox" id="cal-height-in"> inches</label>' +
      '<p class="hint">Enter height. Switch to inches if you prefer.</p>' +
      "</div>" +

      /* Age */
      '<div class="field">' +
      '<label class="lbl" for="cal-age"><span>Age</span><b>years</b></label>' +
      '<input class="inp" id="cal-age" type="number" inputmode="decimal" step="1" min="0" max="120" value="30">' +
      "</div>" +

      /* Sex */
      '<div class="field">' +
      '<div class="lbl"><span>Sex</span></div>' +
      '<div style="display:flex;gap:14px">' +
      '<label class="chk" for="cal-sex-m" style="padding:0;margin:0"><input type="radio" id="cal-sex-m" name="cal-sex" value="m" checked> Male</label>' +
      '<label class="chk" for="cal-sex-f" style="padding:0;margin:0"><input type="radio" id="cal-sex-f" name="cal-sex" value="f"> Female</label>' +
      '</div>' +
      "</div>" +

      /* Activity level */
      '<div class="field">' +
      '<div class="lbl"><span>Activity level</span></div>' +
      '<div class="seg" id="cal-activity"></div>' +
      '</div>' +

      /* BMR formula */
      '<div class="field">' +
      '<div class="lbl"><span>BMR formula</span></div>' +
      '<div class="seg" id="cal-bmr-mode"></div>' +
      '</div>' +

      /* Body fat % (shown only for Katch-McArdle) */
      '<div class="field" id="cal-bodyfat-field" style="display:none;margin-top:10px">' +
      '<label class="lbl" for="cal-bodyfat"><span>Body fat %</span></label>' +
      '<input class="inp" id="cal-bodyfat" type="number" inputmode="decimal" step="0.1" min="0" max="60" value="20">' +
      '<p class="hint">Only used for Katch–McArdle. Leave blank to fall back to Mifflin–St Jeor.</p>' +
      "</div>" +

      /* Goal */
      '<div class="field">' +
      '<div class="lbl"><span>Goal</span></div>' +
      '<div class="seg" id="cal-goal"></div>' +
      '</div>' +

      /* Macro preset */
      '<div class="field" id="cal-macro-field" style="display:none;margin-top:10px">' +
      '<div class="lbl"><span>Macro preset</span></div>' +
      '<div class="seg" id="cal-macro"></div>' +
      '</div>' +

      /* Custom macros */
      '<div class="field" id="cal-custom-macro-field" style="display:none;margin-top:10px">' +
      '<div class="lbl"><span>Custom macro split</span></div>' +
      '<div class="grid2">' +
      '<div class="field" style="margin:0">' +
      '<label class="lbl" style="margin:0" for="cal-macro-p"><span>Protein %</span></label>' +
      '<input class="inp inp--sm" id="cal-macro-p" type="number" inputmode="decimal" step="1" min="0" max="100" value="40">' +
      '</div>' +
      '<div class="field" style="margin:0">' +
      '<label class="lbl" style="margin:0" for="cal-macro-f"><span>Fat %</span></label>' +
      '<input class="inp inp--sm" id="cal-macro-f" type="number" inputmode="decimal" step="1" min="0" max="100" value="20">' +
      '</div>' +
      '<div class="field" style="margin:0">' +
      '<label class="lbl" style="margin:0" for="cal-macro-c"><span>Carbs %</span></label>' +
      '<input class="inp inp--sm" id="cal-macro-c" type="number" inputmode="decimal" step="1" min="0" max="100" value="40">' +
      '</div>' +
      '</div>' +
      '</div>' +

      /* Pregnancy / breastfeeding */
      '<div class="field" id="cal-pregnancy-field" style="display:none;margin-top:10px">' +
      '<label class="chk"><input type="checkbox" id="cal-pregnant"> Pregnant</label>' +
      '<label class="chk" style="margin-left:14px"><input type="checkbox" id="cal-breastfeeding"> Breastfeeding</label>' +
      '<p class="hint">Adds extra calories for pregnancy or breastfeeding.</p>' +
      "</div>" +

      '</div>' +   /* pane-b */
      '</div>' +   /* pane */

      /* Output pane */
      '<div class="pane">' +
      '<div class="pane-h"><b>Results</b>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="cal-copy">Copy results</button></div>' +
      "</div>" +
      '<div class="pane-b">' +

      /* Main stats */
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat stat--sig"><span>BMR</span><b id="cal-bmr">—</b></div>' +
      '<div class="stat"><span>Maintenance (TDEE)</span><b id="cal-maintenance">—</b></div>' +
      '<div class="stat"><span>Daily target</span><b id="cal-target">—</b></div>' +
      '<div class="stat"><span>Weight change</span><b id="cal-change">—</b></div>' +
      '</div>' +

      /* Macro stats */
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat"><span>Protein</span><b id="cal-macro-p-out">—</b></div>' +
      '<div class="stat"><span>Fat</span><b id="cal-macro-f-out">—</b></div>' +
      '<div class="stat"><span>Carbs</span><b id="cal-macro-c-out">—</b></div>' +
      '<div class="stat"><span>Water</span><b id="cal-water">—</b></div>' +
      '</div>' +

      /* Ideal weight */
      '<div class="field" id="cal-ideal-field" style="margin-top:14px">' +
      '<div class="lbl"><span>Ideal weight</span></div>' +
      '<div class="out" id="cal-ideal">—</div>' +
      '</div>' +

      /* Detail */
      '<div class="field">' +
      '<div class="lbl"><span>Working</span></div>' +
      '<div class="out" id="cal-detail">—</div>' +
      '</div>' +

      /* Error */
      '<div class="field" id="cal-error" hidden>' +
      '<div class="callout" data-tone="bad" id="cal-error-text">—</div>' +
      '</div>' +

      '</div>' +   /* pane-b */
      '</div>' +   /* pane */

      '</div>';   /* wb */
  }

  /* ------------------------------------------------------------ formulas */

  function lbsToKg(lbs) { return lbs * 0.45359237; }
  function inchesToCm(inches) { return inches * 2.54; }
  function kgToLb(kg) { return kg / 0.45359237; }
  function cmToInch(cm) { return cm / 2.54; }

  function bmrMifflinStJeor(weightKg, heightCm, age, isMale) {
    if (isMale) return 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
    return 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  }

  function bmrHarrisBenedict(weightKg, heightCm, age, isMale) {
    if (isMale) return 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * age;
    return 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.330 * age;
  }

  function bmrKatchMcArdle(leanMassKg) {
    return 370 + 21.6 * leanMassKg;
  }

  var ACTIVITY = [
    { id: "sedentary", label: "Sedentary", factor: 1.2, desc: "Little or no exercise, desk job" },
    { id: "light", label: "Lightly active", factor: 1.375, desc: "Light exercise 1–3 days per week" },
    { id: "moderate", label: "Moderately active", factor: 1.55, desc: "Moderate exercise 3–5 days per week" },
    { id: "active", label: "Very active", factor: 1.725, desc: "Hard exercise 6–7 days per week" },
    { id: "extra", label: "Extra active", factor: 1.9, desc: "Very hard exercise, physical job or training twice daily" }
  ];

  var GOALS = [
    { id: "lose-fast", label: "Lose fast (−1 kg/week)", adj: -1100, desc: "Aggressive fat loss" },
    { id: "lose-moderate", label: "Lose (−0.5 kg/week)", adj: -550, desc: "Steady fat loss" },
    { id: "lose-slow", label: "Lose slowly (−0.25 kg/week)", adj: -275, desc: "Gradual fat loss" },
    { id: "maintain", label: "Maintain weight", adj: 0, desc: "Stay at current weight" },
    { id: "gain-slow", label: "Gain slowly (+0.25 kg/week)", adj: 275, desc: "Lean bulk" },
    { id: "gain-moderate", label: "Gain (+0.5 kg/week)", adj: 550, desc: "Moderate muscle gain" },
    { id: "gain-fast", label: "Gain fast (+1 kg/week)", adj: 1100, desc: "Aggressive bulk" }
  ];

  var MACRO_PRESETS = [
    { id: "balanced", label: "Balanced", p: 40, f: 20, c: 40 },
    { id: "cutting", label: "Cutting / Fat loss", p: 50, f: 20, c: 30 },
    { id: "bulking", label: "Bulking / Muscle gain", p: 30, f: 20, c: 50 },
    { id: "keto", label: "Keto / Low carb", p: 25, f: 70, c: 5 },
    { id: "custom", label: "Custom", p: 40, f: 20, c: 40 }
  ];

  /* ------------------------------------------------------------ segments */

  function buildSegment(root, id, items, selectedId, name) {
    var seg = root.querySelector("#" + id);
    var html = "";
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var pressed = item.id === selectedId ? "true" : "false";
      html += '<button type="button" id="cal-' + id + '-' + item.id + '" name="' + name + '" value="' + item.id + '" aria-pressed="' + pressed + '">' + TK.esc(item.label) + "</button>";
    }
    seg.innerHTML = html;
  }

  function buildSegments(root) {
    buildSegment(root, "cal-activity", ACTIVITY, "moderate", "cal-activity");
    buildSegment(root, "cal-bmr-mode", [
      { id: "mifflin", label: "Mifflin–St Jeor" },
      { id: "harris", label: "Harris–Benedict" },
      { id: "katch", label: "Katch–McArdle" }
    ], "mifflin", "cal-bmr-mode");
    buildSegment(root, "cal-goal", GOALS, "maintain", "cal-goal");
    buildSegment(root, "cal-macro", MACRO_PRESETS, "balanced", "cal-macropreset");
  }

  /* ------------------------------------------------------------ helpers */

  function weightKg(root) {
    var w = TK.num(root.querySelector("#cal-weight").value, NaN);
    return root.querySelector("#cal-weight-lbs").checked ? lbsToKg(w) : w;
  }

  function heightCm(root) {
    var h = TK.num(root.querySelector("#cal-height").value, NaN);
    return root.querySelector("#cal-height-in").checked ? inchesToCm(h) : h;
  }

  function sexIsMale(root) {
    return root.querySelector("#cal-sex-m").checked;
  }

  function ageYears(root) {
    return TK.num(root.querySelector("#cal-age").value, NaN);
  }

  function activityFactor(root) {
    var btns = TK.$$("input[name='cal-activity'], button[name='cal-activity']", root);
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].getAttribute("aria-pressed") === "true") {
        for (var j = 0; j < ACTIVITY.length; j++) {
          if (ACTIVITY[j].id === btns[i].value) return ACTIVITY[j].factor;
        }
      }
    }
    return 1.2;
  }

  function bmrMode(root) {
    var btns = TK.$$("button[name='cal-bmr-mode']", root);
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].getAttribute("aria-pressed") === "true") return btns[i].value;
    }
    return "mifflin";
  }

  function goalValue(root) {
    var btns = TK.$$("button[name='cal-goal']", root);
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].getAttribute("aria-pressed") === "true") {
        for (var j = 0; j < GOALS.length; j++) {
          if (GOALS[j].id === btns[i].value) return GOALS[j];
        }
      }
    }
    return GOALS[3]; // maintain
  }

  function macroPreset(root) {
    var btns = TK.$$("button[name='cal-macropreset']", root);
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].getAttribute("aria-pressed") === "true") {
        for (var j = 0; j < MACRO_PRESETS.length; j++) {
          if (MACRO_PRESETS[j].id === btns[i].value) return MACRO_PRESETS[j];
        }
      }
    }
    return MACRO_PRESETS[0]; // balanced
  }

  function bodyFat(root) {
    var bf = TK.num(root.querySelector("#cal-bodyfat").value, NaN);
    return isFinite(bf) && bf > 0 && bf <= 60 ? bf : null;
  }

  function idealWeight(weightKg, heightCm, isMale) {
    var hIn = cmToInch(heightCm);
    var robinson = isMale ? 52 + 1.9 * (hIn - 60) : 49 + 1.7 * (hIn - 60);
    var miller = isMale ? 56.2 + 1.41 * (hIn - 60) : 53.1 + 1.36 * (hIn - 60);
    var devine = isMale ? 50 + 2.3 * (hIn - 60) : 45.5 + 2.3 * (hIn - 60);
    var hamwi = isMale ? 48 + 2.7 * (hIn - 60) : 45.5 + 2.3 * (hIn - 60);
    var bmiMin = 18.5 * (heightCm / 100) * (heightCm / 100);
    var bmiMax = 24.9 * (heightCm / 100) * (heightCm / 100);
    return {
      robinson: robinson,
      miller: miller,
      devine: devine,
      hamwi: hamwi,
      bmiMin: bmiMin,
      bmiMax: bmiMax,
      avg: (robinson + miller + devine + hamwi) / 4
    };
  }

  function waterIntake(weightKg, factor) {
    return weightKg * 0.033 + (factor - 1) * 500;
  }

  function setPressed(root, name, value) {
    var btns = TK.$$("button[name='" + name + "']", root);
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-pressed", btns[i].value === value ? "true" : "false");
    }
  }

  /* ------------------------------------------------------------ paint */

  function paint(root) {
    var w = weightKg(root);
    var h = heightCm(root);
    var age = ageYears(root);
    var isMale = sexIsMale(root);
    var mode = bmrMode(root);
    var bodyFatPct = bodyFat(root);
    var goal = goalValue(root);
    var macro = macroPreset(root);
    var pregnant = root.querySelector("#cal-pregnant").checked;
    var breastfeeding = root.querySelector("#cal-breastfeeding").checked;

    var bmrEl = root.querySelector("#cal-bmr");
    var maintEl = root.querySelector("#cal-maintenance");
    var targetEl = root.querySelector("#cal-target");
    var changeEl = root.querySelector("#cal-change");
    var waterEl = root.querySelector("#cal-water");
    var idealEl = root.querySelector("#cal-ideal");
    var detailEl = root.querySelector("#cal-detail");
    var errorEl = root.querySelector("#cal-error");
    var errorTextEl = root.querySelector("#cal-error-text");
    var pOutEl = root.querySelector("#cal-macro-p-out");
    var fOutEl = root.querySelector("#cal-macro-f-out");
    var cOutEl = root.querySelector("#cal-macro-c-out");

    if (!isFinite(w) || !isFinite(h) || !isFinite(age) || w <= 0 || h <= 0 || age < 1 || age > 120) {
      bmrEl.textContent = "—";
      maintEl.textContent = "—";
      targetEl.textContent = "—";
      changeEl.textContent = "—";
      waterEl.textContent = "—";
      idealEl.textContent = "—";
      detailEl.textContent = "—";
      pOutEl.textContent = "—";
      fOutEl.textContent = "—";
      cOutEl.textContent = "—";
      errorEl.hidden = false;
      errorTextEl.textContent = "Enter a valid weight, height, and age.";
      return;
    }

    if (w > 500 || h > 300) {
      bmrEl.textContent = "—";
      maintEl.textContent = "—";
      targetEl.textContent = "—";
      changeEl.textContent = "—";
      waterEl.textContent = "—";
      idealEl.textContent = "—";
      detailEl.textContent = "—";
      pOutEl.textContent = "—";
      fOutEl.textContent = "—";
      cOutEl.textContent = "—";
      errorEl.hidden = false;
      errorTextEl.textContent = "That weight or height seems too large.";
      return;
    }

    errorEl.hidden = true;

    var bmr;
    if (mode === "katch" && bodyFatPct !== null) {
      var leanMass = w * (1 - bodyFatPct / 100);
      bmr = bmrKatchMcArdle(leanMass);
    } else if (mode === "harris") {
      bmr = bmrHarrisBenedict(w, h, age, isMale);
    } else {
      bmr = bmrMifflinStJeor(w, h, age, isMale);
    }

    var factor = activityFactor(root);
    var maintenance = bmr * factor;
    var goalDelta = goal.adj;
    var target = maintenance + goalDelta;

    var extraCalories = 0;
    if (pregnant) extraCalories += 300;
    if (breastfeeding) extraCalories += 500;
    if (pregnant || breastfeeding) target += extraCalories;

    var pPct = macro.p / 100;
    var fPct = macro.f / 100;
    var cPct = macro.c / 100;
    var pGrams = Math.round((target * pPct) / 4);
    var fGrams = Math.round((target * fPct) / 9);
    var cGrams = Math.round((target * cPct) / 4);

    var waterL = waterIntake(w, factor);
    var iw = idealWeight(w, h, isMale);

    bmrEl.textContent = Math.round(bmr) + " kcal";
    maintEl.textContent = Math.round(maintenance) + " kcal";
    targetEl.textContent = Math.round(target) + " kcal";

    var goalText;
    if (goal.adj === 0) {
      goalText = "maintain weight";
    } else if (goal.adj < 0) {
      goalText = "lose ~" + Math.abs(goal.adj / 500 * 0.5).toFixed(1) + " kg/week";
    } else {
      goalText = "gain ~" + (goal.adj / 500 * 0.5).toFixed(1) + " kg/week";
    }
    changeEl.textContent = goalText;
    waterEl.textContent = waterL.toFixed(1) + " L/day";

    pOutEl.textContent = pGrams + " g";
    fOutEl.textContent = fGrams + " g";
    cOutEl.textContent = cGrams + " g";

    idealEl.textContent =
      Math.round(iw.bmiMin) + "–" + Math.round(iw.bmiMax) + " kg (" +
      Math.round(kgToLb(iw.bmiMin)) + "–" + Math.round(kgToLb(iw.bmiMax)) + " lb)";

    detailEl.textContent =
      "BMR: " + Math.round(bmr) + " kcal (" + mode + ")\n" +
      "TDEE: " + Math.round(maintenance) + " kcal\n" +
      "Goal: " + goalText + "\n" +
      "Daily target: " + Math.round(target) + " kcal\n" +
      "Water: " + waterL.toFixed(1) + " L/day\n" +
      "Ideal weight: " + Math.round(iw.bmiMin) + "–" + Math.round(iw.bmiMax) + " kg";

    var bfField = root.querySelector("#cal-bodyfat-field");
    var macroField = root.querySelector("#cal-macro-field");
    var customField = root.querySelector("#cal-custom-macro-field");
    var pregField = root.querySelector("#cal-pregnancy-field");

    bfField.style.display = mode === "katch" ? "" : "none";
    macroField.style.display = macro.id === "custom" ? "" : "none";
    customField.style.display = macro.id === "custom" ? "" : "none";
    pregField.style.display = isMale ? "none" : "";
  }

  /* ------------------------------------------------------------ mount */

  var calorieMount = function (root, tool) {
    render(root, tool);

    /* Build segment controls from data */
    buildSegments(root);

    /* Wire up live-reaction events */
    var inputs = root.querySelectorAll("#cal-weight, #cal-height, #cal-age, #cal-bodyfat, #cal-macro-p, #cal-macro-f, #cal-macro-c");
    for (var i = 0; i < inputs.length; i++) {
      TK.on(inputs[i], "input", TK.debounce(function () { paint(root); }, 140));
    }

    var checkboxes = root.querySelectorAll("#cal-weight-lbs, #cal-height-in, #cal-sex-m, #cal-sex-f, #cal-pregnant, #cal-breastfeeding");
    for (var i = 0; i < checkboxes.length; i++) {
      TK.on(checkboxes[i], "change", function () { paint(root); });
    }

    var segBtns = TK.$$("button[name='cal-activity'], button[name='cal-bmr-mode'], button[name='cal-goal'], button[name='cal-macropreset']", root);
    for (var i = 0; i < segBtns.length; i++) {
      TK.on(segBtns[i], "click", function (e) {
        var btn = e.currentTarget;
        var name = btn.getAttribute("name");
        setPressed(root, name, btn.value);
        paint(root);
      });
    }

    /* Copy results */
    var copyBtn = root.querySelector("#cal-copy");
    TK.on(copyBtn, "click", function () {
      var text =
        "Calorie Calculator results\n" +
        "============================\n" +
        "Weight: " + root.querySelector("#cal-weight").value + (root.querySelector("#cal-weight-lbs").checked ? " lbs" : " kg") + "\n" +
        "Height: " + root.querySelector("#cal-height").value + (root.querySelector("#cal-height-in").checked ? " in" : " cm") + "\n" +
        "Age: " + root.querySelector("#cal-age").value + " years\n" +
        "Sex: " + (root.querySelector("#cal-sex-m").checked ? "male" : "female") + "\n" +
        "Activity: " + activityFactor(root) + "\n" +
        "BMR formula: " + bmrMode(root) + "\n" +
        "BMR: " + root.querySelector("#cal-bmr").textContent + "\n" +
        "Maintenance (TDEE): " + root.querySelector("#cal-maintenance").textContent + "\n" +
        "Daily target: " + root.querySelector("#cal-target").textContent + "\n" +
        "Weight change goal: " + root.querySelector("#cal-change").textContent + "\n" +
        "Protein: " + root.querySelector("#cal-macro-p-out").textContent + "\n" +
        "Fat: " + root.querySelector("#cal-macro-f-out").textContent + "\n" +
        "Carbs: " + root.querySelector("#cal-macro-c-out").textContent + "\n" +
        "Water: " + root.querySelector("#cal-water").textContent + "\n" +
        "Ideal weight: " + root.querySelector("#cal-ideal").textContent + "\n";
      TK.copyFrom(copyBtn, text);
    });

    paint(root);
  };

  calorieMount.about =
    "<p><b>What it does.</b> Estimates daily calorie needs using the " +
    "Mifflin–St Jeor, Harris–Benedict, or Katch–McArdle equation for basal " +
    "metabolic rate, multiplied by an activity factor. Choose a goal to see a " +
    "target for weight loss, maintenance, or gain.</p>" +
    "<p><b>Macros.</b> Protein, fat, and carbs are calculated as a percentage " +
    "of your daily target calories. Use the custom split to set your own " +
    "percentages.</p>" +
    "<p><b>Ideal weight.</b> Uses Robinson, Miller, Devine, and Hamwi " +
    "formulas plus a BMI-based range.</p>" +
    "<p><b>Water.</b> Estimated from body weight and activity level.</p>" +
    "<p><b>Privacy.</b> Everything is calculated in this tab. Nothing is " +
    "uploaded or stored.</p>";

  
    /* add a class briefly, then remove it; forces reflow so it restarts */
    function tempClass(el, className, ms) {
      if (!el) return;
      el.classList.remove(className);
      void el.offsetHeight;
      el.classList.add(className);
      setTimeout(function () {
        el.classList.remove(className);
      }, ms);
    }

  /* copy-button flash: fires on every .copy click, alongside existing
     copy handlers (event listeners are additive). */
  function copyFlash(root) {
    function tempClass(el, className, ms) {
      if (!el) return;
      el.classList.remove(className);
      void el.offsetHeight;
      el.classList.add(className);
      setTimeout(function () {
        el.classList.remove(className);
      }, ms);
    }
    TK.$$("button.copy", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        tempClass(btn, "is-copied", 600);
      });
    });
  }

  var mount = function (root, tool) {
    calorieMount(root, tool);
    copyFlash(root);
  };
  mount.about = calorieMount.about;
  TK.mount("calorie", mount);
})();
