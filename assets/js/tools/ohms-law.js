/* ==========================================================================
   DevstackIO Tools — Ohm's Law Calculator
   Enter any two of voltage, current, resistance and power; the other two
   are worked out with Ohm's law and the power law. Client-side only.
   ========================================================================== */

(function () {
  "use strict";

  /* The unit list for each quantity, smallest factor first. The factor is
     how many SI base units one of that unit is worth. */
  var UNITS = {
    v: [["µV", 1e-6], ["mV", 1e-3], ["V", 1], ["kV", 1e3]],
    i: [["µA", 1e-6], ["mA", 1e-3], ["A", 1], ["kA", 1e3]],
    r: [["mΩ", 1e-3], ["Ω", 1], ["kΩ", 1e3], ["MΩ", 1e6]],
    p: [["mW", 1e-3], ["W", 1], ["kW", 1e3], ["MW", 1e6]]
  };

  var META = {
    v: { name: "voltage", symbol: "V", unit: "V" },
    i: { name: "current", symbol: "I", unit: "A" },
    r: { name: "resistance", symbol: "R", unit: "Ω" },
    p: { name: "power", symbol: "P", unit: "W" }
  };

  var ORDER = ["v", "i", "r", "p"];

  var FORMULA = {
    "v,i": "From voltage and current: R = V ÷ I and P = V × I.",
    "v,r": "From voltage and resistance: I = V ÷ R and P = V² ÷ R.",
    "v,p": "From voltage and power: I = P ÷ V and R = V² ÷ P.",
    "i,r": "From current and resistance: V = I × R and P = I² × R.",
    "i,p": "From current and power: V = P ÷ I and R = P ÷ I².",
    "r,p": "From resistance and power: V = √(P × R) and I = √(P ÷ R)."
  };

  var REASONS = {
    need_two: "Enter any two values. The other two are worked out for you.",
    non_positive: "All four quantities must be greater than zero. Check the two values you typed.",
    not_finite: "Those two values must be numbers. Remove any letters or symbols.",
    uncomputable: "That pair has no finite answer. Try different values.",
    too_many: "Type into only two fields at a time."
  };

  /* Preferred resistor power ratings, in watts (IEC 60063 E-series values
     are the resistance; these are the common dissipation ratings). */
  var RATINGS = [0.0625, 0.125, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100, 200, 500];

  /* Pick the unit that keeps the number between 1 and 1000. */
  function pickUnit(canonical, units) {
    var best = units[0];
    for (var i = units.length - 1; i >= 0; i--) {
      if (Math.abs(canonical) / units[i][1] >= 1) {
        best = units[i];
        return { label: best[0], factor: best[1] };
      }
    }
    return { label: best[0], factor: best[1] };
  }

  function ratingAdvice(watts) {
    if (!isFinite(watts) || watts <= 0) return "";
    for (var i = 0; i < RATINGS.length; i++) {
      if (RATINGS[i] >= watts * 2) {
        return "The resistor dissipates " + TEM.eng(watts, "W") +
          ". A " + RATINGS[i] + " W part leaves a 2× margin; a part rated below " +
          TEM.eng(watts, "W") + " will overheat.";
      }
    }
    return "The resistor dissipates " + TEM.eng(watts, "W") +
      ". That is beyond common resistor ratings — use a heatsink or a different design.";
  }

  function render(root) {
    var unitOptions = "";
    ORDER.forEach(function (k) {
      unitOptions +=
        '<div class="field">' +
        '<label class="lbl" for="oh-' + k + '"><span>' + META[k].name + "</span><b>" +
        (k === "i" ? "I" : META[k].symbol) + "</b></label>" +
        '<input class="inp" id="oh-' + k + '" type="number" inputmode="decimal" step="any" min="0" ' +
        'aria-label="' + META[k].name + '">' +
        '<select class="sel" id="oh-' + k + '-unit" aria-label="' + META[k].name +
        ' unit" style="margin-top:6px">' +
        UNITS[k].map(function (u) {
          return '<option value="' + u[1] + '">' + u[0] + "</option>";
        }).join("") +
        "</select>" +
        "</div>";
    });

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Enter any two values</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="oh-reset">reset</button></div>' +
      '<div class="pane-b">' +
      '<div class="grid2" id="oh-fields">' + unitOptions + "</div>" +
      '<p class="hint">Type into any two fields. The other two are filled in, and editing a ' +
      "third field releases the oldest one. Units are converted for you.</p>" +
      '<div class="field"><div class="lbl"><span>start from a known example</span></div>' +
      '<div class="chips">' +
      '<button class="chip" type="button" data-v="5" data-i="1">USB 5 V / 1 A</button>' +
      '<button class="chip" type="button" data-v="230" data-p="60">Mains 230 V / 60 W</button>' +
      '<button class="chip" type="button" data-v="12" data-i="0.02">LED 12 V / 20 mA</button>' +
      "</div></div>" +
      '<div class="field" id="oh-error-box" hidden>' +
      '<div class="callout" data-tone="bad" id="oh-error"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="oh-copy">copy</button></div>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out-line"><span>voltage</span><b id="oh-out-v">—</b></div>' +
      '<div class="out-line"><span>current</span><b id="oh-out-i">—</b></div>' +
      '<div class="out-line"><span>resistance</span><b id="oh-out-r">—</b></div>' +
      '<div class="out-line"><span>power</span><b id="oh-out-p">—</b></div>' +
      '<div class="field" style="margin-top:14px">' +
      '<div class="callout" data-tone="ok" id="oh-formula">Type two values to begin.</div>' +
      "</div>" +
      '<div class="field"><div class="lbl"><span>what this means for the resistor</span></div>' +
      '<p class="hint" id="oh-rating">—</p></div>' +
      '<div class="field"><div class="lbl"><span>worked example</span></div>' +
      '<p class="hint" id="oh-worked">—</p></div>' +
      "</div>" +
      "</div>" +
      "</div>" +

      '<div class="wb">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>The twelve forms</b></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      "<th>known</th><th>find</th><th>formula</th>" +
      "</tr></thead><tbody>" +
      "<tr><td>V, I</td><td>R</td><td>V ÷ I</td></tr>" +
      "<tr><td>V, I</td><td>P</td><td>V × I</td></tr>" +
      "<tr><td>V, R</td><td>I</td><td>V ÷ R</td></tr>" +
      "<tr><td>V, R</td><td>P</td><td>V² ÷ R</td></tr>" +
      "<tr><td>V, P</td><td>I</td><td>P ÷ V</td></tr>" +
      "<tr><td>V, P</td><td>R</td><td>V² ÷ P</td></tr>" +
      "<tr><td>I, R</td><td>V</td><td>I × R</td></tr>" +
      "<tr><td>I, R</td><td>P</td><td>I² × R</td></tr>" +
      "<tr><td>I, P</td><td>V</td><td>P ÷ I</td></tr>" +
      "<tr><td>I, P</td><td>R</td><td>P ÷ I²</td></tr>" +
      "<tr><td>R, P</td><td>V</td><td>√(P × R)</td></tr>" +
      "<tr><td>R, P</td><td>I</td><td>√(P ÷ R)</td></tr>" +
      "</tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var els = {
      reset: root.querySelector("#oh-reset"),
      copy: root.querySelector("#oh-copy"),
      errorBox: root.querySelector("#oh-error-box"),
      error: root.querySelector("#oh-error"),
      formula: root.querySelector("#oh-formula"),
      rating: root.querySelector("#oh-rating"),
      worked: root.querySelector("#oh-worked"),
      out: {
        v: root.querySelector("#oh-out-v"),
        i: root.querySelector("#oh-out-i"),
        r: root.querySelector("#oh-out-r"),
        p: root.querySelector("#oh-out-p")
      },
      inputs: {},
      units: {}
    };

    ORDER.forEach(function (k) {
      els.inputs[k] = root.querySelector("#oh-" + k);
      els.units[k] = root.querySelector("#oh-" + k + "-unit");
    });

    /* The two quantities the reader has typed, oldest first. */
    var known = ["v", "p"];
    var cached = null;

    function canonical(k) {
      var n = TK.num(els.inputs[k].value, NaN);
      if (!isFinite(n)) return NaN;
      return n * parseFloat(els.units[k].value);
    }

    function showField(k, value) {
      var picked = pickUnit(value, UNITS[k]);
      els.units[k].value = String(picked.factor);
      els.inputs[k].value = TEM.sig4(value / picked.factor);
    }

    function setKnown(list) {
      known = list.slice();
    }

    function readKnown() {
      var out = {};
      var good = [];
      for (var i = 0; i < known.length; i++) {
        var k = known[i];
        var value = canonical(k);
        if (!isFinite(value)) continue;
        out[k] = value;
        good.push(k);
      }
      return { values: out, count: good.length };
    }

    function clearResult() {
      ORDER.forEach(function (k) {
        els.out[k].textContent = "—";
        els.inputs[k].setAttribute("aria-invalid", "false");
      });
      els.rating.textContent = "—";
      els.worked.textContent = "—";
      cached = null;
    }

    function fail(reason) {
      clearResult();
      els.errorBox.hidden = false;
      els.error.textContent = REASONS[reason] || REASONS.uncomputable;
      els.formula.textContent = "Two valid values are needed before anything can be worked out.";
      els.formula.setAttribute("data-tone", "warn");
      TK.announce(els.error.textContent);
    }

    function compute() {
      var read = readKnown();
      if (read.count < 2) {
        fail("need_two");
        return;
      }

      var result = TEM.solve(read.values);
      if (!result.ok) {
        fail(result.reason);
        return;
      }

      var values = result.values;

      /* fill the two fields the reader is not editing */
      ORDER.forEach(function (k) {
        if (known.indexOf(k) === -1) showField(k, values[k]);
      });

      els.errorBox.hidden = true;
      els.formula.setAttribute("data-tone", "ok");
      els.formula.textContent = FORMULA[result.via] || FORMULA["v,i"];

      ORDER.forEach(function (k) {
        els.out[k].textContent = TEM.eng(values[k], META[k].unit);
        els.inputs[k].setAttribute("aria-invalid", "false");
      });

      els.rating.textContent = ratingAdvice(values.p);

      var unitOf = function (k) {
        return els.units[k].options[els.units[k].selectedIndex].text;
      };
      els.worked.textContent =
        META[known[0]].name.charAt(0).toUpperCase() + META[known[0]].name.slice(1) + " " +
        TEM.sig4(canonical(known[0])) + " " + unitOf(known[0]) + ", " +
        META[known[1]].name + " " + TEM.sig4(canonical(known[1])) + " " + unitOf(known[1]) +
        " gives " + TEM.eng(values.v, "V") + ", " + TEM.eng(values.i, "A") + ", " +
        TEM.eng(values.r, "Ω") + " and " + TEM.eng(values.p, "W") + ".";

      cached = {
        v: values.v, i: values.i, r: values.r, p: values.p,
        formula: els.formula.textContent
      };

      TK.announce(
        "Voltage " + els.out.v.textContent + ", current " + els.out.i.textContent +
        ", resistance " + els.out.r.textContent + ", power " + els.out.p.textContent + "."
      );
    }

    var debounced = TK.debounce(compute, 120);

    ORDER.forEach(function (k) {
      TK.on(els.inputs[k], "input", function () {
        var idx = known.indexOf(k);
        if (idx !== -1) known.splice(idx, 1);
        known.push(k);
        while (known.length > 2) known.shift();
        debounced();
      });
      TK.on(els.units[k], "change", debounced);
    });

    root.querySelectorAll("[data-v], [data-i], [data-p]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var set = [];
        ["v", "i", "p", "r"].forEach(function (k) {
          var raw = btn.getAttribute("data-" + k);
          if (raw !== null) {
            showField(k, parseFloat(raw));
            set.push(k);
          }
        });
        if (set.length === 2) {
          setKnown(set);
          compute();
        }
      });
    });

    els.reset.addEventListener("click", function () {
      ORDER.forEach(function (k) {
        els.inputs[k].value = "";
        els.units[k].selectedIndex = UNITS[k].length > 2 ? 2 : 0;
      });
      setKnown(["v", "p"]);
      els.out.v.textContent = "—";
      els.out.i.textContent = "—";
      els.out.r.textContent = "—";
      els.out.p.textContent = "—";
      els.formula.textContent = "Type two values to begin.";
      els.formula.setAttribute("data-tone", "ok");
      els.rating.textContent = "—";
      els.worked.textContent = "—";
      els.errorBox.hidden = true;
      cached = null;
      TK.toast("Cleared");
    });

    els.copy.addEventListener("click", function () {
      if (!cached) {
        TK.toast("Nothing to copy yet");
        return;
      }
      TK.copy(
        "Ohm's law\nVoltage: " + TEM.eng(cached.v, "V") +
        "\nCurrent: " + TEM.eng(cached.i, "A") +
        "\nResistance: " + TEM.eng(cached.r, "Ω") +
        "\nPower: " + TEM.eng(cached.p, "W") +
        "\n" + cached.formula
      ).then(
        function () { TK.toast("Result copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    /* First paint: the mains example, so the page is never an empty grid. */
    showField("v", 230);
    showField("p", 60);
    setKnown(["v", "p"]);
    compute();
  }

  render.about =
    "<p><b>What it does.</b> Ohm's law relates voltage, current and resistance: V = I × R. " +
    "The power law relates them to energy per second: P = V × I. Combine the two and any pair " +
    "of the four quantities fixes the other two. Type into any two fields and the tool fills " +
    "in the rest.</p>" +
    "<p><b>Units.</b> Values are converted to volts, amps, ohms and watts before the arithmetic, " +
    "so 20 mA and 0.02 A give the same answer. Results are shown with an SI prefix that keeps " +
    "the number readable: 0.012 A is shown as 12 mA.</p>" +
    "<p><b>Resistor rating.</b> The power figure is the heat the resistor must shed. A part " +
    "rated at exactly that wattage runs at its limit, so the tool suggests a rating with a 2× " +
    "margin. That is the usual hobby and repair rule; a production design should follow the " +
    "part's derating curve and the ambient temperature.</p>" +
    "<p><b>What it assumes.</b> Direct current through a purely resistive load. Alternating " +
    "current adds reactance, so a motor, a transformer or a capacitor does not follow V = I × R " +
    "without impedance. For mains work, the values here are a calculation aid, not a substitute " +
    "for an electrician.</p>" +
    "<p><b>Privacy.</b> The arithmetic runs in this page. Nothing you type is uploaded, stored " +
    "or sent anywhere.</p>";

  TK.mount("ohms-law", render);
})();
