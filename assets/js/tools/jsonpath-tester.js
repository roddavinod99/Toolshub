/* ==========================================================================
   JSONPath Tester — Tool
   Test JSONPath queries against JSON data with live results and error reporting.
   ========================================================================== */

(function () {
  "use strict";

  var JSONPath = window.JSONPath?.JSONPath || null;

  function loadJsonPath(cb) {
    if (JSONPath) { cb(JSONPath); return; }
    if (window.JSONPath && window.JSONPath.JSONPath) {
      JSONPath = window.JSONPath.JSONPath;
      cb(JSONPath);
    } else {
      console.error("JSONPath library not loaded");
      cb(null);
    }
  }

  function fmtResult(result, isError) {
    var cls = isError ? "bad" : "ok";
    var icon = isError ? "✗" : "✓";
    var html = '<div class="result ' + cls + '">' +
      '<span class="icon">' + icon + '</span>' +
      '<span class="details">' + TK.esc(result) + '</span>' +
      '</div>';
    return html;
  }

  function render(root, tool) {
    var html = (
      '<div class="wb wb--split" style="min-width:0">' +
        '<div class="pane" style="min-width:0;max-width:100%">' +
          '<div class="pane-h"><b>JSON Data</b></div>' +
          '<div class="pane-b" style="min-width:0;max-width:100%">' +
          '<div class="field" style="min-width:0;max-width:100%">' +
            '<label class="lbl" for="jsonpath-json"><span>data</span></label>' +
            '<textarea class="tinp" id="jsonpath-json" rows="12" placeholder="Paste JSON data here..." aria-label="JSON data" style="min-width:0;max-width:100%;box-sizing:border-box"></textarea>' +
            '<div class="hint">Paste valid JSON. The query will run against this data.</div>' +
          '</div>' +
          '<div class="field" style="min-width:0;max-width:100%">' +
            '<label class="lbl" for="jsonpath-query"><span>query</span></label>' +
            '<input class="inp" id="jsonpath-query" type="text" placeholder="e.g. $.store.book[*].author" aria-label="JSONPath query" style="min-width:0;max-width:100%;box-sizing:border-box">' +
            '<div class="hint">$=root · .=child · []=filter · *=wildcard · ..=recursive</div>' +
          '</div>' +
          '<div class="btn-row">' +
            '<button class="btn btn--primary" id="jsonpath-run">Run Query</button>' +
            '<button class="btn" id="jsonpath-copy-result" disabled>Copy result</button>' +
            '<button class="btn" id="jsonpath-clear">Clear</button>' +
          '</div>' +
          '<div class="hint" id="jsonpath-status"></div>' +
          '</div>' +
        '</div>' +
        '<div class="pane" style="min-width:0;max-width:100%">' +
          '<div class="pane-h"><b>Results</b></div>' +
          '<div class="pane-b" style="min-width:0;max-width:100%">' +
            '<div class="out" id="jsonpath-output" style="word-break:break-word;overflow-wrap:anywhere;min-width:0;max-width:100%"></div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
    root.innerHTML = html;

    var jsonInput = document.getElementById("jsonpath-json");
    var queryInput = document.getElementById("jsonpath-query");
    var runBtn = document.getElementById("jsonpath-run");
    var clearBtn = document.getElementById("jsonpath-clear");
    var status = document.getElementById("jsonpath-status");
    var output = document.getElementById("jsonpath-output");

    function doRun() {
      var jsonText = jsonInput.value.trim();
      var query = queryInput.value.trim();

      if (!jsonText) {
        status.textContent = "Please enter JSON data";
        return;
      }
      if (!query) {
        status.textContent = "Please enter a JSONPath query";
        return;
      }

      if (!JSONPath) {
        loadJsonPath(function (lib) { doRun(); });
        return;
      }

      try {
        var data = JSON.parse(jsonText);
      } catch (e) {
        output.innerHTML = fmtResult("Invalid JSON: " + e.message, true);
        status.textContent = "JSON parse error";
        return;
      }

      try {
        var results = JSONPath({ json: data, path: query, resultType: "all" });

        if (!results || results.length === 0) {
          output.innerHTML = fmtResult("No matches found", true);
          status.textContent = "Query executed — 0 results";
          return;
        }

        var html = results.map(function (r) {
          var path = r.path ? JSON.stringify(r.path) : "root";
          var value = r.value;
          var valueStr = typeof value === "object" ? JSON.stringify(value, null, 2) : String(value);
          return (
            '<div class="result ok">' +
              '<span class="icon">✓</span>' +
              '<span class="details" style="display:block;word-break:break-word;overflow-wrap:anywhere;white-space:pre-wrap"><b>Path:</b> ' + TK.esc(path) + '<br><b>Value:</b> ' + TK.esc(valueStr) + '</span>' +
            '</div>'
          );
        }).join("");

        output.innerHTML = html;
        status.textContent = "Query executed — " + results.length + " result(s)";
        var copyResultBtn = document.getElementById("jsonpath-copy-result");
        copyResultBtn.disabled = false;
        copyResultBtn.onclick = function () {
          var text = output.innerText;
          navigator.clipboard.writeText(text);
          TK.toast("Copied results!");
        };
      } catch (e) {
        output.innerHTML = fmtResult("Query error: " + e.message, true);
        status.textContent = "Query error";
      }
    }

    function doClear() {
      jsonInput.value = "";
      queryInput.value = "";
      output.innerHTML = "";
      status.textContent = "";
      var copyResultBtn = document.getElementById("jsonpath-copy-result");
      copyResultBtn.disabled = true;
    }

    runBtn.onclick = doRun;
    clearBtn.onclick = doClear;

    // Sample data and queries on load
    loadJsonPath(function (lib) {
      status.textContent = "Ready — JSONPath library loaded";
    });
  }

  render.about =
    "<p><b>Library.</b> Uses <a href=\"https://github.com/s3u/JSONPath\" target=\"_blank\" rel=\"noopener\">JSONPath</a> (MIT license), a robust JavaScript implementation of JSONPath with support for the standard syntax and extensions.</p>" +
    "<p><b>JSONPath syntax quick reference:</b></p>" +
    "<ul>" +
    "<li><code>$</code> — Root object/element</li>" +
    "<li><code>.</code> — Child operator (<code>$.store.book</code>)</li>" +
    "<li><code>..</code> — Recursive descent (<code>$..author</code> finds all author properties)</li>" +
    "<li><code>*</code> — Wildcard (<code>$.store.*</code> all children of store)</li>" +
    "<li><code>[...]</code> — Subscript/array index (<code>$.store.book[0]</code> first book)</li>" +
    "<li><code>[*,:2]</code> — Array slice (<code>$.store.book[0:2]</code> first two books)</li>" +
    "<li><code>[?(...)]</code> — Filter expression (<code>$.store.book[?(@.price > 10)]</code> books over 10)</li>" +
    "<li><code>@</code> — Current node in filter (<code>@.price</code>)</li>" +
    "</ul>" +
    "<p><b>Example data:</b></p>" +
    "<pre>{ \"store\": { \"book\": [ { \"author\": \"Nigel Rees\", \"title\": \"Sayings of the Century\", \"price\": 8.95 }, { \"author\": \"Evelyn Waugh\", \"title\": \"Sword of Honour\", \"price\": 12.99 } ] } }</pre>" +
    "<p><b>Example queries:</b></p>" +
    "<ul>" +
    "<li><code>$.store.book[*].author</code> — All authors</li>" +
    "<li><code>$..price</code> — All prices</li>" +
    "<li><code>$.store.book[?(@.price>10)]</code> — Books over $10</li>" +
    "<li><code>$..book[?(@.isbn)]</code> — Books with ISBN</li>" +
    "</ul>" +
    "<p><b>Result format:</b> Each match shows the JSONPath to the value and the value itself. For objects/arrays, the full JSON is shown.</p>" +
    "<p><b>Offline.</b> All processing runs in your browser. No data is sent anywhere.</p>";

  if (window.TK) {
    TK.mount("jsonpath-tester", render);
  }
})();