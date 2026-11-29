/* ==========================================================================
   Devstackio Tools — Subnet Visualizer
   Visual map of CIDR blocks showing network, broadcast, usable range,
   and VLSM breakdown. Interactive IPv4/IPv6 subnet visualization.
   ========================================================================== */

(function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function ipToInt(ip) {
    var parts = ip.split(".");
    if (parts.length !== 4) return null;
    return ((parseInt(parts[0]) << 24) |
            (parseInt(parts[1]) << 16) |
            (parseInt(parts[2]) << 8) |
            parseInt(parts[3])) >>> 0;
  }

  function intToIp(int) {
    return [(int >>> 24) & 255, (int >>> 16) & 255, (int >>> 8) & 255, int & 255].join(".");
  }

  function cidrToMask(prefix) {
    if (prefix < 0 || prefix > 32) return 0;
    return prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  }

  function maskToPrefix(mask) {
    var prefix = 0;
    for (var i = 0; i < 32; i++) {
      if (mask & (1 << (31 - i))) prefix++;
      else break;
    }
    return prefix;
  }

  function parseInput(input) {
    var match = input.trim().match(/^(\d{1,3}(?:\.\d{1,3}){3})(?:\/(\d{1,2}))?$/);
    if (!match) return null;
    var ip = match[1];
    var prefix = match[2] ? parseInt(match[2]) : 24;
    if (prefix < 0 || prefix > 32) return null;
    var parts = ip.split(".");
    for (var i = 0; i < 4; i++) {
      var n = parseInt(parts[i]);
      if (isNaN(n) || n < 0 || n > 255) return null;
    }
    return { ip: ip, prefix: prefix };
  }

  function calculateSubnet(ip, prefix) {
    var ipInt = ipToInt(ip);
    var mask = cidrToMask(prefix);
    var network = ipInt & mask;
    var broadcast = network | (~mask >>> 0);
    var firstHost = network + 1;
    var lastHost = broadcast - 1;
    var totalHosts = (1 << (32 - prefix)) >>> 0;
    var usableHosts = totalHosts > 2 ? totalHosts - 2 : (totalHosts === 2 ? 2 : 1);

    return {
      network: intToIp(network),
      broadcast: intToIp(broadcast),
      firstHost: usableHosts > 0 ? intToIp(firstHost) : "—",
      lastHost: usableHosts > 0 ? intToIp(lastHost) : "—",
      totalHosts: totalHosts,
      usableHosts: usableHosts,
      mask: intToIp(mask),
      wildcard: intToIp(~mask >>> 0),
      prefix: prefix,
      class: getIpClass(ipInt)
    };
  }

  function getIpClass(ipInt) {
    var first = (ipInt >>> 24) & 255;
    if (first < 128) return "A";
    if (first < 192) return "B";
    if (first < 224) return "C";
    if (first < 240) return "D (Multicast)";
    return "E (Reserved)";
  }

  function generateVLSM(networkInt, prefix, requirements) {
    var results = [];
    var current = networkInt;
    var remaining = (1 << (32 - prefix)) >>> 0;

    requirements.sort(function(a, b) { return b.hosts - a.hosts; });

    for (var i = 0; i < requirements.length; i++) {
      var need = requirements[i].hosts + 2;
      var newPrefix = 32 - Math.ceil(Math.log2(need));
      if (newPrefix < 0) newPrefix = 0;
      if (newPrefix > 32) newPrefix = 32;

      var blockSize = (1 << (32 - newPrefix)) >>> 0;
      if (current + blockSize - 1 > networkInt + (1 << (32 - prefix)) - 1) {
        results.push({ name: requirements[i].name, error: "Insufficient address space" });
        continue;
      }

      var mask = cidrToMask(newPrefix);
      var network = current & mask;
      var broadcast = network | (~mask >>> 0);
      var first = network + 1;
      var last = broadcast - 1;
      var usable = blockSize > 2 ? blockSize - 2 : (blockSize === 2 ? 2 : 1);

      results.push({
        name: requirements[i].name,
        prefix: newPrefix,
        network: intToIp(network),
        broadcast: intToIp(broadcast),
        firstHost: usable > 0 ? intToIp(first) : "—",
        lastHost: usable > 0 ? intToIp(last) : "—",
        totalHosts: blockSize,
        usableHosts: usable,
        mask: intToIp(mask)
      });

      current += blockSize;
      remaining -= blockSize;
    }

    if (remaining > 0) {
      var lastPrefix = prefix;
      var lastMask = cidrToMask(lastPrefix);
      var lastNetwork = current & lastMask;
      var lastBroadcast = lastNetwork | (~lastMask >>> 0);
      results.push({
        name: "Remaining",
        prefix: lastPrefix,
        network: intToIp(lastNetwork),
        broadcast: intToIp(lastBroadcast),
        firstHost: intToIp(lastNetwork + 1),
        lastHost: intToIp(lastBroadcast - 1),
        totalHosts: remaining,
        usableHosts: remaining > 2 ? remaining - 2 : (remaining === 2 ? 2 : 1),
        mask: intToIp(lastMask)
      });
    }

    return results;
  }

  function renderBinary(ip, prefix) {
    var int = ipToInt(ip);
    var mask = cidrToMask(prefix);
    var bin = "";
    for (var i = 31; i >= 0; i--) {
      bin += (int >> i) & 1;
      if (i % 8 === 0 && i !== 0) bin += " ";
    }
    var maskBin = "";
    for (var j = 31; j >= 0; j--) {
      maskBin += (mask >> j) & 1;
      if (j % 8 === 0 && j !== 0) maskBin += " ";
    }
    return { ipBin: bin, maskBin: maskBin };
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="sv-ip"><span>IP address / CIDR</span></label>' +
      '<input class="inp" id="sv-ip" type="text" placeholder="192.168.1.0/24">' +
      '<p class="hint">Enter IP with prefix (e.g., 192.168.1.0/24) or just IP for /24 default.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="sv-mode"><span>mode</span></label>' +
      '<select class="sel" id="sv-mode">' +
      '<option value="single">Single Subnet</option>' +
      '<option value="vlsm">VLSM Breakdown</option>' +
      '</select>' +
      '</div>' +

      '<div id="sv-vlsm-wrapper" hidden>' +
      '<div class="field">' +
      '<label class="lbl" for="sv-vlsm-count"><span>number of subnets</span></label>' +
      '<input class="inp" id="sv-vlsm-count" type="number" min="1" max="20" value="3">' +
      '</div>' +
      '<div id="sv-vlsm-requirements"></div>' +
      '<button class="btn btn--primary btn--sm" type="button" id="sv-vlsm-generate" style="margin-top:8px">Generate Requirements</button>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="sv-calc">Calculate</button>' +
      '<button class="btn" type="button" id="sv-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="sv-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Calculations are for planning purposes. Verify with network equipment before deployment.' +
      '</div>' +

      '</div>' +
      '</div>' +

      '<div class="pane">' +
       '<div class="pane-h"><b>Results</b><button class="btn btn--sm" type="button" id="sv-copy">Copy results</button></div>' +
      '<div class="pane-b">' +

      '<div class="callout" data-tone="warn" id="sv-empty">' +
      'Enter an IP address and click Calculate.' +
      '</div>' +

      '<div class="statgrid" id="sv-summary" hidden>' +
      '<div class="stat"><span>Network</span><b id="sv-network">—</b></div>' +
      '<div class="stat"><span>Broadcast</span><b id="sv-broadcast">—</b></div>' +
      '<div class="stat"><span>First Host</span><b id="sv-first">—</b></div>' +
      '<div class="stat"><span>Last Host</span><b id="sv-last">—</b></div>' +
      '<div class="stat"><span>Usable Hosts</span><b id="sv-usable">—</b></div>' +
      '<div class="stat"><span>Subnet Mask</span><b id="sv-mask">—</b></div>' +
      '<div class="stat"><span>Wildcard</span><b id="sv-wildcard">—</b></div>' +
      '<div class="stat"><span>Total Hosts</span><b id="sv-total">—</b></div>' +
      '<div class="stat"><span>Prefix</span><b id="sv-prefix">—</b></div>' +
      '<div class="stat"><span>Class</span><b id="sv-class">—</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="sv-binary" hidden>' +
      '<strong>Binary Representation</strong>' +
      '<div class="statgrid">' +
      '<div class="stat"><span>IP</span><b id="sv-ip-bin" style="font-size:11px;word-break:break-all">—</b></div>' +
      '<div class="stat"><span>Mask</span><b id="sv-mask-bin" style="font-size:11px;word-break:break-all">—</b></div>' +
      '</div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="sv-vlsm-results" hidden>' +
      '<strong>VLSM Breakdown</strong>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Prefix</th><th>Network</th><th>Broadcast</th><th>Range</th><th>Usable</th></tr></thead><tbody id="sv-vlsm-body"></tbody></table></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="sv-subnet-list" hidden>' +
      '<strong>All Subnets (/24)</strong>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Network</th><th>Broadcast</th><th>Range</th><th>Usable</th></tr></thead><tbody id="sv-subnet-body"></tbody></table></div>' +
      '</div>' +

      '<div class="out" id="sv-output" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      ip: root.querySelector("#sv-ip"),
      mode: root.querySelector("#sv-mode"),
      vlsmWrapper: root.querySelector("#sv-vlsm-wrapper"),
      vlsmCount: root.querySelector("#sv-vlsm-count"),
      vlsmRequirements: root.querySelector("#sv-vlsm-requirements"),
      vlsmGenerate: root.querySelector("#sv-vlsm-generate"),
      calc: root.querySelector("#sv-calc"),
      reset: root.querySelector("#sv-reset"),
      disclaimer: root.querySelector("#sv-disclaimer"),
      empty: root.querySelector("#sv-empty"),
      summary: root.querySelector("#sv-summary"),
      network: root.querySelector("#sv-network"),
      broadcast: root.querySelector("#sv-broadcast"),
      first: root.querySelector("#sv-first"),
      last: root.querySelector("#sv-last"),
      usable: root.querySelector("#sv-usable"),
      mask: root.querySelector("#sv-mask"),
      wildcard: root.querySelector("#sv-wildcard"),
      total: root.querySelector("#sv-total"),
      prefix: root.querySelector("#sv-prefix"),
      classEl: root.querySelector("#sv-class"),
      binary: root.querySelector("#sv-binary"),
      ipBin: root.querySelector("#sv-ip-bin"),
      maskBin: root.querySelector("#sv-mask-bin"),
      vlsmResults: root.querySelector("#sv-vlsm-results"),
      vlsmBody: root.querySelector("#sv-vlsm-body"),
      subnetList: root.querySelector("#sv-subnet-list"),
      subnetBody: root.querySelector("#sv-subnet-body"),
      output: root.querySelector("#sv-output")
    };

    var vlsmInputs = [];

    function showSingle(result) {
      el.summary.hidden = false;
      el.network.textContent = result.network;
      el.broadcast.textContent = result.broadcast;
      el.first.textContent = result.firstHost;
      el.last.textContent = result.lastHost;
      el.usable.textContent = result.usableHosts.toLocaleString();
      el.mask.textContent = result.mask;
      el.wildcard.textContent = result.wildcard;
      el.total.textContent = result.totalHosts.toLocaleString();
      el.prefix.textContent = "/" + result.prefix;
      el.classEl.textContent = result.class;

      var bin = renderBinary(result.network, result.prefix);
      el.ipBin.textContent = bin.ipBin;
      el.maskBin.textContent = bin.maskBin;
      el.binary.hidden = false;
      el.disclaimer.hidden = false;
    }

    function showVLSM(vlsmResults) {
      var html = "";
      vlsmResults.forEach(function(r, i) {
        if (r.error) {
          html += '<tr style="color:var(--bad)"><td colspan="6">' + esc(r.name) + ': ' + esc(r.error) + '</td></tr>';
          return;
        }
        var range = r.firstHost + " - " + r.lastHost;
        html += '<tr>' +
          '<td>' + esc(r.name) + '</td>' +
          '<td>/'+ r.prefix +'</td>' +
          '<td>' + esc(r.network) + '</td>' +
          '<td>' + esc(r.broadcast) + '</td>' +
          '<td>' + esc(r.firstHost) + ' - ' + esc(r.lastHost) + '</td>' +
          '<td>' + r.usableHosts.toLocaleString() + '</td>' +
          '</tr>';
      });
      el.vlsmBody.innerHTML = html;
      el.vlsmResults.hidden = false;
    }

    function showSubnetList(result) {
      var networkInt = ipToInt(result.network);
      var mask = cidrToMask(result.prefix);
      var blockSize = (1 << (32 - result.prefix)) >>> 0;
      var subnetsPer24 = Math.max(1, 256 / blockSize);
      var total24 = Math.min(subnetsPer24, 16);

      var html = "";
      for (var i = 0; i < total24; i++) {
        var net = networkInt + i * blockSize;
        var bcast = net + blockSize - 1;
        var first = net + 1;
        var last = bcast - 1;
        var usable = blockSize > 2 ? blockSize - 2 : (blockSize === 2 ? 2 : 1);
        html += '<tr>' +
          '<td>' + (i + 1) + '</td>' +
          '<td>' + intToIp(net) + '</td>' +
          '<td>' + intToIp(bcast) + '</td>' +
          '<td>' + intToIp(first) + ' - ' + intToIp(last) + '</td>' +
          '<td>' + usable.toLocaleString() + '</td>' +
          '</tr>';
      }
      el.subnetBody.innerHTML = html;
      el.subnetList.hidden = false;
    }

    function generateVLSMInputs() {
      var count = parseInt(el.vlsmCount.value) || 3;
      var html = "";
      for (var i = 0; i < count; i++) {
        html += '<div class="grid2" style="margin-bottom:8px">' +
          '<div class="field"><label class="lbl" for="vlsm-name-' + i + '"><span>name</span></label><input class="inp" id="vlsm-name-' + i + '" type="text" placeholder="Subnet ' + (i+1) + '" value="Subnet ' + (i+1) + '"></div>' +
          '<div class="field"><label class="lbl" for="vlsm-hosts-' + i + '"><span>hosts needed</span></label><input class="inp" id="vlsm-hosts-' + i + '" type="number" min="1" max="1000000" value="' + (10 * (i+1)) + '"></div>' +
          '</div>';
      }
      el.vlsmRequirements.innerHTML = html;
    }

    function calculate() {
      var parsed = parseInput(el.ip.value);
      if (!parsed) {
        TK.toast("Enter a valid IP/CIDR (e.g., 192.168.1.0/24)");
        el.ip.focus();
        return;
      }

      var result = calculateSubnet(parsed.ip, parsed.prefix);
      showSingle(result);

      if (el.mode.value === "vlsm") {
        var requirements = [];
        var count = parseInt(el.vlsmCount.value) || 3;
        var valid = true;
        for (var i = 0; i < count; i++) {
          var name = root.querySelector("#vlsm-name-" + i).value.trim() || "Subnet " + (i+1);
          var hosts = parseInt(root.querySelector("#vlsm-hosts-" + i).value) || 0;
          if (hosts <= 0) {
            TK.toast("Hosts must be > 0 for " + name);
            valid = false;
            break;
          }
          requirements.push({ name: name, hosts: hosts });
        }
        if (!valid) return;

        var networkInt = ipToInt(parsed.ip) & cidrToMask(parsed.prefix);
        var vlsmResults = generateVLSM(networkInt, parsed.prefix, requirements);
        showVLSM(vlsmResults);
      }

      // Show /24 subnet list if prefix <= 24
      if (parsed.prefix <= 24) {
        var result = calculateSubnet(parsed.ip, parsed.prefix);
        showSubnetList(result);
      } else {
        el.subnetList.hidden = true;
      }
    }

    function reset() {
      el.ip.value = "";
      el.mode.value = "single";
      el.vlsmCount.value = "3";
      el.vlsmWrapper.hidden = true;
      el.vlsmRequirements.innerHTML = "";
      el.summary.hidden = true;
      el.binary.hidden = true;
      el.vlsmResults.hidden = true;
      el.subnetList.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
    }

    el.mode.addEventListener("change", function() {
      el.vlsmWrapper.hidden = (this.value !== "vlsm");
      if (!el.vlsmWrapper.hidden && el.vlsmRequirements.innerHTML === "") {
        generateVLSMInputs();
      }
    });

    el.vlsmCount.addEventListener("change", function() {
      if (el.mode.value === "vlsm") generateVLSMInputs();
    });

    el.vlsmGenerate.addEventListener("click", generateVLSMInputs);

    el.calc.addEventListener("click", calculate);
    root.querySelector("#sv-copy").addEventListener("click", function () {
      if (!el.summary.hidden) TK.copyFrom(this, this.closest(".pane").querySelector(".pane-b").innerText.trim());
    });
    el.reset.addEventListener("click", reset);

    el.ip.addEventListener("keydown", function(e) {
      if (e.key === "Enter") calculate();
    });

    el.disclaimer.hidden = true;
  }

  TK.mount("subnet-visualizer", render);
})();
