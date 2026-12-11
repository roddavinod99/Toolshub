/* ==========================================================================
   DevstackIO Tools — Dummy JSON Generator
   Build repeatable fake records from local word lists. The seed drives a
   small deterministic PRNG, so the same seed and settings always produce
   the same data. Nothing is fetched and nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var FIRST = [
    "Aarav", "Maya", "Liam", "Noah", "Sofia", "Ethan", "Priya", "Lucas",
    "Amara", "Mateo", "Zara", "Owen", "Nora", "Kai", "Leila", "Hugo",
    "Iris", "Samir", "Elena", "Theo", "Mila", "Jonas", "Aisha", "Felix",
    "Clara", "Ravi", "Anika", "Diego", "Freya", "Malik"
  ];

  var LAST = [
    "Sharma", "Chen", "Patel", "Garcia", "Muller", "Kim", "Okafor", "Silva",
    "Novak", "Rossi", "Haddad", "Andersson", "Nguyen", "Kowalski", "Mensah",
    "Ivanov", "Tanaka", "Lopez", "Dubois", "Ahmed", "Petrov", "Fernandez",
    "Yilmaz", "Kaur", "Brown", "Martins", "Sato", "Costa", "Jensen", "Mehta"
  ];

  var COMPANIES = [
    "Northwind Labs", "Blue Harbor", "Cedar and Co", "Atlas Works",
    "Meridian Supply", "Kestrel Studio", "Orbit Freight", "Harborline",
    "Copperfield", "Vela Systems", "Juniper Health", "Tandem Print",
    "Nimbus Data", "Fieldnote", "Quarry Design"
  ];

  var JOBS = [
    "Product Designer", "Backend Engineer", "Data Analyst",
    "Operations Manager", "Technical Writer", "Account Executive",
    "QA Engineer", "Marketing Lead", "Support Specialist",
    "Finance Analyst", "Research Scientist", "Frontend Engineer",
    "Project Coordinator", "Security Engineer", "Content Strategist"
  ];

  var STREETS = [
    "Maple Street", "Oak Avenue", "Cedar Lane", "Harbor Road",
    "Market Street", "Willow Way", "Station Road", "Park Avenue",
    "River Lane", "Hillcrest Drive", "Juniper Court", "Pine Street",
    "Meadow Lane", "King Street", "Lake View"
  ];

  var PLACES = [
    ["Bengaluru", "Karnataka", "560001", "India"],
    ["Mumbai", "Maharashtra", "400001", "India"],
    ["Austin", "Texas", "78701", "United States"],
    ["Portland", "Oregon", "97205", "United States"],
    ["Toronto", "Ontario", "M5V 2T6", "Canada"],
    ["London", "England", "EC1A 1BB", "United Kingdom"],
    ["Berlin", "Berlin", "10115", "Germany"],
    ["Lisbon", "Lisbon", "1100-148", "Portugal"],
    ["Singapore", "Singapore", "018956", "Singapore"],
    ["Sydney", "New South Wales", "2000", "Australia"],
    ["Tokyo", "Tokyo", "100-0001", "Japan"],
    ["Cape Town", "Western Cape", "8001", "South Africa"],
    ["Sao Paulo", "Sao Paulo", "01000-000", "Brazil"],
    ["Amsterdam", "North Holland", "1012 JS", "Netherlands"],
    ["Dubai", "Dubai", "00000", "United Arab Emirates"]
  ];

  var DOMAINS = ["example.com", "example.net", "example.org"];

  /* Every field is generated, then the selected ones are projected out. */
  var FIELDS = [
    { id: "id", label: "id", group: "" },
    { id: "firstName", label: "first name", group: "name" },
    { id: "lastName", label: "last name", group: "name" },
    { id: "email", label: "email", group: "contact" },
    { id: "phone", label: "phone", group: "contact" },
    { id: "company", label: "company", group: "work" },
    { id: "jobTitle", label: "job title", group: "work" },
    { id: "street", label: "street", group: "address" },
    { id: "city", label: "city", group: "address" },
    { id: "region", label: "region", group: "address" },
    { id: "postcode", label: "postcode", group: "address" },
    { id: "country", label: "country", group: "address" },
    { id: "dateOfBirth", label: "date of birth", group: "" },
    { id: "createdAt", label: "created at", group: "" },
    { id: "amount", label: "amount", group: "" },
    { id: "quantity", label: "quantity", group: "" },
    { id: "active", label: "active", group: "" },
    { id: "uuid", label: "uuid", group: "" },
    { id: "website", label: "website", group: "" }
  ];

  var DEFAULT_ON = {
    id: true, firstName: true, lastName: true, email: true, company: true,
    jobTitle: true, country: true, createdAt: true, active: true
  };

  function hashSeed(text) {
    var h = 2166136261;
    var s = String(text);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pad(n, len) {
    var s = String(n);
    while (s.length < len) s = "0" + s;
    return s;
  }

  function slug(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "").replace(/^-|-$/g, "");
  }

  function dateOnly(ms) {
    var d = new Date(ms);
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1, 2) + "-" + pad(d.getUTCDate(), 2);
  }

  function isoStamp(ms) {
    return new Date(ms).toISOString();
  }

  function makeRecord(i, rng, usedEmails) {
    var first = FIRST[Math.floor(rng() * FIRST.length)];
    var last = LAST[Math.floor(rng() * LAST.length)];
    var place = PLACES[Math.floor(rng() * PLACES.length)];
    var domain = DOMAINS[Math.floor(rng() * DOMAINS.length)];

    var base = slug(first) + "." + slug(last);
    var email = base + "@" + domain;
    var n = 2;
    while (usedEmails[email]) {
      email = base + n + "@" + domain;
      n++;
    }
    usedEmails[email] = true;

    var dobMs = Date.UTC(1950, 0, 1) + Math.floor(rng() * (Date.UTC(2005, 11, 31) - Date.UTC(1950, 0, 1)));
    var createdMs = Date.UTC(2024, 9, 24) + Math.floor(rng() * 730 * 86400000);
    var amount = Math.floor(rng() * 499501) + 500;

    var uuid = "";
    for (var j = 0; j < 32; j++) uuid += "0123456789abcdef".charAt(Math.floor(rng() * 16));
    uuid = uuid.slice(0, 12) + "4" + uuid.slice(13, 16) +
      "89ab".charAt(Math.floor(rng() * 4)) + uuid.slice(17);
    uuid = uuid.slice(0, 8) + "-" + uuid.slice(8, 12) + "-" + uuid.slice(12, 16) +
      "-" + uuid.slice(16, 20) + "-" + uuid.slice(20);

    return {
      id: i + 1,
      firstName: first,
      lastName: last,
      email: email,
      phone: "+1 555 01" + pad(Math.floor(rng() * 100), 2),
      company: COMPANIES[Math.floor(rng() * COMPANIES.length)],
      jobTitle: JOBS[Math.floor(rng() * JOBS.length)],
      street: (Math.floor(rng() * 900) + 100) + " " + STREETS[Math.floor(rng() * STREETS.length)],
      city: place[0],
      region: place[1],
      postcode: place[2],
      country: place[3],
      dateOfBirth: dateOnly(dobMs),
      createdAt: isoStamp(createdMs),
      amount: (amount / 100).toFixed(2),
      quantity: Math.floor(rng() * 100) + 1,
      active: rng() < 0.8,
      uuid: uuid,
      website: "https://" + domain + "/" + slug(first) + "-" + slug(last)
    };
  }

  function project(record, selected, nested) {
    var out = {};
    selected.forEach(function (f) {
      var value = record[f.id];
      if (!nested || !f.group) {
        out[f.id] = value;
        return;
      }
      if (!out[f.group]) out[f.group] = {};
      out[f.group][f.id] = value;
    });
    return out;
  }

  function csvCell(value, delimiter) {
    var s = String(value);
    if (s.indexOf(delimiter) > -1 || s.indexOf("\"") > -1 || s.indexOf("\n") > -1 || s.indexOf("\r") > -1) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function render(root) {
    var fieldBoxes = FIELDS.map(function (f) {
      return '<label class="chk"><input type="checkbox" id="dummy-field-' + f.id + '"' +
        (DEFAULT_ON[f.id] ? " checked" : "") + "> " + f.label + "</label>";
    }).join("");

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Settings</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="dummy-seed"><span>seed</span></label>' +
      '<div style="display:flex;gap:8px">' +
      '<input class="inp" id="dummy-seed" type="text" spellcheck="false" autocomplete="off" value="DevstackIO Tools-2026">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="dummy-new-seed">new</button>' +
      "</div>" +
      '<p class="hint">The same seed and settings always give the same records.</p>' +
      "</div>" +

      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="dummy-count"><span>records</span></label>' +
      '<input class="inp" id="dummy-count" type="number" inputmode="numeric" step="1" min="1" max="500" value="10">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="dummy-format"><span>format</span></label>' +
      '<select class="sel" id="dummy-format">' +
      '<option value="json">JSON, pretty</option>' +
      '<option value="min">JSON, minified</option>' +
      '<option value="csv">CSV</option>' +
      '<option value="ndjson">NDJSON</option>' +
      "</select>" +
      "</div>" +
      "</div>" +

      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="dummy-shape"><span>shape</span></label>' +
      '<select class="sel" id="dummy-shape">' +
      '<option value="nested">nested</option>' +
      '<option value="flat">flat</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="dummy-delimiter"><span>CSV delimiter</span></label>' +
      '<select class="sel" id="dummy-delimiter">' +
      '<option value=",">comma</option>' +
      '<option value=";">semicolon</option>' +
      '<option value="&#9;">tab</option>' +
      "</select>" +
      "</div>" +
      "</div>" +

      '<div class="field">' +
      '<div class="lbl"><span>fields</span><b id="dummy-field-count">9</b></div>' +
      '<div class="grid2" id="dummy-fields">' + fieldBoxes + "</div>" +
      '<p class="hint">Nested groups become <code>name</code>, <code>contact</code>, <code>work</code> and <code>address</code>. CSV flattens them with dots.</p>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Preview and output</b><span id="dummy-stat-format" class="dat">JSON</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" data-tone="bad" id="dummy-error" hidden><span id="dummy-error-text"></span></div>' +
      '<div class="tbl-wrap" id="dummy-preview-wrap" style="max-height:210px;overflow:auto">' +
      '<table class="tbl" id="dummy-preview"><thead id="dummy-preview-head"></thead><tbody id="dummy-preview-body"></tbody></table>' +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span id="dummy-output-title">generated records</span><b id="dummy-output-label">JSON</b></div>' +
      '<textarea class="tinp" id="dummy-output" rows="12" readonly spellcheck="false" aria-labelledby="dummy-output-title dummy-output-label"></textarea>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat"><b id="dummy-stat-records">—</b><span>records</span></div>' +
      '<div class="stat"><b id="dummy-stat-fields">—</b><span>fields</span></div>' +
      '<div class="stat"><b id="dummy-stat-bytes">—</b><span>bytes</span></div>' +
      '<div class="stat"><b id="dummy-stat-seed">—</b><span>seed</span></div>' +
      "</div>" +
      '<div class="note">All names, addresses and phone numbers are invented. Emails and websites use the reserved example domains, so they cannot reach a real inbox or host.</div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="dummy-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="dummy-download">download</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      seed: root.querySelector("#dummy-seed"),
      newSeed: root.querySelector("#dummy-new-seed"),
      count: root.querySelector("#dummy-count"),
      format: root.querySelector("#dummy-format"),
      shape: root.querySelector("#dummy-shape"),
      delimiter: root.querySelector("#dummy-delimiter"),
      fields: root.querySelector("#dummy-fields"),
      fieldCount: root.querySelector("#dummy-field-count"),
      error: root.querySelector("#dummy-error"),
      errorText: root.querySelector("#dummy-error-text"),
      previewHead: root.querySelector("#dummy-preview-head"),
      previewBody: root.querySelector("#dummy-preview-body"),
      output: root.querySelector("#dummy-output"),
      outputLabel: root.querySelector("#dummy-output-label"),
      statFormat: root.querySelector("#dummy-stat-format"),
      statRecords: root.querySelector("#dummy-stat-records"),
      statFields: root.querySelector("#dummy-stat-fields"),
      statBytes: root.querySelector("#dummy-stat-bytes"),
      statSeed: root.querySelector("#dummy-stat-seed"),
      copy: root.querySelector("#dummy-copy"),
      download: root.querySelector("#dummy-download")
    };

    var state = { text: "", ext: "json", type: "application/json", records: 0 };

    function selectedFields() {
      return FIELDS.filter(function (f) {
        var box = root.querySelector("#dummy-field-" + f.id);
        return box && box.checked;
      });
    }

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
      el.output.value = "";
      el.previewHead.innerHTML = "";
      el.previewBody.innerHTML = "";
      el.statRecords.textContent = "—";
      el.statFields.textContent = "—";
      el.statBytes.textContent = "—";
      el.statSeed.textContent = "—";
      state.text = "";
    }

    function build() {
      var count = Number(el.count.value);
      var selected = selectedFields();
      var nested = el.shape.value === "nested";
      var format = el.format.value;
      var seedText = el.seed.value.trim() || "DevstackIO Tools";

      el.fieldCount.textContent = String(selected.length);
      el.error.hidden = true;

      if (!isFinite(count) || Math.floor(count) !== count || count < 1 || count > 500) {
        return showError("Choose between 1 and 500 records.");
      }
      if (!selected.length) {
        return showError("Choose at least one field.");
      }

      var rng = mulberry32(hashSeed(seedText));
      var used = {};
      var flat = [];
      var shaped = [];
      for (var i = 0; i < count; i++) {
        var rec = makeRecord(i, rng, used);
        flat.push(rec);
        shaped.push(project(rec, selected, nested));
      }

      var text;
      var ext;
      var mime;
      var label;
      if (format === "json" || format === "min") {
        text = JSON.stringify(shaped, null, format === "json" ? 2 : 0);
        ext = "json";
        mime = "application/json";
        label = format === "json" ? "JSON, pretty" : "JSON, minified";
      } else if (format === "ndjson") {
        text = shaped.map(function (r) { return JSON.stringify(r); }).join("\n");
        ext = "ndjson";
        mime = "application/x-ndjson";
        label = "NDJSON";
      } else {
        var delim = el.delimiter.value;
        var paths = selected.map(function (f) {
          return nested && f.group ? f.group + "." + f.id : f.id;
        });
        var rows = [paths.map(function (p) { return csvCell(p, delim); }).join(delim)];
        flat.forEach(function (rec) {
          rows.push(selected.map(function (f) {
            return csvCell(rec[f.id], delim);
          }).join(delim));
        });
        text = rows.join("\r\n");
        ext = "csv";
        mime = "text/csv";
        label = "CSV";
      }

      state.text = text;
      state.ext = ext;
      state.type = mime;
      state.records = count;
      el.output.value = text;
      el.outputLabel.textContent = label;
      el.statFormat.textContent = label;
      el.statRecords.textContent = TK.fmt(count);
      el.statFields.textContent = TK.fmt(selected.length);
      el.statBytes.textContent = TK.fmt(TK.utf8(text).length);
      el.statSeed.textContent = seedText;

      /* preview: first five records, flattened with dot paths */
      var paths = selected.map(function (f) {
        return nested && f.group ? f.group + "." + f.id : f.id;
      });
      el.previewHead.innerHTML = "<tr>" + paths.map(function (p) {
        return "<th>" + TK.esc(p) + "</th>";
      }).join("") + "</tr>";
      el.previewBody.innerHTML = flat.slice(0, 5).map(function (rec) {
        return "<tr>" + selected.map(function (f) {
          return '<td class="mono">' + TK.esc(String(rec[f.id])) + "</td>";
        }).join("") + "</tr>";
      }).join("");
    }

    var update = TK.debounce(build, 80);

    el.seed.addEventListener("input", update);
    el.count.addEventListener("input", update);
    el.format.addEventListener("change", build);
    el.shape.addEventListener("change", build);
    el.delimiter.addEventListener("change", build);
    el.fields.addEventListener("change", build);

    el.newSeed.addEventListener("click", function () {
      var a = new Uint32Array(2);
      window.crypto.getRandomValues(a);
      el.seed.value = a[0].toString(36) + a[1].toString(36);
      build();
    });

    el.copy.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, state.text);
    });

    el.download.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to download yet");
      TK.download("dummy-data." + state.ext, state.text + (state.ext === "csv" ? "\r\n" : "\n"), state.type);
    });

    build();
  }

  render.about =
    "<p><b>Repeatable by design.</b> The seed is hashed into a 32 bit state " +
    "for a small PRNG. The same seed and settings always produce the same " +
    "records, which is what makes fake data useful in a test: a failing row " +
    "can be reproduced instead of hunted. A new seed gives a different set.</p>" +
    "<p><b>What is invented.</b> Names, companies, streets and jobs come from " +
    "local word lists. Dates of birth fall between 1950 and 2005, creation " +
    "timestamps are anchored to 2026-10-24, and amounts are in the range 5.00 " +
    "to 5000.00. Emails and websites use <code>example.com</code>, " +
    "<code>example.net</code> and <code>example.org</code>, the reserved " +
    "domains from RFC 2606, so no generated address can reach a real person. " +
    "Phone numbers use the 555-01xx fictional range.</p>" +
    "<p><b>Formats.</b> JSON keeps the nested groups, CSV flattens them with " +
    "dot paths and quotes cells per RFC 4180, and NDJSON writes one object per " +
    "line. Nothing leaves this tab.</p>";

  TK.mount("dummy-json", render);
})();
