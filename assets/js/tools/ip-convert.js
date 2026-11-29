/* ==========================================================================
   Devstackio Tools — IP Address Converter
   Convert between IPv4 and IPv6 representations: IPv4-mapped IPv6,
   6to4, Teredo, and IPv4-compatible. Everything runs in this tab.
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------- ipv4 */

  function parseIPv4(input) {
    var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(input).trim());
    if (!m) return null;
    var octets = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
    for (var i = 0; i < 4; i++) {
      if (octets[i] < 0 || octets[i] > 255) return null;
    }
    return octets;
  }

  function ipv4ToHex(octets) {
    var out = "";
    for (var i = 0; i < 4; i++) {
      var h = octets[i].toString(16);
      if (h.length === 1) h = "0" + h;
      out += h;
    }
    return out;
  }

  function ipv4ToBinary(octets) {
    var out = "";
    for (var i = 0; i < 4; i++) {
      var b = octets[i];
      for (var bit = 7; bit >= 0; bit--) {
        out += (b >> bit) & 1;
      }
    }
    return out;
  }

  /* ------------------------------------------------------------- ipv6 */

  function ipv4MappedIPv6(octets) {
    var hex = ipv4ToHex(octets);
    return "0000:0000:0000:0000:0000:ffff:" + hex.substr(0, 4) + ":" + hex.substr(4, 4);
  }

  function ipv4CompatibleIPv6(octets) {
    var hex = ipv4ToHex(octets);
    return "0000:0000:0000:0000:0000:0000:" + hex.substr(0, 4) + ":" + hex.substr(4, 4);
  }

  function to6to4(octets) {
    var hex = ipv4ToHex(octets);
    return "2002:" + hex.substr(0, 4) + ":" + hex.substr(4, 4) + "::";
  }

  function toTeredo(octets) {
    /* Teredo: 2001:0000::/32, then server, flags, port, client (obfuscated) */
    var hex = ipv4ToHex(octets);
    var client = parseInt(hex.substr(0, 4), 16) ^ 0xffff;
    var port = parseInt(hex.substr(4, 4), 16) ^ 0xffff;
    var clientHex = client.toString(16);
    while (clientHex.length < 4) clientHex = "0" + clientHex;
    var portHex = port.toString(16);
    while (portHex.length < 4) portHex = "0" + portHex;
    return "2001:0000::" + clientHex + ":" + portHex;
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>IPv4</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ipc-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ipc-in"><span>IPv4 address</span>' +
      '<b id="ipc-count">0 characters</b></label>' +
      '<input class="inp" id="ipc-in" type="text" spellcheck="false" ' +
      'placeholder="192.0.2.1"></input>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="ipc-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>IPv6 representations</b></div>' +
      '<div class="pane-b">' +
      '<div id="ipc-out" style="max-height:340px;overflow:auto"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="ipc-copy">copy all</button>' +
      '<button class="btn btn--sm" type="button" id="ipc-download">download</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#ipc-in"),
      count: root.querySelector("#ipc-count"),
      out: root.querySelector("#ipc-out"),
      samples: root.querySelector("#ipc-samples")
    };

    var SAMPLES = [
      { label: "example", text: "192.0.2.1" },
      { label: "loopback", text: "127.0.0.1" },
      { label: "private", text: "10.0.0.1" }
    ];

    el.samples.innerHTML = SAMPLES.map(function (s, i) {
      return (
        '<button type="button" data-sample="' +
        i +
        '">' +
        TK.esc(s.label) +
        "</button>"
      );
    }).join("");

    function esc(s) {
      return String(s == null ? "" : s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }

    function paint() {
      var raw = el.input.value;
      var octets = parseIPv4(raw);
      el.count.textContent = TK.fmt(raw.length, 0) + " characters";

      if (!octets) {
        el.out.innerHTML = '<p class="hint">Enter a valid IPv4 address (e.g. 192.0.2.1).</p>';
        return;
      }

      var hex = ipv4ToHex(octets);
      var bits = ipv4ToBinary(octets);

      var html = [];
      html.push('<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Representation</th><th>Value</th></tr></thead><tbody>');
      html.push('<tr><td>IPv4 (dotted quad)</td><td class="mono">' + esc(octets.join(".")) + '</td></tr>');
      html.push('<tr><td>IPv4 (hex)</td><td class="mono">' + esc(hex) + '</td></tr>');
      html.push('<tr><td>IPv4 (binary)</td><td class="mono">' + esc(bits) + '</td></tr>');
      html.push('<tr><td>IPv4-mapped IPv6</td><td class="mono">' + esc(ipv4MappedIPv6(octets)) + '</td></tr>');
      html.push('<tr><td>IPv4-compatible IPv6</td><td class="mono">' + esc(ipv4CompatibleIPv6(octets)) + '</td></tr>');
      html.push('<tr><td>6to4 (2002:)</td><td class="mono">' + esc(to6to4(octets)) + '</td></tr>');
      html.push('<tr><td>Teredo (2001::)</td><td class="mono">' + esc(toTeredo(octets)) + '</td></tr>');
      html.push('</tbody></table></div>');
      el.out.innerHTML = html.join("");
    }

    el.input.addEventListener("input", TK.debounce(paint, 80));

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = SAMPLES[parseInt(btn.getAttribute("data-sample"), 10)].text;
      paint();
    });

    root.querySelector("#ipc-clear").addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    root.querySelector("#ipc-copy").addEventListener("click", function () {
      var raw = el.input.value;
      var octets = parseIPv4(raw);
      if (!octets) return TK.toast("No valid IPv4 address");
      var lines = [
        "IPv4: " + octets.join("."),
        "IPv4 hex: " + ipv4ToHex(octets),
        "IPv4 binary: " + ipv4ToBinary(octets),
        "IPv4-mapped IPv6: " + ipv4MappedIPv6(octets),
        "IPv4-compatible IPv6: " + ipv4CompatibleIPv6(octets),
        "6to4: " + to6to4(octets),
        "Teredo: " + toTeredo(octets)
      ];
      TK.copyFrom(this, lines.join("\n"));
    });

    root.querySelector("#ipc-download").addEventListener("click", function () {
      var raw = el.input.value;
      var octets = parseIPv4(raw);
      if (!octets) return TK.toast("No valid IPv4 address");
      var content =
        "IP Address Conversion Report\n" +
        "==============================\n" +
        "IPv4: " + octets.join(".") + "\n" +
        "Hex: " + ipv4ToHex(octets) + "\n" +
        "Binary: " + ipv4ToBinary(octets) + "\n" +
        "IPv4-mapped IPv6: " + ipv4MappedIPv6(octets) + "\n" +
        "IPv4-compatible IPv6: " + ipv4CompatibleIPv6(octets) + "\n" +
        "6to4: " + to6to4(octets) + "\n" +
        "Teredo: " + toTeredo(octets) + "\n";
      TK.download("ip-convert.txt", content, "text/plain");
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Converts an IPv4 address into several IPv6 " +
    "representations: IPv4-mapped IPv6 (::ffff:a.b.c.d), IPv4-compatible " +
    "IPv6 (::a.b.c.d), 6to4 (2002:aabb:ccdd::), and Teredo " +
    "(2001::/32 with obfuscated client and port). Also shows the IPv4 " +
    "address in hex and binary.</p>" +
    "<p><b>Privacy.</b> Everything runs in this tab. Nothing is uploaded.</p>";

  TK.mount("ip-convert", render);
})();
