/* ==========================================================================
   DevstackIO Tools — IP address validator
   Strict IPv4 (dotted quad, no leading zeros) and full RFC 4291 IPv6 with
   "::" compression and an embedded IPv4 tail, plus scope classification.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLES = [
    "192.168.1.10",
    "8.8.8.8",
    "172.16.0.1",
    "127.0.0.1",
    "2001:db8::1",
    "::1",
    "fe80::1%eth0",
    "::ffff:192.168.1.10"
  ];

  /* ---------------------------------------------------------- IPv4 parsing */

  function parseIpv4(text) {
    var s = String(text == null ? "" : text).trim();
    if (!s) return null;
    var parts = s.split(".");
    if (parts.length !== 4) return null;
    var octets = [];
    var i;
    for (i = 0; i < 4; i++) {
      var p = parts[i];
      if (!/^[0-9]{1,3}$/.test(p)) return null;
      if (p.length > 1 && p.charAt(0) === "0") return null;
      var v = parseInt(p, 10);
      if (v < 0 || v > 255) return null;
      octets.push(v);
    }
    var value =
      ((octets[0] << 24) >>> 0) + (octets[1] << 16) + (octets[2] << 8) + octets[3];
    return { octets: octets, value: value >>> 0 };
  }

  function v4FromInt(v) {
    v = v >>> 0;
    return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  }

  function v4String(v) {
    return v4FromInt(v).join(".");
  }

  function v4Dotted(v) {
    var out = [];
    var o = v4FromInt(v);
    var i;
    for (i = 0; i < 4; i++) {
      out.push(("00000000" + o[i].toString(2)).slice(-8));
    }
    return out.join(".");
  }

  /* ---------------------------------------------------------- IPv6 parsing */

  function isHexGroup(g) {
    return /^[0-9a-fA-F]{1,4}$/.test(g);
  }

  function parseIpv6(text) {
    var s = String(text == null ? "" : text).trim();
    if (!s) return null;
    var zone = "";
    var pct = s.indexOf("%");
    if (pct > -1) {
      zone = s.slice(pct + 1);
      s = s.slice(0, pct);
      if (!zone) return null;
    }
    if (s.indexOf(":") < 0) return null;

    var dbl = s.indexOf("::");
    if (dbl !== s.lastIndexOf("::")) return null;

    var left = dbl > -1 ? s.slice(0, dbl) : s;
    var right = dbl > -1 ? s.slice(dbl + 2) : null;

    var leftParts = left === "" ? [] : left.split(":");
    var rightParts = right === null || right === "" ? [] : right.split(":");

    /* an embedded IPv4 tail counts as two groups, so pull it out first */
    var v4 = null;
    var tail = right === null ? leftParts : rightParts;
    if (tail.length) {
      var cand = tail[tail.length - 1];
      if (cand.indexOf(".") > -1) {
        var p = parseIpv4(cand);
        if (!p) return null;
        v4 = p.octets;
        tail.pop();
      }
    }

    var i;
    for (i = 0; i < leftParts.length; i++) {
      if (!isHexGroup(leftParts[i])) return null;
    }
    for (i = 0; i < rightParts.length; i++) {
      if (!isHexGroup(rightParts[i])) return null;
    }

    var count = leftParts.length + rightParts.length + (v4 ? 2 : 0);
    if (dbl > -1) {
      if (count > 7) return null;
    } else if (count !== 8) {
      return null;
    }

    var groups = [];
    for (i = 0; i < leftParts.length; i++) groups.push(parseInt(leftParts[i], 16));
    if (dbl > -1) {
      var zeros = 8 - count;
      for (i = 0; i < zeros; i++) groups.push(0);
    }
    for (i = 0; i < rightParts.length; i++) groups.push(parseInt(rightParts[i], 16));
    if (v4) groups.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]);

    return { groups: groups, zone: zone };
  }

  function hex4(n) {
    var s = n.toString(16).toLowerCase();
    while (s.length < 4) s = "0" + s;
    return s;
  }

  function expanded6(groups) {
    return groups.map(hex4).join(":");
  }

  /* RFC 5952 canonical form: lower case, no leading zeros, longest zero run */
  function hexTrim(n) {
    return n === 0 ? "0" : n.toString(16).toLowerCase();
  }

  function compress6(groups) {
    var bestStart = -1;
    var bestLen = 0;
    var run = 0;
    var i;
    for (i = 0; i < groups.length; i++) {
      if (groups[i] === 0) {
        run++;
        if (run > bestLen) {
          bestLen = run;
          bestStart = i - run + 1;
        }
      } else {
        run = 0;
      }
    }
    if (bestLen < 2) return groups.map(hexTrim).join(":");
    var head = [];
    for (i = 0; i < bestStart; i++) head.push(hexTrim(groups[i]));
    var tail = [];
    for (i = bestStart + bestLen; i < groups.length; i++) tail.push(hexTrim(groups[i]));
    var out = head.join(":");
    if (tail.length) out += "::" + tail.join(":");
    else out += "::";
    return out;
  }

  function binary6(groups) {
    var out = [];
    var i;
    for (i = 0; i < groups.length; i++) {
      out.push(("0000000000000000" + groups[i].toString(2)).slice(-16));
    }
    return out.join(" ");
  }

  function bytes6(groups) {
    var out = [];
    var i;
    for (i = 0; i < groups.length; i++) {
      out.push(hex4(groups[i]).slice(0, 2));
      out.push(hex4(groups[i]).slice(2));
    }
    return out.join(" ");
  }

  function allZero(groups) {
    for (var i = 0; i < groups.length; i++) if (groups[i] !== 0) return false;
    return true;
  }

  /* ------------------------------------------------------ classification */

  function inV4(v, cidr) {
    var bits = cidr.split("/")[1] * 1;
    var mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    var base = parseIpv4(cidr.split("/")[0]).value;
    return ((v & mask) >>> 0) === ((base & mask) >>> 0);
  }

  var V4_TABLE = [
    { cidr: "0.0.0.0/8", type: "reserved", scope: "reserved", note: "this network, RFC 1122" },
    { cidr: "10.0.0.0/8", type: "private", scope: "private", note: "RFC 1918 private network" },
    { cidr: "100.64.0.0/10", type: "shared", scope: "shared", note: "carrier grade NAT, RFC 6598" },
    { cidr: "127.0.0.0/8", type: "loopback", scope: "host", note: "loopback, RFC 1122" },
    { cidr: "169.254.0.0/16", type: "link-local", scope: "link", note: "APIPA link-local, RFC 3927" },
    { cidr: "172.16.0.0/12", type: "private", scope: "private", note: "RFC 1918 private network" },
    { cidr: "192.0.0.0/24", type: "reserved", scope: "reserved", note: "IETF protocol assignments" },
    { cidr: "192.0.2.0/24", type: "documentation", scope: "reserved", note: "TEST-NET-1, RFC 5737" },
    { cidr: "192.88.99.0/24", type: "reserved", scope: "reserved", note: "6to4 relay anycast, deprecated" },
    { cidr: "192.168.0.0/16", type: "private", scope: "private", note: "RFC 1918 private network" },
    { cidr: "198.18.0.0/15", type: "benchmark", scope: "reserved", note: "network benchmarking, RFC 2544" },
    { cidr: "198.51.100.0/24", type: "documentation", scope: "reserved", note: "TEST-NET-2, RFC 5737" },
    { cidr: "203.0.113.0/24", type: "documentation", scope: "reserved", note: "TEST-NET-3, RFC 5737" },
    { cidr: "224.0.0.0/4", type: "multicast", scope: "network", note: "multicast, RFC 5771" },
    { cidr: "240.0.0.0/4", type: "reserved", scope: "reserved", note: "reserved for future use" }
  ];

  function classifyV4(v) {
    var i;
    for (i = 0; i < V4_TABLE.length; i++) {
      if (inV4(v, V4_TABLE[i].cidr)) {
        return {
          type: V4_TABLE[i].type,
          scope: V4_TABLE[i].scope,
          note: V4_TABLE[i].note,
          range: V4_TABLE[i].cidr
        };
      }
    }
    if (v === 0xffffffff) {
      return { type: "broadcast", scope: "link", note: "limited broadcast address", range: "255.255.255.255/32" };
    }
    return { type: "public", scope: "global", note: "routable on the public internet", range: "" };
  }

  var V6_TABLE = [
    { prefix: "::", len: 0, type: "unspecified", scope: "reserved", note: "unspecified address, RFC 4291" },
    { prefix: "::1", len: 128, type: "loopback", scope: "host", note: "loopback address" },
    { prefix: "::ffff:0:0", len: 96, type: "IPv4-mapped", scope: "reserved", note: "IPv4-mapped, RFC 4291" },
    { prefix: "64:ff9b::", len: 96, type: "IPv4-IPv6", scope: "global", note: "translation prefix, RFC 6052" },
    { prefix: "100::", len: 64, type: "discard", scope: "reserved", note: "discard-only, RFC 6666" },
    { prefix: "2001:db8::", len: 32, type: "documentation", scope: "reserved", note: "documentation, RFC 3849" },
    { prefix: "2001::", len: 32, type: "Teredo", scope: "global", note: "Teredo tunnelling, RFC 4380" },
    { prefix: "2002::", len: 16, type: "6to4", scope: "global", note: "6to4, RFC 3056" },
    { prefix: "fc00::", len: 7, type: "unique local", scope: "site", note: "unique local address, RFC 4193" },
    { prefix: "fe80::", len: 10, type: "link-local", scope: "link", note: "link-local unicast, RFC 4291" },
    { prefix: "ff00::", len: 8, type: "multicast", scope: "network", note: "multicast, RFC 4291" }
  ];

  function matchPrefix6(groups, prefix, len) {
    var bits = len;
    var i;
    for (i = 0; i < groups.length && bits > 0; i++) {
      var take = bits >= 16 ? 16 : bits;
      var mask = take === 16 ? 0xffff : (0xffff << (16 - take)) & 0xffff;
      if ((groups[i] & mask) !== (prefix[i] & mask)) return false;
      bits -= take;
    }
    return true;
  }

  function classifyV6(groups) {
    var i;
    for (i = 0; i < V6_TABLE.length; i++) {
      var p = parseIpv6(V6_TABLE[i].prefix);
      if (!p) continue;
      if (matchPrefix6(groups, p.groups, V6_TABLE[i].len)) {
        if (V6_TABLE[i].prefix === "::" && !allZero(groups)) continue;
        if (V6_TABLE[i].prefix === "::1" && !(groups[7] === 1 && allZero(groups.slice(0, 7)))) continue;
        return {
          type: V6_TABLE[i].type,
          scope: V6_TABLE[i].scope,
          note: V6_TABLE[i].note,
          range: V6_TABLE[i].prefix + "/" + V6_TABLE[i].len
        };
      }
    }
    if ((groups[0] & 0xe000) === 0x2000) {
      return { type: "global unicast", scope: "global", note: "global unicast, RFC 4291", range: "2000::/3" };
    }
    return { type: "reserved", scope: "reserved", note: "not in the public unicast space", range: "" };
  }

  /* ------------------------------------------------------------- rendering */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Address</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ipc-in"><span>IPv4 or IPv6</span><b id="ipc-state">—</b></label>' +
      '<input class="inp" id="ipc-in" type="text" value="192.168.1.10" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="192.168.1.10 or 2001:db8::1">' +
      '<p class="hint">IPv4 must be four plain numbers with no leading zeros. IPv6 accepts ' +
      "the <code>::</code> shorthand and a trailing IPv4 address.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="ipc-samples"></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>what gets checked</span></div>' +
      '<ul class="fb" id="ipc-checks">' +
      "<li>four octets, each 0 to 255</li>" +
      "<li>no leading zeros, so 010.1.1.1 is refused</li>" +
      "<li>eight groups of four hex digits for IPv6</li>" +
      "<li>one <code>::</code> run, replaced by at least one zero group</li>" +
      "<li>an embedded IPv4 tail counts as two groups</li>" +
      "</ul>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ipc-copy">copy all</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="statgrid" id="ipc-stats">' +
      '<div class="stat stat--sig"><span>version</span><b id="ipc-version">—</b></div>' +
      '<div class="stat"><span>family</span><b id="ipc-family">—</b></div>' +
      '<div class="stat"><span>type</span><b id="ipc-type">—</b></div>' +
      '<div class="stat"><span>scope</span><b id="ipc-scope">—</b></div>' +
      "</div>" +
      '<div id="ipc-rows" style="margin-top:14px"></div>' +
      "</div>" +
      '<div class="pane-h"><b>Special ranges</b><span id="ipc-table-head" class="dat">IPv4</span></div>' +
      '<div class="pane-b" id="ipc-table"></div>' +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#ipc-in"),
      state: root.querySelector("#ipc-state"),
      samples: root.querySelector("#ipc-samples"),
      version: root.querySelector("#ipc-version"),
      family: root.querySelector("#ipc-family"),
      type: root.querySelector("#ipc-type"),
      scope: root.querySelector("#ipc-scope"),
      rows: root.querySelector("#ipc-rows"),
      table: root.querySelector("#ipc-table"),
      tableHead: root.querySelector("#ipc-table-head"),
      copy: root.querySelector("#ipc-copy")
    };

    var current = null;

    el.samples.innerHTML = SAMPLES.map(function (s) {
      return '<button type="button" data-sample="' + TK.esc(s) + '">' + TK.esc(s) + "</button>";
    }).join("");

    function row(label, value, id) {
      return (
        '<div class="out-line"><span>' + TK.esc(label) + "</span>" +
        '<b class="mono" style="color:var(--ink)" id="' + id + '">' + TK.esc(value) + "</b>" +
        '<button class="copy" type="button" data-copy="' + TK.esc(value) + '">copy</button></div>'
      );
    }

    function paintTable(family) {
      if (family === 6) {
        el.tableHead.textContent = "IPv6";
        el.table.innerHTML =
          '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
          "<th>prefix</th><th>type</th><th>scope</th></tr></thead><tbody>" +
          V6_TABLE.concat([
            { prefix: "2000::", len: 3, type: "global unicast", scope: "global", note: "global unicast" }
          ])
            .map(function (r) {
              return (
                "<tr><td>" + TK.esc(r.prefix + "/" + r.len) + "</td><td>" + TK.esc(r.type) +
                "</td><td>" + TK.esc(r.scope) + "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table></div>";
      } else {
        el.tableHead.textContent = "IPv4";
        el.table.innerHTML =
          '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
          "<th>range</th><th>type</th><th>scope</th></tr></thead><tbody>" +
          V4_TABLE.concat([
            { cidr: "255.255.255.255/32", type: "broadcast", scope: "link", note: "limited broadcast" }
          ])
            .map(function (r) {
              return (
                "<tr><td>" + TK.esc(r.cidr) + "</td><td>" + TK.esc(r.type) +
                "</td><td>" + TK.esc(r.scope) + "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table></div>";
      }
    }

    function paint() {
      var text = el.input.value.trim();

      if (!text) {
        current = null;
        el.state.textContent = "empty";
        el.state.style.color = "var(--ink-faint)";
        el.version.textContent = el.family.textContent = el.type.textContent = el.scope.textContent = "—";
        el.rows.innerHTML = '<div class="callout">Type an address to check it.</div>';
        paintTable(4);
        return;
      }

      var v4 = parseIpv4(text);
      var v6 = v4 ? null : parseIpv6(text);

      if (!v4 && !v6) {
        current = null;
        el.state.textContent = "invalid";
        el.state.style.color = "var(--bad)";
        el.version.textContent = el.family.textContent = el.type.textContent = el.scope.textContent = "—";
        el.rows.innerHTML =
          '<div class="callout" data-tone="bad">That is not a valid IP address. ' +
          "IPv4 needs four numbers from 0 to 255 with no leading zeros. IPv6 needs " +
          "eight groups of hex digits, or the <code>::</code> shorthand for a run of zero groups." +
          "</div>";
        paintTable(4);
        return;
      }

      var data;
      if (v4) {
        var c4 = classifyV4(v4.value);
        data = {
          version: "4",
          family: "IPv4",
          type: c4.type,
          scope: c4.scope,
          note: c4.note,
          range: c4.range,
          expanded: v4String(v4.value),
          compressed: v4String(v4.value),
          binary: v4Dotted(v4.value),
          bytes: v4FromInt(v4.value)
            .map(function (b) {
              return ("0" + b.toString(16)).slice(-2);
            })
            .join(" "),
          decimal: String(v4.value),
          zone: "",
          kind: 4
        };
      } else {
        var c6 = classifyV6(v6.groups);
        data = {
          version: "6",
          family: "IPv6",
          type: c6.type,
          scope: c6.scope,
          note: c6.note,
          range: c6.range,
          expanded: expanded6(v6.groups),
          compressed: compress6(v6.groups),
          binary: binary6(v6.groups),
          bytes: bytes6(v6.groups),
          decimal: "",
          zone: v6.zone,
          kind: 6
        };
      }

      current = data;
      el.state.textContent = data.kind === 4 ? "IPv4" : "IPv6";
      el.state.style.color = "var(--ok)";
      el.version.textContent = data.version;
      el.family.textContent = data.family;
      el.type.textContent = data.type;
      el.scope.textContent = data.scope;

      var html =
        row("expanded form", data.expanded, "ipc-expanded") +
        row("canonical form", data.compressed, "ipc-compressed") +
        row("binary", data.binary, "ipc-binary") +
        row("bytes", data.bytes, "ipc-bytes");
      if (data.kind === 4) {
        html += row("integer value", data.decimal, "ipc-decimal");
        html += row("legacy class", legacy(v4), "ipc-class");
      } else {
        html += row("zero groups", countZeros(v6.groups) + " of 8", "ipc-zeros");
        if (data.zone) html += row("zone id", data.zone, "ipc-zone");
      }
      html +=
        '<div class="out-line"><span>why</span>' +
        '<b class="mono" id="ipc-note" style="color:var(--ink)">' + TK.esc(data.note) + "</b></div>";
      if (data.range) {
        html +=
          '<div class="out-line"><span>belongs to</span>' +
          '<b class="mono" id="ipc-range" style="color:var(--ink)">' + TK.esc(data.range) + "</b></div>";
      }
      el.rows.innerHTML = html;

      paintTable(data.kind);
    }

    function legacy(ip) {
      var first = ip.octets[0];
      var letter = first < 1 ? "E" : first <= 126 ? "A" : first <= 191 ? "B" : first <= 223 ? "C" : first <= 239 ? "D" : "E";
      return letter + " class";
    }

    function countZeros(groups) {
      var n = 0;
      for (var i = 0; i < groups.length; i++) if (groups[i] === 0) n++;
      return n;
    }

    el.input.addEventListener("input", TK.debounce(paint, 90));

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
      var text = [
        "version: " + current.version,
        "family: " + current.family,
        "type: " + current.type,
        "scope: " + current.scope,
        "expanded: " + current.expanded,
        "canonical: " + current.compressed,
        "binary: " + current.binary
      ].join("\n");
      TK.copy(text).then(
        function () {
          TK.toast("Address details copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>Strict on purpose.</b> IPv4 is checked as four decimal octets, each " +
    "0 to 255, with no leading zeros. The dotted forms people often see, such " +
    "as <code>010.1.1.1</code> or the shortened <code>1.2.3</code>, are " +
    "ambiguous: some stacks read them as octal and others as decimal, so a " +
    "strict parser refuses them. IPv6 follows RFC 4291, which means eight " +
    "groups of four hex digits, one optional <code>::</code> run that stands " +
    "for at least one group of zeros, and an optional trailing IPv4 address " +
    "that counts as the last two groups.</p>" +
    "<p><b>Reading the output.</b> The expanded form writes all eight groups " +
    "with leading zeros. The canonical form applies RFC 5952: lower case, no " +
    "leading zeros, and the longest run of zero groups collapsed to " +
    "<code>::</code>. The binary form is the raw bits, which is what the " +
    "address actually is on the wire.</p>" +
    "<p><b>Scope.</b> The type says what the address is: private, public, " +
    "loopback, link-local, multicast and the rest. The scope says how far it " +
    "travels: host, link, site, network or global. A link-local IPv6 address " +
    "is only valid on its own link, while a unique local address is meant to " +
    "stay inside one site.</p>" +
    "<p><b>Privacy.</b> Nothing leaves the page. The check runs in your browser.</p>";

  TK.mount("ip-check", render);
})();
