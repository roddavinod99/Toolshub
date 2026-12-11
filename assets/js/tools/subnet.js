/* ==========================================================================
   DevstackIO Tools — Subnet & CIDR calculator
   Mask arithmetic on a 32 bit unsigned integer, a classification table for
   the special IPv4 ranges, and an equal split of a network into N subnets.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLES = [
    "192.168.1.10/24",
    "10.0.0.0/8",
    "172.16.5.30/20",
    "203.0.113.7/27",
    "8.8.8.8/30"
  ];

  /* Special IPv4 ranges. Order matters, the first match wins. */
  var RANGES = [
    { cidr: "0.0.0.0/8", kind: "reserved", label: "reserved", note: "this network, RFC 1122" },
    { cidr: "10.0.0.0/8", kind: "private", label: "RFC 1918 private", note: "10.0.0.0 to 10.255.255.255" },
    { cidr: "100.64.0.0/10", kind: "shared", label: "shared address space", note: "carrier grade NAT, RFC 6598" },
    { cidr: "127.0.0.0/8", kind: "loopback", label: "loopback", note: "127.0.0.0 to 127.255.255.255" },
    { cidr: "169.254.0.0/16", kind: "link-local", label: "link-local", note: "APIPA, RFC 3927" },
    { cidr: "172.16.0.0/12", kind: "private", label: "RFC 1918 private", note: "172.16.0.0 to 172.31.255.255" },
    { cidr: "192.0.0.0/24", kind: "reserved", label: "reserved", note: "IETF protocol assignments, RFC 6890" },
    { cidr: "192.0.2.0/24", kind: "documentation", label: "documentation", note: "TEST-NET-1, RFC 5737" },
    { cidr: "192.88.99.0/24", kind: "reserved", label: "reserved", note: "6to4 relay anycast, deprecated" },
    { cidr: "192.168.0.0/16", kind: "private", label: "RFC 1918 private", note: "192.168.0.0 to 192.168.255.255" },
    { cidr: "198.18.0.0/15", kind: "benchmark", label: "benchmark", note: "network benchmarking, RFC 2544" },
    { cidr: "198.51.100.0/24", kind: "documentation", label: "documentation", note: "TEST-NET-2, RFC 5737" },
    { cidr: "203.0.113.0/24", kind: "documentation", label: "documentation", note: "TEST-NET-3, RFC 5737" },
    { cidr: "224.0.0.0/4", kind: "multicast", label: "multicast", note: "224.0.0.0 to 239.255.255.255" },
    { cidr: "240.0.0.0/4", kind: "reserved", label: "reserved", note: "reserved for future use" }
  ];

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
      ((octets[0] << 24) >>> 0) +
      (octets[1] << 16) +
      (octets[2] << 8) +
      octets[3];
    return { octets: octets, value: value >>> 0 };
  }

  function ipToString(v) {
    v = v >>> 0;
    return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].join(".");
  }

  function ipToDotted(v) {
    v = v >>> 0;
    var out = [];
    for (var i = 3; i >= 0; i--) {
      out.push(("00000000" + ((v >>> (i * 8)) & 255).toString(2)).slice(-8));
    }
    return out.join(".");
  }

  function maskFromPrefix(prefix) {
    if (prefix <= 0) return 0;
    return (0xffffffff << (32 - prefix)) >>> 0;
  }

  function legacyClass(first) {
    if (first < 1) return "E";
    if (first <= 126) return "A";
    if (first <= 191) return "B";
    if (first <= 223) return "C";
    if (first <= 239) return "D";
    return "E";
  }

  function classify(v) {
    var i;
    for (i = 0; i < RANGES.length; i++) {
      var r = RANGES[i];
      var m = maskFromPrefix(r.cidr.split("/")[1] * 1);
      if ((v & m) >>> 0 === (parseIpv4(r.cidr.split("/")[0]).value & m) >>> 0) {
        return { kind: r.kind, label: r.label, note: r.note, cidr: r.cidr };
      }
    }
    if (v === 0xffffffff) {
      return { kind: "broadcast", label: "limited broadcast", note: "255.255.255.255", cidr: "255.255.255.255/32" };
    }
    return { kind: "public", label: "public", note: "routable on the public internet", cidr: "" };
  }

  function analyze(ipText, prefix) {
    var ip = parseIpv4(ipText);
    if (!ip) {
      return {
        error:
          "That is not a valid IPv4 address. Use four dot separated numbers, " +
          "each 0 to 255, with no leading zeros."
      };
    }
    if (isNaN(prefix) || prefix < 0 || prefix > 32) {
      return { error: "The prefix length must be a whole number from 0 to 32." };
    }

    var mask = maskFromPrefix(prefix);
    var wild = (~mask) >>> 0;
    var net = (ip.value & mask) >>> 0;
    var bcast = (net | wild) >>> 0;
    var total = Math.pow(2, 32 - prefix);
    var hostBits = 32 - prefix;
    var noBroadcast = prefix >= 31;

    var first = noBroadcast ? net : (net + 1) >>> 0;
    var last = noBroadcast ? bcast : (bcast - 1) >>> 0;
    var usable = noBroadcast ? total : total - 2;

    var cls = classify(ip.value);

    return {
      ip: ip,
      prefix: prefix,
      mask: mask,
      wild: wild,
      net: net,
      bcast: bcast,
      first: first,
      last: last,
      total: total,
      usable: usable,
      hostBits: hostBits,
      noBroadcast: noBroadcast,
      netStr: ipToString(net),
      bcastStr: ipToString(bcast),
      maskStr: ipToString(mask),
      wildStr: ipToString(wild),
      firstStr: ipToString(first),
      lastStr: ipToString(last),
      ipStr: ipToString(ip.value),
      binIp: ipToDotted(ip.value),
      binMask: ipToDotted(mask),
      binWild: ipToDotted(wild),
      cls: cls,
      legacy: legacyClass(ip.octets[0]),
      isNet: ip.value === net,
      isBcast: ip.value === bcast
    };
  }

  function splitInto(a, n) {
    var bitsNeeded = 0;
    var count = 1;
    while (count < n) {
      count *= 2;
      bitsNeeded++;
    }
    var newPrefix = a.prefix + bitsNeeded;
    if (newPrefix > 32) {
      return {
        error:
          "Splitting a /" + a.prefix + " into " + n + " equal subnets needs /" +
          newPrefix + ", which does not exist in IPv4."
      };
    }
    var size = Math.pow(2, 32 - newPrefix);
    var list = [];
    var i;
    for (i = 0; i < count; i++) {
      var net = (a.net + i * size) >>> 0;
      var bcast = (net + size - 1) >>> 0;
      var noBc = newPrefix >= 31;
      list.push({
        n: i + 1,
        cidr: ipToString(net) + "/" + newPrefix,
        net: ipToString(net),
        bcast: ipToString(bcast),
        first: ipToString(noBc ? net : (net + 1) >>> 0),
        last: ipToString(noBc ? bcast : (bcast - 1) >>> 0),
        usable: noBc ? size : size - 2,
        mask: ipToString(maskFromPrefix(newPrefix))
      });
    }
    return {
      newPrefix: newPrefix,
      count: count,
      size: size,
      list: list,
      mask: ipToString(maskFromPrefix(newPrefix))
    };
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Network</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="subnet-ip"><span>address</span><b id="subnet-state">—</b></label>' +
      '<input class="inp" id="subnet-ip" type="text" value="192.168.1.10/24" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="192.168.1.10 or 192.168.1.10/24">' +
      '<p class="hint">IPv4 only. A prefix in the address field fills the prefix box.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="subnet-prefix"><span>prefix length</span><b id="subnet-prefix-note">/24</b></label>' +
      '<input class="inp" id="subnet-prefix" type="number" min="0" max="32" step="1" value="24">' +
      '<p class="hint">0 to 32. 24 is the usual size for a small LAN.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>mode</span></div>' +
      '<div class="seg" id="subnet-mode">' +
      '<button type="button" id="subnet-mode-one" data-mode="one" aria-pressed="true">single</button>' +
      '<button type="button" id="subnet-mode-split" data-mode="split" aria-pressed="false">split</button>' +
      "</div>" +
      "</div>" +
      '<div class="field" id="subnet-split-field" style="display:none">' +
      '<label class="lbl" for="subnet-split-n"><span>equal subnets</span><b id="subnet-split-note">4</b></label>' +
      '<input class="inp" id="subnet-split-n" type="number" min="1" max="1024" step="1" value="4">' +
      '<p class="hint">The network is cut into the next power of two of equal pieces.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="subnet-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="subnet-copy">copy all</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="statgrid" id="subnet-stats">' +
      '<div class="stat stat--sig"><span>prefix</span><b id="subnet-s-prefix">—</b></div>' +
      '<div class="stat"><span>total addresses</span><b id="subnet-s-total">—</b></div>' +
      '<div class="stat"><span>usable hosts</span><b id="subnet-s-usable">—</b></div>' +
      '<div class="stat"><span>legacy class</span><b id="subnet-s-class">—</b></div>' +
      "</div>" +
      '<div id="subnet-rows" style="margin-top:14px"></div>' +
      "</div>" +
      '<div class="pane-h"><b>Subnet plan</b><span id="subnet-split-head" class="dat">—</span></div>' +
      '<div class="pane-b" id="subnet-split-body"></div>' +
      "</div>" +
      "</div>";

    var el = {
      ip: root.querySelector("#subnet-ip"),
      prefix: root.querySelector("#subnet-prefix"),
      state: root.querySelector("#subnet-state"),
      prefixNote: root.querySelector("#subnet-prefix-note"),
      mode: root.querySelector("#subnet-mode"),
      modeOne: root.querySelector("#subnet-mode-one"),
      modeSplit: root.querySelector("#subnet-mode-split"),
      splitField: root.querySelector("#subnet-split-field"),
      splitN: root.querySelector("#subnet-split-n"),
      splitNote: root.querySelector("#subnet-split-note"),
      samples: root.querySelector("#subnet-samples"),
      sPrefix: root.querySelector("#subnet-s-prefix"),
      sTotal: root.querySelector("#subnet-s-total"),
      sUsable: root.querySelector("#subnet-s-usable"),
      sClass: root.querySelector("#subnet-s-class"),
      rows: root.querySelector("#subnet-rows"),
      splitHead: root.querySelector("#subnet-split-head"),
      splitBody: root.querySelector("#subnet-split-body"),
      copy: root.querySelector("#subnet-copy")
    };

    var mode = "one";
    var last = null;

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

    function paint() {
      var raw = el.ip.value;
      var ipText = raw;
      var prefixText = el.prefix.value;

      /* a slash inside the address moves the prefix into its own box */
      var slash = raw.indexOf("/");
      if (slash > -1) {
        ipText = raw.slice(0, slash);
        var tail = raw.slice(slash + 1).trim();
        if (/^\d{1,2}$/.test(tail)) {
          el.prefix.value = tail;
          prefixText = tail;
        }
      }

      var prefix = parseInt(prefixText, 10);
      var a = analyze(ipText, prefix);

      if (a.error) {
        last = null;
        el.state.textContent = "invalid";
        el.state.style.color = "var(--bad)";
        el.prefixNote.textContent = "/?";
        el.sPrefix.textContent = el.sTotal.textContent = el.sUsable.textContent = el.sClass.textContent = "—";
        el.rows.innerHTML =
          '<div class="callout" data-tone="bad">' + TK.esc(a.error) + "</div>";
        el.splitHead.textContent = "—";
        el.splitBody.innerHTML = "";
        return;
      }

      last = a;
      el.state.textContent = "ok";
      el.state.style.color = "var(--ok)";
      el.prefixNote.textContent = "/" + a.prefix;
      el.sPrefix.textContent = "/" + a.prefix;
      el.sTotal.textContent = TK.fmt(a.total);
      el.sUsable.textContent = TK.fmt(a.usable);
      el.sClass.textContent = a.legacy + (a.legacy === "A" || a.legacy === "B" || a.legacy === "C" ? " class" : "");

      var hostNote = a.noBroadcast
        ? "no network or broadcast address, every address is usable (RFC 3021)"
        : "the network and broadcast addresses are not usable for hosts";

      el.rows.innerHTML =
        row("network address", a.netStr, "subnet-net") +
        row("broadcast address", a.bcastStr, "subnet-bcast") +
        row("subnet mask", a.maskStr, "subnet-mask") +
        row("wildcard mask", a.wildStr, "subnet-wild") +
        row("first usable host", a.firstStr, "subnet-first") +
        row("last usable host", a.lastStr, "subnet-last") +
        row("address range", a.netStr + " to " + a.bcastStr, "subnet-range") +
        row("network in CIDR", a.netStr + "/" + a.prefix, "subnet-cidr") +
        row("host bits", a.hostBits + " bits, " + TK.fmt(a.usable) + " usable, " + hostNote, "subnet-bits") +
        row("address in binary", a.binIp, "subnet-bin-ip") +
        row("mask in binary", a.binMask, "subnet-bin-mask") +
        row("wildcard in binary", a.binWild, "subnet-bin-wild");

      var clsTone =
        a.cls.kind === "public" ? "" : ' style="color:var(--signal-text)"';
      el.rows.innerHTML +=
        '<div class="out-line"><span>address class</span>' +
        '<b class="mono"' + clsTone + ' id="subnet-class">' +
        TK.esc(a.cls.label) +
        "</b>" +
        '<button class="copy" type="button" data-copy="' + TK.esc(a.cls.label + " - " + a.cls.note) +
        '">copy</button></div>' +
        '<div class="out-line"><span>your address</span>' +
        '<b class="mono" id="subnet-role">' +
        TK.esc(a.isNet ? "this is the network address" : a.isBcast ? "this is the broadcast address" : "this is a usable host address") +
        "</b></div>";

      paintSplit(a);
    }

    function paintSplit(a) {
      if (mode !== "split") {
        el.splitHead.textContent = "single network";
        el.splitBody.innerHTML =
          '<p class="hint">Switch the mode to <b>split</b> to cut this network into equal subnets.</p>';
        return;
      }
      var n = parseInt(el.splitN.value, 10);
      if (isNaN(n) || n < 1) {
        el.splitHead.textContent = "—";
        el.splitBody.innerHTML =
          '<div class="callout" data-tone="bad">Enter how many equal subnets you want, at least one.</div>';
        return;
      }
      var sp = splitInto(a, n);
      if (sp.error) {
        el.splitHead.textContent = "—";
        el.splitBody.innerHTML = '<div class="callout" data-tone="bad">' + TK.esc(sp.error) + "</div>";
        return;
      }
      el.splitNote.textContent = String(sp.count);
      el.splitHead.textContent = "/" + a.prefix + " into " + sp.count + " x /" + sp.newPrefix;
      var shown = sp.list.slice(0, 64);
      var html =
        '<div class="out-line"><span>new prefix</span><b class="mono" id="subnet-split-prefix">/' +
        sp.newPrefix +
        "</b></div>" +
        '<div class="out-line"><span>new mask</span><b class="mono" id="subnet-split-mask">' +
        TK.esc(sp.mask) +
        "</b></div>" +
        '<div class="out-line"><span>addresses per subnet</span><b class="mono" id="subnet-split-size">' +
        TK.fmt(sp.size) +
        "</b></div>" +
        '<div class="tbl-wrap" style="margin-top:10px"><table class="tbl tbl--tight"><thead><tr>' +
        "<th>#</th><th>CIDR</th><th>network</th><th>broadcast</th><th>first host</th>" +
        '<th class="num">usable</th></tr></thead><tbody id="subnet-split-rows">';
      html += shown
        .map(function (s) {
          return (
            "<tr><td>" + s.n + "</td><td>" + TK.esc(s.cidr) + "</td><td>" + TK.esc(s.net) +
            "</td><td>" + TK.esc(s.bcast) + "</td><td>" + TK.esc(s.first) +
            '</td><td class="num">' + TK.fmt(s.usable) + "</td></tr>"
          );
        })
        .join("");
      html += "</tbody></table></div>";
      if (sp.list.length > shown.length) {
        html +=
          '<p class="hint">Showing the first ' + shown.length + " of " + sp.list.length +
          " subnets. Narrow the split to see the rest.</p>";
      }
      el.splitBody.innerHTML = html;
    }

    el.ip.addEventListener("input", TK.debounce(paint, 90));
    el.prefix.addEventListener("input", TK.debounce(paint, 90));
    el.splitN.addEventListener("input", TK.debounce(paint, 90));

    el.mode.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      mode = btn.getAttribute("data-mode");
      el.modeOne.setAttribute("aria-pressed", mode === "one" ? "true" : "false");
      el.modeSplit.setAttribute("aria-pressed", mode === "split" ? "true" : "false");
      el.splitField.style.display = mode === "split" ? "" : "none";
      paint();
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      var v = btn.getAttribute("data-sample");
      var sl = v.indexOf("/");
      if (sl > -1) {
        el.ip.value = v.slice(0, sl);
        el.prefix.value = v.slice(sl + 1);
      } else {
        el.ip.value = v;
      }
      paint();
    });

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      TK.copyFrom(btn, btn.getAttribute("data-copy"));
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var a = last;
      var text = [
        "network: " + a.netStr + "/" + a.prefix,
        "broadcast: " + a.bcastStr,
        "mask: " + a.maskStr,
        "wildcard: " + a.wildStr,
        "first host: " + a.firstStr,
        "last host: " + a.lastStr,
        "total addresses: " + a.total,
        "usable hosts: " + a.usable,
        "class: " + a.cls.label
      ].join("\n");
      TK.copy(text).then(
        function () {
          TK.toast("Subnet details copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>How the maths works.</b> IPv4 addresses are 32 bit numbers. A prefix " +
    "length <code>/n</code> means the top <code>n</code> bits are the network and " +
    "the remaining <code>32 - n</code> bits are host bits. The subnet mask is " +
    "those top bits set to one, the wildcard mask is the complement, and the " +
    "network address is the address AND the mask. Everything else follows: the " +
    "broadcast address ORs the wildcard mask in, the host range is the network " +
    "plus one up to the broadcast minus one, and the address count is " +
    "<code>2^(32 - n)</code>.</p>" +
    "<p><b>Edge cases.</b> A <code>/31</code> has no network or broadcast " +
    "address under RFC 3021, so both addresses are usable, and a <code>/32</code> " +
    "is a single host. The class shown next to the results is the old classful " +
    "letter from the first octet. The colour classification uses the IANA " +
    "special purpose registry, so 10/8, 172.16/12 and 192.168/16 read as " +
    "RFC 1918 private, 127/8 as loopback, 169.254/16 as link-local, 224/4 as " +
    "multicast and everything unlisted as public.</p>" +
    "<p><b>Splitting.</b> Cutting a network into <code>N</code> equal pieces " +
    "needs <code>ceil(log2 N)</code> extra bits, so the new prefix is longer " +
    "than the old one. A /24 cut into four gives four /26 networks of 64 " +
    "addresses each.</p>" +
    "<p><b>Privacy.</b> Nothing leaves the page. The calculation runs in your " +
    "browser.</p>";

  TK.mount("subnet", render);
})();
