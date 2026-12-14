/* ==========================================================================
   Coordinate Converter — Tool
   Convert between lat/lng, UTM, MGRS, OSGB, and what3words
   ========================================================================== */

(function () {
  "use strict";

  var PROJ4 = window.proj4;

  function utmProjection(zone, hemisphere) {
    return "+proj=utm +zone=" + zone + (hemisphere === "S" ? " +south" : "") +
      " +datum=WGS84 +units=m +no_defs";
  }

  function latLngToUtm(lat, lng) {
    var zone = Math.min(60, Math.floor((lng + 180) / 6) + 1);
    var hemisphere = lat >= 0 ? "N" : "S";
    var epsg = (lat >= 0 ? 32600 : 32700) + zone;
    var utmProj = utmProjection(zone, hemisphere);
    var proj = PROJ4("EPSG:4326", utmProj, [lng, lat]);
    return {
      zone: zone,
      hemisphere: hemisphere,
      easting: Math.round(proj[0]),
      northing: Math.round(proj[1]),
      epsg: epsg
    };
  }

  function utmToLatLng(zone, hemisphere, easting, northing) {
    var utmProj = utmProjection(zone, hemisphere);
    var proj = PROJ4(utmProj, "EPSG:4326", [easting, northing]);
    return { lat: proj[1], lng: proj[0] };
  }

  // MGRS conversion (simplified)
  function latLngToMgrs(lat, lng) {
    var utm = latLngToUtm(lat, lng);
    var zone = utm.zone;
    var hemisphere = utm.hemisphere;
    var easting = utm.easting;
    var northing = utm.northing;

    // 100km grid square
    var latBands = "CDEFGHJKLMNPQRSTUVWXX";
    var bandIdx = Math.floor((lat + 80) / 8);
    if (bandIdx < 0) bandIdx = 0;
    if (bandIdx >= latBands.length) bandIdx = latBands.length - 1;
    var band = latBands[bandIdx];

    // 100km easting letter
    var e100kLetters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    var e100k = Math.floor(easting / 100000);
    if (e100k >= e100kLetters.length) e100k = e100kLetters.length - 1;
    var eLetter = e100kLetters[e100k];

    // 100km northing letter
    var n100kLetters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    var n100k = Math.floor(northing / 100000) % n100kLetters.length;
    var nLetter = n100kLetters[n100k];

    var precision = 5; // 1m precision
    var eRem = easting % 100000;
    var nRem = northing % 100000;

    return zone.toString().padStart(2, "0") + band + " " + eLetter + nLetter + " " +
      eRem.toString().padStart(precision, "0") + " " + nRem.toString().padStart(precision, "0");
  }

  function mgrsToLatLng(mgrs) {
    // Simplified MGRS parsing
    mgrs = mgrs.replace(/\s+/g, "").toUpperCase();
    var zone = parseInt(mgrs.substring(0, 2));
    var band = mgrs[2];
    var eLetter = mgrs[3];
    var nLetter = mgrs[4];
    var precision = (mgrs.length - 5) / 2;
    var easting = parseInt(mgrs.substring(5, 5 + precision));
    var northing = parseInt(mgrs.substring(5 + precision));

    var e100kLetters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    var n100kLetters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    var e100k = e100kLetters.indexOf(eLetter) * 100000;
    var n100k = n100kLetters.indexOf(nLetter) * 100000;

    // Determine hemisphere from band
    var hemisphere = band >= "N" ? "N" : "S";

    return utmToLatLng(zone, hemisphere, e100k + easting, n100k + northing);
  }

  // Safe wrapper for latLngToUtm that catches errors
  function safeLatLngToUtm(lat, lng) {
    try {
      return latLngToUtm(lat, lng);
    } catch (e) {
      return null;
    }
  }

  // Safe wrapper for latLngToOsgb that catches errors
  function safeLatLngToOsgb(lat, lng) {
    try {
      return latLngToOsgb(lat, lng);
    } catch (e) {
      return { easting: 0, northing: 0, gridRef: "Error: " + e.message };
    }
  }

  // Safe wrapper for latLngToMgrs that catches errors
  function safeLatLngToMgrs(lat, lng) {
    try {
      return latLngToMgrs(lat, lng);
    } catch (e) {
      return "Error: " + e.message;
    }
  }

  // OSGB36 (British National Grid) conversion using explicit proj4 string
  function latLngToOsgb(lat, lng) {
    var osgbProj = '+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +datum=OSGB36 +units=m +no_defs';
    var proj = PROJ4("EPSG:4326", osgbProj, [lng, lat]);
    var easting = Math.round(proj[0]);
    var northing = Math.round(proj[1]);
    return {
      easting: easting,
      northing: northing,
      gridRef: osgbToGridRef(easting, northing)
    };
  }

  function osgbToGridRef(easting, northing) {
    var letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    var e100k = Math.floor(easting / 100000);
    var n100k = Math.floor(northing / 100000);

    if (e100k < 0 || e100k >= 7 || n100k < 0 || n100k >= 13) {
      return "Outside OSGB";
    }

    var eLetter = letters[e100k * 2 + Math.floor(n100k / 5)];
    var nLetter = letters[(n100k % 5) * 2 + (e100k % 2)];

    var eRem = (easting % 100000).toString().padStart(5, "0");
    var nRem = (northing % 100000).toString().padStart(5, "0");

    return eLetter + nLetter + " " + eRem.substring(0, 3) + " " + nRem.substring(0, 3);
  }

  function osgbToLatLng(easting, northing) {
    var osgbProj = '+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +datum=OSGB36 +units=m +no_defs';
    var proj = PROJ4(osgbProj, "EPSG:4326", [easting, northing]);
    return { lat: proj[1], lng: proj[0] };
  }

  function osgbGridRefToEn(gridRef) {
    gridRef = gridRef.replace(/\s+/g, "").toUpperCase();
    if (gridRef.length < 2) return null;

    var letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    var eLetter = gridRef[0];
    var nLetter = gridRef[1];

    var eIdx = letters.indexOf(eLetter);
    var nIdx = letters.indexOf(nLetter);

    if (eIdx === -1 || nIdx === -1) return null;

    var e100k = Math.floor(eIdx / 2) * 100000;
    var n100k = (Math.floor(nIdx / 2) * 5 + (eIdx % 2)) * 100000;

    var precision = (gridRef.length - 2) / 2;
    var eRem = parseInt(gridRef.substring(2, 2 + precision)) * Math.pow(10, 5 - precision);
    var nRem = parseInt(gridRef.substring(2 + precision)) * Math.pow(10, 5 - precision);

    return {
      easting: e100k + eRem,
      northing: n100k + nRem
    };
  }

  // what3words - we can't do the full algorithm without their API, but we can show the format
  function latLngToWhat3words(lat, lng) {
    // This is a placeholder - real what3words requires their proprietary algorithm
    return "what3words requires API (not available offline)";
  }

  // Format helpers
  function fmtLatLng(lat, lng) {
    var latDir = lat >= 0 ? "N" : "S";
    var lngDir = lng >= 0 ? "E" : "W";
    return Math.abs(lat).toFixed(6) + "° " + latDir + ", " + Math.abs(lng).toFixed(6) + "° " + lngDir;
  }

  function fmtDMS(lat, lng) {
    function toDMS(deg, isLat) {
      var dir = deg >= 0 ? (isLat ? "N" : "E") : (isLat ? "S" : "W");
      deg = Math.abs(deg);
      var d = Math.floor(deg);
      var m = Math.floor((deg - d) * 60);
      var s = ((deg - d - m / 60) * 3600).toFixed(2);
      return d + "° " + m + "' " + s + "\" " + dir;
    }
    return toDMS(lat, true) + ", " + toDMS(lng, false);
  }

  function fmtUtm(utm) {
    return utm.zone.toString().padStart(2, "0") + utm.hemisphere + " " +
      utm.easting.toString().padStart(6, "0") + " " +
      utm.northing.toString().padStart(7, "0");
  }

  function parseLatLng(str) {
    // Try multiple formats: "lat, lng", "lat lng", "lat° N, lng° W", DMS, etc.
    str = str.trim();
    var parts = str.split(/[,\s]+/);
    if (parts.length === 2 && parts.every(function (part) {
      return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(part);
    })) {
      var lat = parseFloat(parts[0]);
      var lng = parseFloat(parts[1]);
      if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat: lat, lng: lng };
      }
    }
    // Try DMS format
    var dmsMatch = str.match(/^(\d+)°\s*(\d+)'\s*(\d+(?:\.\d+)?)"\s*([NS])\s*,?\s*(\d+)°\s*(\d+)'\s*(\d+(?:\.\d+)?)"\s*([EW])$/i);
    if (dmsMatch) {
      if ([2, 3, 6, 7].some(function (i) { return Number(dmsMatch[i]) >= 60; })) return null;
      var lat = parseInt(dmsMatch[1]) + parseInt(dmsMatch[2]) / 60 + parseFloat(dmsMatch[3]) / 3600;
      var lng = parseInt(dmsMatch[5]) + parseInt(dmsMatch[6]) / 60 + parseFloat(dmsMatch[7]) / 3600;
      if (lat > 90 || lng > 180) return null;
      if (dmsMatch[4].toUpperCase() === "S") lat = -lat;
      if (dmsMatch[8].toUpperCase() === "W") lng = -lng;
      return { lat: lat, lng: lng };
    }
    return null;
  }

  function parseUtm(str) {
    str = str.trim().toUpperCase();
    var match = str.match(/^(\d{1,2})([NS])\s+(\d+)\s+(\d+)$/);
    if (match && Number(match[1]) >= 1 && Number(match[1]) <= 60) {
      return {
        zone: parseInt(match[1]),
        hemisphere: match[2],
        epsg: (match[2] === "S" ? 32700 : 32600) + Number(match[1]),
        easting: parseInt(match[3]),
        northing: parseInt(match[4])
      };
    }
    return null;
  }

  function parseMgrs(str) {
    str = str.trim().toUpperCase().replace(/\s+/g, "");
    if (/^(?:0[1-9]|[1-5]\d|60)[C-HJ-NP-X][A-HJ-NP-Z]{2}(?:\d\d){1,5}$/.test(str)) {
      return str;
    }
    return null;
  }

  function parseOsgb(str) {
    str = str.trim().toUpperCase();
    if (/^[A-Z]{2}/.test(str)) str = str.replace(/\s+/g, "");
    if (str.length >= 2) {
      // Check if it's a grid reference (letters + numbers)
      if (/^[A-Z]{2}\d+$/.test(str)) {
        return str;
      }
      // Check if it's easting/northing numbers
      var parts = str.split(/[,\s]+/);
      if (parts.length === 2 && parts.every(function (part) { return /^\d+$/.test(part); })) {
        var e = parseInt(parts[0]);
        var n = parseInt(parts[1]);
        if (!isNaN(e) && !isNaN(n) && e >= 0 && e <= 700000 && n >= 0 && n <= 1300000) {
          return { easting: e, northing: n };
        }
      }
    }
    return null;
  }

  function render(root, tool) {
    var html = (
      '<div class="wb">' +
        '<div class="pane">' +
          '<div class="field">' +
            '<label class="lbl" for="coord-input">Input coordinates</label>' +
            '<textarea class="tinp" id="coord-input" rows="3" placeholder="Enter coordinates in any supported format (lat/lng, UTM, MGRS, OSGB, etc.)" aria-label="Input coordinates"></textarea>' +
            '<div class="hint">Formats: <code>51.5074, -0.1278</code> · <code>30U 400000 5700000</code> · <code>30U WL 12345 67890</code> · <code>TQ 30000 80000</code> · <code>51° 30\' 27" N, 0° 7\' 40" W</code></div>' +
          '</div>' +
          '<div class="btn-row">' +
            '<button class="btn--primary" id="coord-convert">Convert</button>' +
            '<button class="btn" id="coord-copy-all" disabled>Copy all results</button>' +
            '<button class="btn" id="coord-clear">Clear</button>' +
          '</div>' +
          '<div class="hint" id="coord-status"></div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Results</b></div>' +
          '<div class="pane-b">' +
            '<div class="out" id="coord-output"></div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
    root.innerHTML = html;

    var input = document.getElementById("coord-input");
    var output = document.getElementById("coord-output");
    var status = document.getElementById("coord-status");
    var convertBtn = document.getElementById("coord-convert");
    var clearBtn = document.getElementById("coord-clear");

    function convert() {
      var val = input.value.trim();
      if (!val) {
        status.textContent = "Please enter coordinates";
        output.innerHTML = "";
        document.getElementById("coord-copy-all").disabled = true;
        return;
      }

      var latLng = null;
      var utm = null;
      var mgrs = null;
      var osgb = null;

      // Small decimal pairs are degrees, not British grid metres.
      var pair = val.split(/[,\s]+/).map(Number);
      if (pair.length === 2 && pair.every(Number.isFinite) &&
          Math.abs(pair[0]) <= 360 && Math.abs(pair[1]) <= 360 &&
          (Math.abs(pair[0]) > 90 || Math.abs(pair[1]) > 180)) {
        status.textContent = Math.abs(pair[0]) > 90 ?
          "Latitude must be between −90 and 90." : "Longitude must be between −180 and 180.";
        output.innerHTML = "";
        document.getElementById("coord-copy-all").disabled = true;
        return;
      }
      // Try parsing as lat/lng
      latLng = parseLatLng(val);

      // Try parsing as UTM
      if (!latLng) {
        var utmParsed = parseUtm(val);
        if (utmParsed) {
          var ll = utmToLatLng(utmParsed.zone, utmParsed.hemisphere, utmParsed.easting, utmParsed.northing);
          latLng = ll;
          utm = utmParsed;
        }
      }

      // Try parsing as MGRS
      if (!latLng) {
        var mgrsParsed = parseMgrs(val);
        if (mgrsParsed) {
          try {
            var ll = mgrsToLatLng(mgrsParsed);
            latLng = ll;
            mgrs = mgrsParsed;
          } catch (e) {
            // Invalid MGRS
          }
        }
      }

      // Try parsing as OSGB
      if (!latLng) {
        var osgbParsed = parseOsgb(val);
        if (osgbParsed) {
          var ll;
          if (osgbParsed.easting !== undefined) {
            ll = osgbToLatLng(osgbParsed.easting, osgbParsed.northing);
          } else {
            var en = osgbGridRefToEn(osgbParsed);
            if (en) ll = osgbToLatLng(en.easting, en.northing);
          }
          if (ll) {
            latLng = ll;
            osgb = osgbParsed;
          }
        }
      }

      if (!latLng) {
        status.textContent = "Could not parse coordinates. Try formats like: 51.5074, -0.1278";
        output.innerHTML = "";
        document.getElementById("coord-copy-all").disabled = true;
        return;
      }

      // Convert to all formats (with error handling)
      utm = utm || safeLatLngToUtm(latLng.lat, latLng.lng);
      mgrs = mgrs || safeLatLngToMgrs(latLng.lat, latLng.lng);
      osgb = osgb || safeLatLngToOsgb(latLng.lat, latLng.lng);

      var utmStr = utm ? fmtUtm(utm) + ' (Zone ' + utm.zone + utm.hemisphere + ', EPSG:' + utm.epsg + ')' : 'Unavailable (outside UTM range)';
      var mgrsStr = mgrs || 'Unavailable';
      var osgbStr = osgb && osgb.gridRef ? osgb.gridRef + ' (E: ' + osgb.easting + ', N: ' + osgb.northing + ')' : (osgb && osgb.gridRef ? osgb.gridRef : 'Unavailable');

      var html = (
        '<dl class="country-grid">' +
          '<dt>Decimal degrees</dt><dd>' + fmtLatLng(latLng.lat, latLng.lng) + ' <button class="copy" data-copy="' + latLng.lat.toFixed(6) + ',' + latLng.lng.toFixed(6) + '">Copy</button></dd>' +
          '<dt>Degrees/minutes/seconds</dt><dd>' + fmtDMS(latLng.lat, latLng.lng) + ' <button class="copy" data-copy="' + fmtDMS(latLng.lat, latLng.lng) + '">Copy</button></dd>' +
          '<dt>UTM</dt><dd>' + utmStr + (utm ? ' <button class="copy" data-copy="' + fmtUtm(utm) + '">Copy</button>' : '') + '</dd>' +
          '<dt>MGRS</dt><dd>' + mgrsStr + (mgrs && mgrs !== 'Unavailable' ? ' <button class="copy" data-copy="' + mgrs + '">Copy</button>' : '') + '</dd>' +
          '<dt>OSGB (British National Grid)</dt><dd>' + osgbStr + (osgb && osgb.gridRef && osgb.gridRef !== 'Unavailable' ? ' <button class="copy" data-copy="' + osgb.gridRef + '">Copy</button>' : '') + '</dd>' +
          '<dt>what3words</dt><dd>' + latLngToWhat3words(latLng.lat, latLng.lng) + '</dd>' +
        '</dl>'
      );
      output.innerHTML = html;

      // Attach copy handlers
      output.querySelectorAll(".copy").forEach(function (btn) {
        btn.onclick = function () {
          navigator.clipboard.writeText(btn.getAttribute("data-copy"));
          TK.toast("Copied!");
        };
      });

      status.textContent = "Converted successfully";
      var copyAllBtn = document.getElementById("coord-copy-all");
      copyAllBtn.disabled = false;
      copyAllBtn.onclick = function () {
        var text = output.innerText;
        navigator.clipboard.writeText(text);
        TK.toast("Copied all results!");
      };
    }

    convertBtn.onclick = convert;
    clearBtn.onclick = function () {
      input.value = "";
      output.innerHTML = "";
      status.textContent = "";
      var copyAllBtn = document.getElementById("coord-copy-all");
      copyAllBtn.disabled = true;
    };

    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        convert();
      }
    });
  }

  render.about =
    "<p><b>Coordinate systems supported:</b> Decimal degrees (lat/lng), Degrees/Minutes/Seconds (DMS), UTM (Universal Transverse Mercator), MGRS (Military Grid Reference System), OSGB36 (Ordnance Survey Great Britain / British National Grid).</p>" +
    "<p><b>Projection library:</b> <a href=\"https://proj4js.org/\" target=\"_blank\" rel=\"noopener\">PROJ4JS</a> (MIT license) for accurate datum transformations. All conversions happen in your browser — nothing is sent to a server.</p>" +
    "<p><b>Input formats accepted:</b></p>" +
    "<ul>" +
    "<li><b>Lat/Lng:</b> <code>51.5074, -0.1278</code> or <code>51.5074 -0.1278</code></li>" +
    "<li><b>DMS:</b> <code>51° 30' 27\" N, 0° 7' 40\" W</code></li>" +
    "<li><b>UTM:</b> <code>30N 400000 5700000</code> (zone + hemisphere + easting + northing)</li>" +
    "<li><b>MGRS:</b> <code>30UWL1234567890</code> or <code>30U WL 12345 67890</code></li>" +
    "<li><b>OSGB:</b> <code>TQ 30000 80000</code> or <code>530000 180000</code> (easting, northing)</li>" +
    "</ul>" +
    "<p><b>Notes:</b> UTM zones 1–60, hemispheres N/S. MGRS precision up to 1m (10 digits). OSGB covers Great Britain only — coordinates outside return \"Outside OSGB\". what3words requires their proprietary API and is shown as a placeholder.</p>";

  if (window.TK) {
    TK.mount("coordinate-converter", render);
  }
})();
