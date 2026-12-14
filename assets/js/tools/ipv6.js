/* ==========================================================================
   DevstackIO Tools — IPv6 Calculator
   Parse, validate and manipulate IPv6 addresses. Shows the full 128-bit
   address, compressed form, reverse DNS (ip6.arpa), network/broadcast for a
   prefix, and whether it is link-local, multicast, loopback, etc. Uses
   BigInt for exact 128-bit maths. Everything runs in this tab.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- ipv6 */

  /* Expand an IPv6 address to 8 groups of 4 hex digits. */
  function expand(addr) {
    var parts = addr.split("::");
    var left = parts[0] ? parts[0].split(":") : [];
    var right = parts[1] ? parts[1].split(":") : [];
    var missing = 8 - left.length - right.length;
    var groups = left.concat(
      new Array(missing > 0 ? missing : 0).fill("0000"),
      right
    );
    for (var i = 0; i < groups.length; i++) {
      groups[i] = ("0000" + groups[i].toLowerCase()).slice(-4);
    }
    return groups;
  }

  /* Compress an IPv6 address (longest run of zeros -> ::). */
  function compress(groups) {
    var bestStart = -1, bestLen = 0, curStart = -1, curLen = 0;
    for (var i = 0; i < groups.length; i++) {
      if (groups[i] === "0000") {
        if (curLen === 0) curStart = i;
        curLen++;
        if (curLen > bestLen) { bestLen = curLen; bestStart = curStart; }
      } else {
        curLen = 0;
      }
    }
    if (bestLen < 2) return groups.join(":");
    var out = [];
    for (var i = 0; i < groups.length; i++) {
      if (i === bestStart) {
        out.push(i === 0 ? "" : "");
        while (i < bestStart + bestLen) i++;
        i--;
        if (i === groups.length - 1) out.push("");
      } else {
        out.push(groups[i]);
      }
    }
    return out.join(":");
  }

  /* Parse an IPv6 address (with optional /prefix) into groups and prefix. */
  function parseAddr(input) {
    var m = /^(\[?[0-9a-fA-F:]+\]?)(?:\/(\d{1,3}))?$/.exec(String(input).trim());
    if (!m) return { error: "Use an IPv6 address, optionally with /prefix." };
    var addr = m[1].replace(/[\[\]]/g, "");
    var prefix = m[2] !== undefined ? Number(m[2]) : 128;
    if (prefix < 0 || prefix > 128) return { error: "Prefix must be 0-128." };
    var groups;
    try {
      groups = expand(addr);
    } catch (e) {
      return { error: "That is not a valid IPv6 address." };
    }
    if (groups.length !== 8) return { error: "That is not a valid IPv6 address." };
    return { groups: groups, prefix: prefix };
  }

  /* Convert 8 groups to a 128-bit BigInt. */
  function groupsToBigInt(groups) {
    var hex = groups.join("");
    return BigInt("0x" + hex);
  }

  /* Convert a 128-bit BigInt to 8 groups. */
  function bigIntToGroups(n) {
    var hex = n.toString(16);
    while (hex.length < 32) hex = "0" + hex;
    var groups = [];
    for (var i = 0; i < 8; i++) groups.push(hex.substr(i * 4, 4));
    return groups;
  }

  /* Reverse DNS ip6.arpa representation. */
  function ip6Arpa(groups) {
    var nibbles = groups.join("").split("").reverse().join(".");
    return nibbles + ".ip6.arpa.";
  }

  /* Address type classification. */
  function classify(groups) {
    var first = parseInt(groups[0], 16);
    var second = parseInt(groups[1], 16);
    var allZero = groups.every(function (g) { return g === "0000"; });
    var loopback = groups[0] === "0000" && groups[1] === "0000" &&
      groups[2] === "0000" && groups[3] === "0000" &&
      groups[4] === "0000" && groups[5] === "0000" &&
      groups[6] === "0000" && groups[7] === "0001";
    var unspec = allZero;
    var multicast = (first & 0xff) === 0xff;
    var linkLocal = (first & 0xffc0) === 0xfe80;
    var uniqueLocal = (first & 0xfe00) === 0xfc00;
    var teredo = groups[0] === "2001" && groups[1] === "0000";
    var types = [];
    if (unspec) types.push("unspecified");
    if (loopback) types.push("loopback");
    if (multicast) types.push("multicast");
    if (linkLocal) types.push("link-local");
    if (uniqueLocal) types.push("unique local (fc00::/7)");
    if (teredo) types.push("Teredo");
    if (types.length === 0) types.push("global unicast");
    return types.join(", ");
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Address</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ip6-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ip6-in"><span>IPv6 address</span>' +
      '<b id="ip6-count">0 characters</b></label>' +
      '<input class="inp" id="ip6-in" type="text" spellcheck="false" ' +
      'placeholder="2001:db8::1 or 2001:db8::/32"></input>' +
      '</div>' +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="ip6-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Details</b><span id="ip6-type" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid" id="ip6-stats" style="margin-top:10px"></div>' +
      '<div class="note" id="ip6-error" hidden style="margin-top:10px"><span id="ip6-error-text"></span></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="ip6-copy">copy address</button>' +
      '<button class="btn btn--sm" type="button" id="ip6-download">download report</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#ip6-in"),
      count: root.querySelector("#ip6-count"),
      stats: root.querySelector("#ip6-stats"),
      type: root.querySelector("#ip6-type"),
      error: root.querySelector("#ip6-error"),
      errorText: root.querySelector("#ip6-error-text"),
      samples: root.querySelector("#ip6-samples")
    };

    var SAMPLES = [
      { label: "loopback", text: "::1" },
      { label: "link-local", text: "fe80::1" },
      { label: "documentation", text: "2001:db8::1" },
      { label: "with prefix", text: "2001:db8:1234::/48" },
      { label: "multicast", text: "ff02::1" }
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

    function stat(label, value) {
      return (
        '<div class="stat"><b>' + TK.esc(label) + '</b><span>' +
        TK.esc(String(value)) + '</span></div>'
      );
    }

    function paint() {
      var raw = el.input.value;
      el.count.textContent = TK.fmt(raw.length, 0) + " characters";
      var parsed = parseAddr(raw);
      if (parsed.error) {
        el.error.hidden = false;
        el.errorText.textContent = parsed.error;
        el.stats.innerHTML = "";
        el.type.textContent = "—";
        return;
      }
      el.error.hidden = true;
      var groups = parsed.groups;
      var prefix = parsed.prefix;
      var full = expand(raw.split("/")[0].replace(/[\[\]]/g, "")).join(":");
      var compressed = compress(groups);
      var bigInt = groupsToBigInt(groups);
      var netBits = bigInt >> BigInt(128 - prefix);
      var netAddr = bigIntToGroups(netBits << BigInt(128 - prefix));
      var hostBits = bigInt & ((BigInt(1) << BigInt(128 - prefix)) - BigInt(1));

      el.stats.innerHTML =
        stat("Full (uncompressed)", full) +
        stat("Compressed", compressed) +
        stat("Prefix", "/" + prefix) +
        stat("Network address", compress(netAddr)) +
        stat("Host portion", bigIntToGroups(hostBits).join(":")) +
        stat("128-bit integer", bigInt.toString()) +
        stat("Reverse DNS", ip6Arpa(groups));

      el.type.textContent = classify(groups);
    }

    el.input.addEventListener("input", TK.debounce(paint, 80));

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = SAMPLES[parseInt(btn.getAttribute("data-sample"), 10)].text;
      paint();
    });

    root.querySelector("#ip6-clear").addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    root.querySelector("#ip6-copy").addEventListener("click", function () {
      var raw = el.input.value;
      if (!raw) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, raw);
    });

    root.querySelector("#ip6-download").addEventListener("click", function () {
      var raw = el.input.value;
      if (!raw) return TK.toast("Nothing to download yet");
      var parsed = parseAddr(raw);
      if (parsed.error) return TK.toast("Fix the address first");
      var groups = parsed.groups;
      var report =
        "IPv6 Address Report\n" +
        "===================\n" +
        "Input: " + raw + "\n" +
        "Full: " + expand(raw.split("/")[0].replace(/[\[\]]/g, "")).join(":") + "\n" +
        "Compressed: " + compress(groups) + "\n" +
        "Prefix: /" + parsed.prefix + "\n" +
        "Network: " + compress(bigIntToGroups(
          (groupsToBigInt(groups) >> BigInt(128 - parsed.prefix)) << BigInt(128 - parsed.prefix)
        )) + "\n" +
        "Type: " + classify(groups) + "\n" +
        "Reverse DNS: " + ip6Arpa(groups) + "\n" +
        "128-bit integer: " + groupsToBigInt(groups).toString() + "\n";
      TK.download("ipv6-report.txt", report, "text/plain");
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Parses an IPv6 address (optionally with a /prefix) " +
    "and shows the full uncompressed form, compressed form, network address, " +
    "host portion, reverse DNS (ip6.arpa), 128-bit integer value and address " +
    "type classification.</p>" +
    "<p><b>Maths.</b> All 128-bit arithmetic uses BigInt, so there is no loss " +
    "of precision. Prefix calculations derive the network address by masking " +
    "off the host bits.</p>" +
    "<p><b>Types.</b> Detects unspecified, loopback, multicast, link-local, " +
    "unique local (fc00::/7), Teredo and global unicast addresses.</p>" +
    "<p><b>Privacy.</b> Everything runs in this tab. Nothing is uploaded.</p>";

  TK.mount("ipv6", render);
})();
