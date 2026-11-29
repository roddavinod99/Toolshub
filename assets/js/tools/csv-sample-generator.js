/* ==========================================================================
   Devstackio Tools — CSV Sample Data Generator
   Generates sample CSV data with configurable columns, rows and data types.
   Useful for testing, demos and prototypes. Everything runs in this tab.
   ========================================================================== */

(function () {
  "use strict";

  var TYPES = [
    { id: "name", label: "Name", sql: "text" },
    { id: "email", label: "Email", sql: "text" },
    { id: "int", label: "Integer", sql: "integer" },
    { id: "real", label: "Decimal", sql: "real" },
    { id: "date", label: "Date", sql: "date" },
    { id: "bool", label: "Yes/No", sql: "boolean" },
    { id: "city", label: "City", sql: "text" },
    { id: "country", label: "Country", sql: "text" }
  ];

  var FIRST = ["Ada", "Bob", "Carol", "Dan", "Eve", "Frank", "Grace", "Hank",
    "Ivy", "Jack", "Kate", "Leo", "Mia", "Nate", "Olivia", "Paul"];
  var LAST = ["Adams", "Brown", "Clark", "Davis", "Evans", "Fisher", "Green",
    "Harris", "Irwin", "Jones", "King", "Lee", "Miller", "Nelson", "Owen", "Parker"];
  var CITIES = ["Berlin", "Lisbon", "Oslo", "Prague", "Reykjavik", "Sofia",
    "Tallinn", "Vienna", "Warsaw", "Zurich"];
  var COUNTRIES = ["Germany", "Portugal", "Norway", "Czech Republic", "Iceland",
    "Bulgaria", "Estonia", "Austria", "Poland", "Switzerland"];

  function randInt(min, max) {
    return Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 * (max - min + 1)) + min;
  }

  function randItem(arr) {
    return arr[randInt(0, arr.length - 1)];
  }

  function randValue(type) {
    switch (type) {
      case "name": return '"' + randItem(FIRST) + " " + randItem(LAST) + '"';
      case "email": return '"' + randItem(FIRST).toLowerCase() + "." +
        randItem(LAST).toLowerCase() + "@example.com" + '"';
      case "int": return String(randInt(1, 10000));
      case "real": return (randInt(1, 1000) + Math.random()).toFixed(2);
      case "date": return "'202" + randInt(0, 9) + "-" +
        String(randInt(1, 12)).padStart(2, "0") + "-" +
        String(randInt(1, 28)).padStart(2, "0") + "'";
      case "bool": return randInt(0, 1) === 1 ? "Yes" : "No";
      case "city": return '"' + randItem(CITIES) + '"';
      case "country": return '"' + randItem(COUNTRIES) + '"';
    }
    return "";
  }

  function escapeCsv(v) {
    var s = String(v);
    if (s.indexOf(",") > -1 || s.indexOf('"') > -1 || s.indexOf("\n") > -1) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split"><style>' +
  '.btn:active, .seg button:active, .copy:active {' +
  '  transform: scale(0.96);' +
  '}' +
  '.copy.is-copied {' +
  '  background: var(--signal);' +
  '  color: var(--ink-faint);' +
  '  border-color: var(--signal);' +
  '  animation: anim-pop 220ms var(--ease);' +
  '}' +
  '@keyframes anim-pop {' +
  '  0% { transform: scale(1); }' +
  '  50% { transform: scale(0.92); opacity: 1; }' +
  '  100% { transform: scale(1); opacity: 1; }' +
  '}' +
  '.out.is-popping {' +
  '  animation: anim-result-pop 300ms var(--ease);' +
  '}' +
  '@keyframes anim-result-pop {' +
  '  0% { transform: scale(1); opacity: 0.85; }' +
  '  50% { transform: scale(1.06); opacity: 1; }' +
  '  100% { transform: scale(1); opacity: 1; }' +
  '}' +
  '.out.is-entering {' +
  '  animation: anim-result-enter 350ms var(--ease);' +
  '}' +
  '@keyframes anim-result-enter {' +
  '  0% { transform: translateY(8px); opacity: 0.6; }' +
  '  100% { transform: translateY(0); opacity: 1; }' +
  '}' +
  '.callout.is-shaking {' +
  '  animation: anim-shake 400ms var(--ease);' +
  '}' +
  '@keyframes anim-shake {' +
  '  0%, 100% { transform: translateX(0); }' +
  '  25% { transform: translateX(-5px); }' +
  '  75% { transform: translateX(5px); }' +
  '}' +
  '.callout.is-success {' +
  '  background: var(--ok);' +
  '  color: #ffffff;' +
  '  animation: anim-success 400ms var(--ease);' +
  '}' +
  '@keyframes anim-success {' +
  '  0% { background: var(--panel-2); }' +
  '  50% { background: var(--ok); }' +
  '  100% { background: var(--panel-2); }' +
  '}' +
  '@media (prefers-reduced-motion: reduce) {' +
  '  .btn:active, .seg button:active, .copy:active,' +
  '  .copy.is-copied, .out.is-popping, .out.is-entering,' +
  '  .callout.is-shaking, .callout.is-success {' +
  '    animation: none !important;' +
  '    transform: none !important;' +
  '    opacity: 1 !important;' +
  '  }' +
  '}' +
  '</style>' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Settings</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="csv-rows"><span>number of rows</span></label>' +
      '<input class="inp" id="csv-rows" type="number" inputmode="decimal" step="1" min="1" max="10000" value="10">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>columns</span></div>' +
      '<div id="csv-cols"></div>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="csv-add-col">add column</button>' +
      "<p class=\"hint\">Add columns with name and type. Each row gets random data.</p>" +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<label class="lbl" for="csv-delim"><span>delimiter</span></label>' +
      '<select class="sel" id="csv-delim">' +
      '<option value=",">comma</option>' +
      '<option value="\t">tab</option>' +
      '<option value="|">pipe</option>' +
      '<option value=";">semicolon</option>' +
      "</select>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Output</b></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat stat--sig"><span>rows</span><b id="csv-row-count">0</b></div>' +
      '<div class="stat"><span>columns</span><b id="csv-col-count">0</b></div>' +
      '<div class="stat"><span>output size</span><b id="csv-size">0 B</b></div>' +
      '</div>' +
      '<textarea class="tinp" id="csv-out" rows="16" readonly spellcheck="false" ' +
      'aria-label="CSV output" placeholder="Add columns, then generate."></textarea>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--primary" type="button" id="csv-generate">generate CSV</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="csv-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="csv-download">download .csv</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      rows: root.querySelector("#csv-rows"),
      cols: root.querySelector("#csv-cols"),
      addCol: root.querySelector("#csv-add-col"),
      delim: root.querySelector("#csv-delim"),
      rowCount: root.querySelector("#csv-row-count"),
      colCount: root.querySelector("#csv-col-count"),
      size: root.querySelector("#csv-size"),
      out: root.querySelector("#csv-out"),
      generate: root.querySelector("#csv-generate"),
      copy: root.querySelector("#csv-copy"),
      download: root.querySelector("#csv-download")
    };

    var colDefs = [
      { name: "name", type: "name" },
      { name: "email", type: "email" },
      { name: "city", type: "city" },
      { name: "country", type: "country" },
      { name: "age", type: "int" },
      { name: "score", type: "real" },
      { name: "active", type: "bool" }
    ];

    function renderCols() {
      el.cols.innerHTML = colDefs.map(function (c, i) {
        var typeOpts = TYPES.map(function (t) {
          return '<option value="' + t.id + '"' + (t.id === c.type ? " selected" : "") + ">" +
            TK.esc(t.label) + "</option>";
        }).join("");
        return (
          '<div class="field" style="margin-top:6px">' +
          '<div class="grid2">' +
          '<div class="field" style="margin:0">' +
          '<label class="lbl" style="margin:0" for="csv-col-name-' + i + '"><span>name</span></label>' +
          '<input class="inp inp--sm" id="csv-col-name-' + i + '" type="text" value="' +
          TK.esc(c.name) + '" aria-label="column name">' +
          '</div>' +
          '<div class="field" style="margin:0">' +
          '<select class="sel inp--sm" id="csv-col-type-' + i + '" aria-label="column type">' + typeOpts + '</select>' +
          '</div>' +
          '<div class="field" style="margin:0">' +
          '<button class="btn btn--quiet btn--sm" type="button" id="csv-remove-col-' + i + '">remove</button>' +
          '</div>' +
          '</div>' +
          '</div>'
        );
      }).join("");
      el.colCount.textContent = colDefs.length;
      colDefs.forEach(function (_, i) {
        root.querySelector("#csv-remove-col-" + i).addEventListener("click", function () {
          colDefs.splice(i, 1);
          renderCols();
        });
        root.querySelector("#csv-col-name-" + i).addEventListener("input", function () {
          colDefs[i].name = this.value || "col" + i;
        });
        root.querySelector("#csv-col-type-" + i).addEventListener("change", function () {
          colDefs[i].type = this.value;
        });
      });
    }

    el.addCol.addEventListener("click", function () {
      colDefs.push({ name: "col" + (colDefs.length + 1), type: "text" });
      renderCols();
    });

    el.generate.addEventListener("click", function () {
      var nRows = TK.num(el.rows.value, 10);
      if (!isFinite(nRows) || nRows < 1) nRows = 1;
      if (nRows > 10000) nRows = 10000;
      var delim = el.delim.value;

      var lines = [];
      var colNames = colDefs.map(function (c) { return c.name; });
      lines.push(colNames.map(escapeCsv).join(delim));
      for (var r = 0; r < nRows; r++) {
        var vals = colDefs.map(function (c) { return escapeCsv(randValue(c.type)); });
        lines.push(vals.join(delim));
      }
      var csv = lines.join("\n");
      el.out.value = csv;
      el.rowCount.textContent = nRows;
      el.colCount.textContent = colDefs.length;
      el.size.textContent = new TextEncoder().encode(csv).length + " B";
    });

    el.copy.addEventListener("click", function () {
      if (!el.out.value) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, el.out.value);
    });

    el.download.addEventListener("click", function () {
      if (!el.out.value) return TK.toast("Nothing to download yet");
      TK.download("sample.csv", el.out.value, "text/csv");
    });

    renderCols();
    el.generate.click();
  }

  render.about =
    "<p><b>What it does.</b> Generates sample CSV data with configurable " +
    "columns, rows and data types. Choose from names, emails, integers, " +
    "decimals, dates, yes/no, cities and countries. Each row gets random " +
    "plausible data.</p>" +
    "<p><b>Privacy.</b> Everything is generated in this tab. Nothing is " +
    "uploaded or stored.</p>";

  
    /* add a class briefly, then remove it; forces reflow so it restarts */
    function tempClass(el, className, ms) {
      if (!el) return;
      el.classList.remove(className);
      void el.offsetHeight;
      el.classList.add(className);
      setTimeout(function () {
        el.classList.remove(className);
      }, ms);
    }

  /* copy-button flash: fires on every .copy click, alongside existing
     copy handlers (event listeners are additive). */
  function copyFlash(root) {
    function tempClass(el, className, ms) {
      if (!el) return;
      el.classList.remove(className);
      void el.offsetHeight;
      el.classList.add(className);
      setTimeout(function () {
        el.classList.remove(className);
      }, ms);
    }
    TK.$$("button.copy", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        tempClass(btn, "is-copied", 600);
      });
    });
  }

  var mount = function (root, tool) {
    render(root, tool);
    copyFlash(root);
  };
  mount.about = render.about;
  TK.mount("csv-sample-generator", mount);
})();
