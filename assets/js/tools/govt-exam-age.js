/* ==========================================================================
   DevstackIO Tools — Government Job Age Relaxation Calculator
   Completed age on a cut-off date, the standard category relaxation applied
   to the limit the notification states, and the range of birth dates that
   still qualify.

   The limits are not stored here. Every notification sets its own, and a
   stale stored number would give a confident wrong answer about eligibility.
   ========================================================================== */

(function () {
  "use strict";

  /* DoPT relaxation, in years, added to the upper age limit. These are the
     standing rules; a particular notification may vary them and says so. */
  var CATEGORIES = [
    { id: "ur", label: "Unreserved / General", years: 0 },
    { id: "ews", label: "EWS", years: 0 },
    { id: "obc", label: "OBC (non-creamy layer)", years: 3 },
    { id: "sc", label: "SC", years: 5 },
    { id: "st", label: "ST", years: 5 }
  ];

  var PwBD_YEARS = 10;

  function dateFromInput(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ""));
    if (!m) return null;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (
      d.getFullYear() !== Number(m[1]) ||
      d.getMonth() !== Number(m[2]) - 1 ||
      d.getDate() !== Number(m[3])
    ) {
      return null;
    }
    return d;
  }

  function iso(d) {
    function pad(n) {
      return (n < 10 ? "0" : "") + n;
    }
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function longDate(d) {
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  }

  /* Completed years, months and days between two dates: a birthday that has
     not happened yet on the cut-off date does not count. */
  function elapsed(from, to) {
    var y = to.getFullYear() - from.getFullYear();
    var m = to.getMonth() - from.getMonth();
    var d = to.getDate() - from.getDate();
    if (d < 0) {
      m--;
      var prev = new Date(to.getFullYear(), to.getMonth(), 0).getDate();
      d += prev;
    }
    if (m < 0) {
      y--;
      m += 12;
    }
    return { years: y, months: m, days: d };
  }

  function minusYears(date, years) {
    var d = new Date(date.getFullYear() - years, date.getMonth(), date.getDate());
    /* 29 February minus a year that has no 29th rolls to 1 March; pull it
       back to the last day of the intended month */
    if (d.getDate() !== date.getDate()) {
      d = new Date(d.getFullYear(), d.getMonth(), 0);
    }
    return d;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Your details</b></div>' +
      '<div class="pane-b">' +
      '<div class="field"><label class="lbl" for="ag-dob"><span>date of birth</span></label>' +
      '<input class="inp" id="ag-dob" type="date"></div>' +
      '<div class="field"><label class="lbl" for="ag-cut"><span>age as on</span></label>' +
      '<input class="inp" id="ag-cut" type="date"></div>' +
      '<p class="hint">The notification names this date: the closing date, or the first day of the year. Use theirs, not today.</p>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="ag-min"><span>lower limit</span></label>' +
      '<input class="inp" id="ag-min" type="number" min="0" max="90" step="1" value="18"></div>' +
      '<div class="field"><label class="lbl" for="ag-max"><span>upper limit</span></label>' +
      '<input class="inp" id="ag-max" type="number" min="0" max="90" step="1" value="32"></div>' +
      "</div>" +
      '<p class="hint">Both come from the notification, in completed years.</p>' +
      '<div class="field"><label class="lbl" for="ag-cat"><span>category</span></label>' +
      '<select class="sel" id="ag-cat">' +
      CATEGORIES.map(function (c) {
        return '<option value="' + c.id + '">' + TK.esc(c.label) + "</option>";
      }).join("") +
      "</select></div>" +
      '<label class="chk" for="ag-pwbd"><input type="checkbox" id="ag-pwbd">' +
      "<span>Person with benchmark disability</span><small>+" + PwBD_YEARS + " years, on top of the category relaxation</small></label>" +
      '<div class="field"><label class="lbl" for="ag-es"><span>ex-serviceman service</span></label>' +
      '<input class="inp" id="ag-es" type="number" min="0" max="40" step="1" value="0">' +
      '<p class="hint">Completed years of military service. Enter 0 if it does not apply.</p></div>' +
      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="ag-status" class="faint">waiting</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="ag-notice">Enter your date of birth and the cut-off date.</div>' +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat stat--sig"><span>age on the cut-off</span><b id="ag-age">—</b></div>' +
      '<div class="stat"><span>relaxation</span><b id="ag-relax">—</b></div>' +
      '<div class="stat"><span>effective upper limit</span><b id="ag-limit">—</b></div>' +
      "</div>" +
      '<div class="tbl-wrap" style="margin-top:14px"><table class="tbl">' +
      '<thead><tr><th>birth window</th><th>date</th></tr></thead><tbody id="ag-rows"></tbody></table></div>' +
      '<div class="field" style="margin-top:14px"><div class="out" id="ag-window">—</div></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      dob: root.querySelector("#ag-dob"),
      cut: root.querySelector("#ag-cut"),
      min: root.querySelector("#ag-min"),
      max: root.querySelector("#ag-max"),
      cat: root.querySelector("#ag-cat"),
      pwbd: root.querySelector("#ag-pwbd"),
      es: root.querySelector("#ag-es"),
      status: root.querySelector("#ag-status"),
      notice: root.querySelector("#ag-notice"),
      age: root.querySelector("#ag-age"),
      relax: root.querySelector("#ag-relax"),
      limit: root.querySelector("#ag-limit"),
      rows: root.querySelector("#ag-rows"),
      window: root.querySelector("#ag-window")
    };

    el.cut.value = iso(new Date());

    function category(id) {
      for (var i = 0; i < CATEGORIES.length; i++) {
        if (CATEGORIES[i].id === id) return CATEGORIES[i];
      }
      return CATEGORIES[0];
    }

    function paint() {
      var dob = dateFromInput(el.dob.value);
      var cut = dateFromInput(el.cut.value);
      var min = TK.num(el.min.value, 18);
      var max = TK.num(el.max.value, 32);
      var cat = category(el.cat.value);
      var service = Math.max(0, TK.num(el.es.value, 0));

      el.rows.innerHTML = "";

      if (!dob || !cut) {
        el.notice.setAttribute("data-tone", "bad");
        el.notice.textContent = "Enter your date of birth and the cut-off date.";
        el.status.textContent = "incomplete";
        el.age.textContent = "—";
        el.relax.textContent = "—";
        el.limit.textContent = "—";
        el.window.textContent = "—";
        return;
      }

      if (dob > cut) {
        el.notice.setAttribute("data-tone", "bad");
        el.notice.textContent = "The date of birth is after the cut-off date.";
        el.status.textContent = "check the dates";
        return;
      }

      var age = elapsed(dob, cut);
      var relax = cat.years + (el.pwbd.checked ? PwBD_YEARS : 0) + (service ? service + 3 : 0);
      var upper = max + relax;
      var lower = Math.max(0, min - cat.years);

      el.age.textContent = age.years + " y " + age.months + " m " + age.days + " d";
      el.relax.textContent = relax ? "+" + relax + " y" : "none";
      el.limit.textContent = upper + " y";
      el.status.textContent = "computed";

      var tooOld = age.years > upper;
      var tooYoung = age.years < lower;

      /* The birth window that qualifies: born on or after (cut-off minus the
         upper limit), and on or before (cut-off minus the lower limit). */
      var earliest = minusYears(cut, upper);
      var latest = minusYears(cut, lower);

      el.rows.innerHTML =
        "<tr><td>born on or after</td><td>" + TK.esc(longDate(earliest)) + "</td></tr>" +
        "<tr><td>born on or before</td><td>" + TK.esc(longDate(latest)) + "</td></tr>";

      el.window.textContent =
        "Anyone born between " + longDate(earliest) + " and " + longDate(latest) +
        " is inside the age limit for this post.";

      var lines = [];
      if (tooOld) {
        lines.push(
          "You are " + age.years + " on " + longDate(cut) + ", over the effective upper limit of " +
          upper + ". The oldest acceptable date of birth is " + longDate(earliest) + "."
        );
      } else if (tooYoung) {
        lines.push(
          "You are " + age.years + " on " + longDate(cut) + ", under the lower limit of " +
          lower + " for this post."
        );
      } else {
        lines.push(
          "You are " + age.years + " on " + longDate(cut) + ", inside the range of " +
          lower + " to " + upper + " completed years."
        );
      }
      if (relax) {
        lines.push(
          "Relaxation applied: " + cat.label + " +" + cat.years +
          (el.pwbd.checked ? ", PwBD +" + PwBD_YEARS : "") +
          (service ? ", ex-serviceman service +" + (service + 3) : "") +
          " = " + relax + " years."
        );
      }

      el.notice.setAttribute("data-tone", tooOld || tooYoung ? "bad" : "ok");
      el.notice.textContent = lines.join(" ");
    }

    ["dob", "cut", "min", "max", "cat", "es"].forEach(function (k) {
      TK.on(el[k], "input", paint);
      TK.on(el[k], "change", paint);
    });
    TK.on(el.pwbd, "change", paint);

    paint();
  }

  render.about =
    "<p><b>What it computes.</b> Your completed age on the cut-off date the " +
    "notification names, the relaxation your category is entitled to, and the " +
    "range of birth dates that still qualifies for the post.</p>" +
    "<p><b>Why you type the limits.</b> Every recruitment notification sets " +
    "its own lower and upper age limit, and they change between cycles. A " +
    "calculator that stored them would keep giving confident answers from an " +
    "old notification, so the two limits are fields. Read them off your " +
    "notification and enter them.</p>" +
    "<p><b>Relaxation used.</b> The standing DoPT relaxation: OBC +3 years, " +
    "SC and ST +5 years, PwBD +10 years on top of the category, and for an " +
    "ex-serviceman the length of service plus 3 years. A notification can cap " +
    "or vary any of these, and many do.</p>" +
    "<p><b>How age is counted.</b> In completed years, months and days: a " +
    "birthday that has not arrived by the cut-off date does not count. This is " +
    "the counting every Indian recruitment board uses, and it is why the answer " +
    "can differ from a plain subtraction of years.</p>" +
    "<p><b>What is not included.</b> No exam eligibility rules, no relaxation " +
    "for departmental candidates, and no list of current vacancies. Age is one " +
    "condition among several, and this tool checks only that one.</p>";

  TK.mount("govt-exam-age", render);
})();
