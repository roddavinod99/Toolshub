/* ==========================================================================
   DevstackIO Tools — JSON to TypeScript
   Infers interfaces from a JSON sample. The shape is based on json2ts (MIT),
   with the missing pieces added: merged array-item shapes, optional fields,
   nested arrays, unions, quoted property names, readonly fields and a
   TypeScript-safe name for every interface.
   ========================================================================== */

(function () {
  "use strict";

  var RESERVED = {
    "break": 1, "case": 1, "catch": 1, "class": 1, "const": 1, "continue": 1,
    "debugger": 1, "default": 1, "delete": 1, "do": 1, "else": 1, "enum": 1,
    "export": 1, "extends": 1, "false": 1, "finally": 1, "for": 1, "function": 1,
    "if": 1, "import": 1, "in": 1, "instanceof": 1, "new": 1, "null": 1,
    "return": 1, "super": 1, "switch": 1, "this": 1, "throw": 1, "true": 1,
    "try": 1, "typeof": 1, "var": 1, "void": 1, "while": 1, "with": 1,
    "as": 1, "implements": 1, "interface": 1, "let": 1, "package": 1,
    "private": 1, "protected": 1, "public": 1, "static": 1, "yield": 1,
    "any": 1, "boolean": 1, "number": 1, "string": 1, "symbol": 1, "unknown": 1,
    "never": 1, "object": 1
  };

  var SAMPLE = {
    id: 1,
    name: "Ada Lovelace",
    email: "ada@example.com",
    active: true,
    score: 9.5,
    tags: ["math", "code"],
    profile: {
      city: "London",
      joined: "1843-01-01"
    },
    projects: [
      { title: "Analytical Engine", stars: 42 },
      { title: "Notes", stars: 7, archived: false }
    ]
  };

  var SAMPLES = {
    user: SAMPLE,
    simple: { name: "Grace Hopper", age: 85, active: true },
    array: [
      { id: 1, name: "first", tags: ["a"] },
      { id: 2, name: "second", tags: [] }
    ],
    mixed: {
      id: 1,
      tags: ["a", 2, true],
      score: null,
      empty: [],
      nested: [[1, 2], [3, 4]],
      owner: { name: "Ada", address: null }
    }
  };

  function isObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function typeName(value, fallback) {
    var s = String(value == null ? "" : value).replace(/[^A-Za-z0-9]+/g, " ").replace(/^\s+|\s+$/g, "");
    if (!s) s = fallback || "Object";
    var parts = s.split(/\s+/);
    var out = "";
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      out += parts[i].charAt(0).toUpperCase() + parts[i].slice(1);
    }
    if (!out) out = fallback || "Object";
    if (/^[0-9]/.test(out)) out = "T" + out;
    if (RESERVED[out]) out += "Type";
    return out;
  }

  function singular(word) {
    var s = String(word || "");
    if (/ies$/i.test(s)) return s.slice(0, -3) + "y";
    if (/(ches|shes|xes|zes|ses)$/i.test(s)) return s.slice(0, -2);
    if (/ss$/i.test(s)) return s;
    if (/us$/i.test(s)) return s;
    if (/s$/i.test(s)) return s.slice(0, -1);
    return s;
  }

  function hintName(key, isArray) {
    var base = String(key == null ? "" : key);
    if (isArray) base = singular(base);
    return typeName(base, isArray ? "Item" : "Object");
  }

  function propertyName(key) {
    var s = String(key);
    if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(s)) return s;
    return JSON.stringify(s);
  }

  function descKey(d) {
    if (!d) return "unknown";
    if (d.kind === "primitive") return d.type;
    if (d.kind === "null") return "null";
    if (d.kind === "object") return "object:" + d.name;
    if (d.kind === "array") return "array:" + descKey(d.item);
    if (d.kind === "union") return "union:" + d.types.map(descKey).join("|");
    return "unknown";
  }

  function typeFor(d) {
    if (!d) return "unknown";
    if (d.kind === "primitive") return d.type;
    if (d.kind === "null") return "null";
    if (d.kind === "object") return d.name;
    if (d.kind === "array") {
      var inner = typeFor(d.item);
      return (d.item && d.item.kind === "union" ? "(" + inner + ")" : inner) + "[]";
    }
    if (d.kind === "union") {
      var seen = {};
      var parts = [];
      for (var i = 0; i < d.types.length; i++) {
        var key = descKey(d.types[i]);
        if (seen[key]) continue;
        seen[key] = true;
        parts.push(typeFor(d.types[i]));
      }
      return parts.length === 1 ? parts[0] : parts.join(" | ");
    }
    return "unknown";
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
      '<label class="lbl" for="jt-input"><span>paste JSON</span></label>' +
      '<textarea class="tinp" id="jt-input" rows="12" spellcheck="false"></textarea>' +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="jt-name"><span>root name</span></label>' +
      '<input class="inp" id="jt-name" type="text" value="Root" spellcheck="false">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="jt-export"><span>output</span></label>' +
      '<label class="chk"><input type="checkbox" id="jt-export" checked> export the types</label>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="jt-readonly"> readonly fields</label>' +
      '<label class="chk"><input type="checkbox" id="jt-optional"> mark every field optional</label>' +
      '<p class="hint">Fields missing from some array items are marked optional automatically.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="jt-samples">' +
      '<button type="button" data-s="user">user and projects</button>' +
      '<button type="button" data-s="simple">simple object</button>' +
      '<button type="button" data-s="array">root array</button>' +
      '<button type="button" data-s="mixed">mixed values</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>TypeScript</b>' +
      '<span class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jt-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jt-download">download</button>' +
      "</span>" +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="jt-root-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>interfaces</span><b id="jt-iface-stat">—</b></div>' +
      '<div class="stat"><span>fields</span><b id="jt-field-stat">—</b></div>' +
      '<div class="stat"><span>optional</span><b id="jt-optional-stat">—</b></div>' +
      '<div class="stat"><span>arrays</span><b id="jt-array-stat">—</b></div>' +
      "</div>" +
      '<div class="field" id="jt-error" hidden>' +
      '<div class="callout" data-tone="bad" id="jt-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>output</span></div>' +
      '<pre class="out out--well" id="jt-out" style="white-space:pre;overflow:auto;max-height:440px">—</pre>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>interfaces</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>interface</th><th class="num">fields</th><th class="num">optional</th>' +
      '</tr></thead><tbody id="jt-rows"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="jt-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#jt-input"),
      name: root.querySelector("#jt-name"),
      exportTypes: root.querySelector("#jt-export"),
      readonly: root.querySelector("#jt-readonly"),
      optional: root.querySelector("#jt-optional"),
      samples: root.querySelector("#jt-samples"),
      rootOut: root.querySelector("#jt-root-out"),
      ifaceStat: root.querySelector("#jt-iface-stat"),
      fieldStat: root.querySelector("#jt-field-stat"),
      optionalStat: root.querySelector("#jt-optional-stat"),
      arrayStat: root.querySelector("#jt-array-stat"),
      error: root.querySelector("#jt-error"),
      errorText: root.querySelector("#jt-error-text"),
      out: root.querySelector("#jt-out"),
      rows: root.querySelector("#jt-rows"),
      detail: root.querySelector("#jt-detail"),
      copy: root.querySelector("#jt-copy"),
      download: root.querySelector("#jt-download")
    };

    var last = null;

    el.input.value = JSON.stringify(SAMPLE, null, 2);

    function fail(msg) {
      el.rootOut.textContent = "—";
      el.ifaceStat.textContent = "—";
      el.fieldStat.textContent = "—";
      el.optionalStat.textContent = "—";
      el.arrayStat.textContent = "—";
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

      var used = Object.create(null);
      var interfaces = [];
      var fields = 0;
      var optionals = 0;
      var arrays = 0;
      var maxDepth = 0;
      var rootName = typeName(el.name.value, "Root");
      var allOptional = el.optional.checked;

      function uniqueName(base) {
        var candidate = base || "Object";
        var n = 2;
        while (used[candidate]) {
          candidate = (base || "Object") + n;
          n++;
        }
        used[candidate] = true;
        return candidate;
      }

      function union(descs) {
        var types = [];
        var seen = Object.create(null);
        for (var i = 0; i < descs.length; i++) {
          var d = descs[i];
          var key = descKey(d);
          if (seen[key]) continue;
          seen[key] = true;
          types.push(d);
        }
        if (!types.length) return { kind: "primitive", type: "unknown" };
        if (types.length === 1) return types[0];
        return { kind: "union", types: types };
      }

      function makeObject(values, nameHint, depth) {
        var keys = [];
        var map = Object.create(null);
        for (var vi = 0; vi < values.length; vi++) {
          var obj = values[vi];
          var ks = Object.keys(obj);
          for (var ki = 0; ki < ks.length; ki++) {
            var k = ks[ki];
            if (!map[k]) {
              map[k] = { count: 0, values: [] };
              keys.push(k);
            }
            map[k].count++;
            map[k].values.push(obj[k]);
          }
        }

        var interfaceName = uniqueName(nameHint || "Object");
        var iface = { name: interfaceName, fields: [] };

        for (var ii = 0; ii < keys.length; ii++) {
          var key = keys[ii];
          var entry = map[key];
          var desc = inferMany(entry.values, key, depth + 1, false);
          var optional = allOptional || entry.count < values.length;
          if (optional) optionals++;
          fields++;
          iface.fields.push({
            key: key,
            type: typeFor(desc),
            optional: optional
          });
        }

        interfaces.push(iface);
        if (depth > maxDepth) maxDepth = depth;
        return { kind: "object", name: interfaceName };
      }

      function inferMany(values, keyHint, depth, fromArray) {
        if (depth > 40) return { kind: "primitive", type: "unknown" };
        if (!values.length) return { kind: "primitive", type: "unknown" };
        if (values.length === 1) return inferValue(values[0], keyHint, depth, fromArray);

        var allObjects = true;
        var allArrays = true;
        for (var i = 0; i < values.length; i++) {
          if (!isObject(values[i])) allObjects = false;
          if (!Array.isArray(values[i])) allArrays = false;
          if (!allObjects && !allArrays) break;
        }

        if (allObjects) {
          return makeObject(values, hintName(keyHint, fromArray), depth);
        }

        if (allArrays) {
          var flat = [];
          for (var j = 0; j < values.length; j++) {
            for (var k = 0; k < values[j].length; k++) flat.push(values[j][k]);
          }
          return { kind: "array", item: inferMany(flat, keyHint, depth + 1, true) };
        }

        var descs = [];
        for (var m = 0; m < values.length; m++) {
          descs.push(inferValue(values[m], keyHint, depth + 1, fromArray));
        }
        return union(descs);
      }

      function inferValue(v, keyHint, depth, fromArray) {
        if (depth > 40) return { kind: "primitive", type: "unknown" };
        if (v === null) return { kind: "null" };
        if (Array.isArray(v)) {
          arrays++;
          return { kind: "array", item: inferMany(v, keyHint, depth + 1, true) };
        }
        if (isObject(v)) {
          return makeObject([v], hintName(keyHint, fromArray), depth);
        }
        if (typeof v === "string") return { kind: "primitive", type: "string" };
        if (typeof v === "number") return { kind: "primitive", type: "number" };
        if (typeof v === "boolean") return { kind: "primitive", type: "boolean" };
        return { kind: "primitive", type: "unknown" };
      }

      var rootDesc;
      if (Array.isArray(value)) {
        arrays++;
        rootDesc = { kind: "array", item: inferMany(value, rootName + "Item", 0, true) };
      } else if (isObject(value)) {
        rootDesc = makeObject([value], rootName, 0);
      } else {
        rootDesc = inferValue(value, rootName, 0, false);
      }

      var exported = el.exportTypes.checked;
      var readonly = el.readonly.checked;
      var lines = [];

      for (var n = 0; n < interfaces.length; n++) {
        var face = interfaces[n];
        lines.push((exported ? "export " : "") + "interface " + face.name + " {");
        if (!face.fields.length) {
          lines.push("  " + (readonly ? "readonly " : "") + "[key: string]: unknown;");
        } else {
          for (var f = 0; f < face.fields.length; f++) {
            var field = face.fields[f];
            lines.push(
              "  " + (readonly ? "readonly " : "") + propertyName(field.key) +
              (field.optional ? "?" : "") + ": " + field.type + ";"
            );
          }
        }
        lines.push("}");
        if (n < interfaces.length - 1) lines.push("");
      }

      if (rootDesc.kind !== "object") {
        if (lines.length) lines.push("");
        lines.push((exported ? "export " : "") + "type " + rootName + " = " + typeFor(rootDesc) + ";");
      }

      var code = lines.join("\n");
      el.error.hidden = true;
      el.rootOut.textContent = typeFor(rootDesc);
      el.ifaceStat.textContent = String(interfaces.length);
      el.fieldStat.textContent = String(fields);
      el.optionalStat.textContent = String(optionals);
      el.arrayStat.textContent = String(arrays);
      el.out.textContent = code;

      el.rows.innerHTML = interfaces.length
        ? interfaces.map(function (face) {
            var opt = face.fields.filter(function (field) { return field.optional; }).length;
            return "<tr><td>" + TK.esc(face.name) + '</td><td class="num">' +
              face.fields.length + '</td><td class="num">' + opt + "</td></tr>";
          }).join("")
        : '<tr><td colspan="3" class="faint">The root is not an object, so there are no interfaces.</td></tr>';

      el.detail.textContent =
        "root type: " + typeFor(rootDesc) +
        "\ninterfaces: " + interfaces.length +
        "\nfields: " + fields + " (" + optionals + " optional)" +
        "\narrays: " + arrays +
        "\nmaximum nesting depth: " + maxDepth +
        "\nempty arrays become unknown[]; a missing key in any array item becomes optional";

      last = {
        code: code,
        root: typeFor(rootDesc),
        interfaces: interfaces.length
      };
    }

    ["#jt-input", "#jt-name"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 160));
    });
    ["#jt-export", "#jt-readonly", "#jt-optional"].forEach(function (sel) {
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
      TK.copy(last.code).then(
        function () { TK.toast("TypeScript copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    el.download.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to download yet");
      TK.download("types.ts", last.code, "text/plain;charset=utf-8");
      TK.toast("Download started");
    });

    paint();
  }

  render.about =
    "<p><b>What is inferred.</b> Every object becomes an interface. A key " +
    "that appears in every sample object is required; a key missing from any " +
    "object in an array is optional. Array item shapes are merged rather than " +
    "trusting only the first item. Empty arrays become unknown[], null becomes " +
    "null, and a mixed array becomes a union.</p>" +
    "<p><b>What it cannot know.</b> A sample is evidence, not a contract. One " +
    "object cannot prove that a field is always present, and one string " +
    "cannot prove that a field is always a date. The optional switch is there " +
    "for an incomplete sample; readonly is there when the consumer should not " +
    "mutate the value. Property names that are not valid identifiers are " +
    "quoted rather than silently changed.</p>" +
    "<p><b>Privacy.</b> The JSON stays in this page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("json-ts", render);
})();
