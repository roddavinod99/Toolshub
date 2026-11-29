/* ==========================================================================
   Devstackio Tools — Wi-Fi QR Code
   Encode a Wi-Fi network in the payload format phones understand:
   WIFI:T:<security>;S:<ssid>;P:<password>;H:true;;
   The reserved characters in a name or password are escaped with a backslash.
   ========================================================================== */

(function () {
  "use strict";

  function wifiEsc(s) {
    return String(s).replace(/([\\;,:"])/g, "\\$1");
  }

  function utf8Length(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c <= 0xdbff) {
        n += 4;
        i++;
      } else n += 3;
    }
    return n;
  }

  function buildPayload(ssid, security, password, hidden) {
    var t = security === "nopass" ? "nopass" : security;
    var out = "WIFI:T:" + t + ";S:" + wifiEsc(ssid) + ";";
    if (t !== "nopass") out += "P:" + wifiEsc(password) + ";";
    if (hidden) out += "H:true;";
    return out + ";";
  }

  function buildQr(text, level) {
    var qr = qrcode(0, level);
    qr.addData(text);
    qr.make();
    return qr;
  }

  function paintCanvas(canvas, qr, size, quiet) {
    var n = qr.getModuleCount();
    var total = n + quiet * 2;
    var px = total * size;
    canvas.width = px;
    canvas.height = px;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, px, px);
    ctx.fillStyle = "#111111";
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect((c + quiet) * size, (r + quiet) * size, size, size);
        }
      }
    }
    return px;
  }

  function buildSvg(qr, size, quiet) {
    var n = qr.getModuleCount();
    var total = n + quiet * 2;
    var d = "";
    for (var r = 0; r < n; r++) {
      var c = 0;
      while (c < n) {
        if (qr.isDark(r, c)) {
          var start = c;
          while (c < n && qr.isDark(r, c)) c++;
          d += "M" + (start + quiet) + " " + (r + quiet) + "h" + (c - start) +
            "v1h-" + (c - start) + "z";
        } else {
          c++;
        }
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + total * size +
      '" height="' + total * size + '" viewBox="0 0 ' + total + " " + total +
      '" shape-rendering="crispEdges" role="img" aria-label="Wi-Fi QR code">' +
      '<rect width="' + total + '" height="' + total + '" fill="#ffffff"/>' +
      '<path fill="#111111" d="' + d + '"/></svg>';
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Network</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="wifi-ssid"><span>network name (SSID)</span></label>' +
      '<input class="inp" id="wifi-ssid" type="text" autocomplete="off" value="Studio Network">' +
      '<p class="hint">Up to 32 bytes. Leading and trailing spaces are part of the name.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="wifi-security"><span>security</span></label>' +
      '<select class="sel" id="wifi-security">' +
      '<option value="WPA" selected>WPA / WPA2 / WPA3</option>' +
      '<option value="WEP">WEP</option>' +
      '<option value="nopass">open, no password</option>' +
      "</select>" +
      "</div>" +

      '<div class="field" id="wifi-password-field">' +
      '<label class="lbl" for="wifi-password"><span>password</span></label>' +
      '<input class="inp" id="wifi-password" type="password" autocomplete="off" value="correct horse battery staple">' +
      '<label class="chk" style="margin-top:8px"><input type="checkbox" id="wifi-show"> show the password</label>' +
      "</div>" +

      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="wifi-hidden"> this is a hidden network</label>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="wifi-ecl"><span>error correction</span></label>' +
      '<select class="sel" id="wifi-ecl">' +
      '<option value="H" selected>H, 30 percent, best for print</option>' +
      '<option value="Q">Q, 25 percent</option>' +
      '<option value="M">M, 15 percent</option>' +
      '<option value="L">L, 7 percent, smallest</option>' +
      "</select>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="wifi-module"><span>module size</span><b id="wifi-module-v">8 px</b></label>' +
      '<input class="rng" id="wifi-module" type="range" min="4" max="16" step="1" value="8">' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="wifi-quiet"><span>quiet zone</span><b id="wifi-quiet-v">4 modules</b></label>' +
      '<input class="rng" id="wifi-quiet" type="range" min="2" max="8" step="1" value="4">' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b><span id="wifi-version" class="dat">version 1</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" data-tone="bad" id="wifi-error" hidden><span id="wifi-error-text"></span></div>' +
      '<div style="display:grid;place-items:center;padding:10px;border:var(--hairline);border-radius:var(--radius);background:#ffffff">' +
      '<canvas id="wifi-canvas" role="img" aria-label="Wi-Fi QR code" style="max-width:100%;height:auto;display:block"></canvas>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="wifi-stat-bytes">—</b><span>payload bytes</span></div>' +
      '<div class="stat"><b id="wifi-stat-version">—</b><span>version</span></div>' +
      '<div class="stat"><b id="wifi-stat-modules">—</b><span>modules</span></div>' +
      '<div class="stat"><b id="wifi-stat-security">—</b><span>security</span></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span id="wifi-payload-title">payload</span><button class="copy" type="button" id="wifi-copy-payload">copy</button></div>' +
      '<pre class="out" id="wifi-payload" aria-labelledby="wifi-payload-title" style="white-space:pre-wrap;overflow-wrap:anywhere;margin:0">—</pre>' +
      "</div>" +
      '<div class="note" id="wifi-note">The payload contains the password. Treat a printed code like a written password.</div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--primary btn--sm" type="button" id="wifi-png">download PNG</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="wifi-svg">download SVG</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      ssid: root.querySelector("#wifi-ssid"),
      security: root.querySelector("#wifi-security"),
      passwordField: root.querySelector("#wifi-password-field"),
      password: root.querySelector("#wifi-password"),
      show: root.querySelector("#wifi-show"),
      hidden: root.querySelector("#wifi-hidden"),
      ecl: root.querySelector("#wifi-ecl"),
      module: root.querySelector("#wifi-module"),
      moduleV: root.querySelector("#wifi-module-v"),
      quiet: root.querySelector("#wifi-quiet"),
      quietV: root.querySelector("#wifi-quiet-v"),
      canvas: root.querySelector("#wifi-canvas"),
      version: root.querySelector("#wifi-version"),
      error: root.querySelector("#wifi-error"),
      errorText: root.querySelector("#wifi-error-text"),
      statBytes: root.querySelector("#wifi-stat-bytes"),
      statVersion: root.querySelector("#wifi-stat-version"),
      statModules: root.querySelector("#wifi-stat-modules"),
      statSecurity: root.querySelector("#wifi-stat-security"),
      payload: root.querySelector("#wifi-payload"),
      note: root.querySelector("#wifi-note"),
      copyPayload: root.querySelector("#wifi-copy-payload"),
      png: root.querySelector("#wifi-png"),
      svg: root.querySelector("#wifi-svg")
    };

    var state = { qr: null, svg: "", payload: "" };

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
      el.version.textContent = "-";
      el.statBytes.textContent = "—";
      el.statVersion.textContent = "—";
      el.statModules.textContent = "—";
      el.statSecurity.textContent = "—";
      el.payload.textContent = "—";
      el.canvas.width = 0;
      el.canvas.height = 0;
      state.qr = null;
      state.svg = "";
      state.payload = "";
    }

    function paint() {
      var ssid = el.ssid.value;
      var security = el.security.value;
      var password = el.password.value;
      var hidden = el.hidden.checked;
      var level = el.ecl.value;
      var size = parseInt(el.module.value, 10) || 8;
      var quiet = parseInt(el.quiet.value, 10) || 4;

      el.moduleV.textContent = size + " px";
      el.quietV.textContent = quiet + " module" + (quiet === 1 ? "" : "s");
      el.passwordField.style.display = security === "nopass" ? "none" : "";

      if (!ssid) return showError("Enter the network name. An empty SSID cannot be joined.");
      if (utf8Length(ssid) > 32) {
        return showError("The SSID is longer than the 32 byte limit for a network name.");
      }
      if (security !== "nopass" && !password) {
        return showError("Enter the password, or choose the open network option.");
      }
      if (security === "WPA" && utf8Length(password) > 64) {
        return showError("A WPA password can be at most 64 bytes.");
      }
      if (security === "WEP" && utf8Length(password) > 32) {
        return showError("A WEP key is at most 32 bytes.");
      }

      var payload = buildPayload(ssid, security, password, hidden);
      var qr;
      try {
        qr = buildQr(payload, level);
      } catch (e) {
        return showError("The payload is too long for this error correction level.");
      }

      var n = qr.getModuleCount();
      var version = (n - 17) / 4;
      state.qr = qr;
      state.payload = payload;
      state.svg = buildSvg(qr, size, quiet);

      el.error.hidden = true;
      el.payload.textContent = payload;
      el.version.textContent = "version " + version;
      el.statBytes.textContent = String(utf8Length(payload));
      el.statVersion.textContent = String(version);
      el.statModules.textContent = String(n);
      el.statSecurity.textContent = security === "nopass" ? "open" : security;

      var warn = "";
      if (security === "WPA" && password.length > 0 && password.length < 8 && !/^[0-9a-f]{64}$/i.test(password)) {
        warn = " A WPA passphrase shorter than 8 characters will be refused by most routers.";
      }
      if (security === "WEP" && password.length > 0 &&
        !/^[0-9a-f]{10}$|^[0-9a-f]{26}$|^.{5}$|^.{13}$/i.test(password)) {
        warn = " A WEP key is normally 5 or 13 characters, or 10 or 26 hex digits.";
      }
      var note = security === "nopass"
        ? "This code joins an open network with no password. Anyone who can see the code can join."
        : "The payload contains the password. Treat a printed code like a written password.";
      el.note.textContent = note +
        (hidden ? " The hidden flag is set, so the phone will not look for the SSID in a scan." : "") + warn;

      paintCanvas(el.canvas, qr, size, quiet);
    }

    var update = TK.debounce(paint, 80);
    el.ssid.addEventListener("input", update);
    el.password.addEventListener("input", update);
    el.security.addEventListener("change", paint);
    el.hidden.addEventListener("change", paint);
    el.ecl.addEventListener("change", paint);
    el.module.addEventListener("input", paint);
    el.quiet.addEventListener("input", paint);
    el.show.addEventListener("change", function () {
      el.password.type = el.show.checked ? "text" : "password";
    });

    el.copyPayload.addEventListener("click", function () {
      if (!state.payload) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyPayload, state.payload);
    });

    el.png.addEventListener("click", function () {
      if (!state.qr) return TK.toast("Nothing to download yet");
      var url = el.canvas.toDataURL("image/png");
      fetch(url)
        .then(function (r) { return r.blob(); })
        .then(function (blob) {
          TK.download("wifi-qr.png", blob, "image/png");
          TK.toast("PNG downloaded");
        })
        .catch(function () {
          TK.toast("The browser refused to export the image");
        });
    });

    el.svg.addEventListener("click", function () {
      if (!state.svg) return TK.toast("Nothing to download yet");
      TK.download("wifi-qr.svg", state.svg, "image/svg+xml");
      TK.toast("SVG downloaded");
    });

    paint();
  }

  render.about =
    "<p><b>The payload.</b> Phones look for a string beginning " +
    "<code>WIFI:</code>. The fields are separated by semicolons: " +
    "<code>T</code> is the security type, <code>S</code> the network name, " +
    "<code>P</code> the password and <code>H</code> marks a hidden network. " +
    "The string ends with two semicolons. A name or password containing a " +
    "backslash, semicolon, comma, colon or quote has that character escaped " +
    "with a backslash, otherwise the phone would read it as the end of a " +
    "field.</p>" +
    "<p><b>Security types.</b> <code>WPA</code> covers WPA, WPA2 and WPA3 in " +
    "the payload format; phones treat it as the modern encrypted case. " +
    "<code>WEP</code> is the old, broken scheme, and <code>nopass</code> is an " +
    "open network with no password field at all. Error correction level H is " +
    "the default because a printed code may pick up a crease or a shadow.</p>" +
    "<p><b>Privacy and safety.</b> The code is built in this tab and the " +
    "password is never sent anywhere. A QR code is not hidden: anyone who can " +
    "see it can read the password, so do not print one for a network you would " +
    "not hand the password to.</p>";

  TK.mount("wifi-qr", render);
})();
