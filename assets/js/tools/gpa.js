/* ==========================================================================
   DevstackIO Tools — GPA Calculator
   Works out a grade point average from a list of courses, weighting each
   grade by its credits. Three scales are offered: the 4.0 scale, the 4.3
   scale with plus and minus, and the 5.0 scale. Everything runs in this
   page; the course list is kept in this browser.
   ========================================================================== */

(function () {
  "use strict";

  var STORE_KEY = "gpa.courses";
  var SCALE_KEY = "gpa.scale";

  /* The scales in use in the places students look for a GPA calculator.
     Each entry lists the grades and their points, and the bands used to
     turn a GPA back into a letter. */
  var SCALES = {
    "4.0": {
      label: "4.0 scale — A = 4",
      grades: [
        ["A", 4], ["B", 3], ["C", 2], ["D", 1], ["F", 0]
      ],
      bands: [
        [3.5, "A"], [2.5, "B"], [1.5, "C"], [0.5, "D"], [-1, "F"]
      ]
    },
    "4.3": {
      label: "4.3 scale — A+ = 4.3",
      grades: [
        ["A+", 4.3], ["A", 4], ["A-", 3.7], ["B+", 3.3], ["B", 3], ["B-", 2.7],
        ["C+", 2.3], ["C", 2], ["C-", 1.7], ["D+", 1.3], ["D", 1], ["D-", 0.7],
        ["F", 0]
      ],
      bands: [
        [4.15, "A+"], [3.85, "A"], [3.55, "A-"], [3.15, "B+"], [2.85, "B"],
        [2.55, "B-"], [2.15, "C+"], [1.85, "C"], [1.55, "C-"], [1.15, "D+"],
        [0.85, "D"], [0.55, "D-"], [-1, "F"]
      ]
    },
    "5.0": {
      label: "5.0 scale — A = 5",
      grades: [
        ["A", 5], ["B", 4], ["C", 3], ["D", 2], ["E", 1], ["F", 0]
      ],
      bands: [
        [4.5, "A"], [3.5, "B"], [2.5, "C"], [1.5, "D"], [0.5, "E"], [-1, "F"]
      ]
    }
  };

  function pointsFor(scaleId, grade) {
    var grades = SCALES[scaleId].grades;
    for (var i = 0; i < grades.length; i++) {
      if (grades[i][0] === grade) return grades[i][1];
    }
    return 0;
  }

  /* The letter that sits closest to a grade point value. Used when the
     scale changes and a row's grade no longer exists on the new scale. */
  function nearestGrade(scaleId, points) {
    var grades = SCALES[scaleId].grades;
    var best = grades[grades.length - 1][0];
    var bestGap = Infinity;
    for (var i = 0; i < grades.length; i++) {
      var gap = Math.abs(grades[i][1] - points);
      if (gap < bestGap) {
        bestGap = gap;
        best = grades[i][0];
      }
    }
    return best;
  }

  function letterFor(scaleId, gpa) {
    var bands = SCALES[scaleId].bands;
    for (var i = 0; i < bands.length; i++) {
      if (gpa >= bands[i][0]) return bands[i][1];
    }
    return "F";
  }

  function formatNumber(n, dp) {
    if (!isFinite(n)) return "—";
    var s = n.toFixed(dp == null ? 2 : dp);
    return s;
  }

  /* Credits are often halves, so 4.00 becomes 4 and 3.50 becomes 3.5. */
  function formatCredits(n) {
    if (!isFinite(n)) return "—";
    var rounded = Math.round(n * 100) / 100;
    return String(rounded);
  }

  /* ---------------------------------------------------------------- render */

  function render(root) {
    var scaleOptions = Object.keys(SCALES)
      .map(function (id) {
        return '<option value="' + id + '">' + SCALES[id].label + "</option>";
      })
      .join("");

    root.innerHTML =
      '<div class="wb wb--even">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Courses</b>' +
      '<div class="btn-row"><button class="btn btn--primary btn--sm" type="button" id="gpa-add">add course</button></div>' +
      "</div>" +
      '<div class="pane-b">' +

      '<div class="field"><label class="lbl" for="gpa-scale"><span>grade scale</span></label>' +
      '<select class="sel" id="gpa-scale">' + scaleOptions + "</select>" +
      '<p class="hint">Pick the scale your school uses. Changing the scale keeps your ' +
      "courses and moves each grade to the nearest grade on the new scale.</p>" +
      "</div>" +

      '<div class="field"><div class="lbl"><span>courses and credits</span></div>' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight" style="min-width:420px"><thead><tr>' +
      "<th>course</th><th>grade</th><th>credits</th><th></th>" +
      '</tr></thead><tbody id="gpa-rows"></tbody></table></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="gpa-clear">clear all</button>' +
      "</div>" +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="gpa-copy">copy</button></div>' +
      "</div>" +
      '<div class="pane-b">' +

      '<div class="out out--big" id="gpa-out" style="font-size:var(--step-3);text-align:center">—</div>' +
      '<p class="hint" style="text-align:center">grade point average</p>' +

      '<div class="statgrid" style="margin-top:16px">' +
      '<div class="stat"><b id="gpa-stat-credits">—</b><span>credits</span></div>' +
      '<div class="stat"><b id="gpa-stat-average">—</b><span>simple average</span></div>' +
      '<div class="stat stat--sig"><b id="gpa-stat-letter">—</b><span>letter</span></div>' +
      "</div>" +

      '<div class="field" style="margin-top:14px">' +
      '<div class="callout" data-tone="ok" id="gpa-note">Add a course to start.</div>' +
      "</div>" +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      scale: root.querySelector("#gpa-scale"),
      rows: root.querySelector("#gpa-rows"),
      add: root.querySelector("#gpa-add"),
      clear: root.querySelector("#gpa-clear"),
      copy: root.querySelector("#gpa-copy"),
      out: root.querySelector("#gpa-out"),
      statCredits: root.querySelector("#gpa-stat-credits"),
      statAverage: root.querySelector("#gpa-stat-average"),
      statLetter: root.querySelector("#gpa-stat-letter"),
      note: root.querySelector("#gpa-note")
    };

    /* ---------------------------------------------------------------- state */

    var state = {
      scale: TK.load(SCALE_KEY, "4.0"),
      courses: []
    };

    if (!SCALES[state.scale]) state.scale = "4.0";
    el.scale.value = state.scale;

    var saved = TK.load(STORE_KEY, null);
    if (Array.isArray(saved)) {
      state.courses = saved.filter(function (c) {
        return c && typeof c === "object";
      });
    }

    /* ---------------------------------------------------------------- rows */

    function gradeOptions(selected) {
      return SCALES[state.scale].grades
        .map(function (g) {
          return (
            '<option value="' + g[0] + '"' + (g[0] === selected ? " selected" : "") +
            ">" + g[0] + "</option>"
          );
        })
        .join("");
    }

    function renderRows() {
      el.rows.innerHTML = state.courses
        .map(function (c, i) {
          return (
            "<tr>" +
            '<td><input class="inp inp--sm" data-field="name" data-index="' + i +
            '" value="' + TK.esc(String(c.name || "")) +
            '" placeholder="course" aria-label="course name"></td>' +
            '<td><select class="sel" data-field="grade" data-index="' + i +
            '" aria-label="grade">' + gradeOptions(c.grade) + "</select></td>" +
            '<td><input class="inp inp--sm" data-field="credits" data-index="' + i +
            '" value="' + TK.esc(String(c.credits == null ? 1 : c.credits)) +
            '" inputmode="decimal" aria-label="credits"></td>' +
            '<td><button class="btn btn--quiet btn--sm" type="button" data-remove="' + i +
            '" aria-label="remove course">×</button></td>' +
            "</tr>"
          );
        })
        .join("");
    }

    function save() {
      TK.save(STORE_KEY, state.courses);
      TK.save(SCALE_KEY, state.scale);
    }

    /* -------------------------------------------------------------- compute */

    function compute() {
      var weighted = 0;
      var credits = 0;
      var simple = 0;
      var counted = 0;
      var bad = [];

      state.courses.forEach(function (c, i) {
        var value = parseFloat(c.credits);
        if (!isFinite(value) || value <= 0) {
          bad.push({ index: i, name: c.name });
          return;
        }
        var points = pointsFor(state.scale, c.grade);
        weighted += points * value;
        credits += value;
        simple += points;
        counted++;
      });

      var gpa = credits > 0 ? weighted / credits : null;

      el.out.textContent = gpa === null ? "—" : formatNumber(gpa, 2);
      el.statCredits.textContent = credits > 0 ? formatCredits(credits) : "—";
      el.statAverage.textContent = counted > 0 ? formatNumber(simple / counted, 2) : "—";
      el.statLetter.textContent = gpa === null ? "—" : letterFor(state.scale, gpa);

      /* Mark the rows that were left out. */
      var creditInputs = el.rows.querySelectorAll('input[data-field="credits"]');
      for (var i = 0; i < creditInputs.length; i++) {
        creditInputs[i].setAttribute("aria-invalid", "false");
      }
      bad.forEach(function (row) {
        var input = el.rows.querySelector(
          'input[data-field="credits"][data-index="' + row.index + '"]'
        );
        if (input) input.setAttribute("aria-invalid", "true");
      });

      if (!state.courses.length) {
        el.note.setAttribute("data-tone", "ok");
        el.note.textContent =
          "Add a course to start. Type what it is, pick the grade and set the credits.";
        return;
      }

      if (bad.length) {
        el.note.setAttribute("data-tone", "bad");
        var names = bad
          .map(function (row) {
            return row.name ? row.name : "course " + (row.index + 1);
          })
          .join(", ");
        el.note.textContent =
          names + " was left out — set the credits to a number above zero. " +
          (bad.length === 1 ? "It is" : "They are") + " not counted in the GPA.";
        return;
      }

      el.note.setAttribute("data-tone", "ok");
      el.note.textContent =
        "The GPA is the credit-weighted average: every grade is multiplied by its " +
        "credits, then divided by the total. The simple average ignores the credits. " +
        "Your school may round differently and may drop certain courses.";
    }

    /* -------------------------------------------------------------- actions */

    function addCourse() {
      state.courses.push({ name: "", grade: SCALES[state.scale].grades[0][0], credits: 1 });
      renderRows();
      save();
      compute();
      var inputs = el.rows.querySelectorAll('input[data-field="name"]');
      var last = inputs[inputs.length - 1];
      if (last) last.focus();
    }

    function removeCourse(index) {
      state.courses.splice(index, 1);
      renderRows();
      save();
      compute();
    }

    function clearAll() {
      state.courses = [];
      renderRows();
      save();
      compute();
    }

    function summaryText() {
      var lines = [];
      var gpa = el.out.textContent;
      lines.push("GPA: " + gpa + " (" + state.scale + " scale)");
      lines.push("Credits: " + el.statCredits.textContent);
      lines.push("Simple average: " + el.statAverage.textContent);
      lines.push("Letter equivalent: " + el.statLetter.textContent);
      lines.push("");
      state.courses.forEach(function (c) {
        lines.push(
          (c.name || "course") + ": " + c.grade + " (" +
          pointsFor(state.scale, c.grade).toFixed(1) + " points), " +
          c.credits + " credits"
        );
      });
      return lines.join("\n");
    }

    /* --------------------------------------------------------------- wiring */

    el.add.addEventListener("click", addCourse);
    el.clear.addEventListener("click", clearAll);

    el.scale.addEventListener("change", function () {
      var next = el.scale.value;
      if (!SCALES[next]) return;
      state.courses.forEach(function (c) {
        var points = pointsFor(state.scale, c.grade);
        c.grade = nearestGrade(next, points);
      });
      state.scale = next;
      renderRows();
      save();
      compute();
    });

    el.rows.addEventListener("input", function (e) {
      var field = e.target.getAttribute("data-field");
      if (!field) return;
      var index = Number(e.target.getAttribute("data-index"));
      if (!isFinite(index) || !state.courses[index]) return;
      state.courses[index][field] = e.target.value;
      save();
      compute();
    });

    el.rows.addEventListener("change", function (e) {
      if (e.target.getAttribute("data-field") !== "grade") return;
      var index = Number(e.target.getAttribute("data-index"));
      if (!isFinite(index) || !state.courses[index]) return;
      state.courses[index].grade = e.target.value;
      save();
      compute();
    });

    el.rows.addEventListener("click", function (e) {
      var button = e.target.closest("[data-remove]");
      if (!button) return;
      removeCourse(Number(button.getAttribute("data-remove")));
    });

    el.copy.addEventListener("click", function () {
      if (!state.courses.length) {
        TK.toast("Nothing to copy yet");
        return;
      }
      TK.copy(summaryText()).then(
        function () { TK.toast("Result copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    renderRows();
    compute();
  }

  render.about =
    "<p><b>What it does.</b> Works out your grade point average from a list of " +
    "courses. Each course has a grade and a number of credits, and the GPA is the " +
    "credit-weighted average: the grade points multiplied by the credits, added up, " +
    "and divided by the total credits.</p>" +
    "<p><b>The scales.</b> Three are on offer: the 4.0 scale (A = 4), the 4.3 scale " +
    "with plus and minus (A+ = 4.3), and the 5.0 scale (A = 5). Change the scale and " +
    "your courses stay; each grade moves to the nearest grade on the new scale.</p>" +
    "<p><b>Simple average and letter.</b> The simple average is the mean of the grade " +
    "points with the credits ignored, which is what some schools report instead. The " +
    "letter is the typical band for that GPA on the scale you picked.</p>" +
    "<p><b>What it assumes.</b> That every course counts for the same length of time " +
    "in the credits box, and that pass/fail courses are not included. Schools differ on " +
    "rounding, on which courses count, and on whether a course can be repeated, so check " +
    "the result against your own handbook.</p>" +
    "<p><b>Privacy.</b> The list is kept in this browser's local storage so you can come " +
    "back to it. Nothing is uploaded.</p>";

  TK.mount("gpa", render);
})();
