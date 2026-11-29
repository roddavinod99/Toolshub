/* ==========================================================================
   Devstackio Tools — unit converter
   Length, mass, temperature, area, volume, speed, data size, time, pressure,
   energy, power, frequency, angle, fuel economy and data rate, with the
   value in every unit of the category.
   ========================================================================== */

(function () {
  "use strict";

  var CATEGORIES = [
    {
      id: "length",
      label: "Length",
      def: ["m", "ft"],
      units: [
        { id: "mm", label: "millimetre (mm)", f: 0.001 },
        { id: "cm", label: "centimetre (cm)", f: 0.01 },
        { id: "m", label: "metre (m)", f: 1 },
        { id: "km", label: "kilometre (km)", f: 1000 },
        { id: "in", label: "inch (in)", f: 0.0254 },
        { id: "ft", label: "foot (ft)", f: 0.3048 },
        { id: "yd", label: "yard (yd)", f: 0.9144 },
        { id: "mi", label: "mile (mi)", f: 1609.344 },
        { id: "nmi", label: "nautical mile", f: 1852 }
      ]
    },
    {
      id: "mass",
      label: "Mass",
      def: ["kg", "lb"],
      units: [
        { id: "mg", label: "milligram (mg)", f: 0.000001 },
        { id: "g", label: "gram (g)", f: 0.001 },
        { id: "kg", label: "kilogram (kg)", f: 1 },
        { id: "t", label: "tonne (t)", f: 1000 },
        { id: "oz", label: "ounce (oz)", f: 0.028349523125 },
        { id: "lb", label: "pound (lb)", f: 0.45359237 },
        { id: "st", label: "stone (st)", f: 6.35029318 }
      ]
    },
    {
      id: "temperature",
      label: "Temperature",
      def: ["c", "f"],
      units: [
        { id: "c", label: "Celsius (°C)" },
        { id: "f", label: "Fahrenheit (°F)" },
        { id: "k", label: "Kelvin (K)" }
      ]
    },
    {
      id: "area",
      label: "Area",
      def: ["m2", "ft2"],
      units: [
        { id: "mm2", label: "square millimetre", f: 0.000001 },
        { id: "cm2", label: "square centimetre", f: 0.0001 },
        { id: "m2", label: "square metre", f: 1 },
        { id: "km2", label: "square kilometre", f: 1000000 },
        { id: "in2", label: "square inch", f: 0.00064516 },
        { id: "ft2", label: "square foot", f: 0.09290304 },
        { id: "yd2", label: "square yard", f: 0.83612736 },
        { id: "acre", label: "acre", f: 4046.8564224 },
        { id: "ha", label: "hectare", f: 10000 },
        { id: "mi2", label: "square mile", f: 2589988.110336 }
      ]
    },
    {
      id: "volume",
      label: "Volume",
      def: ["l", "gal"],
      units: [
        { id: "ml", label: "millilitre (ml)", f: 0.001 },
        { id: "l", label: "litre (l)", f: 1 },
        { id: "m3", label: "cubic metre (m³)", f: 1000 },
        { id: "cm3", label: "cubic centimetre", f: 0.001 },
        { id: "tsp", label: "teaspoon (US)", f: 0.00492892159375 },
        { id: "tbsp", label: "tablespoon (US)", f: 0.01478676478125 },
        { id: "floz", label: "fluid ounce (US)", f: 0.0295735295625 },
        { id: "cup", label: "cup (US)", f: 0.2365882365 },
        { id: "pt", label: "pint (US)", f: 0.473176473 },
        { id: "qt", label: "quart (US)", f: 0.946352946 },
        { id: "gal", label: "gallon (US)", f: 3.785411784 },
        { id: "ft3", label: "cubic foot", f: 28.316846592 }
      ]
    },
    {
      id: "speed",
      label: "Speed",
      def: ["kmh", "mph"],
      units: [
        { id: "ms", label: "metre per second", f: 1 },
        { id: "kmh", label: "kilometre per hour", f: 1 / 3.6 },
        { id: "mph", label: "mile per hour", f: 0.44704 },
        { id: "fps", label: "foot per second", f: 0.3048 },
        { id: "knot", label: "knot", f: 0.5144444444444445 },
        { id: "mach", label: "mach (sea level)", f: 340.29 }
      ]
    },
    {
      id: "data",
      label: "Data size",
      def: ["mb", "gib"],
      units: [
        { id: "bit", label: "bit", f: 0.125 },
        { id: "byte", label: "byte", f: 1 },
        { id: "kb", label: "kilobyte (1000)", f: 1000 },
        { id: "mb", label: "megabyte (1000)", f: 1000000 },
        { id: "gb", label: "gigabyte (1000)", f: 1000000000 },
        { id: "tb", label: "terabyte (1000)", f: 1000000000000 },
        { id: "pb", label: "petabyte (1000)", f: 1000000000000000 },
        { id: "kib", label: "kibibyte (1024)", f: 1024 },
        { id: "mib", label: "mebibyte (1024)", f: 1048576 },
        { id: "gib", label: "gibibyte (1024)", f: 1073741824 },
        { id: "tib", label: "tebibyte (1024)", f: 1099511627776 }
      ]
    },
    {
      id: "time",
      label: "Time",
      def: ["h", "min"],
      units: [
        { id: "ns", label: "nanosecond", f: 0.000000001 },
        { id: "us", label: "microsecond", f: 0.000001 },
        { id: "ms", label: "millisecond", f: 0.001 },
        { id: "s", label: "second", f: 1 },
        { id: "min", label: "minute", f: 60 },
        { id: "h", label: "hour", f: 3600 },
        { id: "d", label: "day", f: 86400 },
        { id: "wk", label: "week", f: 604800 },
        { id: "mon", label: "month (365.25 / 12 days)", f: 2629800 },
        { id: "yr", label: "year (365.25 days)", f: 31557600 }
      ]
    },
    {
      id: "pressure",
      label: "Pressure",
      def: ["bar", "psi"],
      units: [
        { id: "pa", label: "pascal (Pa)", f: 1 },
        { id: "hpa", label: "hectopascal (hPa)", f: 100 },
        { id: "kpa", label: "kilopascal (kPa)", f: 1000 },
        { id: "mpa", label: "megapascal (MPa)", f: 1000000 },
        { id: "bar", label: "bar", f: 100000 },
        { id: "mbar", label: "millibar (mbar)", f: 100 },
        { id: "psi", label: "pound per square inch (psi)", f: 6894.757293168 },
        { id: "atm", label: "atmosphere (atm)", f: 101325 },
        { id: "torr", label: "torr (mmHg)", f: 101325 / 760 },
        { id: "inhg", label: "inch of mercury (inHg)", f: 3386.389 }
      ]
    },
    {
      id: "energy",
      label: "Energy",
      def: ["kwh", "mj"],
      units: [
        { id: "j", label: "joule (J)", f: 1 },
        { id: "kj", label: "kilojoule (kJ)", f: 1000 },
        { id: "mj", label: "megajoule (MJ)", f: 1000000 },
        { id: "cal", label: "calorie (cal)", f: 4.184 },
        { id: "kcal", label: "kilocalorie (kcal)", f: 4184 },
        { id: "wh", label: "watt hour (Wh)", f: 3600 },
        { id: "kwh", label: "kilowatt hour (kWh)", f: 3600000 },
        { id: "ev", label: "electronvolt (eV)", f: 1.602176634e-19 },
        { id: "btu", label: "British thermal unit (BTU)", f: 1055.05585262 },
        { id: "ftlb", label: "foot pound (ft·lb)", f: 1.3558179483314004 }
      ]
    },
    {
      id: "power",
      label: "Power",
      def: ["kw", "hp"],
      units: [
        { id: "w", label: "watt (W)", f: 1 },
        { id: "kw", label: "kilowatt (kW)", f: 1000 },
        { id: "mw", label: "megawatt (MW)", f: 1000000 },
        { id: "gw", label: "gigawatt (GW)", f: 1000000000 },
        { id: "hp", label: "horsepower (mechanical)", f: 745.6998715822702 },
        { id: "ps", label: "metric horsepower (PS)", f: 735.49875 },
        { id: "btuh", label: "BTU per hour", f: 0.2930710701722222 },
        { id: "cals", label: "calorie per second", f: 4.184 }
      ]
    },
    {
      id: "frequency",
      label: "Frequency",
      def: ["ghz", "mhz"],
      units: [
        { id: "hz", label: "hertz (Hz)", f: 1 },
        { id: "khz", label: "kilohertz (kHz)", f: 1000 },
        { id: "mhz", label: "megahertz (MHz)", f: 1000000 },
        { id: "ghz", label: "gigahertz (GHz)", f: 1000000000 },
        { id: "thz", label: "terahertz (THz)", f: 1000000000000 },
        { id: "rpm", label: "revolutions per minute (rpm)", f: 1 / 60 }
      ]
    },
    {
      id: "angle",
      label: "Angle",
      def: ["deg", "rad"],
      units: [
        { id: "rad", label: "radian (rad)", f: 1 },
        { id: "mrad", label: "milliradian (mrad)", f: 0.001 },
        { id: "deg", label: "degree (°)", f: Math.PI / 180 },
        { id: "grad", label: "gradian (grad)", f: Math.PI / 200 },
        { id: "turn", label: "turn", f: Math.PI * 2 },
        { id: "arcmin", label: "arcminute (′)", f: Math.PI / 10800 },
        { id: "arcsec", label: "arcsecond (″)", f: Math.PI / 648000 }
      ]
    },
    {
      id: "fuel",
      label: "Fuel economy",
      def: ["l100", "mpgus"],
      units: [
        { id: "l100", label: "litres per 100 km (L/100km)" },
        { id: "kmpl", label: "kilometres per litre (km/L)", f: 1 },
        { id: "mpl", label: "miles per litre (mi/L)", f: 1.609344 },
        { id: "mpgus", label: "miles per US gallon (mpg)", f: 0.4251437075 },
        { id: "mpguk", label: "miles per imperial gallon (mpg)", f: 0.3540061899 }
      ]
    },
    {
      id: "datarate",
      label: "Data rate",
      def: ["mbps", "mbs"],
      units: [
        { id: "bps", label: "bit per second (bit/s)", f: 1 },
        { id: "kbps", label: "kilobit per second (kbit/s)", f: 1000 },
        { id: "mbps", label: "megabit per second (Mbit/s)", f: 1000000 },
        { id: "gbps", label: "gigabit per second (Gbit/s)", f: 1000000000 },
        { id: "tbps", label: "terabit per second (Tbit/s)", f: 1000000000000 },
        { id: "kibs", label: "kibibyte per second (KiB/s)", f: 8192 },
        { id: "mibs", label: "mebibyte per second (MiB/s)", f: 8388608 },
        { id: "gibs", label: "gibibyte per second (GiB/s)", f: 8589934592 },
        { id: "kbs", label: "kilobyte per second (kB/s)", f: 8000 },
        { id: "mbs", label: "megabyte per second (MB/s)", f: 8000000 },
        { id: "gbs", label: "gigabyte per second (GB/s)", f: 8000000000 }
      ]
    }
  ];

  function category(id) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i];
    }
    return CATEGORIES[0];
  }

  function unit(cat, id) {
    var units = cat.units;
    for (var i = 0; i < units.length; i++) {
      if (units[i].id === id) return units[i];
    }
    return units[0];
  }

  /* Temperature does not scale, so it gets its own two functions. */
  function toCelsius(id, v) {
    if (id === "f") return ((v - 32) * 5) / 9;
    if (id === "k") return v - 273.15;
    return v;
  }

  function fromCelsius(id, v) {
    if (id === "f") return (v * 9) / 5 + 32;
    if (id === "k") return v + 273.15;
    return v;
  }

  /* Fuel economy is the other non-linear case: litres per 100 km is the
     reciprocal of distance per volume, so it cannot use a plain factor. */
  function toKmPerL(id, v) {
    if (id === "l100") return v === 0 ? Infinity : 100 / v;
    return v * unit(category("fuel"), id).f;
  }

  function fromKmPerL(id, v) {
    if (id === "l100") return v === 0 ? Infinity : 100 / v;
    return v / unit(category("fuel"), id).f;
  }

  function convert(cat, fromId, toId, value) {
    if (cat.id === "temperature") {
      return fromCelsius(toId, toCelsius(fromId, value));
    }
    if (cat.id === "fuel") {
      return fromKmPerL(toId, toKmPerL(fromId, value));
    }
    var f = unit(cat, fromId).f;
    var t = unit(cat, toId).f;
    return (value * f) / t;
  }

  function fmtVal(n) {
    if (n === Infinity) return "∞";
    if (!isFinite(n)) return "—";
    if (n === 0) return "0";
    var abs = Math.abs(n);
    if (abs >= 1e12 || abs < 1e-6) return n.toExponential(5);
    return String(Number(n.toPrecision(8)));
  }

  /* Fuel is the only family whose unit names are plural ("litres per
     100 km"), so it is the only one where a count of one needs the
     singular. The table header is "unit", so the table keeps the name.
     The check uses the value as displayed, not the raw float: a
     reciprocal can land on 0.9999999999999999 while the reader sees 1. */
  var SINGULAR = { litres: "litre", kilometres: "kilometre", miles: "mile" };

  function unitName(label, value) {
    if (Math.abs(Number(fmtVal(value))) !== 1) return label;
    return label.replace(/^(litres|kilometres|miles)\b/, function (word) {
      return SINGULAR[word];
    });
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Convert</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="units-category"><span>category</span></label>' +
      '<select class="sel" id="units-category">' +
      CATEGORIES.map(function (c) {
        return '<option value="' + c.id + '">' + c.label + "</option>";
      }).join("") +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="units-from"><span>from</span></label>' +
      '<select class="sel" id="units-from"></select>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="units-to"><span>to</span></label>' +
      '<select class="sel" id="units-to"></select>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="units-value"><span>value</span></label>' +
      '<input class="inp" id="units-value" type="number" inputmode="decimal" step="any" value="1">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>swap</span></div>' +
      '<div class="btn-row" style="margin-top:0">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="units-swap">swap units</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="units-reset">reset</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="units-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="units-result">—</div>' +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>one unit is</span></div>' +
      '<div class="out" id="units-oneline">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>every unit in this category</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>unit</th><th class=\"num\">value</th>" +
      "</tr></thead><tbody id=\"units-table\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      category: root.querySelector("#units-category"),
      from: root.querySelector("#units-from"),
      to: root.querySelector("#units-to"),
      value: root.querySelector("#units-value"),
      result: root.querySelector("#units-result"),
      oneline: root.querySelector("#units-oneline"),
      table: root.querySelector("#units-table"),
      swap: root.querySelector("#units-swap"),
      reset: root.querySelector("#units-reset"),
      copy: root.querySelector("#units-copy")
    };

    var last = null;

    function fillUnits(cat) {
      var opts = cat.units
        .map(function (u) {
          return '<option value="' + u.id + '">' + TK.esc(u.label) + "</option>";
        })
        .join("");
      el.from.innerHTML = opts;
      el.to.innerHTML = opts;
      el.from.value = (cat.def || [cat.units[0].id, cat.units[1] ? cat.units[1].id : cat.units[0].id])[0];
      el.to.value = (cat.def || [cat.units[0].id, cat.units[1] ? cat.units[1].id : cat.units[0].id])[1];
    }

    function paint() {
      var cat = category(el.category.value);
      var from = unit(cat, el.from.value);
      var to = unit(cat, el.to.value);
      var value = TK.num(el.value.value, NaN);

      if (!isFinite(value)) {
        el.result.textContent = "—";
        el.oneline.textContent = "—";
        el.table.innerHTML = "";
        last = null;
        return;
      }

      var out = convert(cat, from.id, to.id, value);
      el.result.textContent =
        fmtVal(value) + " " + unitName(from.label, value) +
        " = " + fmtVal(out) + " " + unitName(to.label, out);

      var one = convert(cat, from.id, to.id, 1);
      el.oneline.textContent =
        "1 " + unitName(from.label, 1) +
        " = " + fmtVal(one) + " " + unitName(to.label, one);

      el.table.innerHTML = cat.units
        .map(function (u) {
          var v = convert(cat, from.id, u.id, value);
          var mark = u.id === to.id ? ' style="color:var(--signal-text);font-weight:600"' : "";
          return (
            '<tr' +
            mark +
            "><td>" +
            TK.esc(u.label) +
            '</td><td class="num">' +
            fmtVal(v) +
            "</td></tr>"
          );
        })
        .join("");

      last = {
        cat: cat,
        from: from,
        to: to,
        value: value,
        out: out
      };
    }

    fillUnits(category(el.category.value));

    TK.on(el.category, "change", function () {
      fillUnits(category(el.category.value));
      paint();
    });
    TK.on(el.from, "change", paint);
    TK.on(el.to, "change", paint);
    TK.on(el.value, "input", TK.debounce(paint, 110));

    el.swap.addEventListener("click", function () {
      var f = el.from.value;
      el.from.value = el.to.value;
      el.to.value = f;
      paint();
    });

    el.reset.addEventListener("click", function () {
      el.category.value = "length";
      fillUnits(category("length"));
      el.value.value = "1";
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        fmtVal(last.value) +
        " " +
        unitName(last.from.label, last.value) +
        " = " +
        fmtVal(last.out) +
        " " +
        unitName(last.to.label, last.out);
      TK.copy(text).then(
        function () {
          TK.toast("Conversion copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>Factors, not guesses.</b> Every unit is defined by an exact factor " +
    "against a base unit, so a conversion is one multiplication and one " +
    "division. The imperial factors are the international ones: a foot is " +
    "exactly 0.3048 metres, a pound is exactly 0.45359237 kilograms and a " +
    "mechanical horsepower is 745.6998715822702 watts. The tables also keep " +
    "decimal and binary data sizes apart, because a kilobyte of 1000 bytes " +
    "and a kibibyte of 1024 bytes are different things that share a prefix. " +
    "The same split appears in data rate, where Mbit/s and MiB/s are both " +
    "listed.</p>" +
    "<p><b>The awkward ones.</b> Temperature and fuel economy do not scale " +
    "linearly, so they have their own formulas rather than a factor. Litres " +
    "per 100 km is the reciprocal of distance per volume: 5 L/100km is 20 km/L, " +
    "and zero consumption is shown as infinity rather than as a division by " +
    "zero. The US liquid measures use the federal pint of 473.176 millilitres, " +
    "not the imperial 568 millilitres. A year is taken as 365.25 days and a " +
    "month as a twelfth of that, which is an average, not a calendar.</p>" +
    "<p><b>Privacy.</b> Everything is computed in the page. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("units", render);
})();
