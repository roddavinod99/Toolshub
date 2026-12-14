/* ==========================================================================
   DevstackIO Tools — JSON to JSON Schema
   Draft 2020-12 output. The merge rules follow the useful part of
   to-json-schema (MIT): arrays are evidence for one item schema, not a tuple,
   and object shapes are merged by intersecting their required keys.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLE = {
    id: "a3f1c2d4-5b6e-4f70-8a91-2c3d4e5f6a7b",
    name: "Ada Lovelace",
    email: "ada@example.com",
    website: "https://example.com/ada",
    born: "1815-12-10",
    active: true,
    score: 9.5,
    tags: ["math", "code"],
    profile: {
      city: "London",
      joined: "1843-01-01"
    },
    projects: [
      { title: "Analytical Engine", stars: 42, url: "https://example.com/ae" },
      { title: "Notes", stars: 7, archived: false }
    ]
  };

  var SAMPLES = {
    user: SAMPLE,
    simple: { name: "Grace Hopper", age: 85, active: true },
    array: [
      { id: 1, name: "first" },
      { id: 2, name: "second", note: "optional here" }
    ],
    mixed: {
      id: 1,
      value: ["text", 2, true],
      score: null,
      empty: [],
      nested: [[1, 2], [3, 4]]
    }
  };

  function isObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function isIPv4(s) {
    var parts = s.split(".");
    if (parts.length !== 4) return false;
    for (var i = 0; i < 4; i++) {
      if (!/^\d{1,3}$/.test(parts[i])) return false;
      if (parseInt(parts[i], 10) > 255) return false;
    }
    return true;
  }

  function isIPv6(s) {
    if (s.indexOf(":") < 0) return false;
    if (s.indexOf("::") !== s.lastIndexOf("::")) return false;
    var halves = s.split("::");
    var left = halves[0] ? halves[0].split(":") : [];
    var right = halves.length > 1 && halves[1] ? halves[1].split(":") : [];
    var groups = left.concat(right);
    if (halves.length === 1 && groups.length !== 8) return false;
    if (halves.length === 2 && groups.length >= 8) return false;
    for (var i = 0; i < groups.length; i++) {
      if (groups[i] === "") return false;
      if (!/^[0-9a-f]{1,4}$/i.test(groups[i])) return false;
    }
    return true;
  }

  function detectFormat(s) {
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/.test(s)) return "date-time";
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return "date";
    if (/^\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/.test(s)) return "time";
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return "email";
    if (/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s)) return "uuid";
    if (isIPv4(s)) return "ipv4";
    if (isIPv6(s)) return "ipv6";
    if (/^[a-z][a-z0-9+.-]*:[^\s]+$/i.test(s)) return "uri";
    return null;
  }

  function parseError(err, text) {
    var msg = String(err && err.message ? err.message : err);
    var m = /line (\d+) column (\d+)/i.exec(msg);
    if (m) return "Invalid JSON at line " + m[1] + ", column " + m[2] + ": " + msg;
    m = /position (\d+)/i.exec(msg);
    if (m) {
      var pos = parseInt(m[1], 10);
      var before = text.slice(0, pos);
      var line = before.split("\n").length;
      var lastBreak = before.lastIndexOf("\n");
      var col = pos - lastBreak;
      return "Invalid JSON at line " + line + ", column " + col + ": " + msg;
    }
    return "Invalid JSON: " + msg;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>JSON sample</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="jsch-input"><span>paste JSON</span></label>' +
      '<textarea class="tinp" id="jsch-input" rows="12" spellcheck="false"></textarea>' +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="jsch-id"><span>$id, optional</span></label>' +
      '<input class="inp" id="jsch-id" type="text" placeholder="https://example.com/user.schema.json" spellcheck="false">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="jsch-title"><span>title, optional</span></label>' +
      '<input class="inp" id="jsch-title" type="text" placeholder="User" spellcheck="false">' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="jsch-required" checked> mark every observed property as required</label>' +
      '<label class="chk"><input type="checkbox" id="jsch-format" checked> detect date, email, UUID, URI and IP formats</label>' +
      '<label class="chk"><input type="checkbox" id="jsch-additional"> disallow properties that were not in the sample</label>' +
      '<p class="hint">A property missing from one item in an array is never required.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="jsch-samples">' +
      '<button type="button" data-s="user">user with formats</button>' +
      '<button type="button" data-s="simple">simple object</button>' +
      '<button type="button" data-s="array">array of objects</button>' +
      '<button type="button" data-s="mixed">mixed and nested</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>JSON Schema 2020-12</b>' +
      '<span class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jsch-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jsch-download">download</button>' +
      "</span>" +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="jsch-root-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>properties</span><b id="jsch-prop-stat">—</b></div>' +
      '<div class="stat"><span>required</span><b id="jsch-req-stat">—</b></div>' +
      '<div class="stat"><span>formats</span><b id="jsch-format-stat">—</b></div>' +
      '<div class="stat"><span>depth</span><b id="jsch-depth-stat">—</b></div>' +
      "</div>" +
      '<div class="field" id="jsch-error" hidden>' +
      '<div class="callout" data-tone="bad" id="jsch-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>output</span></div>' +
      '<pre class="out out--well" id="jsch-out" style="white-space:pre;overflow:auto;max-height:440px">—</pre>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>shape</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>path</th><th>type</th><th>format</th>' +
      '</tr></thead><tbody id="jsch-rows"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="jsch-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#jsch-input"),
      id: root.querySelector("#jsch-id"),
      title: root.querySelector("#jsch-title"),
      required: root.querySelector("#jsch-required"),
      format: root.querySelector("#jsch-format"),
      additional: root.querySelector("#jsch-additional"),
      samples: root.querySelector("#jsch-samples"),
      rootOut: root.querySelector("#jsch-root-out"),
      propStat: root.querySelector("#jsch-prop-stat"),
      reqStat: root.querySelector("#jsch-req-stat"),
      formatStat: root.querySelector("#jsch-format-stat"),
      depthStat: root.querySelector("#jsch-depth-stat"),
      error: root.querySelector("#jsch-error"),
      errorText: root.querySelector("#jsch-error-text"),
      out: root.querySelector("#jsch-out"),
      rows: root.querySelector("#jsch-rows"),
      detail: root.querySelector("#jsch-detail"),
      copy: root.querySelector("#jsch-copy"),
      download: root.querySelector("#jsch-download")
    };

    var last = null;

    el.input.value = JSON.stringify(SAMPLE, null, 2);

    function fail(msg) {
      el.rootOut.textContent = "—";
      el.propStat.textContent = "—";
      el.reqStat.textContent = "—";
      el.formatStat.textContent = "—";
      el.depthStat.textContent = "—";
      el.out.textContent = "—";
      el.rows.innerHTML = "";
      el.detail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var text = el.input.value;
      var value;
      try {
        value = JSON.parse(text);
      } catch (e) {
        fail(parseError(e, text));
        return;
      }

      var id = el.id.value.replace(/^\s+|\s+$/g, "");
      if (id && /\s/.test(id)) {
        fail("The $id must not contain spaces. Use a URI or a relative reference.");
        return;
      }

      var wantRequired = el.required.checked;
      var wantFormats = el.format.checked;
      var noAdditional = el.additional.checked;

      function same(a, b) {
        return JSON.stringify(a) === JSON.stringify(b);
      }

      function mergedFormats(schemas) {
        var format = null;
        for (var i = 0; i < schemas.length; i++) {
          var f = schemas[i].format || null;
          if (i === 0) format = f;
          else if (format !== f) return null;
        }
        return format;
      }

      function mergeSchemas(schemas) {
        if (!schemas.length) return {};
        var allSame = true;
        for (var s = 1; s < schemas.length; s++) {
          if (!same(schemas[0], schemas[s])) {
            allSame = false;
            break;
          }
        }
        if (allSame) return schemas[0];

        var allObjects = true;
        var allArrays = true;
        var allNumbers = true;
        var allIntegers = true;
        for (var i = 0; i < schemas.length; i++) {
          if (schemas[i].type !== "object") allObjects = false;
          if (schemas[i].type !== "array") allArrays = false;
          if (schemas[i].type !== "number" && schemas[i].type !== "integer") allNumbers = false;
          if (schemas[i].type !== "integer") allIntegers = false;
          if (schemas[i].anyOf) {
            allObjects = false;
            allArrays = false;
            allNumbers = false;
          }
        }

        if (allObjects) return mergeObjects(schemas);
        if (allArrays) return mergeArrays(schemas);
        if (allNumbers) return { type: allIntegers ? "integer" : "number" };

        var allStrings = true;
        for (var j = 0; j < schemas.length; j++) {
          if (schemas[j].type !== "string") allStrings = false;
        }
        if (allStrings) {
          var format = mergedFormats(schemas);
          return format ? { type: "string", format: format } : { type: "string" };
        }

        var allBooleans = true;
        for (var k = 0; k < schemas.length; k++) {
          if (schemas[k].type !== "boolean") allBooleans = false;
        }
        if (allBooleans) return { type: "boolean" };

        var allNulls = true;
        for (var n = 0; n < schemas.length; n++) {
          if (schemas[n].type !== "null") allNulls = false;
        }
        if (allNulls) return { type: "null" };

        var options = [];
        var seen = Object.create(null);
        for (var o = 0; o < schemas.length; o++) {
          var key = JSON.stringify(schemas[o]);
          if (seen[key]) continue;
          seen[key] = true;
          options.push(schemas[o]);
        }
        if (options.length === 1) return options[0];
        return { anyOf: options };
      }

      function mergeObjects(schemas) {
        var keys = [];
        var map = Object.create(null);
        for (var i = 0; i < schemas.length; i++) {
          var props = schemas[i].properties || {};
          var names = Object.keys(props);
          for (var j = 0; j < names.length; j++) {
            var name = names[j];
            if (!map[name]) {
              map[name] = [];
              keys.push(name);
            }
            map[name].push(props[name]);
          }
        }

        var schema = { type: "object" };
        if (keys.length) {
          var properties = {};
          for (var k = 0; k < keys.length; k++) {
            properties[keys[k]] = mergeSchemas(map[keys[k]]);
          }
          schema.properties = properties;

          if (wantRequired) {
            var required = [];
            for (var r = 0; r < keys.length; r++) {
              var keyName = keys[r];
              var everywhere = true;
              for (var q = 0; q < schemas.length; q++) {
                var req = schemas[q].required || [];
                if (req.indexOf(keyName) < 0) {
                  everywhere = false;
                  break;
                }
              }
              if (everywhere) required.push(keyName);
            }
            if (required.length) schema.required = required;
          }
        }
        if (noAdditional) schema.additionalProperties = false;
        return schema;
      }

      function mergeArrays(schemas) {
        var items = [];
        var anyOpen = false;
        for (var i = 0; i < schemas.length; i++) {
          if (!schemas[i].items) {
            anyOpen = true;
          } else {
            items.push(schemas[i].items);
          }
        }
        var schema = { type: "array" };
        if (!anyOpen && items.length) schema.items = mergeSchemas(items);
        return schema;
      }

      function schemaForObject(values) {
        var keys = [];
        var map = Object.create(null);
        for (var i = 0; i < values.length; i++) {
          var obj = values[i];
          var names = Object.keys(obj);
          for (var j = 0; j < names.length; j++) {
            var name = names[j];
            if (!map[name]) {
              map[name] = [];
              keys.push(name);
            }
            map[name].push(obj[name]);
          }
        }

        var schema = { type: "object" };
        if (keys.length) {
          var properties = {};
          for (var k = 0; k < keys.length; k++) {
            properties[keys[k]] = schemaForMany(map[keys[k]]);
          }
          schema.properties = properties;

          if (wantRequired) {
            var required = [];
            for (var r = 0; r < keys.length; r++) {
              if (map[keys[r]].length === values.length) required.push(keys[r]);
            }
            if (required.length) schema.required = required;
          }
        }
        if (noAdditional) schema.additionalProperties = false;
        return schema;
      }

      function schemaForArray(arr) {
        var schema = { type: "array" };
        if (arr.length) schema.items = schemaForMany(arr);
        return schema;
      }

      function schemaForValue(v) {
        if (v === null) return { type: "null" };
        if (typeof v === "string") {
          var format = wantFormats ? detectFormat(v) : null;
          return format ? { type: "string", format: format } : { type: "string" };
        }
        if (typeof v === "number") {
          if (isFinite(v) && Math.floor(v) === v) return { type: "integer" };
          return { type: "number" };
        }
        if (typeof v === "boolean") return { type: "boolean" };
        if (Array.isArray(v)) return schemaForArray(v);
        if (isObject(v)) return schemaForObject([v]);
        return {};
      }

      function schemaForMany(values) {
        if (!values.length) return {};
        if (values.length === 1) return schemaForValue(values[0]);
        var allObjects = true;
        var allArrays = true;
        for (var i = 0; i < values.length; i++) {
          if (!isObject(values[i])) allObjects = false;
          if (!Array.isArray(values[i])) allArrays = false;
          if (!allObjects && !allArrays) break;
        }
        if (allObjects) return schemaForObject(values);
        if (allArrays) {
          var flat = [];
          for (var j = 0; j < values.length; j++) {
            for (var k = 0; k < values[j].length; k++) flat.push(values[j][k]);
          }
          var nested = { type: "array" };
          if (flat.length) nested.items = schemaForMany(flat);
          return nested;
        }
        var schemas = [];
        for (var m = 0; m < values.length; m++) schemas.push(schemaForValue(values[m]));
        return mergeSchemas(schemas);
      }

      var root = schemaForValue(value);
      var schema = { "$schema": "https://json-schema.org/draft/2020-12/schema" };
      if (id) schema.$id = id;
      var title = el.title.value.replace(/^\s+|\s+$/g, "");
      if (title) schema.title = title;
      Object.keys(root).forEach(function (key) {
        schema[key] = root[key];
      });

      var output = JSON.stringify(schema, null, 2);

      var stats = { properties: 0, required: 0, formats: 0, depth: 0 };
      var shapeRows = [];
      var seenPaths = 0;

      function walk(node, path, depth) {
        if (!node || typeof node !== "object") return;
        if (depth > stats.depth) stats.depth = depth;
        if (node.type === "object" && node.properties) {
          var names = Object.keys(node.properties);
          stats.properties += names.length;
          if (node.required) stats.required += node.required.length;
          for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var child = node.properties[name];
            if (seenPaths < 40) {
              shapeRows.push({
                path: path + "." + name,
                type: child.type || (child.anyOf ? "anyOf" : "any"),
                format: child.format || ""
              });
              seenPaths++;
            }
            walk(child, path + "." + name, depth + 1);
          }
        } else if (node.type === "array") {
          if (node.items) {
            if (seenPaths < 40) {
              shapeRows.push({
                path: path + "[]",
                type: node.items.type || (node.items.anyOf ? "anyOf" : "any"),
                format: node.items.format || ""
              });
              seenPaths++;
            }
            walk(node.items, path + "[]", depth + 1);
          }
        } else if (node.anyOf) {
          for (var a = 0; a < node.anyOf.length; a++) {
            walk(node.anyOf[a], path + " | " + (a + 1), depth + 1);
          }
        }
        if (node.format) stats.formats++;
      }

      walk(root, "$", 1);

      el.error.hidden = true;
      el.rootOut.textContent = root.type || (root.anyOf ? "anyOf" : "any");
      el.propStat.textContent = String(stats.properties);
      el.reqStat.textContent = String(stats.required);
      el.formatStat.textContent = String(stats.formats);
      el.depthStat.textContent = String(stats.depth);
      el.out.textContent = output;

      el.rows.innerHTML = shapeRows.length
        ? shapeRows.map(function (row) {
            return "<tr><td><code>" + TK.esc(row.path) + "</code></td><td>" +
              TK.esc(row.type) + "</td><td>" + TK.esc(row.format) + "</td></tr>";
          }).join("")
        : '<tr><td colspan="3" class="faint">The root has no properties or array items.</td></tr>';

      el.detail.textContent =
        "$schema: draft 2020-12" +
        "\nroot type: " + (root.type || "anyOf") +
        "\nproperties: " + stats.properties +
        "\nrequired: " + stats.required +
        "\nformats detected: " + stats.formats +
        "\nproperties missing from any array item are optional" +
        (noAdditional ? "\nadditionalProperties is false" : "\nadditionalProperties is allowed");

      last = {
        json: output,
        root: root.type || "anyOf",
        properties: stats.properties
      };
    }

    ["#jsch-input", "#jsch-id", "#jsch-title"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 160));
    });
    ["#jsch-required", "#jsch-format", "#jsch-additional"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "change", paint);
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-s]");
      if (!btn) return;
      var sample = SAMPLES[btn.getAttribute("data-s")];
      if (!sample) return;
      el.input.value = JSON.stringify(sample, null, 2);
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copy(last.json).then(
        function () { TK.toast("Schema copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    el.download.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to download yet");
      TK.download("schema.json", last.json, "application/json;charset=utf-8");
      TK.toast("Download started");
    });

    paint();
  }

  render.about =
    "<p><b>Draft 2020-12, not draft-04.</b> The output declares " +
    "<code>https://json-schema.org/draft/2020-12/schema</code>. Arrays use " +
    "one item schema built from every item in the sample; objects merge their " +
    "properties and keep a property required only when it appears in every " +
    "sampled object. A property missing from one array item is optional.</p>" +
    "<p><b>Formats are evidence, not validation.</b> A string that looks like " +
    "an email gets <code>format: \"email\"</code>, a UUID gets " +
    "<code>format: \"uuid\"</code>, and a date gets <code>date</code>. JSON " +
    "Schema treats most formats as annotations unless the validator is " +
    "configured to assert them, so the schema still describes the sample " +
    "rather than proving the data is valid.</p>" +
    "<p><b>Privacy.</b> The JSON stays in this page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("json-schema", render);
})();
