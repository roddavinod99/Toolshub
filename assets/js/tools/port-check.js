/* ==========================================================================
   DevstackIO Tools — Port checker
   One opt-in HTTP request to the target host and port, plus a local table of
   the well known port numbers and what they are used for.
   ========================================================================== */

(function () {
  "use strict";

  /* Local reference. Nothing here is fetched, it is all in the file. */
  var PORTS = [
    { port: 20, proto: "TCP", use: "FTP data transfer" },
    { port: 21, proto: "TCP", use: "FTP control connection" },
    { port: 22, proto: "TCP", use: "SSH remote shell and SFTP" },
    { port: 23, proto: "TCP", use: "Telnet, clear text remote shell" },
    { port: 25, proto: "TCP", use: "SMTP, mail submission between servers" },
    { port: 53, proto: "UDP/TCP", use: "DNS, name resolution" },
    { port: 67, proto: "UDP", use: "DHCP server to client" },
    { port: 68, proto: "UDP", use: "DHCP client to server" },
    { port: 69, proto: "UDP", use: "TFTP, trivial file transfer" },
    { port: 79, proto: "TCP", use: "Finger, user lookup" },
    { port: 80, proto: "TCP", use: "HTTP, unencrypted web traffic" },
    { port: 110, proto: "TCP", use: "POP3, mail retrieval" },
    { port: 111, proto: "TCP/UDP", use: "RPCbind, portmap" },
    { port: 123, proto: "UDP", use: "NTP, network time" },
    { port: 135, proto: "TCP/UDP", use: "Microsoft RPC endpoint mapper" },
    { port: 137, proto: "UDP", use: "NetBIOS name service" },
    { port: 138, proto: "UDP", use: "NetBIOS datagram service" },
    { port: 139, proto: "TCP", use: "NetBIOS session service" },
    { port: 143, proto: "TCP", use: "IMAP, mail retrieval with folders" },
    { port: 161, proto: "UDP", use: "SNMP, network management" },
    { port: 162, proto: "UDP", use: "SNMP trap notifications" },
    { port: 179, proto: "TCP", use: "BGP, routing between networks" },
    { port: 389, proto: "TCP/UDP", use: "LDAP, directory queries" },
    { port: 443, proto: "TCP", use: "HTTPS, TLS encrypted web traffic" },
    { port: 445, proto: "TCP", use: "SMB, Windows file sharing" },
    { port: 465, proto: "TCP", use: "SMTPS, SMTP over TLS" },
    { port: 514, proto: "UDP", use: "Syslog" },
    { port: 587, proto: "TCP", use: "SMTP submission from a mail client" },
    { port: 631, proto: "TCP/UDP", use: "IPP, internet printing" },
    { port: 993, proto: "TCP", use: "IMAPS, IMAP over TLS" },
    { port: 995, proto: "TCP", use: "POP3S, POP3 over TLS" },
    { port: 1433, proto: "TCP", use: "Microsoft SQL Server" },
    { port: 1521, proto: "TCP", use: "Oracle database" },
    { port: 1723, proto: "TCP", use: "PPTP, VPN tunnel" },
    { port: 1883, proto: "TCP", use: "MQTT, message broker" },
    { port: 2049, proto: "TCP/UDP", use: "NFS, network file system" },
    { port: 2375, proto: "TCP", use: "Docker remote API, unencrypted" },
    { port: 3000, proto: "TCP", use: "Node development server, Grafana" },
    { port: 3128, proto: "TCP", use: "Squid forward proxy" },
    { port: 3306, proto: "TCP", use: "MySQL and MariaDB" },
    { port: 3389, proto: "TCP", use: "RDP, remote desktop" },
    { port: 4444, proto: "TCP", use: "Metasploit default listener" },
    { port: 5000, proto: "TCP", use: "UPnP and common development servers" },
    { port: 5432, proto: "TCP", use: "PostgreSQL" },
    { port: 5900, proto: "TCP", use: "VNC remote screen" },
    { port: 6379, proto: "TCP", use: "Redis" },
    { port: 8000, proto: "TCP", use: "HTTP alternative, common development server" },
    { port: 8080, proto: "TCP", use: "HTTP alternative, proxy, Tomcat" },
    { port: 8443, proto: "TCP", use: "HTTPS alternative" },
    { port: 8888, proto: "TCP", use: "HTTP alternative, Jupyter, development server" },
    { port: 9000, proto: "TCP", use: "PHP-FPM, SonarQube" },
    { port: 9090, proto: "TCP", use: "Prometheus, web based consoles" },
    { port: 9200, proto: "TCP", use: "Elasticsearch" },
    { port: 11211, proto: "TCP", use: "Memcached" },
    { port: 27017, proto: "TCP", use: "MongoDB" }
  ];

  /* The WHATWG bad port list. Browsers refuse to fetch these, so a check
     against one of them says nothing about the host. */
  var BLOCKED = [
    1, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23, 25, 37, 42, 43, 53, 69, 77,
    79, 87, 95, 101, 102, 103, 104, 109, 110, 111, 113, 115, 117, 119, 123, 135,
    137, 138, 139, 143, 161, 179, 389, 427, 465, 512, 513, 514, 515, 526, 530,
    531, 532, 540, 548, 554, 556, 563, 587, 601, 636, 993, 995, 2049, 3659, 4045,
    5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080
  ];

  var OUTCOMES = {
    reachable: {
      label: "reachable",
      tone: "ok",
      note: "The browser completed the connection. The port accepted a TCP session."
    },
    refused: {
      label: "refused",
      tone: "bad",
      note: "The host answered that it will not accept the connection. The port is closed, or a firewall rejected it."
    },
    timeout: {
      label: "timed out",
      tone: "warn",
      note: "No answer before the timeout. The host may be filtered, asleep, or the packets went nowhere."
    },
    dns: {
      label: "DNS failure",
      tone: "bad",
      note: "The name could not be turned into an address, so nothing was sent."
    },
    blocked: {
      label: "blocked by the browser",
      tone: "warn",
      note: "Browsers refuse to fetch this port, so the check was not run. The result would say nothing about the host."
    },
    error: {
      label: "could not run the check",
      tone: "bad",
      note: "The browser refused the request before it left the page."
    }
  };

  function isIpLiteral(host) {
    return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.indexOf(":") > -1;
  }

  function isSingleLabel(host) {
    return host.indexOf(".") < 0 && host.indexOf(":") < 0;
  }

  function urlFor(host, port) {
    var h = host.indexOf(":") > -1 ? "[" + host + "]" : host;
    return "http://" + h + ":" + port + "/";
  }

  function portInfo(port) {
    for (var i = 0; i < PORTS.length; i++) {
      if (PORTS[i].port === port) return PORTS[i];
    }
    return null;
  }

  function isBlocked(port) {
    return BLOCKED.indexOf(port) > -1;
  }

  function runProbe(host, port, timeoutMs) {
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var signal = ctrl ? ctrl.signal : undefined;
    var timer = null;

    if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) {
      signal = AbortSignal.timeout(timeoutMs);
    } else if (ctrl) {
      timer = setTimeout(function () {
        ctrl.abort();
      }, timeoutMs);
    }

    var started = Date.now();
    var url = urlFor(host, port);

    return fetch(url, { mode: "no-cors", signal: signal, cache: "no-store" })
      .then(function () {
        return { state: "reachable", ms: Date.now() - started, url: url };
      })
      .catch(function (err) {
        var ms = Date.now() - started;
        var name = err && err.name ? err.name : "";
        var msg = err && err.message ? err.message : String(err);
        if (name === "AbortError" || name === "TimeoutError" || /abort/i.test(msg)) {
          return { state: "timeout", ms: ms, url: url, message: msg };
        }
        if (isIpLiteral(host)) {
          return { state: "refused", ms: ms, url: url, message: msg };
        }
        if (isSingleLabel(host)) {
          return { state: "dns", ms: ms, url: url, message: msg };
        }
        return { state: "refused", ms: ms, url: url, message: msg };
      });
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Target</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ptc-host"><span>host</span><b id="ptc-host-state">—</b></label>' +
      '<input class="inp" id="ptc-host" type="text" value="example.com" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="example.com or 203.0.113.10">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ptc-port"><span>port</span><b id="ptc-port-state">—</b></label>' +
      '<input class="inp" id="ptc-port" type="number" min="1" max="65535" step="1" value="80">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ptc-timeout"><span>timeout</span><b id="ptc-timeout-state">5 s</b></label>' +
      '<input class="rng" id="ptc-timeout" type="range" min="2" max="20" step="1" value="5">' +
      '<p class="hint">How long the browser waits before it gives up on the connection.</p>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="ptc-check">check the port</button>' +
      "</div>" +
      '<div class="note" id="ptc-disclosure">' +
      "<b>What leaves this page.</b> Pressing the button sends one HTTP request " +
      "to the host and port you typed, from your browser. Nothing else is sent: " +
      "no analytics, no third party service, no copy of the text you typed. The " +
      "target host sees your IP address, because the request comes from you and " +
      "not from a server here." +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>what the result can mean</span></div>' +
      '<ul class="fb" id="ptc-legend"></ul>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="ptc-state" class="dat">not checked</span></div>' +
      '<div class="pane-b">' +
      '<div class="out-line"><span>request</span>' +
      '<b class="mono" id="ptc-url" style="color:var(--ink)">http://example.com:80/</b>' +
      '<button class="copy" type="button" id="ptc-url-copy" data-copy="http://example.com:80/">copy</button></div>' +
      '<div id="ptc-result" style="margin-top:10px"><div class="callout">No check yet. Type a host and a port, ' +
      "then press the button.</div></div>" +
      '<div class="statgrid" id="ptc-stats" style="margin-top:14px">' +
      '<div class="stat stat--sig"><span>outcome</span><b id="ptc-s-outcome">—</b></div>' +
      '<div class="stat"><span>time</span><b id="ptc-s-ms">—</b></div>' +
      '<div class="stat"><span>port</span><b id="ptc-s-port">—</b></div>' +
      '<div class="stat"><span>service</span><b id="ptc-s-service">—</b></div>' +
      "</div>" +
      '<div id="ptc-meaning" style="margin-top:14px"></div>' +
      "</div>" +
      '<div class="pane-h"><b>Well known ports</b>' +
      '<span id="ptc-count" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ptc-filter"><span>filter</span></label>' +
      '<input class="inp inp--sm" id="ptc-filter" type="text" autocomplete="off" ' +
      'spellcheck="false" placeholder="port number or service name">' +
      "</div>" +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      '<th class="num">port</th><th>proto</th><th>used for</th>' +
      "</tr></thead><tbody id=\"ptc-ports\"></tbody></table></div>" +
      '<p class="hint" id="ptc-blocked-note"></p>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      host: root.querySelector("#ptc-host"),
      port: root.querySelector("#ptc-port"),
      timeout: root.querySelector("#ptc-timeout"),
      hostState: root.querySelector("#ptc-host-state"),
      portState: root.querySelector("#ptc-port-state"),
      timeoutState: root.querySelector("#ptc-timeout-state"),
      check: root.querySelector("#ptc-check"),
      disclosure: root.querySelector("#ptc-disclosure"),
      legend: root.querySelector("#ptc-legend"),
      result: root.querySelector("#ptc-result"),
      url: root.querySelector("#ptc-url"),
      urlCopy: root.querySelector("#ptc-url-copy"),
      state: root.querySelector("#ptc-state"),
      sOutcome: root.querySelector("#ptc-s-outcome"),
      sMs: root.querySelector("#ptc-s-ms"),
      sPort: root.querySelector("#ptc-s-port"),
      sService: root.querySelector("#ptc-s-service"),
      meaning: root.querySelector("#ptc-meaning"),
      filter: root.querySelector("#ptc-filter"),
      ports: root.querySelector("#ptc-ports"),
      count: root.querySelector("#ptc-count"),
      blockedNote: root.querySelector("#ptc-blocked-note")
    };

    el.legend.innerHTML = ["reachable", "refused", "timeout", "dns", "blocked"]
      .map(function (k) {
        var o = OUTCOMES[k];
        return (
          '<li data-tone="' + (o.tone === "warn" ? "warn" : o.tone) + '"><b>' +
          TK.esc(o.label) + "</b> " + TK.esc(o.note) + "</li>"
        );
      })
      .join("");

    el.blockedNote.textContent =
      "Browsers block a fixed list of ports for fetch requests, including 21, " +
      "22, 25, 53, 110, 143, 993 and 995. Port 80 and port 443 are allowed. A " +
      "check against a blocked port cannot reach the host at all.";

    function paintPorts() {
      var q = el.filter.value.trim().toLowerCase();
      var list = PORTS.filter(function (p) {
        if (!q) return true;
        return (
          String(p.port).indexOf(q) === 0 ||
          p.use.toLowerCase().indexOf(q) > -1 ||
          p.proto.toLowerCase().indexOf(q) > -1
        );
      });
      el.count.textContent = list.length + " of " + PORTS.length;
      if (!list.length) {
        el.ports.innerHTML = '<tr><td colspan="3" class="faint">nothing matches that filter</td></tr>';
        return;
      }
      el.ports.innerHTML = list
        .map(function (p) {
          return (
            '<tr><td class="num">' + p.port + "</td><td>" + TK.esc(p.proto) + "</td><td>" +
            TK.esc(p.use) + "</td></tr>"
          );
        })
        .join("");
    }

    function paintMeaning() {
      var port = parseInt(el.port.value, 10);
      var info = isNaN(port) ? null : portInfo(port);
      el.sPort.textContent = isNaN(port) ? "—" : String(port);
      el.sService.textContent = info ? info.use.split(",")[0] : isNaN(port) ? "—" : "not listed";
      if (info) {
        el.meaning.innerHTML =
          '<div class="out-line"><span>port ' + info.port + "</span>" +
          '<b class="mono" style="color:var(--ink)" id="ptc-m-port">' + TK.esc(info.use) + "</b>" +
          '<button class="copy" type="button" data-copy="' + TK.esc(info.use) + '">copy</button></div>' +
          '<div class="out-line"><span>protocol</span>' +
          '<b class="mono" id="ptc-m-proto" style="color:var(--ink)">' + TK.esc(info.proto) + "</b></div>";
      } else if (!isNaN(port)) {
        el.meaning.innerHTML =
          '<div class="out-line"><span>port ' + port + "</span>" +
          '<b class="mono" id="ptc-m-port" style="color:var(--ink)">not in the well known list</b></div>' +
          '<p class="hint">Ports above 1023 are unprivileged. The IANA registry at ' +
          "iana.org/assignments/service-names-port-numbers holds the full list.</p>";
      } else {
        el.meaning.innerHTML = "";
      }
    }

    function paintInputs() {
      var host = el.host.value.trim();
      var port = parseInt(el.port.value, 10);
      el.hostState.textContent = host || "empty";
      el.hostState.style.color = host ? "var(--ink)" : "var(--ink-faint)";
      if (isNaN(port) || port < 1 || port > 65535) {
        el.portState.textContent = "1 to 65535";
        el.portState.style.color = "var(--bad)";
      } else {
        el.portState.textContent = isBlocked(port) ? "blocked by browsers" : "allowed";
        el.portState.style.color = isBlocked(port) ? "var(--signal-text)" : "var(--ok)";
      }
      el.timeoutState.textContent = el.timeout.value + " s";
      var shownHost = host || "host";
      var shownPort = isNaN(port) ? 80 : port;
      var url = urlFor(shownHost, shownPort);
      el.url.textContent = url;
      el.urlCopy.setAttribute("data-copy", url);
      paintMeaning();
    }

    function show(state, ms, url, message) {
      var o = OUTCOMES[state] || OUTCOMES.error;
      el.state.textContent = o.label;
      el.sOutcome.textContent = o.label;
      el.sMs.textContent = isFinite(ms) ? ms + " ms" : "—";
      var tone = o.tone === "warn" ? "" : ' data-tone="' + o.tone + '"';
      var html =
        '<div class="callout"' + tone + '><b>' + TK.esc(o.label) + ".</b> " +
        TK.esc(o.note) + "</div>";
      if (message) {
        html +=
          '<div class="out-line" style="margin-top:10px"><span>browser said</span>' +
          '<b class="mono" id="ptc-r-msg" style="color:var(--ink)">' + TK.esc(message) + "</b></div>";
      }
      el.result.innerHTML = html;
    }

    function doCheck() {
      var host = el.host.value.trim();
      var port = parseInt(el.port.value, 10);
      var ms = parseInt(el.timeout.value, 10) * 1000;

      if (!host) {
        el.state.textContent = "no host";
        el.result.innerHTML =
          '<div class="callout" data-tone="bad">Type a host name or an IP address first.</div>';
        return;
      }
      if (isNaN(port) || port < 1 || port > 65535) {
        el.state.textContent = "bad port";
        el.result.innerHTML =
          '<div class="callout" data-tone="bad">The port must be a whole number from 1 to 65535.</div>';
        return;
      }
      if (isBlocked(port)) {
        el.state.textContent = "blocked by browser";
        el.sOutcome.textContent = "blocked";
        el.sMs.textContent = "—";
        el.result.innerHTML =
          '<div class="callout">Port ' + port + " is on the browser's blocked list, so no " +
          "request was sent. The result would say nothing about the host.</div>";
        return;
      }

      el.state.textContent = "checking";
      el.sOutcome.textContent = "checking";
      el.sMs.textContent = "…";
      el.result.innerHTML =
        '<div class="callout">Sending one request to ' +
        TK.esc(urlFor(host, port)) + "…</div>";

      runProbe(host, port, ms).then(function (r) {
        show(r.state, r.ms, r.url, r.message);
      });
    }

    el.host.addEventListener("input", TK.debounce(paintInputs, 80));
    el.port.addEventListener("input", TK.debounce(paintInputs, 80));
    el.timeout.addEventListener("input", paintInputs);
    el.filter.addEventListener("input", TK.debounce(paintPorts, 80));
    el.check.addEventListener("click", doCheck);

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      TK.copyFrom(btn, btn.getAttribute("data-copy"));
    });

    paintPorts();
    paintInputs();
  }

  render.about =
    "<p><b>How the check works.</b> The browser makes one HTTP GET to the " +
    "host and port you type, with the response mode set to no-cors so the " +
    "answer can be an opaque one. If the request completes, the TCP " +
    "connection succeeded and the port accepted a session. If it is refused " +
    "the host said no. If it times out, the packets went nowhere. The " +
    "timeout is a slider from two to twenty seconds.</p>" +
    "<p><b>Limits worth knowing.</b> A browser can only speak HTTP, so a port " +
    "that is open but speaks another protocol may report a failure even though " +
    "the connection was made. Browsers also refuse to fetch a fixed list of " +
    "ports, including 21, 22, 25, 53, 110, 143, 993 and 995, so the tool " +
    "says so instead of sending a request that cannot leave. When the host is " +
    "a single name with no dot, the public DNS cannot resolve it, so a " +
    "failure there is reported as a DNS failure rather than a refused " +
    "connection.</p>" +
    "<p><b>The port list is local.</b> The table of well known ports and the " +
    "meaning of the port you typed are read from a table in this file. No " +
    "request is made for them.</p>" +
    "<p><b>Privacy.</b> The check is opt-in. One request goes to the target " +
    "host and port, straight from your browser. Nothing else leaves the page, " +
    "and the text you type is never sent anywhere else.</p>";

  TK.mount("port-check", render);
})();
