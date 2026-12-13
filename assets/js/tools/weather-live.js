/* ==========================================================================
   Devstackio Tools — Live Weather
   Current conditions and a seven-day forecast for a pair of coordinates. The
   data comes from /api/weather on this site's own server, which calls the
   Open-Meteo API.
   ========================================================================== */

(function () {
  "use strict";

  var API_BASE = (document.body.getAttribute("data-root") || "") + "api";

  /* WMO 4677 weather interpretation codes, the table Open-Meteo reports.
     An unknown code is described as unknown rather than printed as a
     number, because a number means nothing to a reader. */
  var WMO = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Rime fog",
    51: "Light drizzle",
    53: "Drizzle",
    55: "Heavy drizzle",
    56: "Light freezing drizzle",
    57: "Freezing drizzle",
    61: "Slight rain",
    63: "Rain",
    65: "Heavy rain",
    66: "Light freezing rain",
    67: "Freezing rain",
    71: "Slight snow",
    73: "Snow",
    75: "Heavy snow",
    77: "Snow grains",
    80: "Light rain showers",
    81: "Rain showers",
    82: "Violent rain showers",
    85: "Light snow showers",
    86: "Heavy snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with light hail",
    99: "Thunderstorm with heavy hail"
  };

  function describe(code) {
    if (code === null || code === undefined) return "Unknown conditions";
    return WMO[code] || "Unknown conditions";
  }

  function tempText(n) {
    if (n === null || n === undefined || !isFinite(n)) return "—";
    return Number(n).toFixed(1) + "°C";
  }

  function numText(n, dp) {
    if (n === null || n === undefined || !isFinite(n)) return "—";
    return Number(n).toFixed(dp === undefined ? 0 : dp);
  }

  function dayText(iso) {
    if (!iso) return "—";
    var d = new Date(iso + "T00:00:00");
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short"
    });
  }

  function timeText(iso) {
    if (!iso) return "—";
    var match = /^\d{4}-\d{2}-\d{2}T(\d{2}:\d{2})/.exec(iso);
    return match ? match[1] : iso;
  }

  function render(root) {
    var state = {
      lat: "",
      lon: "",
      busy: false
    };

    root.innerHTML =
      '<div class="wb wb--split">' +
        /* ---- input pane ---- */
        '<div class="pane">' +
          '<div class="pane-h"><b>Location</b></div>' +
          '<div class="pane-b">' +
            '<div class="field">' +
              '<label class="lbl" for="wx-lat"><span>latitude</span></label>' +
              '<input class="inp" id="wx-lat" type="number" inputmode="decimal" ' +
              'step="any" min="-90" max="90" value="28.6139" aria-label="latitude">' +
            "</div>" +
            '<div class="field">' +
              '<label class="lbl" for="wx-lon"><span>longitude</span></label>' +
              '<input class="inp" id="wx-lon" type="number" inputmode="decimal" ' +
              'step="any" min="-180" max="180" value="77.2090" aria-label="longitude">' +
            "</div>" +
            '<div class="btn-row">' +
              '<button class="btn btn--primary" type="button" id="wx-lookup">look up</button>' +
              '<button class="btn btn--quiet" type="button" id="wx-locate">use my location</button>' +
            "</div>" +
            '<p class="hint" id="wx-hint">Coordinates run from −90 to 90 for ' +
            "latitude and −180 to 180 for longitude. Decimal degrees are " +
            "fine; degrees and minutes are not.</p>" +
          "</div>" +
        "</div>" +
        /* ---- result pane ---- */
        '<div class="pane">' +
          '<div class="pane-h"><b>Conditions</b>' +
          '<span id="wx-place" class="faint"></span></div>' +
          '<div class="pane-b">' +
            '<div class="out out--big" id="wx-temp">—</div>' +
            '<div class="out" id="wx-desc">—</div>' +
            '<div class="statgrid" style="margin-top:12px">' +
              '<div class="stat stat--sig"><span>temperature</span><b id="wx-t">—</b></div>' +
              '<div class="stat"><span>feels like</span><b id="wx-feels">—</b></div>' +
              '<div class="stat"><span>humidity</span><b id="wx-humidity">—</b></div>' +
              '<div class="stat"><span>wind</span><b id="wx-wind">—</b></div>' +
              '<div class="stat"><span>precipitation</span><b id="wx-precip">—</b></div>' +
              '<div class="stat"><span>local time</span><b id="wx-time">—</b></div>' +
            "</div>" +
            '<div class="field" id="wx-error" hidden>' +
              '<div class="callout" data-tone="bad" id="wx-error-text"></div>' +
            "</div>" +
            '<div class="field" style="margin-top:16px">' +
              '<div class="lbl"><span>7-day forecast</span></div>' +
              '<div class="tbl-wrap"><table class="tbl">' +
                "<thead><tr><th>day</th><th>conditions</th>" +
                '<th class="num">low</th><th class="num">high</th>' +
                '<th class="num">sunrise</th><th class="num">sunset</th></tr></thead>' +
                '<tbody id="wx-days"></tbody>' +
              "</table></div>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    var el = {
      lat: root.querySelector("#wx-lat"),
      lon: root.querySelector("#wx-lon"),
      lookup: root.querySelector("#wx-lookup"),
      locate: root.querySelector("#wx-locate"),
      hint: root.querySelector("#wx-hint"),
      place: root.querySelector("#wx-place"),
      temp: root.querySelector("#wx-temp"),
      desc: root.querySelector("#wx-desc"),
      t: root.querySelector("#wx-t"),
      feels: root.querySelector("#wx-feels"),
      humidity: root.querySelector("#wx-humidity"),
      wind: root.querySelector("#wx-wind"),
      precip: root.querySelector("#wx-precip"),
      time: root.querySelector("#wx-time"),
      error: root.querySelector("#wx-error"),
      errorText: root.querySelector("#wx-error-text"),
      days: root.querySelector("#wx-days")
    };

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
    }

    function clearError() {
      el.error.hidden = true;
      el.errorText.textContent = "";
    }

    function busy(on) {
      state.busy = on;
      el.lookup.disabled = on;
      el.locate.disabled = on;
    }

    function paintCurrent(current, meta) {
      if (!current) {
        el.temp.textContent = "—";
        el.desc.textContent = "No current conditions were returned.";
        el.t.textContent = "—";
        el.feels.textContent = "—";
        el.humidity.textContent = "—";
        el.wind.textContent = "—";
        el.precip.textContent = "—";
        el.time.textContent = "—";
        return;
      }
      el.temp.textContent = tempText(current.temperature_2m);
      el.desc.textContent = describe(current.weather_code);
      el.t.textContent = tempText(current.temperature_2m);
      el.feels.textContent = tempText(current.apparent_temperature);
      el.humidity.textContent =
        current.relative_humidity_2m === null || current.relative_humidity_2m === undefined
          ? "—"
          : numText(current.relative_humidity_2m, 0) + "%";
      el.wind.textContent =
        current.wind_speed_10m === null || current.wind_speed_10m === undefined
          ? "—"
          : numText(current.wind_speed_10m, 1) + " km/h";
      el.precip.textContent =
        current.precipitation === null || current.precipitation === undefined
          ? "—"
          : numText(current.precipitation, 1) + " mm";
      var localTime = timeText(current.time);
      el.time.textContent =
        localTime === "—" ? "—" : localTime + (meta.timezone ? " (" + meta.timezone + ")" : "");
      el.place.textContent = meta.latitude !== undefined
        ? meta.latitude + ", " + meta.longitude
        : "";
    }

    function paintDays(daily) {
      if (!daily || !daily.time || !daily.time.length) {
        el.days.innerHTML =
          '<tr><td colspan="6" class="faint">No daily forecast was returned.</td></tr>';
        return;
      }
      var html = "";
      for (var i = 0; i < daily.time.length && i < 7; i++) {
        html +=
          "<tr>" +
          "<td>" + TK.esc(dayText(daily.time[i])) + "</td>" +
          "<td>" + TK.esc(describe(daily.weather_code && daily.weather_code[i])) + "</td>" +
          '<td class="num">' + TK.esc(tempText(daily.temperature_2m_min && daily.temperature_2m_min[i])) + "</td>" +
          '<td class="num">' + TK.esc(tempText(daily.temperature_2m_max && daily.temperature_2m_max[i])) + "</td>" +
          '<td class="num">' + TK.esc(timeText(daily.sunrise && daily.sunrise[i])) + "</td>" +
          '<td class="num">' + TK.esc(timeText(daily.sunset && daily.sunset[i])) + "</td>" +
          "</tr>";
      }
      el.days.innerHTML = html;
    }

    function lookup() {
      var lat = TK.num(el.lat.value, NaN);
      var lon = TK.num(el.lon.value, NaN);
      if (!isFinite(lat) || lat < -90 || lat > 90) {
        clearError();
        showError("Latitude must be a number between −90 and 90.");
        return;
      }
      if (!isFinite(lon) || lon < -180 || lon > 180) {
        clearError();
        showError("Longitude must be a number between −180 and 180.");
        return;
      }
      clearError();
      busy(true);
      el.temp.textContent = "Fetching the forecast…";
      el.desc.textContent = "";

      var url =
        API_BASE + "/weather?latitude=" + encodeURIComponent(String(lat)) +
        "&longitude=" + encodeURIComponent(String(lon));

      fetch(url)
        .then(function (r) {
          return r.json().then(function (data) {
            return { ok: r.ok, data: data };
          });
        })
        .then(function (res) {
          if (!res.ok) {
            if (res.data && res.data.error === "missing_coordinates") {
              throw new Error("Enter both latitude and longitude before looking up the weather.");
            }
            if (res.data && res.data.error === "coordinates_out_of_range") {
              throw new Error("Those coordinates are outside the range the weather service accepts.");
            }
            throw new Error("The weather service did not return a forecast.");
          }
          paintCurrent(res.data.current, res.data);
          paintDays(res.data.daily);
        })
        .catch(function (err) {
          el.temp.textContent = "—";
          el.desc.textContent = "";
          el.t.textContent = "—";
          el.feels.textContent = "—";
          el.humidity.textContent = "—";
          el.wind.textContent = "—";
          el.precip.textContent = "—";
          el.time.textContent = "—";
          el.days.innerHTML = "";
          showError(
            err && err.message
              ? err.message
              : "Could not reach the weather service. Try again in a moment."
          );
        })
        .then(function () {
          busy(false);
        });
    }

    function useLocation() {
      if (!navigator.geolocation) {
        showError("This browser will not share a location. Enter the coordinates instead.");
        return;
      }
      clearError();
      busy(true);
      el.hint.textContent = "Waiting for the browser to share a location…";
      navigator.geolocation.getCurrentPosition(
        function (position) {
          el.lat.value = position.coords.latitude.toFixed(4);
          el.lon.value = position.coords.longitude.toFixed(4);
          el.hint.textContent =
            "Coordinates from the browser. Edit them if you want a different point.";
          lookup();
        },
        function (err) {
          busy(false);
          el.hint.textContent =
            "Coordinates run from −90 to 90 for latitude and −180 to 180 for longitude.";
          showError(
            err && err.code === err.PERMISSION_DENIED
              ? "Location permission was declined. Enter the coordinates instead."
              : "The browser could not work out a position. Enter the coordinates instead."
          );
        },
        { timeout: 10000, maximumAge: 300000 }
      );
    }

    TK.on(el.lookup, "click", lookup);
    TK.on(el.locate, "click", useLocation);
    TK.on(el.lat, "keydown", function (e) {
      if (e.key === "Enter") lookup();
    });
    TK.on(el.lon, "keydown", function (e) {
      if (e.key === "Enter") lookup();
    });

    lookup();
  }

  render.about =
    "<p><b>What the numbers are.</b> Temperature, apparent temperature, " +
    "humidity, wind speed and precipitation come from the Open-Meteo " +
    "forecast model, and the daily row gives the forecast minimum and " +
    "maximum with sunrise and sunset. The unit of wind speed is kilometres " +
    "per hour and the unit of precipitation is millimetres.</p>" +
    "<p><b>How the conditions are named.</b> The forecast reports a " +
    "weather code from the WMO 4677 table. This tool turns that code into " +
    "plain English — 3 is overcast, 61 is slight rain, 95 is a " +
    "thunderstorm. A code the table does not cover is shown as unknown " +
    "conditions rather than as a bare number.</p>" +
    "<p><b>Coordinates.</b> The tool takes a latitude and a longitude in " +
    "decimal degrees. The use-my-location button asks the browser for a " +
    "position only when you press it, and the browser will ask your " +
    "permission first; nothing is requested until then.</p>" +
    "<p><b>Privacy.</b> The forecast request leaves this page through our " +
    "own server, which then calls the Open-Meteo API. The coordinates are " +
    "sent, because the forecast is for those coordinates. Nothing else is.</p>";

  TK.mount("weather-live", render);
})();
