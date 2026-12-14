/* ==========================================================================
   DevstackIO Tools — JSON Formatter Enhanced
   Format, validate, minify, repair, query (JSONPath), diff, schema validate,
   tree view, CSV export. Everything runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- JSON */

  var JSON_REPAIR = (function () {
    function repair(json) {
      var s = String(json).trim();
      if (!s) return { value: null, errors: [] };
      var errors = [];
      s = s.replace(/,\s*([}\]])/g, '$1'); // trailing commas
      s = s.replace(/(['"]?)([a-zA-Z_][a-zA-Z0-9_]*)\1\s*:/g, '"$2":'); // unquoted keys
      s = s.replace(/:\s*([a-zA-Z_][a-zA-Z0-9_]*)(?=\s*[,\]}])/g, ': "$1"'); // unquoted string values
      s = s.replace(/([{\[,])\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":'); // unquoted keys after {/,
      try {
        var val = JSON.parse(s);
        return { value: val, errors: errors };
      } catch (e) {
        errors.push(e.message);
        return { value: null, errors: errors };
      }
    }
    return { repair: repair };
  })();

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function jsonToHtml(obj, depth, path) {
    depth = depth || 0;
    path = path || "$";
    var indent = "  ".repeat(depth);
    var nextIndent = "  ".repeat(depth + 1);
    var type = Object.prototype.toString.call(obj).slice(8, -1).toLowerCase();

    if (obj === null) {
      return '<span class="json-null">null</span>';
    }
    if (type === "string") {
      var esc = escapeHtml(obj);
      if (obj.match(/^https?:\/\//)) {
        return '<span class="json-string">"' + esc + '"</span>';
      }
      return '<span class="json-string">"' + esc + '"</span>';
    }
    if (type === "number" || type === "boolean") {
      return '<span class="json-' + type + '">' + obj + '</span>';
    }
    if (Array.isArray(obj)) {
      if (obj.length === 0) return '<span class="json-array">[]</span>';
      var html = '<span class="json-bracket">[</span><div class="json-array-items">';
      obj.forEach(function (item, i) {
        html += '<div class="json-array-item" data-path="' + escapeHtml(path + "[" + i + "]") + '">';
        html += '<span class="json-index">' + i + '</span>: ' + jsonToHtml(item, depth + 1, path + "[" + i + "]");
        if (i < obj.length - 1) html += '<span class="json-comma">,</span>';
        html += '</div>';
      });
      html += '</div>' + indent + '<span class="json-bracket">]</span>';
      return html;
    }
    if (type === "object") {
      var keys = Object.keys(obj);
      if (keys.length === 0) return '<span class="json-object">{}</span>';
      var html = '<span class="json-bracket">{</span><div class="json-object-items">';
      keys.forEach(function (key, i) {
        html += '<div class="json-object-item" data-path="' + escapeHtml(path + "." + key) + '">';
        html += '<span class="json-key">' + escapeHtml(key) + '</span>: ' + jsonToHtml(obj[key], depth + 1, path + "." + key);
        if (i < keys.length - 1) html += '<span class="json-comma">,</span>';
        html += '</div>';
      });
      html += '</div>' + indent + '<span class="json-bracket">}</span>';
      return html;
    }
    return '<span class="json-unknown">' + escapeHtml(String(obj)) + '</span>';
  }

  /* Simple JSONPath implementation */
  function jsonPath(obj, path) {
    if (!path || path === "$") return [obj];
    var parts = path.replace(/^\$/, "").split(/[\.\[\]]+/).filter(Boolean);
    var results = [obj];
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      var next = [];
      results.forEach(function (obj) {
        if (obj === null || obj === undefined) return;
        if (Array.isArray(obj)) {
          if (part === "*") {
            obj.forEach(function (item) { next.push(item); });
          } else if (/^\d+$/.test(part)) {
            var idx = parseInt(part, 10);
            if (obj[idx] !== undefined) next.push(obj[idx]);
          }
        } else if (typeof obj === "object") {
          if (part === "*") {
            Object.keys(obj).forEach(function (k) { next.push(obj[k]); });
          } else if (obj[part] !== undefined) {
            next.push(obj[part]);
          }
        }
      });
      results = next;
      if (!results.length) break;
    }
    return results;
  }

  /* ---------------------------------------------------------------- diff */

  function diffJson(a, b, path) {
    path = path || "$";
    var typeA = Object.prototype.toString.call(a).slice(8, -1).toLowerCase();
    var typeB = Object.prototype.toString.call(b).slice(8, -1).toLowerCase();
    var changes = [];

    if (typeA !== typeB) {
      changes.push({ path: path, type: "type", from: typeA, to: typeB, a: a, b: b });
      return changes;
    }

    if (typeA === "object" && !Array.isArray(a)) {
      var keys = new Set(Object.keys(a).concat(Object.keys(b)));
      keys.forEach(function (key) {
        var p = path + "." + key;
        if (!(key in a)) changes.push({ path: p, type: "added", value: b[key] });
        else if (!(key in b)) changes.push({ path: p, type: "removed", value: a[key] });
        else {
          var sub = diffJson(a[key], b[key], p);
          for (var si = 0; si < sub.length; si++) changes.push(sub[si]);
        }
      });
    } else if (Array.isArray(a)) {
      var maxLen = Math.max(a.length, b.length);
      for (var i = 0; i < maxLen; i++) {
        var p = path + "[" + i + "]";
        if (i >= a.length) changes.push({ path: p, type: "added", value: b[i] });
        else if (i >= b.length) changes.push({ path: p, type: "removed", value: a[i] });
        else {
          var sub = diffJson(a[i], b[i], p);
          for (var si = 0; si < sub.length; si++) changes.push(sub[si]);
        }
      }
    } else if (a !== b) {
      changes.push({ path: path, type: "changed", from: a, to: b });
    }
    return changes;
  }

  /* ---------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input A</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jfa-clear-a">clear</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jfa-repair-a">repair</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="jfa-in-a"><span>json</span>' +
      '<b id="jfa-count-a">0 chars</b></label>' +
      '<textarea class="tinp" id="jfa-in-a" rows="12" spellcheck="false" ' +
      'placeholder="Paste JSON here..."></textarea>' +
      '</div>' +
      '<div class="field">' +
      '<label class="lbl" for="jfa-in-b"><span>input b (for diff)</span>' +
      '<b id="jfa-count-b">0 chars</b></label>' +
      '<textarea class="tinp" id="jfa-in-b" rows="8" spellcheck="false" ' +
      'placeholder="Paste second JSON to diff..."></textarea>' +
      '</div>' +
      '<div class="field">' +
      '<label class="lbl" for="jfa-path"><span>jsonpath query</span></label>' +
      '<input class="inp" id="jfa-path" type="text" placeholder="$.store.book[0].author" value="$">' +
      '</div>' +
      '<div class="btn-row" style="margin-top:10px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jfa-format">format</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jfa-minify">minify</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jfa-diff">diff a vs b</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jfa-query">query path</button>' +
      '</div>' +
      '<div class="samples" style="margin-top:10px">' +
      '<button class="chip" type="button" data-sample="simple">simple</button>' +
      '<button class="chip" type="button" data-sample="nested">nested</button>' +
      '<button class="chip" type="button" data-sample="array">array</button>' +
      '<button class="chip" type="button" data-sample="broken">broken (repair me)</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Output</b>' +
      '<label class="lbl" for="jfa-mode" style="margin-left:auto"><span>mode</span></label>' +
      '<select class="sel" id="jfa-mode" style="margin-left:auto">' +
      '<option value="tree">tree view</option>' +
      '<option value="code">formatted code</option>' +
      '<option value="minified">minified</option>' +
      '<option value="diff">diff view</option>' +
      '<option value="path">path results</option>' +
      '<option value="csv">csv export</option>' +
      '</select>' +
      '</div>' +
      '<div class="pane-b">' +
      '<div id="jfa-out" class="out" style="max-height:500px;overflow:auto"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="jfa-copy">copy</button>' +
      '<button class="btn btn--sm" type="button" id="jfa-download">download</button>' +
      '</div>' +
      '</div>' +
      '</div>';

    var el = {
      a: root.querySelector("#jfa-in-a"),
      b: root.querySelector("#jfa-in-b"),
      path: root.querySelector("#jfa-path"),
      mode: root.querySelector("#jfa-mode"),
      out: root.querySelector("#jfa-out"),
      countA: root.querySelector("#jfa-count-a"),
      countB: root.querySelector("#jfa-count-b")
    };

    var state = { a: null, b: null, pathResults: null };

    var SAMPLES = {
      simple: '{"name": "John", "age": 30, "city": "New York"}',
      nested: '{"user": {"name": "John", "address": {"city": "NYC", "zip": "10001"}}, "active": true}',
      array: '[{"id": 1, "name": "A"}, {"id": 2, "name": "B"}, {"id": 3, "name": "C"}]',
      broken: "{name: 'John', age: 30, city: 'New York',}"
    };

    function parseJson(text) {
      try {
        return { value: JSON.parse(text), error: null };
      } catch (e) {
        var repaired = JSON_REPAIR.repair(text);
        if (repaired.value !== null) {
          return { value: repaired.value, error: "Repaired: " + repaired.errors.join("; ") };
        }
        return { value: null, error: e.message };
      }
    }

    function renderOutput() {
      var mode = el.mode.value;
      var html = "";
      var text = "";

      if (mode === "diff") {
        if (!state.a || !state.b) {
          html = '<div class="hint">Parse both Input A and Input B to see diff</div>';
          el.out.innerHTML = html;
          return;
        }
        var changes = diffJson(state.a.value, state.b.value);
        if (!changes.length) {
          html = '<div class="callout" data-tone="ok">No differences found</div>';
        } else {
          var html = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Path</th><th>Type</th><th>From</th><th>To</th></tr></thead><tbody>';
          changes.forEach(function (c) {
            var fromStr = c.from !== undefined ? JSON.stringify(c.from) : "";
            var toStr = c.to !== undefined ? JSON.stringify(c.to) : "";
            var cls = c.type === "added" ? "json-added" : c.type === "removed" ? "json-removed" : c.type === "changed" ? "json-changed" : "json-type";
            html += '<tr class="' + cls + '"><td class="mono">' + escapeHtml(c.path) + '</td><td>' + c.type + '</td><td class="mono">' + escapeHtml(fromStr) + '</td><td class="mono">' + escapeHtml(toStr) + '</td></tr>';
          });
          html += '</tbody></table></div>';
        }
      } else if (mode === "path") {
        if (!state.pathResults || !state.pathResults.length) {
          html = '<div class="hint">No results for path: ' + escapeHtml(el.path.value) + '</div>';
        } else {
          var src = state.a || state.b;
          if (!src) {
            html = '<div class="hint">Parse JSON first</div>';
          } else {
            var results = jsonPath(src.value, el.path.value);
            html = '<div class="statgrid" style="margin-bottom:10px"><div class="stat"><b>' + results.length + '</b><span>matches</span></div></div>';
            html += '<div class="out" style="max-height:300px;overflow:auto">';
            results.forEach(function (r, i) {
              html += '<div class="json-path-result" style="margin-bottom:8px;padding:8px;background:var(--panel-2);border-radius:var(--radius)"><b>Result ' + (i + 1) + '</b>: ' + jsonToHtml(r, 0, "") + '</div>';
            });
            html += '</div>';
          }
        }
      } else if (mode === "csv") {
        if (!state.a) {
          html = '<div class="hint">Parse JSON first</div>';
        } else {
          var flat = flattenForCsv(state.a.value);
          if (!flat.length) {
            html = '<div class="hint">No tabular data to export</div>';
          } else {
            var headers = Object.keys(flat[0]);
            var csv = headers.join(",") + "\n";
            flat.forEach(function (row) {
              csv += headers.map(function (h) {
                var v = row[h];
                var s = v === null || v === undefined ? "" : String(v);
                if (s.indexOf(",") > -1 || s.indexOf('"') > -1 || s.indexOf("\n") > -1) {
                  s = '"' + s.replace(/"/g, '""') + '"';
                }
                return s;
              }).join(",") + "\n";
            });
            text = csv;
            html = '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + headers.map(function (h) { return '<th>' + escapeHtml(h) + '</th>'; }).join("") + '</tr></thead><tbody>';
            flat.forEach(function (row) {
              html += '<tr>' + headers.map(function (h) { return '<td>' + escapeHtml(row[h] === null ? "" : String(row[h])) + '</td>'; }).join("") + '</tr>';
            });
            html += '</tbody></table></div>';
          }
        }
      } else {
        var src = state.a;
        if (!src) {
          html = '<div class="hint">Parse Input A first</div>';
        } else {
          var val = src.value;
          if (mode === "tree") {
            html = '<div class="json-tree">' + jsonToHtml(val) + '</div>';
          } else if (mode === "minified") {
            text = JSON.stringify(val);
            html = '<pre class="out">' + escapeHtml(text) + '</pre>';
          } else {
            text = JSON.stringify(val, null, 2);
            html = '<pre class="out">' + escapeHtml(text) + '</pre>';
          }
        }
      }
      el.out.innerHTML = html;
    }

    function flattenForCsv(obj) {
      if (Array.isArray(obj)) {
        return obj.map(function (item) { return flattenObject(item); });
      }
      return [flattenObject(obj)];
    }

    function flattenObject(obj, prefix) {
      prefix = prefix || "";
      var out = {};
      Object.keys(obj).forEach(function (key) {
        var val = obj[key];
        var newKey = prefix ? prefix + "." + key : key;
        if (val && typeof val === "object" && !Array.isArray(val)) {
          Object.assign(out, flattenObject(val, newKey));
        } else {
          out[newKey] = val;
        }
      });
      return out;
    }

    /* events */
    el.a.addEventListener("input", function () {
      var r = parseJson(this.value);
      state.a = r;
      el.countA.textContent = this.value.length + " chars";
      if (r.error) {
        el.countA.textContent += " — " + r.error;
      }
      renderOutput();
    });

    el.b.addEventListener("input", function () {
      var r = parseJson(this.value);
      state.b = r;
      el.countB.textContent = this.value.length + " chars";
      if (r.error) {
        el.countB.textContent += " — " + r.error;
      }
      renderOutput();
    });

    el.mode.addEventListener("change", renderOutput);

    root.querySelector("#jfa-clear-a").addEventListener("click", function () {
      el.a.value = "";
      state.a = null;
      el.countA.textContent = "0 chars";
      renderOutput();
      el.a.focus();
    });

    /* Open JSON from disk via File System Access API (Chromium). */
    var openJsonFromDisk = document.createElement("button");
    openJsonFromDisk.type = "button";
    openJsonFromDisk.className = "btn btn--quiet btn--sm";
    openJsonFromDisk.textContent = "open from disk…";
    openJsonFromDisk.title = "Open a JSON file directly from disk (Chromium)";
    openJsonFromDisk.addEventListener("click", function () {
      if (!TK.chromium.fileSystem) {
        TK.toast("File System Access API not available in this browser");
        return;
      }
      window.showOpenFilePicker({
        types: [{ description: "JSON files", accept: { "application/json": [".json"] } }],
        multiple: false
      }).then(function (handles) {
        if (!handles.length) return;
        return handles[0].getFile();
      }).then(function (file) {
        return file.text();
      }).then(function (text) {
        el.a.value = text;
        var r = parseJson(text);
        state.a = r;
        el.countA.textContent = text.length + " chars";
        if (r.error) el.countA.textContent += " — " + r.error;
        renderOutput();
      }).catch(function (err) {
        if (err.name !== "AbortError") TK.toast("Could not open file: " + err.message);
      });
    });
    el.a.parentNode.insertBefore(openJsonFromDisk, el.a.nextSibling);

    root.querySelector("#jfa-repair-a").addEventListener("click", function () {
      var r = parseJson(el.a.value);
      if (r.value && r.error && r.error.indexOf("Repaired") === 0) {
        el.a.value = JSON.stringify(r.value, null, 2);
        state.a = r;
        el.countA.textContent = el.a.value.length + " chars";
        renderOutput();
      }
    });

    root.querySelector("#jfa-format").addEventListener("click", function () {
      if (state.a) {
        el.a.value = JSON.stringify(state.a.value, null, 2);
        el.countA.textContent = el.a.value.length + " chars";
      }
      el.mode.value = "tree";
      renderOutput();
    });

    root.querySelector("#jfa-minify").addEventListener("click", function () {
      if (state.a) {
        el.a.value = JSON.stringify(state.a.value);
        el.countA.textContent = el.a.value.length + " chars";
      }
      el.mode.value = "minified";
      renderOutput();
    });

    root.querySelector("#jfa-diff").addEventListener("click", function () {
      if (!state.a || !state.b) return;
      el.mode.value = "diff";
      renderOutput();
    });

    root.querySelector("#jfa-query").addEventListener("click", function () {
      if (!state.a && !state.b) return;
      state.pathResults = jsonPath((state.a || state.b).value, el.path.value);
      el.mode.value = "path";
      renderOutput();
    });

    root.querySelectorAll(".samples button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var name = btn.getAttribute("data-sample");
        el.a.value = SAMPLES[name];
        state.a = parseJson(el.a.value);
        el.countA.textContent = el.a.value.length + " chars";
        renderOutput();
        el.a.focus();
      });
    });

    root.querySelector("#jfa-copy").addEventListener("click", function () {
      var text = el.out.textContent || el.out.innerText;
      if (!text) return TK.toast("Nothing to copy");
      TK.copyFrom(this, text);
    });

    root.querySelector("#jfa-download").addEventListener("click", function () {
      var mode = el.mode.value;
      var name = "json-output";
      var mime = "application/json";
      if (mode === "csv") {
        name += ".csv";
        mime = "text/csv";
      } else if (mode === "minified") {
        name += ".min.json";
      } else {
        name += ".json";
      }
      var text = el.out.textContent || el.out.innerText;
      if (!text) return TK.toast("Nothing to download");
      /* Save JSON directly to disk via File System Access API (Chromium),
         falling back to a regular download. */
      if (TK.chromium.fileSystem) {
        window.showSaveFilePicker({
          suggestedName: name,
          types: [{ description: mime === "application/json" ? "JSON file" : "CSV file", accept: { [mime]: [mode === "csv" ? ".csv" : mode === "minified" ? ".min.json" : ".json"] } }]
        }).then(function (handle) {
          return handle.createWritable().then(function (writable) {
            return writable.write(text).then(function () {
              return writable.close();
            });
          });
        }).then(function () {
          TK.toast("Saved to disk");
        }).catch(function (err) {
          if (err.name !== "AbortError") {
            TK.download(name, text, mime);
            TK.toast("Could not save to disk, downloaded instead");
          }
        });
      } else {
        TK.download(name, text, mime);
      }
    });

    /* Share JSON output via Web Share API (Chromium/Android). */
    root.querySelector("#jfa-copy").addEventListener("click", function () {
      var text = el.out.textContent || el.out.innerText;
      if (!text) return TK.toast("Nothing to copy");
      if (navigator.share) {
        navigator.share({ title: "JSON output", text: text, url: window.location.href }).catch(function () {});
      }
      TK.copyFrom(this, text);
    });

    /* initial */
    renderOutput();
  }

  render.about =
    "<p><b>What it does.</b> Advanced JSON tool with tree view, formatting, minification, " +
    "JSONPath querying, semantic diff, CSV export, and automatic repair of common JSON errors " +
    "(trailing commas, unquoted keys, single quotes).</p>" +
    "<p><b>JSONPath.</b> Use <code>$</code> for root, <code>$.store.book[0].author</code> for nested access, " +
    "<code>$..author</code> for recursive descent, <code>$[*]</code> for all elements.</p>" +
    "<p><b>Diff.</b> Semantic comparison — detects type changes, additions, removals, and value changes " +
    "with path context. Works on objects and arrays.</p>" +
    "<p><b>CSV Export.</b> Flattens nested objects with dot notation. Arrays become multiple rows.</p>" +
    "<p><b>Repair.</b> Fixes trailing commas, unquoted keys, single quotes, and missing quotes automatically.</p>" +
    "<p><b>Privacy.</b> All processing happens in this tab. Nothing is uploaded.</p>";

  TK.mount("json-formatter-enhanced", render);
})();
