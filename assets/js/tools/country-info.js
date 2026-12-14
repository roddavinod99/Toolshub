/* ==========================================================================
   Country Information — Tool
   Offline reference for 250+ countries: codes, currencies, languages, flags, etc.
   ========================================================================== */

(function () {
  "use strict";

  var TB_COUNTRIES = window.TB_COUNTRIES || null;

  function loadCountries(cb) {
    if (TB_COUNTRIES) { cb(TB_COUNTRIES); return; }
    // Data is loaded via the countries.js bundle as TB_COUNTRIES global
    if (window.TB_COUNTRIES) {
      TB_COUNTRIES = window.TB_COUNTRIES;
      cb(TB_COUNTRIES);
    } else {
      console.error("Countries data not loaded");
      cb([]);
    }
  }

  function fmtNum(n) {
    if (n == null) return "—";
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function fmtArea(km2) {
    if (km2 == null) return "—";
    if (km2 >= 1000000) return (km2 / 1000000).toFixed(1) + " M km²";
    return fmtNum(Math.round(km2)) + " km²";
  }

  function renderCurrency(c) {
    if (!c) return "—";
    var sym = c.symbol ? " (" + c.symbol + ")" : "";
    return c.name + sym + " [" + c.code + "]";
  }

  function renderLanguage(l) {
    return l.name + " [" + l.code + "]";
  }

  function renderFlag(country) {
    if (!country.flag) return "";
    return '<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="' +
      country.flag + '" alt="" class="flag" width="64" height="48">';
  }

  function renderCountryCard(country, idx) {
    var currencies = country.currencies && country.currencies.length
      ? country.currencies.map(renderCurrency).join("<br>")
      : "—";
    var languages = country.languages && country.languages.length
      ? country.languages.map(renderLanguage).join("<br>")
      : "—";
    var calling = country.idd ? country.idd.root + country.idd.suffixes.join(", ") : "—";
    var tld = country.tld && country.tld.length ? country.tld.join(", ") : "—";

    return (
      '<div class="country-card" data-idx="' + idx + '">' +
        '<div class="country-header">' +
          renderFlag(country) +
          '<div class="country-name-wrap">' +
            '<h2 class="country-name">' + country.name + '</h2>' +
            '<span class="country-code">[' + country.cca2 + '] ' + country.cca3 + (country.ccn3 ? ' · ' + country.ccn3 : '') + '</span>' +
          '</div>' +
        '</div>' +
        '<dl class="country-grid">' +
          '<dt>Official name</dt><dd>' + (country.officialName || "—") + '</dd>' +
          '<dt>Capital</dt><dd>' + (country.capital || "—") + '</dd>' +
          '<dt>Region</dt><dd>' + (country.region || "—") + (country.subregion ? ' / ' + country.subregion : '') + '</dd>' +
          '<dt>Population</dt><dd>' + fmtNum(country.population) + '</dd>' +
          '<dt>Area</dt><dd>' + fmtArea(country.area) + '</dd>' +
          '<dt>Timezones</dt><dd>' + (country.timezones && country.timezones.length ? country.timezones.join(", ") : "—") + '</dd>' +
          '<dt>Currencies</dt><dd>' + currencies + '</dd>' +
          '<dt>Languages</dt><dd>' + languages + '</dd>' +
          '<dt>Calling code</dt><dd>' + calling + '</dd>' +
          '<dt>TLD</dt><dd>' + tld + '</dd>' +
          '<dt>Driving side</dt><dd>' + (country.car?.side || "—") + '</dd>' +
          '<dt>Week starts</dt><dd>' + (country.startOfWeek || "—") + '</dd>' +
          '<dt>UN member</dt><dd>' + (country.unMember ? "Yes" : "No") + '</dd>' +
          '<dt>Independent</dt><dd>' + (country.independent ? "Yes" : "No") + '</dd>' +
        '</dl>' +
      '</div>'
    );
  }

  function render(root, tool) {
    var html = (
      '<div class="wb">' +
        '<div class="pane">' +
          '<div class="field">' +
            '<label class="lbl" for="country-search">Search countries</label>' +
            '<input class="inp" type="search" id="country-search" placeholder="Type country name, code, capital, currency, language…" aria-label="Search countries">' +
          '</div>' +
          '<div class="hint" id="country-count">Loading…</div>' +
          '<div class="out" id="country-results" role="list" aria-label="Country results"></div>' +
        '</div>' +
      '</div>'
    );
    root.innerHTML = html;

    var search = document.getElementById("country-search");
    var results = document.getElementById("country-results");
    var countEl = document.getElementById("country-count");

    function doSearch(q) {
      if (!TB_COUNTRIES) {
        loadCountries(function (data) { doSearch(q); });
        return;
      }
      var qq = (q || "").trim().toLowerCase();
      var filtered = TB_COUNTRIES;
      if (qq) {
        filtered = TB_COUNTRIES.filter(function (c) {
          var hay = [
            c.name,
            c.officialName,
            c.cca2,
            c.cca3,
            c.ccn3,
            c.cioc,
            c.capital,
            c.region,
            c.subregion
          ].concat(
            (c.currencies || []).map(function (x) { return x.code + " " + x.name; }),
            (c.languages || []).map(function (x) { return x.code + " " + x.name; }),
            c.tld || [],
            c.altSpellings || []
          ).join(" ").toLowerCase();
          return hay.indexOf(qq) !== -1;
        });
      }
      countEl.textContent = filtered.length + " of " + TB_COUNTRIES.length + " countries";
      results.innerHTML = filtered.map(renderCountryCard).join("");
      // Re-attach copy handlers for codes
      results.querySelectorAll(".country-code").forEach(function (el) {
        el.style.cursor = "pointer";
        el.title = "Click to copy";
        el.onclick = function () {
          var code = el.textContent.match(/\[([A-Z]{2,3})\]/);
          if (code) {
            navigator.clipboard.writeText(code[1]);
            TK.toast("Copied " + code[1]);
          }
        };
      });
    }

    search.addEventListener("input", TK.debounce(function () {
      doSearch(search.value);
    }, 150));

    // Initial load
    loadCountries(function (data) {
      doSearch("");
    });

    // Toolbar copy for search query
    var btn = document.createElement("button");
    btn.className = "btn";
    btn.textContent = "Copy search results (JSON)";
    btn.onclick = function () {
      var qq = (search.value || "").trim().toLowerCase();
      var filtered = TB_COUNTRIES;
      if (qq) {
        filtered = TB_COUNTRIES.filter(function (c) {
          var hay = [
            c.name,
            c.officialName,
            c.cca2,
            c.cca3,
            c.ccn3,
            c.cioc,
            c.capital,
            c.region,
            c.subregion
          ].concat(
            (c.currencies || []).map(function (x) { return x.code + " " + x.name; }),
            (c.languages || []).map(function (x) { return x.code + " " + x.name; }),
            c.tld || [],
            c.altSpellings || []
          ).join(" ").toLowerCase();
          return hay.indexOf(qq) !== -1;
        });
      }
      var out = filtered.map(function (c) {
        return {
          name: c.name,
          code2: c.cca2,
          code3: c.cca3,
          numeric: c.ccn3,
          capital: c.capital,
          region: c.region,
          subregion: c.subregion,
          population: c.population,
          area: c.area,
          currencies: c.currencies,
          languages: c.languages,
          timezones: c.timezones,
          callingCode: c.idd ? c.idd.root + c.idd.suffixes.join(",") : null,
          tld: c.tld,
          flag: c.flag
        };
      });
      navigator.clipboard.writeText(JSON.stringify(out, null, 2));
      TK.toast("Copied " + out.length + " countries as JSON");
    };
    search.parentNode.appendChild(btn);
  }

  render.about =
    "<p><b>Data source.</b> Country data from the <a href=\"https://github.com/mledoze/countries\" target=\"_blank\" rel=\"noopener\">mledoze/countries</a> dataset (MIT license), which aggregates ISO 3166, ISO 4217, ISO 639, UN, and other public sources. Flags from <a href=\"https://flagcdn.com\" target=\"_blank\" rel=\"noopener\">flagcdn.com</a>.</p>" +
    "<p><b>Network use.</b> Search and copying use the local dataset. Flag images load from FlagCDN as cards approach the screen. The image URL identifies the country.</p>" +
    "<p><b>Fields.</b> Each card shows official name, ISO codes (alpha-2, alpha-3, numeric), IOC code, capital, region/subregion, population, area, timezones, currencies (with symbols), languages, calling codes, TLDs, driving side, week start, UN membership, and independence status.</p>" +
    "<p><b>Click any country code</b> (e.g. <code>[US]</code>) to copy it. Use the <b>Copy search results (JSON)</b> button to export filtered results.</p>";

  if (window.TK) {
    TK.mount("country-info", render);
  }
})();
