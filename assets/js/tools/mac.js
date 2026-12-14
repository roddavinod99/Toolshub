/* ==========================================================================
   DevstackIO Tools — MAC address info
   Parse a hardware address in colon, hyphen, plain or Cisco dotted form,
   split the OUI from the NIC part, read the I/G and U/L bits, and name the
   vendor when the prefix is in the small table bundled here.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLES = [
    "00:1B:44:11:3A:B7",
    "3C:37:86:9D:2E:14",
    "00:00:0C:12:34:56",
    "B8:27:EB:5F:1C:20",
    "52:54:00:12:34:56",
    "001b.4411.3ab7",
    "00:1B:44:11:3A:B7:11:22"
  ];

  /* A small OUI table. Not the whole IEEE registry, only the prefixes that
     turn up most often on a desk. */
  var OUI = [
    { prefix: "00:00:0C", vendor: "Cisco Systems" },
    { prefix: "00:00:0F", vendor: "NeXT" },
    { prefix: "00:00:1B", vendor: "Nintendo" },
    { prefix: "00:07:E9", vendor: "Intel" },
    { prefix: "00:09:5B", vendor: "Netgear" },
    { prefix: "00:0C:29", vendor: "VMware" },
    { prefix: "00:0C:41", vendor: "Linksys" },
    { prefix: "00:0F:B5", vendor: "Netgear" },
    { prefix: "00:10:18", vendor: "Broadcom" },
    { prefix: "00:11:32", vendor: "Synology" },
    { prefix: "00:12:17", vendor: "Cisco-Linksys" },
    { prefix: "00:14:6C", vendor: "Netgear" },
    { prefix: "00:14:F3", vendor: "D-Link" },
    { prefix: "00:15:5D", vendor: "Microsoft" },
    { prefix: "00:16:3E", vendor: "XenSource" },
    { prefix: "00:17:9A", vendor: "D-Link" },
    { prefix: "00:1B:21", vendor: "Intel" },
    { prefix: "00:1B:63", vendor: "Apple" },
    { prefix: "00:1B:78", vendor: "Hewlett-Packard" },
    { prefix: "00:1C:B3", vendor: "Apple" },
    { prefix: "00:1C:DF", vendor: "Belkin" },
    { prefix: "00:1D:0F", vendor: "TP-Link" },
    { prefix: "00:1D:7E", vendor: "Cisco-Linksys" },
    { prefix: "00:1E:58", vendor: "D-Link" },
    { prefix: "00:1E:C9", vendor: "Apple" },
    { prefix: "00:1F:33", vendor: "Netgear" },
    { prefix: "00:23:12", vendor: "Apple" },
    { prefix: "00:24:E8", vendor: "Dell" },
    { prefix: "00:25:00", vendor: "Apple" },
    { prefix: "00:26:B9", vendor: "Dell" },
    { prefix: "00:26:BB", vendor: "Apple" },
    { prefix: "00:26:F2", vendor: "Netgear" },
    { prefix: "00:3C:37", vendor: "Intel" },
    { prefix: "00:50:56", vendor: "VMware" },
    { prefix: "00:E0:4C", vendor: "Realtek" },
    { prefix: "08:00:27", vendor: "PCS Systemtechnik" },
    { prefix: "1C:87:2C", vendor: "ASUSTek" },
    { prefix: "20:CF:30", vendor: "ASUSTek" },
    { prefix: "24:0A:C4", vendor: "Espressif" },
    { prefix: "30:AE:A4", vendor: "Espressif" },
    { prefix: "3C:37:86", vendor: "Netgear" },
    { prefix: "44:D9:E7", vendor: "Ubiquiti" },
    { prefix: "52:54:00", vendor: "QEMU" },
    { prefix: "58:BF:25", vendor: "Ubiquiti" },
    { prefix: "5C:F9:38", vendor: "Apple" },
    { prefix: "74:83:C2", vendor: "Ubiquiti" },
    { prefix: "78:8A:20", vendor: "Ubiquiti" },
    { prefix: "80:2A:A8", vendor: "Ubiquiti" },
    { prefix: "A4:2B:B0", vendor: "Ubiquiti" },
    { prefix: "B8:27:EB", vendor: "Raspberry Pi Foundation" },
    { prefix: "D8:3A:DD", vendor: "Raspberry Pi Trading" },
    { prefix: "DC:A6:32", vendor: "Raspberry Pi Trading" },
    { prefix: "E4:5F:01", vendor: "Raspberry Pi Trading" },
    { prefix: "F8:32:E4", vendor: "ASUSTek" }
  ];

  function hex2(n) {
    var s = n.toString(16).toUpperCase();
    return s.length < 2 ? "0" + s : s;
  }

  function hex4(n) {
    var s = n.toString(16).toUpperCase();
    while (s.length < 4) s = "0" + s;
    return s;
  }

  /* Accepts 001b.4411.3ab7, 00:1b:44:11:3a:b7, 00-1b-44-11-3a-b7, 001b44113ab7 */
  function parseMac(text) {
    var s = String(text == null ? "" : text).trim().toLowerCase();
    if (!s) return null;

    var hex = "";
    var i;
    var bytes = [];

    if (/^[0-9a-f]{12}$/.test(s) || /^[0-9a-f]{16}$/.test(s)) {
      hex = s;
    } else if (/^[0-9a-f]{4}(\.[0-9a-f]{4}){2}$/.test(s)) {
      hex = s.replace(/\./g, "");
    } else if (/^[0-9a-f:.-]+$/.test(s)) {
      var parts = s.split(/[:.-]/);
      var ok = true;
      for (i = 0; i < parts.length; i++) {
        if (!/^[0-9a-f]{1,4}$/.test(parts[i])) {
          ok = false;
          break;
        }
      }
      if (!ok) return null;
      hex = parts.join("");
    } else {
      return null;
    }

    if (hex.length !== 12 && hex.length !== 16) return null;

    for (i = 0; i < hex.length; i += 2) {
      bytes.push(parseInt(hex.substr(i, 2), 16));
    }
    return { bytes: bytes, hex: hex, bits: hex.length * 4 };
  }

  function colon(bytes) {
    return bytes.map(hex2).join(":");
  }

  function hyphen(bytes) {
    return bytes.map(hex2).join("-");
  }

  function plain(bytes) {
    return bytes.map(hex2).join("");
  }

  function cisco(bytes) {
    var hex = plain(bytes);
    var out = [];
    for (var i = 0; i < hex.length; i += 4) out.push(hex.substr(i, 4));
    return out.join(".");
  }

  function binary(bytes) {
    return bytes
      .map(function (b) {
        return ("00000000" + b.toString(2)).slice(-8);
      })
      .join(".");
  }

  /* IEEE EUI-64: an eight byte address is an EUI-48 with ff:fe spliced
     into the middle. */
  function eui64(bytes) {
    if (bytes.length === 8) return bytes.slice();
    return [bytes[0], bytes[1], bytes[2], 0xff, 0xfe, bytes[3], bytes[4], bytes[5]];
  }

  /* RFC 4291 appendix A: the modified form also flips the universal bit. */
  function modifiedEui64(bytes) {
    var b = eui64(bytes);
    b[0] = b[0] ^ 0x02;
    return b;
  }

  function interfaceId(bytes) {
    var g = [];
    for (var i = 0; i < bytes.length; i += 2) {
      g.push((bytes[i] << 8) | bytes[i + 1]);
    }
    return g;
  }

  function trim4(n) {
    var s = hex4(n);
    return s.replace(/^0+(?=.)/, "");
  }

  function groupsToString(g) {
    return g.map(hex4).join(":");
  }

  function lookupVendor(ouiHex) {
    for (var i = 0; i < OUI.length; i++) {
      if (OUI[i].prefix.toLowerCase() === ouiHex.toLowerCase()) return OUI[i].vendor;
    }
    return null;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Hardware address</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="mac-in"><span>MAC</span><b id="mac-state">—</b></label>' +
      '<input class="inp" id="mac-in" type="text" value="00:1B:44:11:3A:B7" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="00:1B:44:11:3A:B7">' +
      '<p class="hint">Colon, hyphen, plain hex or Cisco dotted form. An EUI-64 ' +
      "address with eight groups is accepted too.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="mac-samples"></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>the two bits that matter</span></div>' +
      '<ul class="fb">' +
      "<li><b>I/G</b> is the lowest bit of the first byte. 0 means unicast, " +
      "1 means multicast. A frame to a multicast address reaches a group.</li>" +
      "<li><b>U/L</b> is the second bit of the first byte. 0 means the vendor " +
      "assigned the address, 1 means it was set on the device.</li>" +
      "<li><b>X</b> is the second bit of the last byte. With U/L set it marks " +
      "a randomised private address.</li>" +
      "</ul>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mac-copy">copy all</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="statgrid" id="mac-stats">' +
      '<div class="stat stat--sig"><span>length</span><b id="mac-s-bits">—</b></div>' +
      '<div class="stat"><span>address type</span><b id="mac-s-type">—</b></div>' +
      '<div class="stat"><span>assignment</span><b id="mac-s-assign">—</b></div>' +
      '<div class="stat"><span>vendor</span><b id="mac-s-vendor">—</b></div>' +
      "</div>" +
      '<div id="mac-rows" style="margin-top:14px"></div>' +
      "</div>" +
      '<div class="pane-h"><b>OUI table</b>' +
      '<span id="mac-count" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="mac-filter"><span>filter</span></label>' +
      '<input class="inp inp--sm" id="mac-filter" type="text" autocomplete="off" ' +
      'spellcheck="false" placeholder="prefix or vendor">' +
      "</div>" +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      '<th>prefix</th><th>vendor</th></tr></thead><tbody id="mac-oui-list"></tbody></table></div>' +
      '<p class="hint">This is a short list kept in the page file, not the full IEEE ' +
      "registry. A prefix that is not here means nothing: the IEEE registry at " +
      "standards-oui.ieee.org has the rest.</p>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#mac-in"),
      state: root.querySelector("#mac-state"),
      samples: root.querySelector("#mac-samples"),
      sBits: root.querySelector("#mac-s-bits"),
      sType: root.querySelector("#mac-s-type"),
      sAssign: root.querySelector("#mac-s-assign"),
      sVendor: root.querySelector("#mac-s-vendor"),
      rows: root.querySelector("#mac-rows"),
      filter: root.querySelector("#mac-filter"),
      oui: root.querySelector("#mac-oui-list"),
      count: root.querySelector("#mac-count"),
      copy: root.querySelector("#mac-copy")
    };

    var current = null;

    el.samples.innerHTML = SAMPLES.map(function (s) {
      return '<button type="button" data-sample="' + TK.esc(s) + '">' + TK.esc(s) + "</button>";
    }).join("");

    function row(label, value, id) {
      return (
        '<div class="out-line"><span>' + TK.esc(label) + "</span>" +
        '<b class="mono" style="color:var(--ink);min-width:0;overflow-wrap:anywhere" id="' + id + '">' +
        TK.esc(value) + "</b>" +
        '<button class="copy" type="button" data-copy="' + TK.esc(value) + '">copy</button></div>'
      );
    }

    function paintOui() {
      var q = el.filter.value.trim().toLowerCase();
      var list = OUI.filter(function (o) {
        if (!q) return true;
        return o.prefix.toLowerCase().indexOf(q) === 0 || o.vendor.toLowerCase().indexOf(q) > -1;
      });
      el.count.textContent = list.length + " of " + OUI.length;
      if (!list.length) {
        el.oui.innerHTML = '<tr><td colspan="2" class="faint">nothing matches that filter</td></tr>';
        return;
      }
      el.oui.innerHTML = list
        .map(function (o) {
          return "<tr><td>" + TK.esc(o.prefix) + "</td><td>" + TK.esc(o.vendor) + "</td></tr>";
        })
        .join("");
    }

    function paint() {
      var text = el.input.value.trim();
      var mac = parseMac(text);

      if (!mac) {
        current = null;
        el.state.textContent = text ? "invalid" : "empty";
        el.state.style.color = text ? "var(--bad)" : "var(--ink-faint)";
        el.sBits.textContent = el.sType.textContent = el.sAssign.textContent = el.sVendor.textContent = "—";
        el.rows.innerHTML =
          '<div class="callout" data-tone="bad">That is not a hardware address I can read. ' +
          "Use 12 or 16 hex digits, with colons, hyphens, dots or nothing between them.</div>";
        return;
      }

      current = mac;
      var b = mac.bytes;
      var isMulticast = (b[0] & 0x01) === 0x01;
      var isLocal = (b[0] & 0x02) === 0x02;
      var isX = (b[b.length - 1] & 0x02) === 0x02;
      var isAllFF = b.every(function (x) {
        return x === 0xff;
      });
      var isAllZero = b.every(function (x) {
        return x === 0;
      });

      var oui = colon(b.slice(0, 3));
      var nic = colon(b.slice(3));
      var vendor = lookupVendor(oui);
      var is64 = b.length === 8;

      el.state.textContent = mac.bits + " bit";
      el.state.style.color = "var(--ok)";
      el.sBits.textContent = mac.bits + " bit";
      el.sType.textContent = isMulticast ? "multicast" : "unicast";
      el.sAssign.textContent = isLocal ? "locally administered" : "globally unique";
      el.sVendor.textContent = vendor ? vendor : "not in the table";

      var eui = eui64(b);
      var mod = modifiedEui64(b);
      var gid = interfaceId(mod);
      var linkLocal =
        "fe80::" + [0, 1, 2, 3].map(function (i) {
          return trim4(gid[i]);
        }).join(":");

      var html = "";
      html += row("canonical", colon(b), "mac-colon");
      html += row("hyphen form", hyphen(b), "mac-hyphen");
      html += row("plain form", plain(b), "mac-plain");
      html += row("Cisco dotted form", cisco(b), "mac-cisco");
      html += row(is64 ? "first three bytes" : "OUI", oui, "mac-oui");
      html += row("NIC specific part", nic, "mac-nic");
      html += row(is64 ? "EUI-64 hex" : "48 bit hex", plain(b), "mac-48");
      html += row("64 bit hex", plain(eui), "mac-64");
      html += row("binary", binary(b), "mac-binary");
      html += row("modified EUI-64", colon(mod), "mac-eui64");
      html += row("IPv6 interface id", groupsToString(gid), "mac-ifid");
      html += row("link-local address", linkLocal, "mac-linklocal");
      html +=
        '<div class="out-line"><span>vendor</span>' +
        '<b class="mono" id="mac-vendor" style="color:var(--ink)">' +
        (vendor ? TK.esc(vendor) : "not in the bundled table of " + OUI.length + " prefixes") +
        "</b></div>";
      html +=
        '<div class="out-line"><span>address type</span>' +
        '<b class="mono" id="mac-kind" style="color:var(--ink)">' +
        TK.esc(
          isAllFF
            ? "broadcast, the all ones address"
            : isAllZero
            ? "all zeros, an unset interface"
            : isMulticast
            ? "multicast, the first bit is set"
            : isLocal
            ? isX
              ? "randomised private address, locally set and marked random"
              : "locally administered, set on the device rather than by the vendor"
            : "unicast, assigned by the vendor"
        ) +
        "</b></div>";

      el.rows.innerHTML = html;
    }

    el.input.addEventListener("input", TK.debounce(paint, 90));
    el.filter.addEventListener("input", TK.debounce(paintOui, 80));

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = btn.getAttribute("data-sample");
      paint();
    });

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      TK.copyFrom(btn, btn.getAttribute("data-copy"));
    });

    el.copy.addEventListener("click", function () {
      if (!current) return TK.toast("Nothing to copy yet");
      var b = current.bytes;
      var text = [
        "address: " + colon(b),
        "cisco: " + cisco(b),
        "oui: " + colon(b.slice(0, 3)),
        "nic: " + colon(b.slice(3)),
        "vendor: " + (lookupVendor(colon(b.slice(0, 3))) || "not in the bundled table")
      ].join("\n");
      TK.copy(text).then(
        function () {
          TK.toast("MAC details copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paintOui();
    paint();
  }

  render.about =
    "<p><b>What a MAC address is.</b> A hardware address is 48 bits: the " +
    "first 24 bits are the OUI, assigned by the IEEE to a manufacturer, and " +
    "the last 24 bits identify one interface made by that manufacturer. The " +
    "page reads the two flag bits in the first byte, so it can tell a " +
    "unicast address from a multicast one and a vendor assigned address from " +
    "one that was set on the device.</p>" +
    "<p><b>Local and random addresses.</b> The second bit of the first byte " +
    "is the universal/local bit. When it is set, the address was chosen " +
    "locally. Phones and laptops use that to hand out a fresh randomised " +
    "address every time they join a network, so a access point sees a " +
    "different name each time. The randomised form also sets the X bit, the " +
    "second bit of the last byte.</p>" +
    "<p><b>EUI-64.</b> An eight byte address is an EUI-64 interface " +
    "identifier. RFC 4291 shows how a 48 bit address becomes one, with " +
    "<code>ff:fe</code> spliced into the middle and the universal/local bit " +
    "flipped. The page does that and gives the interface identifier and the " +
    "link-local address that goes with it.</p>" +
    "<p><b>The vendor list.</b> The OUI table is a short list kept in this " +
    "file, around fifty prefixes that turn up on office hardware. It is not " +
    "the IEEE registry. When a prefix is not in the table the page says so " +
    "rather than guessing.</p>" +
    "<p><b>Privacy.</b> Nothing leaves the page. Everything is computed in " +
    "your browser.</p>";

  TK.mount("mac", render);
})();
