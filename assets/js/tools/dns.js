/* ==========================================================================
   Devstackio Tools — DNS lookup
   An opt-in query to the Google DNS over HTTPS JSON endpoint, plus a local
   zone file builder that needs no network at all.
   ========================================================================== */

(function () {
  "use strict";

  var ENDPOINT = "https://dns.google/resolve";

  var TYPES = [
    { name: "A", num: 1, what: "IPv4 address" },
    { name: "AAAA", num: 28, what: "IPv6 address" },
    { name: "MX", num: 15, what: "mail exchanger" },
    { name: "TXT", num: 16, what: "free text, SPF and verification" },
    { name: "NS", num: 2, what: "name server" },
    { name: "CNAME", num: 5, what: "canonical name, an alias" },
    { name: "SOA", num: 6, what: "start of authority, the zone header" },
    { name: "CAA", num: 257, what: "certificate authority authorisation" }
  ];

  var STATUS = {
    0: "NOERROR, the name exists",
    1: "FORMERR, the query was malformed",
    2: "SERVFAIL, the server could not answer",
    3: "NXDOMAIN, the name does not exist",
    4: "NOTIMP, the server does not implement this query",
    5: "REFUSED, the server refused the query"
  };

  var SAMPLES = ["example.com", "cloudflare.com", "wikipedia.org"];

  function typeName(num) {
    for (var i = 0; i < TYPES.length; i++) {
      if (TYPES[i].num === num) return TYPES[i].name;
    }
    return "TYPE" + num;
  }

  function typeNum(name) {
    for (var i = 0; i < TYPES.length; i++) {
      if (TYPES[i].name === name) return TYPES[i].num;
    }
    return 0;
  }

  function cleanName(text) {
    return String(text == null ? "" : text)
      .trim()
      .replace(/^\.+|\.+$/g, "")
      .toLowerCase();
  }

  function validName(name) {
    if (!name || name.length > 253) return false;
    if (!/^[a-z0-9.-]+$/.test(name)) return false;
    if (name.indexOf("..") > -1) return false;
    if (name.charAt(0) === "-" || name.charAt(0) === ".") return false;
    if (name.charAt(name.length - 1) === "-") return false;
    var labels = name.split(".");
    for (var i = 0; i < labels.length; i++) {
      if (!labels[i].length || labels[i].length > 63) return false;
      if (labels[i].charAt(0) === "-" || labels[i].charAt(labels[i].length - 1) === "-") return false;
    }
    return true;
  }

  function requestUrl(name, type) {
    return ENDPOINT + "?name=" + encodeURIComponent(name) + "&type=" + encodeURIComponent(type);
  }

  /* --------------------------------------------------------- record builder */

  function buildRecord(type, name, ttl, value, zone) {
    var fqdn;
    if (!zone) fqdn = name;
    else if (name === "@") fqdn = zone;
    else if (name === zone || name.slice(-(zone.length + 1)) === "." + zone) fqdn = name;
    else fqdn = name + "." + zone;
    fqdn = fqdn.replace(/\.$/, "");
    var line;
    switch (type) {
      case "A":
        line = fqdn + ".\t" + ttl + "\tIN\tA\t" + value;
        break;
      case "AAAA":
        line = fqdn + ".\t" + ttl + "\tIN\tAAAA\t" + value;
        break;
      case "CNAME":
        line = fqdn + ".\t" + ttl + "\tIN\tCNAME\t" + value.replace(/\.$/, "") + ".";
        break;
      case "MX":
        var parts = value.trim().split(/\s+/);
        line =
          fqdn + ".\t" + ttl + "\tIN\tMX\t" + (parts[0] || "10") + " " +
          (parts[1] || "mail." + zone + ".").replace(/\.$/, "") + ".";
        break;
      case "TXT":
        line = fqdn + ".\t" + ttl + "\tIN\tTXT\t\"" + value.replace(/"/g, '\\"') + "\"";
        break;
      case "NS":
        line = fqdn + ".\t" + ttl + "\tIN\tNS\t" + value.replace(/\.$/, "") + ".";
        break;
      case "CAA":
        line =
          fqdn + ".\t" + ttl + "\tIN\tCAA\t" + (value.trim() || "0 issue \"letsencrypt.org\"");
        break;
      case "SRV":
        line = fqdn + ".\t" + ttl + "\tIN\tSRV\t" + value;
        break;
      default:
        line = fqdn + ".\t" + ttl + "\tIN\t" + type + "\t" + value;
    }
    return line;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Query</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="dns-name"><span>name</span><b id="dns-name-state">—</b></label>' +
      '<input class="inp" id="dns-name" type="text" value="example.com" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="example.com">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="dns-type"><span>record type</span><b id="dns-type-state">IPv4 address</b></label>' +
      '<select class="sel" id="dns-type">' +
      TYPES.map(function (t) {
        return '<option value="' + t.name + '">' + t.name + " — " + TK.esc(t.what) + "</option>";
      }).join("") +
      "</select>" +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="dns-lookup">look up</button>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="dns-samples"></div>' +
      "</div>" +
      '<div class="note" id="dns-disclosure">' +
      "<b>What leaves this page.</b> Pressing the button sends one DNS query to " +
      "the public resolver at dns.google, over HTTPS, and the answer is read " +
      "back into the page. Nothing else is sent. Your typed name goes to that " +
      "resolver and no further." +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>request</span></div>' +
      '<div class="out out--muted" id="dns-url" style="min-height:0">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Answer</b><span id="dns-status" class="dat">not queried</span></div>' +
      '<div class="pane-b">' +
      '<div id="dns-result"><div class="callout">No query yet. Type a name, pick a ' +
      "record type and press the button.</div></div>" +
      '<div class="tbl-wrap" id="dns-table-wrap" style="display:none;margin-top:12px">' +
      '<table class="tbl tbl--tight"><thead><tr><th>name</th><th>type</th>' +
      '<th class="num">TTL</th><th>data</th></tr></thead><tbody id="dns-records"></tbody>' +
      "</table></div>" +
      '<div id="dns-authority" style="display:none;margin-top:12px">' +
      '<div class="lbl"><span>authority section</span></div>' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr><th>name</th>' +
      '<th>type</th><th class="num">TTL</th><th>data</th></tr></thead>' +
      '<tbody id="dns-authority-rows"></tbody></table></div></div>' +
      '<div id="dns-json-wrap" style="display:none;margin-top:12px">' +
      '<div class="lbl"><span>raw json</span></div>' +
      '<div class="out out--well" id="dns-json" style="min-height:0;max-height:340px;overflow:auto"></div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="dns-copy-json">copy json</button>' +
      "</div></div>" +
      "</div>" +
      '<div class="pane-h"><b>Record builder</b><span id="dns-builder-count" class="dat">0 records</span></div>' +
      '<div class="pane-b">' +
      '<p class="hint">This part is local. It writes the zone file lines you would ' +
      "need for a name. Nothing is looked up and nothing is sent.</p>" +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="dns-zone"><span>zone</span></label>' +
      '<input class="inp inp--sm" id="dns-zone" type="text" value="example.com" autocomplete="off" spellcheck="false"></div>' +
      '<div class="field"><label class="lbl" for="dns-b-name"><span>name</span></label>' +
      '<input class="inp inp--sm" id="dns-b-name" type="text" value="www" autocomplete="off" spellcheck="false"></div>' +
      "</div>" +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="dns-b-ttl"><span>ttl</span></label>' +
      '<input class="inp inp--sm" id="dns-b-ttl" type="number" min="0" max="2147483647" step="1" value="3600"></div>' +
      '<div class="field"><label class="lbl" for="dns-b-type"><span>type</span></label>' +
      '<select class="sel" id="dns-b-type">' +
      TYPES.map(function (t) {
        return '<option value="' + t.name + '">' + t.name + "</option>";
      }).join("") +
      '<option value="SRV">SRV</option>' +
      "</select></div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="dns-b-value"><span>value</span><b id="dns-b-hint">IPv4 address</b></label>' +
      '<input class="inp" id="dns-b-value" type="text" value="203.0.113.10" autocomplete="off" spellcheck="false">' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn" type="button" id="dns-b-add">add record</button>' +
      '<button class="btn btn--quiet" type="button" id="dns-b-clear">clear</button>' +
      "</div>" +
      '<div class="out out--well" id="dns-zone-file" style="margin-top:12px;min-height:42px"></div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="dns-b-copy">copy zone file</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      name: root.querySelector("#dns-name"),
      nameState: root.querySelector("#dns-name-state"),
      type: root.querySelector("#dns-type"),
      typeState: root.querySelector("#dns-type-state"),
      lookup: root.querySelector("#dns-lookup"),
      samples: root.querySelector("#dns-samples"),
      url: root.querySelector("#dns-url"),
      status: root.querySelector("#dns-status"),
      result: root.querySelector("#dns-result"),
      tableWrap: root.querySelector("#dns-table-wrap"),
      records: root.querySelector("#dns-records"),
      authority: root.querySelector("#dns-authority"),
      authorityRows: root.querySelector("#dns-authority-rows"),
      jsonWrap: root.querySelector("#dns-json-wrap"),
      json: root.querySelector("#dns-json"),
      copyJson: root.querySelector("#dns-copy-json"),
      zone: root.querySelector("#dns-zone"),
      bName: root.querySelector("#dns-b-name"),
      bTtl: root.querySelector("#dns-b-ttl"),
      bType: root.querySelector("#dns-b-type"),
      bValue: root.querySelector("#dns-b-value"),
      bHint: root.querySelector("#dns-b-hint"),
      bAdd: root.querySelector("#dns-b-add"),
      bClear: root.querySelector("#dns-b-clear"),
      bCopy: root.querySelector("#dns-b-copy"),
      zoneFile: root.querySelector("#dns-zone-file"),
      builderCount: root.querySelector("#dns-builder-count")
    };

    var records = [];
    var lastJson = "";

    el.samples.innerHTML = SAMPLES.map(function (s) {
      return '<button type="button" data-sample="' + TK.esc(s) + '">' + TK.esc(s) + "</button>";
    }).join("");

    var HINTS = {
      A: ["203.0.113.10", "IPv4 address"],
      AAAA: ["2001:db8::1", "IPv6 address"],
      CNAME: ["target.example.com", "the host this name points at"],
      MX: ["10 mail.example.com", "preference then mail exchanger"],
      TXT: ["v=spf1 -all", "text, it will be quoted"],
      NS: ["ns1.example.com", "name server"],
      CAA: ['0 issue "letsencrypt.org"', "flags, tag and value"],
      SOA: ["ns1.example.com. hostmaster.example.com. 1 3600 600 604800 3600", "mname rname serial refresh retry expire minimum"],
      SRV: ["0 5 5060 sip.example.com", "priority weight port target"]
    };

    function paintInputs() {
      var name = cleanName(el.name.value);
      el.nameState.textContent = name || "empty";
      el.nameState.style.color = name ? "var(--ink)" : "var(--ink-faint)";
      var t = el.type.value;
      for (var i = 0; i < TYPES.length; i++) {
        if (TYPES[i].name === t) el.typeState.textContent = TYPES[i].what;
      }
      el.url.textContent = name ? requestUrl(name, t) : "type a name to build the request";
    }

    function paintBuilder() {
      el.builderCount.textContent = records.length + (records.length === 1 ? " record" : " records");
      if (!records.length) {
        el.zoneFile.textContent = "no records yet";
        return;
      }
      el.zoneFile.textContent = records.join("\n");
    }

    function renderRecords(list) {
      if (!list.length) {
        el.records.innerHTML = '<tr><td colspan="4" class="faint">no records</td></tr>';
        return;
      }
      el.records.innerHTML = list
        .map(function (r) {
          return (
            "<tr><td>" + TK.esc(r.name) + "</td><td>" + TK.esc(typeName(r.type)) +
            '</td><td class="num">' + TK.fmt(r.TTL) + "</td><td>" + TK.esc(r.data) + "</td></tr>"
          );
        })
        .join("");
    }

    function renderJson(json) {
      lastJson = JSON.stringify(json, null, 2);
      el.json.textContent = lastJson;
      el.jsonWrap.style.display = "";
    }

    function doLookup() {
      var name = cleanName(el.name.value);
      var type = el.type.value;

      if (!name) {
        el.status.textContent = "no name";
        el.result.innerHTML =
          '<div class="callout" data-tone="bad">Type a name to look up, for example example.com.</div>';
        return;
      }
      if (!validName(name)) {
        el.status.textContent = "bad name";
        el.result.innerHTML =
          '<div class="callout" data-tone="bad">That is not a usable domain name. ' +
          "Labels may hold letters, digits and hyphens, and cannot start or end with a hyphen.</div>";
        return;
      }

      var url = requestUrl(name, type);
      el.url.textContent = url;
      el.status.textContent = "querying";
      el.result.innerHTML = '<div class="callout">Asking dns.google for ' +
        TK.esc(name) + " " + TK.esc(type) + "…</div>";
      el.tableWrap.style.display = "none";
      el.authority.style.display = "none";
      el.jsonWrap.style.display = "none";

      fetch(url, { method: "GET", headers: { Accept: "application/json" } })
        .then(function (res) {
          if (!res.ok) {
            return res.text().then(function (body) {
              throw new Error("The resolver answered " + res.status + " " + (body || "").slice(0, 120));
            });
          }
          return res.json();
        })
        .then(function (json) {
          var status = typeof json.Status === "number" ? json.Status : -1;
          var answers = json.Answer || [];
          var authority = json.Authority || [];
          el.status.textContent = STATUS[status] || "status " + status;

          if (status === 3) {
            el.result.innerHTML =
              '<div class="callout" data-tone="bad"><b>NXDOMAIN.</b> ' +
              TK.esc(name) + " does not exist in DNS. The name itself is wrong, or the " +
              "zone has no such record and no wildcard.</div>";
          } else if (status === 2) {
            el.result.innerHTML =
              '<div class="callout" data-tone="bad"><b>SERVFAIL.</b> The resolver could not ' +
              "finish the query. The authoritative server for this zone may be down or " +
              "misconfigured.</div>";
          } else if (status !== 0) {
            el.result.innerHTML =
              '<div class="callout" data-tone="bad"><b>' +
              TK.esc(STATUS[status] || "Unexpected status") + ".</b></div>";
          } else if (!answers.length) {
            el.result.innerHTML =
              '<div class="callout"><b>NOERROR, but no records.</b> The name exists and ' +
              "has no " + TK.esc(type) + " record. " +
              (authority.length
                ? "The authority section below holds the SOA record for the zone."
                : "") +
              "</div>";
          } else {
            el.result.innerHTML =
              '<div class="callout" data-tone="ok"><b>' + answers.length + " " +
              TK.esc(type) + " record" + (answers.length === 1 ? "" : "s") + " for " +
              TK.esc(name) + ".</b></div>";
          }

          renderRecords(answers);
          el.tableWrap.style.display = answers.length ? "" : "none";

          if (authority.length) {
            el.authorityRows.innerHTML = authority
              .map(function (r) {
                return (
                  "<tr><td>" + TK.esc(r.name) + "</td><td>" + TK.esc(typeName(r.type)) +
                  '</td><td class="num">' + TK.fmt(r.TTL) + "</td><td>" + TK.esc(r.data) + "</td></tr>"
                );
              })
              .join("");
            el.authority.style.display = "";
          } else {
            el.authority.style.display = "none";
          }

          renderJson(json);
        })
        .catch(function (err) {
          var msg = err && err.message ? err.message : String(err);
          el.status.textContent = "request failed";
          el.result.innerHTML =
            '<div class="callout" data-tone="bad"><b>The query did not come back.</b> ' +
            TK.esc(msg) +
            " The browser may have blocked the request, or the resolver was unreachable. " +
            "Nothing else was sent.</div>";
        });
    }

    el.name.addEventListener("input", TK.debounce(paintInputs, 90));
    el.type.addEventListener("change", paintInputs);

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.name.value = btn.getAttribute("data-sample");
      paintInputs();
    });

    el.lookup.addEventListener("click", doLookup);

    el.copyJson.addEventListener("click", function () {
      if (!lastJson) return TK.toast("No json to copy yet");
      TK.copy(lastJson).then(
        function () {
          TK.toast("Raw json copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    el.bType.addEventListener("change", function () {
      var h = HINTS[el.bType.value] || ["value", "value"];
      el.bValue.value = h[0];
      el.bHint.textContent = h[1];
    });

    el.bAdd.addEventListener("click", function () {
      var type = el.bType.value;
      var value = el.bValue.value.trim();
      if (!value) {
        el.bValue.focus();
        TK.toast("Give the record a value first");
        return;
      }
      var ttl = parseInt(el.bTtl.value, 10);
      if (isNaN(ttl) || ttl < 0) ttl = 3600;
      var zone = cleanName(el.zone.value);
      var name = cleanName(el.bName.value) || "www";
      records.push(buildRecord(type, name, ttl, value, zone));
      paintBuilder();
    });

    el.bClear.addEventListener("click", function () {
      records = [];
      paintBuilder();
    });

    el.bCopy.addEventListener("click", function () {
      if (!records.length) return TK.toast("No records to copy yet");
      TK.copy(records.join("\n")).then(
        function () {
          TK.toast("Zone file copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paintInputs();
    paintBuilder();
  }

  render.about =
    "<p><b>How the query works.</b> The page asks the Google DNS over HTTPS " +
    "resolver, <code>dns.google/resolve</code>, for one name and one record " +
    "type at a time. The answer comes back as JSON: a status code, the " +
    "question that was asked, and the answer section with the records and " +
    "their time to live. The page reads that answer and lays the records out " +
    "in a table.</p>" +
    "<p><b>Reading the status.</b> Status zero is NOERROR, which means the " +
    "query was answered. Status three is NXDOMAIN, so the name does not " +
    "exist at all. Status two is SERVFAIL, which means the authoritative " +
    "server for the zone could not answer. An empty answer with status zero " +
    "means the name exists but has no record of that type.</p>" +
    "<p><b>Time to live.</b> A TTL is how long a resolver may keep the " +
    "record before asking again, in seconds. A short TTL near a failover " +
    "means a faster switch but more traffic. The record builder in the same " +
    "page writes the zone file lines you would need, and it runs entirely " +
    "locally with no request at all.</p>" +
    "<p><b>Privacy.</b> The lookup is opt-in. One query goes to the public " +
    "resolver at dns.google, and the name you typed goes with it. Nothing " +
    "else leaves the page, and the record builder never sends anything.</p>";

  TK.mount("dns", render);
})();
