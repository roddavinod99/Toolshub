/* ==========================================================================
   Devstackio Tools — WHOIS lookup
   An opt-in RDAP lookup through this site's server, plus a local parser
   so a copied RDAP document can be read without asking anyone.
   ========================================================================== */

(function () {
  "use strict";

  var API_BASE = (document.body.getAttribute("data-root") || "") + "api";

  var SAMPLE = {
    objectClassName: "domain",
    handle: "2336799_DOMAIN_COM-VRSN",
    ldhName: "EXAMPLE.COM",
    status: ["client delete prohibited", "client transfer prohibited"],
    events: [
      { eventAction: "registration", eventDate: "1995-08-14T04:00:00Z" },
      { eventAction: "expiration", eventDate: "2026-08-13T04:00:00Z" },
      { eventAction: "last changed", eventDate: "2024-08-14T07:01:31Z" },
      { eventAction: "last update of RDAP database", eventDate: "2025-08-14T09:12:00Z" }
    ],
    nameservers: [
      { objectClassName: "nameserver", ldhName: "A.IANA-SERVERS.NET" },
      { objectClassName: "nameserver", ldhName: "B.IANA-SERVERS.NET" }
    ],
    secureDNS: { delegationSigned: false },
    entities: [
      {
        objectClassName: "entity",
        handle: "376",
        roles: ["registrar"],
        publicIds: [{ type: "IANA Registrar ID", identifier: "376" }],
        vcardArray: [
          "vcard",
          [
            ["version", {}, "text", "4.0"],
            ["fn", {}, "text", "RESERVED Internet Assigned Numbers Authority"],
            ["org", {}, "text", "Reserved for future use"],
            ["email", {}, "text", "contact@example-registrar.test"],
            ["tel", { type: "voice" }, "uri", "tel:+1.5550100"]
          ]
        ],
        entities: [
          {
            objectClassName: "entity",
            roles: ["technical"],
            vcardArray: [
              "vcard",
              [
                ["fn", {}, "text", "REDACTED FOR PRIVACY"],
                ["org", {}, "text", "REDACTED FOR PRIVACY"]
              ]
            ]
          }
        ]
      }
    ]
  };

  var SAMPLES = ["example.com", "iana.org", "8.8.8.8"];

  function isIp(text) {
    return /^\d{1,3}(\.\d{1,3}){3}$/.test(text);
  }

  function validDomain(text) {
    if (!text || text.length > 253) return false;
    if (!/^[a-z0-9.-]+$/.test(text)) return false;
    if (text.indexOf("..") > -1) return false;
    var labels = text.split(".");
    if (labels.length < 2) return false;
    for (var i = 0; i < labels.length; i++) {
      if (!labels[i].length || labels[i].length > 63) return false;
      if (labels[i].charAt(0) === "-" || labels[i].charAt(labels[i].length - 1) === "-") return false;
    }
    return true;
  }

  function requestUrl(target) {
    return API_BASE + "/rdap?target=" + encodeURIComponent(target);
  }

  function fmtDate(iso) {
    if (!iso) return "";
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
    if (!m) return String(iso);
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return parseInt(m[3], 10) + " " + months[parseInt(m[2], 10) - 1] + " " + m[1];
  }

  function daysBetween(iso, now) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
    if (!m) return null;
    var t = Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
    return Math.round((t - now) / 86400000);
  }

  function vcardFields(vcardArray) {
    var out = {};
    if (!vcardArray || vcardArray.length < 2 || !vcardArray[1]) return out;
    var items = vcardArray[1];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it || it.length < 4) continue;
      var key = String(it[0]).toLowerCase();
      var value = it[3];
      if (value && typeof value === "object") {
        if (value.label) value = value.label;
        else if (Object.prototype.toString.call(value) === "[object Array]") value = value.join(", ");
        else value = "";
      }
      if (out[key] === undefined) out[key] = value;
    }
    return out;
  }

  function flattenEntities(list, out) {
    out = out || [];
    var arr = list || [];
    for (var i = 0; i < arr.length; i++) {
      var e = arr[i];
      var f = vcardFields(e.vcardArray);
      var entry = {
        roles: e.roles && e.roles.length ? e.roles : ["unknown"],
        fn: f.fn || f.org || "",
        org: f.org || "",
        email: f.email || "",
        tel: f.tel || "",
        address: f.adr || "",
        id: "",
        handle: e.handle || "",
        redacted: /redacted/i.test(f.fn || "") || /redacted/i.test(f.org || "")
      };
      var ids = e.publicIds || [];
      for (var j = 0; j < ids.length; j++) {
        if (!entry.id) entry.id = ids[j].identifier || "";
      }
      out.push(entry);
      if (e.entities && e.entities.length) flattenEntities(e.entities, out);
    }
    return out;
  }

  function parseRdap(json) {
    var out = {
      kind: "domain",
      domain: "",
      handle: "",
      name: "",
      range: "",
      country: "",
      type: "",
      ipVersion: "",
      created: "",
      createdRaw: "",
      updated: "",
      updatedRaw: "",
      expires: "",
      expiresRaw: "",
      dbUpdate: "",
      status: [],
      nameservers: [],
      dnssec: "",
      entities: []
    };
    if (!json || typeof json !== "object") return out;

    if (json.objectClassName === "ip network" || json.ipVersion) {
      out.kind = "ip";
      out.name = json.name || "";
      out.range = (json.startAddress || "") + " to " + (json.endAddress || "");
      out.country = json.country || "";
      out.type = json.type || "";
      out.ipVersion = json.ipVersion ? "IPv" + json.ipVersion : "";
      out.handle = json.handle || "";
    } else {
      out.domain = json.ldhName || json.handle || "";
      out.handle = json.handle || "";
    }

    var events = json.events || [];
    for (var i = 0; i < events.length; i++) {
      var e = events[i];
      var action = String(e.eventAction || "").toLowerCase();
      if (action === "registration") {
        out.created = fmtDate(e.eventDate);
        out.createdRaw = e.eventDate || "";
      } else if (action === "expiration") {
        out.expires = fmtDate(e.eventDate);
        out.expiresRaw = e.eventDate || "";
      } else if (action === "last changed") {
        out.updated = fmtDate(e.eventDate);
        out.updatedRaw = e.eventDate || "";
      } else if (action === "last update of rdap database") {
        out.dbUpdate = fmtDate(e.eventDate);
      }
    }

    out.status = json.status || [];
    var ns = json.nameservers || [];
    for (var k = 0; k < ns.length; k++) {
      if (ns[k].ldhName) out.nameservers.push(ns[k].ldhName);
    }
    if (json.secureDNS) {
      out.dnssec = json.secureDNS.delegationSigned ? "signed" : "unsigned";
    }
    out.entities = flattenEntities(json.entities || []);
    return out;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Target</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="who-input"><span>domain or ip</span><b id="who-state">—</b></label>' +
      '<input class="inp" id="who-input" type="text" value="example.com" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="example.com or 8.8.8.8">' +
      '<p class="hint">A domain name, or an address to look up the network it belongs to.</p>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="who-lookup">look up</button>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="who-samples"></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>request</span></div>' +
      '<div class="out out--muted" id="who-url" style="min-height:0">—</div>' +
      "</div>" +
      '<div class="note" id="who-disclosure">' +
      "<b>What leaves this page.</b> Pressing the button sends one request to " +
      "this site's server with the domain or IP address. The server consults " +
      "IANA's RDAP bootstrap data and requests the corresponding registry. " +
      "The registry sees the server's IP address and the name you typed." +
      "</div>" +
      '<div class="field" style="margin-top:18px">' +
      '<div class="lbl"><span>read a copied record</span></div>' +
      '<p class="hint">Paste an RDAP document and the page reads it here. ' +
      "Nothing in the box is sent anywhere.</p>" +
      '<div class="field">' +
      '<label class="lbl" for="who-json-in"><span>rdap json</span></label>' +
      '<textarea class="tinp" id="who-json-in" spellcheck="false" ' +
      'placeholder=\'{"ldhName":"example.com","status":[...]}\'></textarea>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn" type="button" id="who-json-read">read it</button>' +
      '<button class="btn btn--quiet" type="button" id="who-json-sample">use the sample</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '</div>' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Record</b><span id="who-status" class="dat">not looked up</span></div>' +
      '<div class="pane-b">' +
      '<div id="who-result"><div class="callout">No lookup yet. Type a domain name ' +
      "and press the button.</div></div>" +
      '<div class="statgrid" id="who-stats" style="margin-top:14px">' +
      '<div class="stat stat--sig"><span>created</span><b id="who-s-created">—</b></div>' +
      '<div class="stat"><span>expires</span><b id="who-s-expires">—</b></div>' +
      '<div class="stat"><span>updated</span><b id="who-s-updated">—</b></div>' +
      '<div class="stat"><span>registrar</span><b id="who-s-registrar">—</b></div>' +
      "</div>" +
      '<div id="who-rows" style="margin-top:14px"></div>' +
      '<div id="who-status-chips" class="chips" style="margin-top:12px"></div>' +
      '<div id="who-lists" style="margin-top:14px"></div>' +
      '<div id="who-raw-wrap" style="display:none;margin-top:12px">' +
      '<div class="lbl"><span>raw json</span></div>' +
      '<div class="out out--well" id="who-raw" style="min-height:0;max-height:300px;overflow:auto"></div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="who-copy-json">copy json</button>' +
      "</div></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#who-input"),
      state: root.querySelector("#who-state"),
      lookup: root.querySelector("#who-lookup"),
      samples: root.querySelector("#who-samples"),
      url: root.querySelector("#who-url"),
      status: root.querySelector("#who-status"),
      result: root.querySelector("#who-result"),
      sCreated: root.querySelector("#who-s-created"),
      sExpires: root.querySelector("#who-s-expires"),
      sUpdated: root.querySelector("#who-s-updated"),
      sRegistrar: root.querySelector("#who-s-registrar"),
      rows: root.querySelector("#who-rows"),
      chips: root.querySelector("#who-status-chips"),
      lists: root.querySelector("#who-lists"),
      rawWrap: root.querySelector("#who-raw-wrap"),
      raw: root.querySelector("#who-raw"),
      copyJson: root.querySelector("#who-copy-json"),
      jsonIn: root.querySelector("#who-json-in"),
      jsonRead: root.querySelector("#who-json-read"),
      jsonSample: root.querySelector("#who-json-sample")
    };

    var lastJson = "";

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

    function paintInputs() {
      var target = el.input.value.trim().toLowerCase();
      el.state.textContent = target || "empty";
      el.state.style.color = target ? "var(--ink)" : "var(--ink-faint)";
      el.url.textContent = target ? requestUrl(target) : "type a name to build the request";
    }

    function registrarOf(entities) {
      for (var i = 0; i < entities.length; i++) {
        var e = entities[i];
        if (e.roles.indexOf("registrar") > -1) return e;
      }
      return null;
    }

    function showRecord(json, source) {
      var d = parseRdap(json);
      var reg = registrarOf(d.entities);
      var now = Date.now();

      el.status.textContent = source;

      var headline =
        d.kind === "ip"
          ? "Network " + (d.name || d.range || "unknown")
          : d.domain || "domain";
      el.result.innerHTML =
        '<div class="callout" data-tone="ok"><b>' + TK.esc(headline) + "</b> " +
        (d.kind === "ip"
          ? "belongs to the network below."
          : "is registered. " + (reg ? "The registrar is " + TK.esc(reg.fn || reg.org) + "." : "")) +
        "</div>";

      el.sCreated.textContent = d.created || "—";
      el.sExpires.textContent = d.expires || "—";
      el.sUpdated.textContent = d.updated || "—";
      el.sRegistrar.textContent = reg ? reg.fn || reg.org || "—" : "—";

      var html = "";
      if (d.kind === "domain") {
        html += row("domain", d.domain, "who-domain");
        html += row("handle", d.handle, "who-handle");
      } else {
        html += row("network name", d.name || "—", "who-netname");
        html += row("address range", d.range || "—", "who-range");
        html += row("country", d.country || "—", "who-country");
        html += row("type", d.type || "—", "who-type");
        html += row("ip version", d.ipVersion || "—", "who-ipversion");
      }
      html += row("registrar", reg ? reg.fn || reg.org || "—" : "not published", "who-registrar");
      if (reg && reg.id) html += row("IANA registrar id", reg.id, "who-registrar-id");
      if (reg && reg.email) html += row("registrar email", reg.email, "who-registrar-email");
      html += row("created", d.created ? d.created + "  (" + d.createdRaw + ")" : "not published", "who-created");
      html += row("expires", d.expires ? d.expires + "  (" + d.expiresRaw + ")" : "not published", "who-expires");
      html += row("last changed", d.updated ? d.updated + "  (" + d.updatedRaw + ")" : "not published", "who-updated");
      var left = d.expiresRaw ? daysBetween(d.expiresRaw, now) : null;
      if (left !== null) {
        html += row(
          "days to expiry",
          left >= 0 ? left + " days left" : Math.abs(left) + " days ago",
          "who-days"
        );
      }
      if (d.dnssec) html += row("DNSSEC", d.dnssec, "who-dnssec");
      if (d.dbUpdate) html += row("registry record updated", d.dbUpdate, "who-dbupdate");
      el.rows.innerHTML = html;

      el.chips.innerHTML = d.status.length
        ? d.status
            .map(function (s) {
              return '<span class="chip">' + TK.esc(s) + "</span>";
            })
            .join("")
        : '<span class="chip chip--dead">no status codes published</span>';

      var lists = "";
      if (d.nameservers.length) {
        lists +=
          '<div class="lbl"><span>name servers</span></div><div class="tbl-wrap" style="margin-top:6px">' +
          '<table class="tbl tbl--tight"><thead><tr><th>name</th></tr></thead><tbody>' +
          d.nameservers
            .map(function (n) {
              return "<tr><td>" + TK.esc(n) + "</td></tr>";
            })
            .join("") +
          "</tbody></table></div>";
      }
      if (d.entities.length) {
        lists +=
          '<div class="lbl" style="margin-top:12px"><span>contacts</span></div>' +
          '<div class="tbl-wrap" style="margin-top:6px"><table class="tbl tbl--tight"><thead><tr>' +
          "<th>role</th><th>name</th><th>email</th><th>phone</th></tr></thead><tbody>" +
          d.entities
            .map(function (e) {
              var who = e.fn || e.org || (e.redacted ? "redacted for privacy" : "not published");
              return (
                "<tr><td>" + TK.esc(e.roles.join(", ")) + "</td><td>" + TK.esc(who) + "</td><td>" +
                TK.esc(e.email || "—") + "</td><td>" + TK.esc(e.tel || "—") + "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table></div>";
      }
      el.lists.innerHTML = lists;

      lastJson = JSON.stringify(json, null, 2);
      el.raw.textContent = lastJson;
      el.rawWrap.style.display = "";
    }

    function doLookup() {
      var target = el.input.value.trim().toLowerCase();
      if (!target) {
        el.status.textContent = "no target";
        el.result.innerHTML =
          '<div class="callout" data-tone="bad">Type a domain name or an IP address first.</div>';
        return;
      }
      if (!isIp(target) && !validDomain(target)) {
        el.status.textContent = "bad target";
        el.result.innerHTML =
          '<div class="callout" data-tone="bad">That is not a domain name I can look up. ' +
          "It needs at least two labels, letters, digits and hyphens only.</div>";
        return;
      }

      var url = requestUrl(target);
      el.url.textContent = url;
      el.status.textContent = "querying";
      el.result.innerHTML = '<div class="callout">Asking the registry about ' + TK.esc(target) + "…</div>";

      fetch(url, { headers: { Accept: "application/rdap+json, application/json" } })
        .then(function (res) {
          return res.json().then(function (data) {
            return { ok: res.ok, data: data };
          });
        })
        .then(function (result) {
          if (!result.ok) {
            if (result.data && result.data.error === "rdap_not_found") {
              throw new Error("NOT_FOUND");
            }
            if (result.data && result.data.error === "invalid_rdap_target") {
              throw new Error("That domain or IP address is not valid.");
            }
            throw new Error("The RDAP lookup service is unavailable. Try again in a moment.");
          }
          showRecord(result.data, "looked up");
        })
        .catch(function (err) {
          var msg = err && err.message ? err.message : String(err);
          if (msg.indexOf("NOT_FOUND") === 0) {
            el.status.textContent = "not registered";
            el.result.innerHTML =
              '<div class="callout" data-tone="bad"><b>Not registered.</b> The registry ' +
              "returned 404 for that name, so no domain is registered under it right now.</div>";
            return;
          }
          el.status.textContent = "request failed";
          el.result.innerHTML =
            '<div class="callout" data-tone="bad"><b>The lookup did not come back.</b> ' +
            TK.esc(msg) +
            "</div>";
        });
    }

    el.input.addEventListener("input", TK.debounce(paintInputs, 90));
    el.lookup.addEventListener("click", doLookup);

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = btn.getAttribute("data-sample");
      paintInputs();
    });

    el.jsonSample.addEventListener("click", function () {
      el.jsonIn.value = JSON.stringify(SAMPLE, null, 2);
    });

    el.jsonRead.addEventListener("click", function () {
      var text = el.jsonIn.value.trim();
      if (!text) {
        el.status.textContent = "nothing pasted";
        el.result.innerHTML =
          '<div class="callout" data-tone="bad">Paste an RDAP document first, or press the sample button.</div>';
        return;
      }
      var json;
      try {
        json = JSON.parse(text);
      } catch (err) {
        el.status.textContent = "not json";
        el.result.innerHTML =
          '<div class="callout" data-tone="bad">That is not valid JSON: ' +
          TK.esc(err && err.message ? err.message : "parse error") + "</div>";
        return;
      }
      showRecord(json, "read locally");
    });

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

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      TK.copyFrom(btn, btn.getAttribute("data-copy"));
    });

    paintInputs();
  }

  render.about =
    "<p><b>RDAP, not the old whois protocol.</b> The old WHOIS protocol " +
    "listens on port 43 and returns free text that every registry writes " +
    "differently. RDAP is its replacement: a JSON document served over " +
    "HTTPS. This site's server uses IANA's RDAP bootstrap registry to find " +
    "the authoritative service and requests the document.</p>" +
    "<p><b>What is in the document.</b> The events array holds the " +
    "registration date, the expiry date and the date of the last change. The " +
    "status array holds the registry codes, such as client delete " +
    "prohibited, which are the EPP status codes of the domain. The " +
    "nameservers array holds the delegation. The entities array holds the " +
    "registrar and the contacts, and most registrars redact the registrant " +
    "details, so the page shows what is actually published rather than " +
    "guessing.</p>" +
    "<p><b>A name that is not registered.</b> A registry answers 404 for a " +
    "name nobody owns. The page reads that as not registered, which is " +
    "different from a request that failed.</p>" +
    "<p><b>Reading a document yourself.</b> The panel on the left parses an " +
    "RDAP document that you paste in. That happens entirely in the page, and " +
    "the text you paste is never sent anywhere.</p>" +
    "<p><b>Privacy.</b> The lookup is opt-in. The domain or IP is sent to " +
    "this site's server, which consults IANA's bootstrap data and sends the " +
    "lookup to the authoritative registry. The registry sees the server's " +
    "IP address and the name you typed. Nothing else is sent.</p>";

  TK.mount("whois", render);
})();
