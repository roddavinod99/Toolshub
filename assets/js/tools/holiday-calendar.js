/* ==========================================================================
   Holiday Calendar — Tool
   Public holidays for 200+ countries with subdivisions, multi-year view, export.
   ========================================================================== */

(function () {
  "use strict";

  var TB_HOLIDAYS = window.TB_HOLIDAYS || null;

  function loadHolidays(cb) {
    if (TB_HOLIDAYS) { cb(TB_HOLIDAYS); return; }
    if (window.TB_HOLIDAYS) {
      TB_HOLIDAYS = window.TB_HOLIDAYS;
      cb(TB_HOLIDAYS);
    } else {
      console.error("Holidays data not loaded");
      cb({});
    }
  }

  function fmtDate(d) {
    var dd = d.getDate().toString().padStart(2, "0");
    var mm = (d.getMonth() + 1).toString().padStart(2, "0");
    var yyyy = d.getFullYear();
    return yyyy + "-" + mm + "-" + dd;
  }

  function getHolidayName(holiday, lang) {
    if (holiday.name && typeof holiday.name === "object") {
      return holiday.name[lang] || holiday.name.en || Object.values(holiday.name)[0];
    }
    return holiday._name || holiday.name || "";
  }

  function getHolidayType(holiday) {
    return holiday.type || "public";
  }

  function isHolidayInYear(holidayKey, holiday, year) {
    if (holiday.since !== undefined && year < holiday.since) return false;
    if (holiday.until !== undefined && year > holiday.until) return false;
    return true;
  }

  function computeHolidayDate(holidayKey, year) {
    var key = holidayKey.toLowerCase();

    var fixedMatch = key.match(/^(\d{2})-(\d{2})$/);
    if (fixedMatch) {
      return new Date(year, parseInt(fixedMatch[1], 10) - 1, parseInt(fixedMatch[2], 10));
    }

    var subMatch = key.match(/^(\d{2})-(\d{2}) and if sunday then next monday if saturday then previous friday/);
    if (subMatch) {
      var d = new Date(year, parseInt(subMatch[1], 10) - 1, parseInt(subMatch[2], 10));
      var day = d.getDay();
      if (day === 0) d.setDate(d.getDate() + 1);
      else if (day === 6) d.setDate(d.getDate() - 1);
      return d;
    }

    var easterMatch = key.match(/^easter\s*([+-]\d+)?/);
    if (easterMatch) {
      var easter = getEasterDate(year);
      var offset = easterMatch[1] ? parseInt(easterMatch[1], 10) : 0;
      easter.setDate(easter.getDate() + offset);
      return easter;
    }

    var nthMatch = key.match(/^(\d+)(st|nd|rd|th)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+in\s+(\w+)/);
    if (nthMatch) {
      var n = parseInt(nthMatch[1], 10);
      var weekday = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].indexOf(nthMatch[3]);
      var monthName = nthMatch[4].toLowerCase();
      var months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
      var month = months.indexOf(monthName);
      if (month !== -1 && weekday !== -1) {
        var d = new Date(year, month, 1);
        while (d.getDay() !== weekday) d.setDate(d.getDate() + 1);
        d.setDate(d.getDate() + (n - 1) * 7);
        return d;
      }
    }

    var lastMatch = key.match(/^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+before\s+(\d{2})-(\d{2})/);
    if (lastMatch) {
      var weekday = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].indexOf(lastMatch[1]);
      var month = parseInt(lastMatch[2], 10) - 1;
      var day = parseInt(lastMatch[3], 10);
      var d = new Date(year, month, day);
      while (d.getDay() !== weekday) d.setDate(d.getDate() - 1);
      return d;
    }

    var timeMatch = key.match(/^(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/);
    if (timeMatch) {
      return new Date(year, parseInt(timeMatch[1], 10) - 1, parseInt(timeMatch[2], 10), parseInt(timeMatch[3], 10), parseInt(timeMatch[4], 10));
    }

    return null;
  }

  function getEasterDate(year) {
    var a = year % 19;
    var b = Math.floor(year / 100);
    var c = year % 100;
    var d = Math.floor(b / 4);
    var e = b % 4;
    var f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4);
    var k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31);
    var day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
  }

  function getCountries(holidays) {
    var countries = [];
    for (var code in holidays.holidays) {
      var c = holidays.holidays[code];
      if (c.names) {
        countries.push({
          code: code,
          name: c.names.en || c.names[Object.keys(c.names)[0]] || code,
          names: c.names
        });
      }
    }
    countries.sort(function (a, b) { return a.name.localeCompare(b.name); });
    return countries;
  }

  function getSubdivisions(countryData) {
    var subs = [];
    var regions = countryData.regions || countryData.states || {};
    for (var code in regions) {
      var r = regions[code];
      subs.push({ code: code, name: r.name });
    }
    subs.sort(function (a, b) { return a.name.localeCompare(b.name); });
    return subs;
  }

  function getHolidaysForCountry(countryData, subdivisionCode, year, types) {
    var results = [];
    var days = countryData.days || {};

    for (var key in days) {
      var holiday = days[key];
      if (!isHolidayInYear(key, holiday, year)) continue;
      var type = getHolidayType(holiday);
      if (types.indexOf(type) === -1) continue;
      var date = computeHolidayDate(key, year);
      if (date) {
        results.push({
          date: fmtDate(date),
          name: getHolidayName(holiday, "en"),
          type: type,
          subdivision: null
        });
      }
    }

    var regions = countryData.regions || countryData.states || {};
    if (subdivisionCode && regions[subdivisionCode]) {
      var subDays = regions[subdivisionCode].days || {};
      for (var skey in subDays) {
        var sholiday = subDays[skey];
        if (!isHolidayInYear(skey, sholiday, year)) continue;
        var stype = getHolidayType(sholiday);
        if (types.indexOf(stype) === -1) continue;
        var sdate = computeHolidayDate(skey, year);
        if (sdate) {
          results.push({
            date: fmtDate(sdate),
            name: getHolidayName(sholiday, "en"),
            type: stype,
            subdivision: subdivisionCode
          });
        }
      }
    }

    results.sort(function (a, b) { return a.date.localeCompare(b.date); });
    return results;
  }

  function renderHolidayRow(h) {
    var typeClass = "type-" + h.type;
    return (
      '<tr class="holiday-row">' +
        '<td class="holiday-date">' + h.date + '</td>' +
        '<td class="holiday-name">' + h.name + '</td>' +
        '<td class="holiday-type ' + typeClass + '">' + h.type.charAt(0).toUpperCase() + h.type.slice(1) + '</td>' +
        '<td class="holiday-subdivision">' + (h.subdivision || "—") + '</td>' +
      '</tr>'
    );
  }

  function render(root, tool) {
    var html = (
      '<div class="wb">' +
        '<div class="pane">' +
          '<div class="field">' +
            '<label class="lbl" for="holiday-country">Country</label>' +
            '<select class="sel" id="holiday-country" aria-label="Select country"></select>' +
          '</div>' +
          '<div class="field">' +
            '<label class="lbl" for="holiday-subdivision">State / Province (optional)</label>' +
            '<select class="sel" id="holiday-subdivision" aria-label="Select subdivision"><option value="">— All —</option></select>' +
          '</div>' +
          '<div class="field">' +
            '<label class="lbl" for="holiday-year">Year</label>' +
            '<input class="inp" type="number" id="holiday-year" min="1900" max="2100" value="' + new Date().getFullYear() + '" aria-label="Year">' +
          '</div>' +
          '<div class="field">' +
            '<label class="lbl">Holiday types</label>' +
            '<div class="chk-wrap" id="holiday-types">' +
              '<label class="chk"><input type="checkbox" id="holiday-type-public" value="public" checked> Public</label>' +
              '<label class="chk"><input type="checkbox" id="holiday-type-bank" value="bank"> Bank</label>' +
              '<label class="chk"><input type="checkbox" id="holiday-type-school" value="school"> School</label>' +
              '<label class="chk"><input type="checkbox" id="holiday-type-observance" value="observance"> Observance</label>' +
              '<label class="chk"><input type="checkbox" id="holiday-type-optional" value="optional"> Optional</label>' +
            '</div>' +
          '</div>' +
          '<div class="btn-row">' +
            '<button class="btn--primary" id="holiday-load">Load Holidays</button>' +
            '<button class="btn" id="holiday-export-ics">Export iCal</button>' +
            '<button class="btn" id="holiday-clear">Clear</button>' +
          '</div>' +
          '<div class="hint" id="holiday-status"></div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Results</b></div>' +
          '<div class="pane-b--flush">' +
            '<div class="tbl-wrap">' +
              '<table class="tbl" id="holiday-table">' +
                '<thead><tr><th>Date</th><th>Holiday</th><th>Type</th><th>Subdivision</th></tr></thead>' +
                '<tbody id="holiday-body"></tbody>' +
              '</table>' +
            '</div>' +
            '<div class="hint" id="holiday-count"></div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
    root.innerHTML = html;

    var countrySel = document.getElementById("holiday-country");
    var subSel = document.getElementById("holiday-subdivision");
    var yearInp = document.getElementById("holiday-year");
    var loadBtn = document.getElementById("holiday-load");
    var exportBtn = document.getElementById("holiday-export-ics");
    var clearBtn = document.getElementById("holiday-clear");
    var status = document.getElementById("holiday-status");
    var body = document.getElementById("holiday-body");
    var countEl = document.getElementById("holiday-count");

    var currentCountryData = null;
    var currentHolidays = [];

    function populateCountries(data) {
      var countries = getCountries(data);
      countrySel.innerHTML = countries.map(function (c) {
        return '<option value="' + c.code + '">' + c.name + ' (' + c.code + ')</option>';
      }).join("");
    }

    function populateSubdivisions(countryData) {
      var subs = getSubdivisions(countryData);
      subSel.innerHTML = '<option value="">— All —</option>' +
        subs.map(function (s) { return '<option value="' + s.code + '">' + s.name + ' (' + s.code + ')</option>'; }).join("");
    }

    function loadHolidays() {
      if (!TB_HOLIDAYS) {
        loadHolidaysData(function (data) { loadHolidays(); });
        return;
      }
      var countryCode = countrySel.value;
      var subCode = subSel.value;
      var year = parseInt(yearInp.value, 10);
      var types = Array.from(document.querySelectorAll("#holiday-types input:checked")).map(function (i) { return i.value; });

      if (!countryCode) {
        status.textContent = "Please select a country";
        return;
      }

      currentCountryData = TB_HOLIDAYS.holidays[countryCode];
      if (!currentCountryData) {
        status.textContent = "Country data not found";
        return;
      }

      currentHolidays = getHolidaysForCountry(currentCountryData, subCode, year, types);
      renderTable(currentHolidays);
      countEl.textContent = currentHolidays.length + " holidays in " + year;
      status.textContent = "Loaded";
    }

    function renderTable(holidays) {
      body.innerHTML = holidays.map(renderHolidayRow).join("");
    }

    function exportICS() {
      if (!currentHolidays.length) {
        status.textContent = "No holidays to export";
        return;
      }
      var countryName = countrySel.options[countrySel.selectedIndex].text;
      var lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//devstackio tools//Holiday Calendar//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:" + countryName + " Holidays"
      ];
      currentHolidays.forEach(function (h) {
        lines.push("BEGIN:VEVENT");
        lines.push("UID:" + h.date.replace(/-/g, "") + "-" + h.name.replace(/\s+/g, "-") + "@devstackio");
        lines.push("DTSTART;VALUE=DATE:" + h.date.replace(/-/g, ""));
        lines.push("DTEND;VALUE=DATE:" + h.date.replace(/-/g, ""));
        lines.push("SUMMARY:" + h.name + (h.type !== "public" ? " [" + h.type + "]" : ""));
        lines.push("END:VEVENT");
      });
      lines.push("END:VCALENDAR");
      var blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = countryCode.toLowerCase() + "-holidays-" + yearInp.value + ".ics";
      a.click();
      URL.revokeObjectURL(url);
      TK.toast("Downloaded iCal file");
    }

    function clearAll() {
      body.innerHTML = "";
      countEl.textContent = "";
      status.textContent = "";
    }

    loadBtn.onclick = loadHolidays;
    exportBtn.onclick = exportICS;
    clearBtn.onclick = clearAll;

    countrySel.onchange = function () {
      if (!TB_HOLIDAYS) {
        loadHolidaysData(function (data) { countrySel.onchange(); });
        return;
      }
      currentCountryData = TB_HOLIDAYS.holidays[this.value];
      populateSubdivisions(currentCountryData);
    };

    loadHolidaysData(function (data) {
      populateCountries(data);
      currentCountryData = data.holidays[countrySel.value];
      populateSubdivisions(currentCountryData);
    });
  }

  function loadHolidaysData(cb) {
    if (TB_HOLIDAYS) { cb(TB_HOLIDAYS); return; }
    if (window.TB_HOLIDAYS) {
      TB_HOLIDAYS = window.TB_HOLIDAYS;
      cb(TB_HOLIDAYS);
    } else {
      console.error("Holidays data not loaded");
      cb({ holidays: {} });
    }
  }

  render.about =
    "<p><b>Data source.</b> Holiday data from <a href=\"https://github.com/commenthol/date-holidays\" target=\"_blank\" rel=\"noopener\">commenthol/date-holidays</a> (CC-BY-SA-4.0 license), which aggregates official government sources for 200+ countries with state/province-level subdivisions.</p>" +
    "<p><b>Features.</b> Select a country and optional subdivision (state/province), choose a year, filter by holiday type (public, bank, school, observance, optional). Results show date, name, type, and subdivision.</p>" +
    "<p><b>Export.</b> Click <b>Export iCal</b> to download an <code>.ics</code> file for importing into Google Calendar, Apple Calendar, Outlook, etc.</p>" +
    "<p><b>Offline.</b> All data loads once and runs entirely in your browser. No network requests after initial load.</p>" +
    "<p><b>Coverage.</b> 200+ countries, most with subdivisions (US states, Canadian provinces, German Länder, Australian states, etc.). Holiday rules include fixed dates, Easter-relative, nth-weekday-of-month, and observed-day adjustments.</p>";

  if (window.TK) {
    TK.mount("holiday-calendar", render);
  }
})();