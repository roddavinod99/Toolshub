/* ==========================================================================
   DevstackIO Tools — Multi-Format Structured Diff
   Compare JSON, CSV, YAML, and XML files with semantic diff,
   ignoring formatting differences. Side-by-side and unified views.
   ========================================================================== */

(function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var PARSE_FUNCS = {
    json: function(text) {
      try { return JSON.parse(text); } catch (e) { throw new Error("Invalid JSON: " + e.message); }
    },
    yaml: function(text) {
      if (!window.YAML) throw new Error("YAML parser not loaded");
      try { return window.YAML.parse(text); } catch (e) { throw new Error("Invalid YAML: " + e.message); }
    },
    csv: function(text) {
      var lines = text.trim().split(/\r?\n/);
      if (!lines.length) return [];
      var headers = lines[0].split(",").map(function(h) { return h.trim().replace(/^"|"$/g, ""); });
      return lines.slice(1).map(function(line) {
        var vals = line.split(",").map(function(v) { return v.trim().replace(/^"|"$/g, ""); });
        var obj = {};
        headers.forEach(function(h, i) { obj[h] = vals[i] || ""; });
        return obj;
      });
    },
    xml: function(text) {
      var parser = new DOMParser();
      var doc = parser.parseFromString(text, "text/xml");
      var err = doc.querySelector("parsererror");
      if (err) throw new Error("Invalid XML: " + err.textContent);
      return xmlToObj(doc.documentElement);
    }
  };

  function xmlToObj(node) {
    var obj = {};
    if (node.attributes) {
      for (var i = 0; i < node.attributes.length; i++) {
        var attr = node.attributes[i];
        obj["@" + attr.name] = attr.value;
      }
    }
    if (node.childNodes.length === 1 && node.childNodes[0].nodeType === 3) {
      return node.textContent.trim();
    }
    var children = {};
    for (var i = 0; i < node.childNodes.length; i++) {
      var child = node.childNodes[i];
      if (child.nodeType !== 1) continue;
      var key = child.tagName;
      var val = xmlToObj(child);
      if (children[key]) {
        if (!Array.isArray(children[key])) children[key] = [children[key]];
        children[key].push(val);
      } else {
        children[key] = val;
      }
    }
    Object.assign(obj, children);
    return Object.keys(obj).length ? obj : node.textContent.trim();
  }

  function serialize(obj, format) {
    if (format === "json") return JSON.stringify(obj, null, 2);
    if (format === "yaml" && window.YAML) return window.YAML.stringify(obj);
    if (format === "json") return JSON.stringify(obj, null, 2);
    return JSON.stringify(obj, null, 2);
  }

  function deepEqual(a, b) {
    if (a === b) return true;
    if (a === null || b === null) return false;
    if (typeof a !== "object" || typeof b !== "object") return false;
    var keysA = Object.keys(a), keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (var i = 0; i < keysA.length; i++) {
      var key = keysA[i];
      if (!keysB.includes(key)) return false;
      if (!deepEqual(a[key], b[key])) return false;
    }
    return true;
  }

  function diffObjects(left, right, path) {
    var diffs = [];
    path = path || "$";

    var allKeys = new Set([...Object.keys(left || {}), ...Object.keys(right || {})]);

    for (var key of allKeys) {
      var newPath = path + (path === "$" ? "" : ".") + key;
      var lval = left[key], rval = right[key];
      var lexists = key in left, rexists = key in right;

      if (!lexists) {
        diffs.push({ path: newPath, type: "added", left: undefined, right: rval });
      } else if (!rexists) {
        diffs.push({ path: newPath, type: "removed", left: lval, right: undefined });
      } else if (!deepEqual(lval, rval)) {
        if (typeof lval === "object" && typeof rval === "object" && lval && rval) {
          var nested = diffObjects(lval, rval, newPath);
          for (var ni = 0; ni < nested.length; ni++) diffs.push(nested[ni]);
        } else {
          diffs.push({ path: newPath, type: "changed", left: lval, right: rval });
        }
      }
    }
    return diffs;
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function renderValue(val) {
    if (val === undefined) return '<span style="color:var(--ink-dim)"><em>undefined</em></span>';
    if (val === null) return '<span style="color:var(--signal)">null</span>';
    if (typeof val === "string") return '"' + esc(val) + '"';
    if (typeof val === "object") return '<pre style="margin:0;font-size:12px">' + esc(JSON.stringify(val, null, 2)) + '</pre>';
    return String(val);
  }

  function renderDiff(diff) {
    var leftHtml = renderValue(diff.left);
    var rightHtml = renderValue(diff.right);
    var badge = "";
    var badgeColor = "";
    if (diff.type === "added") { badge = "ADDED"; badgeColor = "var(--ok)"; }
    else if (diff.type === "removed") { badge = "REMOVED"; badgeColor = "var(--bad)"; }
    else { badge = "CHANGED"; badgeColor = "var(--signal)"; }

    return '<tr style="border-bottom:var(--hairline)">' +
      '<td style="padding:8px;font-family:var(--ff-mono);font-size:var(--step--2)">' + esc(diff.path) + '</td>' +
      '<td style="padding:8px"><span style="background:' + badgeColor + ';color:var(--on-signal);padding:2px 6px;border-radius:var(--radius);font-size:var(--step--2)">' + badge + '</span></td>' +
      '<td style="padding:8px;max-width:300px;overflow:auto">' + leftHtml + '</td>' +
      '<td style="padding:8px;max-width:300px;overflow:auto">' + rightHtml + '</td>' +
      '</tr>';
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Left (A)</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="df-left-format"><span>format</span></label>' +
      '<select class="sel" id="df-left-format">' +
      '<option value="json">JSON</option>' +
      '<option value="yaml">YAML</option>' +
      '<option value="csv">CSV</option>' +
      '<option value="xml">XML</option>' +
      '</select>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="df-left"><span>content</span></label>' +
      '<textarea class="tinp" id="df-left" rows="14" placeholder="Paste or type left side content..."></textarea>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary btn--sm" type="button" id="df-load-left-file">Load File</button>' +
      '<button class="btn btn--sm" type="button" id="df-clear-left">Clear</button>' +
      '</div>' +

       '<input type="file" id="df-left-file" aria-label="Load left file" accept=".json,.yaml,.yml,.csv,.xml" hidden>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Right (B)</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="df-right-format"><span>format</span></label>' +
      '<select class="sel" id="df-right-format">' +
      '<option value="json">JSON</option>' +
      '<option value="yaml">YAML</option>' +
      '<option value="csv">CSV</option>' +
      '<option value="xml">XML</option>' +
      '</select>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="df-right"><span>content</span></label>' +
      '<textarea class="tinp" id="df-right" rows="14" placeholder="Paste or type right side content..."></textarea>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary btn--sm" type="button" id="df-load-right-file">Load File</button>' +
      '<button class="btn btn--sm" type="button" id="df-clear-right">Clear</button>' +
      '</div>' +

       '<input type="file" id="df-right-file" aria-label="Load right file" accept=".json,.yaml,.yml,.csv,.xml" hidden>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
       '<div class="pane-h"><b>Diff</b>' +
       '<button class="btn btn--primary btn--sm" type="button" id="df-diff">Compare</button>' +
       '<button class="btn btn--sm" type="button" id="df-copy">Copy diff</button>' +
       '<button class="btn btn--sm" type="button" id="df-swap">Swap</button>' +
      '</div>' +
      '<div class="pane-b">' +

      '<div class="callout" data-tone="warn" id="df-empty">' +
      'Enter content on both sides and click Compare.' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="df-summary" hidden>' +
      '<div class="statgrid">' +
      '<div class="stat"><span>Total Changes</span><b id="df-total">0</b></div>' +
      '<div class="stat"><span>Added</span><b id="df-added" style="color:var(--ok)">0</b></div>' +
      '<div class="stat"><span>Removed</span><b id="df-removed" style="color:var(--bad)">0</b></div>' +
      '<div class="stat"><span>Changed</span><b id="df-changed" style="color:var(--signal)">0</b></div>' +
      '</div>' +
      '</div>' +

      '<div class="field" style="margin-top:8px">' +
      '<label class="chk"><input type="checkbox" id="df-ignore-order" checked> Ignore array order</label>' +
      '<label class="chk" style="margin-left:14px"><input type="checkbox" id="df-ignore-whitespace"> Ignore whitespace</label>' +
      '</div>' +

      '<div class="tbl-wrap">' +
      '<table class="tbl"><thead><tr>' +
      '<th style="width:25%">Path</th>' +
      '<th style="width:8%">Type</th>' +
      '<th style="width:35%">Left (A)</th>' +
      '<th style="width:35%">Right (B)</th>' +
      '</tr></thead><tbody id="df-diff-body"></tbody></table>' +
      '</div>' +

      '<div class="out" id="df-output" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      leftFormat: root.querySelector("#df-left-format"),
      left: root.querySelector("#df-left"),
      rightFormat: root.querySelector("#df-right-format"),
      right: root.querySelector("#df-right"),
      leftFile: root.querySelector("#df-left-file"),
      rightFile: root.querySelector("#df-right-file"),
      swap: root.querySelector("#df-swap"),
      diff: root.querySelector("#df-diff"),
      empty: root.querySelector("#df-empty"),
      summary: root.querySelector("#df-summary"),
      total: root.querySelector("#df-total"),
      added: root.querySelector("#df-added"),
      removed: root.querySelector("#df-removed"),
      changed: root.querySelector("#df-changed"),
      ignoreOrder: root.querySelector("#df-ignore-order"),
      ignoreWhitespace: root.querySelector("#df-ignore-whitespace"),
      body: root.querySelector("#df-diff-body"),
      output: root.querySelector("#df-output")
    };

    function parseContent(text, format) {
      var parser = PARSE_FUNCS[format];
      if (!parser) throw new Error("Unsupported format: " + format);
      return parser(text);
    }

    function normalize(obj, ignoreOrder) {
      if (obj === null || obj === undefined) return obj;
      if (typeof obj !== "object") return obj;
      if (Array.isArray(obj)) {
        var arr = obj.map(function(item) { return normalize(item, ignoreOrder); });
        if (ignoreOrder) {
          arr.sort(function(a, b) { return JSON.stringify(a).localeCompare(JSON.stringify(b)); });
        }
        return arr;
      }
      var out = {};
      Object.keys(obj).sort().forEach(function(k) {
        out[k] = normalize(obj[k], ignoreOrder);
      });
      return out;
    }

    function runDiff() {
      var leftText = el.left.value.trim();
      var rightText = el.right.value.trim();
      var leftFmt = el.leftFormat.value;
      var rightFmt = el.rightFormat.value;

      if (!leftText && !rightText) {
        TK.toast("Enter content on at least one side");
        return;
      }

      try {
        var left = leftText ? parseContent(leftText, leftFmt) : {};
        var right = rightText ? parseContent(rightText, rightFmt) : {};

        var ignoreOrder = el.ignoreOrder.checked;

        left = normalize(left, ignoreOrder);
        right = normalize(right, ignoreOrder);

        var diffs = diffObjects(left, right, "$");

        var added = 0, removed = 0, changed = 0;
        diffs.forEach(function(d) {
          if (d.type === "added") added++;
          else if (d.type === "removed") removed++;
          else changed++;
        });

        el.empty.hidden = true;
        el.summary.hidden = false;
        el.total.textContent = diffs.length;
        el.added.textContent = added;
        el.removed.textContent = removed;
        el.changed.textContent = changed;

        var html = "";
        diffs.forEach(function(d) {
          html += renderDiff(d);
        });
        el.body.innerHTML = html;

      } catch (e) {
        TK.toast("Error: " + e.message);
      }
    }

    function loadFile(inputEl, textareaEl, formatEl) {
      var file = inputEl.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function(e) {
        textareaEl.value = e.target.result;
        var ext = file.name.split(".").pop().toLowerCase();
        if (ext === "yml") ext = "yaml";
        if (["json", "yaml", "csv", "xml"].includes(ext)) {
          formatEl.value = ext;
        }
      };
      reader.readAsText(file);
    }

    function swap() {
      var tempText = el.left.value;
      var tempFmt = el.leftFormat.value;
      el.left.value = el.right.value;
      el.leftFormat.value = el.rightFormat.value;
      el.right.value = tempText;
      el.rightFormat.value = tempFmt;
    }

    function clearLeft() { el.left.value = ""; }
    function clearRight() { el.right.value = ""; }

    function copyOutput() {
      if (el.output.textContent) TK.copyFrom(el.output, el.output.textContent);
    }

    el.diff.addEventListener("click", runDiff);
    root.querySelector("#df-copy").addEventListener("click", function () {
      if (!el.summary.hidden) TK.copyFrom(this, this.closest(".pane").querySelector(".pane-b").innerText.trim());
    });
    el.swap.addEventListener("click", swap);
    document.querySelector("#df-load-left-file").addEventListener("click", function() { el.leftFile.click(); });
    document.querySelector("#df-clear-left").addEventListener("click", function() { clearLeft(); });
    document.querySelector("#df-load-right-file").addEventListener("click", function() { el.rightFile.click(); });
    document.querySelector("#df-clear-right").addEventListener("click", function() { clearRight(); });
    el.leftFile.addEventListener("change", function() { loadFile(el.leftFile, el.left, el.leftFormat); });
    el.rightFile.addEventListener("change", function() { loadFile(el.rightFile, el.right, el.rightFormat); });

    // Keyboard shortcut
    document.addEventListener("keydown", function(e) {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") runDiff();
    });
  }

  TK.mount("json-csv-yaml-diff", render);
})();
