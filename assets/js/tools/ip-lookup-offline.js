/* ==========================================================================
   IP Lookup (Offline) — Tool
   Look up country, ASN, and network info for IP addresses using embedded GeoLite2 data.
   ========================================================================== */

(function () {
  "use strict";

  // This tool uses embedded MaxMind GeoLite2 data
  // Data format: array of { start_ip, end_ip, country_code, asn, asn_name }
  var TB_GEOIP = null;

  function loadGeoIP(cb) {
    if (TB_GEOIP) { cb(TB_GEOIP); return; }
    if (window.TB_GEOIP) {
      TB_GEOIP = window.TB_GEOIP;
      // Binary search requires ordered range starts.
      TB_GEOIP.sort(function (a, b) { return a.start - b.start; });
      cb(TB_GEOIP);
    } else {
      console.error("GeoIP data not loaded");
      TB_GEOIP = [];
      cb([]);
    }
  }

  // Convert IP string to number
  function ipToNumber(ip) {
    var parts = ip.split(".");
    if (parts.length !== 4) return null;
    var num = 0;
    for (var i = 0; i < 4; i++) {
      var part = parseInt(parts[i], 10);
      if (isNaN(part) || part < 0 || part > 255) return null;
      num = (num << 8) + part;
    }
    return num >>> 0;
  }

  // Convert number to IP string
  function numberToIp(num) {
    return [
      (num >>> 24) & 0xFF,
      (num >>> 16) & 0xFF,
      (num >>> 8) & 0xFF,
      num & 0xFF
    ].join(".");
  }

  // Binary search for IP in ranges
  function lookupIP(ipNum) {
    if (!TB_GEOIP || !TB_GEOIP.length) return null;

    var low = 0;
    var high = TB_GEOIP.length - 1;

    while (low <= high) {
      var mid = Math.floor((low + high) / 2);
      var entry = TB_GEOIP[mid];

      if (ipNum < entry.start) {
        high = mid - 1;
      } else if (ipNum > entry.end) {
        low = mid + 1;
      } else {
        return entry;
      }
    }
    return null;
  }

  function fmtResult(isValid, details) {
    var cls = isValid ? "ok" : "bad";
    var icon = isValid ? "✓" : "✗";
    var label = isValid ? "Found" : "Not Found";
    var html = '<div class="result ' + cls + '">' +
      '<span class="icon">' + icon + '</span>' +
      '<span class="label">' + label + '</span>' +
      '<span class="details">' + details + '</span>' +
      '</div>';
    return html;
  }

  function render(root, tool) {
    var html = (
      '<div class="wb">' +
        '<div class="pane">' +
          '<div class="field">' +
            '<label class="lbl" for="ip-input">IP Address</label>' +
            '<input class="inp" type="text" id="ip-input" placeholder="Enter IP address (e.g. 8.8.8.8, 1.1.1.1)" aria-label="IP address">' +
          '</div>' +
          '<div class="btn-row">' +
            '<button class="btn--primary" id="ip-lookup">Lookup</button>' +
            '<button class="btn" id="ip-copy-result" disabled>Copy result</button>' +
            '<button class="btn" id="ip-clear">Clear</button>' +
          '</div>' +
          '<div class="hint" id="ip-status"></div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Results</b></div>' +
          '<div class="pane-b">' +
            '<div class="out" id="ip-output"></div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
    root.innerHTML = html;

    var input = document.getElementById("ip-input");
    var lookupBtn = document.getElementById("ip-lookup");
    var clearBtn = document.getElementById("ip-clear");
    var status = document.getElementById("ip-status");
    var output = document.getElementById("ip-output");

    function doLookup() {
      var ip = input.value.trim();
      if (!ip) {
        status.textContent = "Please enter an IP address";
        return;
      }

      if (!TB_GEOIP) {
        loadGeoIP(function (data) { doLookup(); });
        return;
      }

      var ipNum = ipToNumber(ip);
      if (ipNum === null) {
        output.innerHTML = fmtResult(false, "Invalid IP address format");
        status.textContent = "Invalid IP";
        return;
      }

      var result = lookupIP(ipNum);
      if (!result) {
        output.innerHTML = fmtResult(false, "IP not found in database");
        status.textContent = "Not found";
        return;
      }

      var html = (
        '<div class="result ok">' +
          '<span class="icon">✓</span>' +
          '<span class="label">Found</span>' +
          '<span class="details">IP: ' + ip + '</span>' +
        '</div>' +
        '<dl class="country-grid">' +
          '<dt>Country</dt><dd>' + (result.country_code ? result.country_code.toUpperCase() : "Unknown") + '</dd>' +
          '<dt>ASN</dt><dd>' + (result.asn ? "AS" + result.asn : "Unknown") + '</dd>' +
          '<dt>ASN Name</dt><dd>' + (result.asn_name || "Unknown") + '</dd>' +
          '<dt>Network</dt><dd>' + numberToIp(result.start) + " - " + numberToIp(result.end) + '</dd>' +
        '</dl>'
      );
      output.innerHTML = html;
      status.textContent = "Lookup complete";
    }

    function doClear() {
      input.value = "";
      document.getElementById("ip-output").innerHTML = "";
      status.textContent = "";
    }

    lookupBtn.onclick = doLookup;
    clearBtn.onclick = doClear;

    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        doLookup();
      }
    });

    // Load data on startup
    loadGeoIP(function (data) {
      status.textContent = "Ready — " + data.length + " IP ranges loaded";
    });
  }

  render.about =
    "<p><b>Data source:</b> <a href=\"https://dev.maxmind.com/geoip/geoip2/geolite2/\" target=\"_blank\" rel=\"noopener\">MaxMind GeoLite2</a> (CC BY-SA 4.0). Data embedded offline — no network requests.</p>" +
    "<p><b>Coverage:</b> IPv4 addresses mapped to country codes and ASN information. Data is a subset of the full GeoLite2 database for offline use.</p>" +
    "<p><b>Usage:</b> Enter an IPv4 address (e.g., 8.8.8.8, 1.1.1.1, 208.67.222.222) to look up country, ASN, and network range.</p>" +
    "<p><b>Limitations:</b> Only IPv4 supported. Data is a sampled subset for offline size. For production use, consider the full MaxMind database with regular updates.</p>" +
    "<p><b>Offline.</b> All data embedded in the tool. No network requests are made.</p>";

  if (window.TK) {
    TK.mount("ip-lookup-offline", render);
  }
})();
