/* ==========================================================================
   Devstackio Tools — Public Holidays
   Public holidays for a country and year. The list comes from /api/holidays
   on this site's own server, which calls the Nager.Date API, and the
   country list comes from /api/countries on the same server.
   ========================================================================== */

(function () {
  "use strict";

  var API_BASE = (document.body.getAttribute("data-root") || "") + "api";

  /* A short list of the countries people look up most, so the common case
     is one click instead of finding a name in a long select. */
  var COMMON = ["US", "GB", "DE", "FR", "IN", "CA", "AU", "JP", "BR", "NL"];

  function dateText(iso) {
    if (!iso) return "—";
    var d = new Date(iso + "T00:00:00");
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  function render(root) {
    var state = {
      countries: [],
      country: "",
      year: new Date().getFullYear(),
      holidays: []
    };

    root.innerHTML =
      '<div class="wb wb--split">' +
        /* ---- input pane ---- */
        '<div class="pane">' +
          '<div class="pane-h"><b>Country and year</b></div>' +
          '<div class="pane-b">' +
            '<div class="field">' +
              '<label class="lbl" for="hl-country"><span>country</span>' +
              '<b id="hl-country-count"></b></label>' +
              '<select class="sel" id="hl-country" aria-label="country"></select>' +
            "</div>" +
            '<div class="field">' +
              '<label class="lbl" for="hl-year"><span>year</span></label>' +
              '<input class="inp" id="hl-year" type="number" inputmode="numeric" ' +
              'step="1" min="1900" max="2100" value="' + state.year + '" aria-label="year">' +
            "</div>" +
            '<div class="btn-row">' +
              '<button class="btn btn--primary" type="button" id="hl-lookup">look up holidays</button>' +
            "</div>" +
            '<div class="chips" id="hl-common" style="margin-top:12px"></div>' +
            '<p class="hint" id="hl-hint">Loading the country list…</p>' +
          "</div>" +
        "</div>" +
        /* ---- result pane ---- */
        '<div class="pane">' +
          '<div class="pane-h"><b>Holidays</b><span id="hl-title" class="faint"></span></div>' +
          '<div class="pane-b">' +
            '<div class="statgrid">' +
              '<div class="stat stat--sig"><span>holidays</span><b id="hl-count">—</b></div>' +
              '<div class="stat"><span>first</span><b id="hl-first">—</b></div>' +
              '<div class="stat"><span>last</span><b id="hl-last">—</b></div>' +
            "</div>" +
            '<div class="field" id="hl-notice" hidden style="margin-top:14px">' +
              '<div class="callout" id="hl-notice-text"></div>' +
            "</div>" +
            '<div class="field" style="margin-top:14px">' +
              '<div class="lbl"><span>list</span></div>' +
              '<div class="tbl-wrap"><table class="tbl">' +
                "<thead><tr><th>date</th><th>name</th><th>scope</th><th>type</th></tr></thead>" +
                '<tbody id="hl-rows"></tbody>' +
              "</table></div>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    var el = {
      country: root.querySelector("#hl-country"),
      countryCount: root.querySelector("#hl-country-count"),
      year: root.querySelector("#hl-year"),
      lookup: root.querySelector("#hl-lookup"),
      common: root.querySelector("#hl-common"),
      hint: root.querySelector("#hl-hint"),
      title: root.querySelector("#hl-title"),
      count: root.querySelector("#hl-count"),
      first: root.querySelector("#hl-first"),
      last: root.querySelector("#hl-last"),
      error: root.querySelector("#hl-notice"),
      errorText: root.querySelector("#hl-notice-text"),
      rows: root.querySelector("#hl-rows")
    };

    /* A message is either a failure or a plain statement that there is
       nothing to show. Only a failure carries the bad tone. */
    function showMessage(message, tone) {
      el.error.hidden = false;
      el.errorText.textContent = message;
      if (tone) el.errorText.setAttribute("data-tone", tone);
      else el.errorText.removeAttribute("data-tone");
    }

    function showError(message) {
      showMessage(message, "bad");
    }

    function clearError() {
      el.error.hidden = true;
      el.errorText.textContent = "";
      el.errorText.removeAttribute("data-tone");
    }

    function busy(on) {
      el.lookup.disabled = on;
      el.country.disabled = on;
      el.year.disabled = on;
    }

    function paintChips() {
      var html = "";
      for (var i = 0; i < COMMON.length; i++) {
        var code = COMMON[i];
        var known = false;
        for (var j = 0; j < state.countries.length; j++) {
          if (state.countries[j].countryCode === code) { known = true; break; }
        }
        if (!known) continue;
        html +=
          '<button class="chip" type="button" data-country="' + TK.esc(code) + '">' +
          TK.esc(code) + "</button>";
      }
      el.common.innerHTML = html;
      var buttons = el.common.querySelectorAll("button[data-country]");
      for (var k = 0; k < buttons.length; k++) {
        TK.on(buttons[k], "click", function () {
          el.country.value = this.getAttribute("data-country");
          state.country = el.country.value;
          lookup();
        });
      }
    }

    function paintRows(holidays) {
      if (!holidays.length) {
        el.rows.innerHTML =
          '<tr><td colspan="4" class="faint">No holidays were returned for this country and year.</td></tr>';
        return;
      }
      var html = "";
      for (var i = 0; i < holidays.length; i++) {
        var h = holidays[i];
        var types = h.holidayTypes && h.holidayTypes.length ? h.holidayTypes.join(", ") : "—";
        var scope = h.nationalHoliday
          ? "National"
          : (h.subdivisionCodes && h.subdivisionCodes.length
              ? h.subdivisionCodes.length + " region" + (h.subdivisionCodes.length === 1 ? "" : "s")
              : "Regional");
        html +=
          "<tr>" +
          "<td>" + TK.esc(dateText(h.date)) + "</td>" +
          "<td>" + TK.esc(h.name || "—") + "</td>" +
          "<td>" + TK.esc(scope) + "</td>" +
          "<td>" + TK.esc(types) + "</td>" +
          "</tr>";
      }
      el.rows.innerHTML = html;
    }

    function lookup() {
      var country = (el.country.value || "").trim().toUpperCase();
      var year = Number(el.year.value);
      if (!/^[A-Z]{2}$/.test(country)) {
        clearError();
        showError("Choose a country from the list.");
        return;
      }
      if (!Number.isInteger(year) || year < 1900 || year > 2100) {
        clearError();
        showError("Enter a four-digit year between 1900 and 2100.");
        return;
      }
      state.country = country;
      state.year = year;
      clearError();
      busy(true);
      el.rows.innerHTML =
        '<tr><td colspan="4" class="faint">Loading holidays…</td></tr>';
      el.count.textContent = "—";
      el.first.textContent = "—";
      el.last.textContent = "—";

      var url =
        API_BASE + "/holidays?country=" + encodeURIComponent(country) +
        "&year=" + encodeURIComponent(String(year));

      fetch(url)
        .then(function (r) {
          return r.json().then(function (data) {
            return { ok: r.ok, data: data };
          });
        })
        .then(function (res) {
          if (!res.ok) {
            if (res.data && res.data.error === "missing_holiday_parameters") {
              throw new Error("Choose a country and year before looking up holidays.");
            }
            if (res.data && res.data.error === "invalid_country_code") {
              throw new Error("Choose a valid country from the list.");
            }
            if (res.data && res.data.error === "invalid_year") {
              throw new Error("Choose a year between 1900 and 2100.");
            }
            if (res.data && res.data.error === "no_holidays_found") {
              /* The service holds a limited range of years for each country.
                 No list is an answer, not a failure. */
              state.holidays = [];
              el.title.textContent = country + " — " + year;
              el.count.textContent = "0";
              el.first.textContent = "—";
              el.last.textContent = "—";
              paintRows([]);
              showMessage(
                "No holidays are recorded for " + country + " in " + year +
                ". The service holds a limited range of years for each country.",
                null
              );
              return;
            }
            throw new Error("The holiday service did not answer with a list.");
          }
          state.holidays = res.data || [];
          el.title.textContent = country + " — " + year;
          el.count.textContent = String(state.holidays.length);
          el.first.textContent = state.holidays.length ? dateText(state.holidays[0].date) : "—";
          el.last.textContent = state.holidays.length
            ? dateText(state.holidays[state.holidays.length - 1].date)
            : "—";
          paintRows(state.holidays);
          if (!state.holidays.length) {
            showMessage(
              "No holidays are recorded for " + country + " in " + year + ".",
              null
            );
          }
        })
        .catch(function (err) {
          el.rows.innerHTML = "";
          el.count.textContent = "—";
          el.first.textContent = "—";
          el.last.textContent = "—";
          showError(
            err && err.message
              ? err.message
              : "Could not reach the holiday service. Try again in a moment."
          );
        })
        .then(function () {
          busy(false);
        });
    }

    TK.on(el.lookup, "click", lookup);
    TK.on(el.country, "change", function () {
      state.country = el.country.value;
      lookup();
    });
    TK.on(el.year, "change", lookup);
    TK.on(el.year, "keydown", function (e) {
      if (e.key === "Enter") lookup();
    });

    function loadCountries() {
      fetch(API_BASE + "/countries")
        .then(function (r) {
          return r.json();
        })
        .then(function (data) {
          state.countries = Array.isArray(data) ? data : [];
          if (!state.countries.length) throw new Error("The country list came back empty.");

          var html = "";
          for (var i = 0; i < state.countries.length; i++) {
            var c = state.countries[i];
            html +=
              '<option value="' + TK.esc(c.countryCode) + '">' +
              TK.esc(c.name) + " (" + TK.esc(c.countryCode) + ")</option>";
          }
          el.country.innerHTML = html;

          /* Start on the reader's own country when the browser will say,
             otherwise on the United States. */
          var preferred = guessCountry();
          var found = false;
          for (var j = 0; j < state.countries.length; j++) {
            if (state.countries[j].countryCode === preferred) { found = true; break; }
          }
          state.country = found ? preferred : "US";
          el.country.value = state.country;
          el.countryCount.textContent = state.countries.length + " available";
          el.hint.textContent =
            "The list holds the public holidays each country publishes.";
          paintChips();
          lookup();
        })
        .catch(function (err) {
          el.hint.textContent = "";
          showError(
            err && err.message
              ? err.message
              : "Could not load the country list. The holiday service may be down."
          );
        });
    }

    function guessCountry() {
      try {
        var lang = navigator.language || "";
        if (lang) {
          var region = lang.split("-")[1];
          if (region && /^[A-Za-z]{2}$/.test(region)) return region.toUpperCase();
        }
      } catch (e) {
        /* the browser will not say; fall through to the default */
      }
      return "US";
    }

    loadCountries();
  }

  render.about =
    "<p><b>What the list is.</b> These are the public holidays each country " +
    "publishes, with the date, the name, the scope and the type of day. " +
    "The scope column says whether a holiday applies to the whole country " +
    "or only to some regions.</p>" +
    "<p><b>Types.</b> A type says what kind of day it is: Public is a " +
    "general holiday, Bank means banks and offices close, School means " +
    "schools close, Authorities means public offices close, Optional means " +
    "most people take the day off, and Observance is a festivity that " +
    "usually carries no day off.</p>" +
    "<p><b>What is not included.</b> Only the first level of regional " +
    "division is supported — states in the United States, Länder in " +
    "Germany, cantons in Switzerland — and not districts or cities. Some " +
    "countries have no data for every year, and a country that is not " +
    "covered at all is simply absent from the list.</p>" +
    "<p><b>Privacy.</b> The request leaves this page through our own " +
    "server, which then calls the Nager.Date API. Nothing you type is " +
    "stored, and no personal data is sent.</p>";

  TK.mount("holidays-live", render);
})();
