/* ==========================================================================
   Devstackio Tools — SQL Seed Data Generator
   Generates INSERT statements for seeding a database table, with configurable
   column count, row count and data types. Everything runs in this tab.
   ========================================================================== */

(function () {
  "use strict";

  var TYPES = [
    { id: "int", label: "Integer", sql: "INTEGER" },
    { id: "text", label: "Text", sql: "TEXT" },
    { id: "real", label: "Real/Float", sql: "REAL" },
    { id: "date", label: "Date", sql: "DATE" },
    { id: "bool", label: "Boolean", sql: "BOOLEAN" }
  ];

  var WORDS = ["alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta", "theta",
    "iota", "kappa", "lambda", "mu", "nu", "xi", "omicron", "pi", "rho", "sigma",
    "tau", "upsilon", "phi", "chi", "psi", "omega"];

  function randInt(min, max) {
    return Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 * (max - min + 1)) + min;
  }

  function randWord() {
    return WORDS[randInt(0, WORDS.length - 1)];
  }

  function randValue(type) {
    switch (type) {
      case "int": return String(randInt(1, 10000));
      case "text": return "'" + randWord() + randWord() + "'";
      case "real": return (randInt(1, 1000) + Math.random()).toFixed(2);
      case "date": return "'202" + randInt(0, 9) + "-" + String(randInt(1, 12)).padStart(2, "0") + "-" + String(randInt(1, 28)).padStart(2, "0") + "'";
      case "bool": return randInt(0, 1) === 1 ? "TRUE" : "FALSE";
    }
    return "NULL";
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
      '<div class="pane-h"><b>Table</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="sql-table"><span>table name</span></label>' +
      '<input class="inp" id="sql-table" type="text" value="users" spellcheck="false">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="sql-rows"><span>number of rows</span></label>' +
      '<input class="inp" id="sql-rows" type="number" inputmode="decimal" step="1" min="1" max="10000" value="10">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>columns</span></div>' +
      '<div id="sql-cols"></div>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sql-add-col">add column</button>' +
      "<p class=\"hint\">Add columns with name and type. Each row gets random data.</p>" +
      "</div>" +
      '</div>' +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Output</b></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat stat--sig"><span>rows</span><b id="sql-row-count">0</b></div>' +
      '<div class="stat"><span>columns</span><b id="sql-col-count">0</b></div>' +
      '<div class="stat"><span>output size</span><b id="sql-size">0 B</b></div>' +
      '</div>' +
      '<textarea class="tinp" id="sql-out" rows="16" readonly spellcheck="false" ' +
      'aria-label="SQL output" placeholder="Add columns, then generate."></textarea>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--primary" type="button" id="sql-generate">generate INSERTs</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sql-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sql-download">download .sql</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      table: root.querySelector("#sql-table"),
      rows: root.querySelector("#sql-rows"),
      cols: root.querySelector("#sql-cols"),
      addCol: root.querySelector("#sql-add-col"),
      rowCount: root.querySelector("#sql-row-count"),
      colCount: root.querySelector("#sql-col-count"),
      size: root.querySelector("#sql-size"),
      out: root.querySelector("#sql-out"),
      generate: root.querySelector("#sql-generate"),
      copy: root.querySelector("#sql-copy"),
      download: root.querySelector("#sql-download")
    };

    var colDefs = [
      { name: "id", type: "int" },
      { name: "name", type: "text" },
      { name: "score", type: "real" },
      { name: "active", type: "bool" },
      { name: "created", type: "date" }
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
          '<label class="lbl" style="margin:0" for="sql-col-name-' + i + '"><span>name</span></label>' +
          '<input class="inp inp--sm" id="sql-col-name-' + i + '" type="text" value="' +
          TK.esc(c.name) + '" aria-label="column name">' +
          '</div>' +
          '<div class="field" style="margin:0">' +
          '<select class="sel inp--sm" id="sql-col-type-' + i + '" aria-label="column type">' + typeOpts + '</select>' +
          '</div>' +
          '<div class="field" style="margin:0">' +
          '<button class="btn btn--quiet btn--sm" type="button" id="sql-remove-col-' + i + '">remove</button>' +
          '</div>' +
          '</div>' +
          '</div>'
        );
      }).join("");
      el.colCount.textContent = colDefs.length;
      colDefs.forEach(function (_, i) {
        root.querySelector("#sql-remove-col-" + i).addEventListener("click", function () {
          colDefs.splice(i, 1);
          renderCols();
        });
        root.querySelector("#sql-col-name-" + i).addEventListener("input", function () {
          colDefs[i].name = this.value || "col" + i;
        });
        root.querySelector("#sql-col-type-" + i).addEventListener("change", function () {
          colDefs[i].type = this.value;
        });
      });
    }

    el.addCol.addEventListener("click", function () {
      colDefs.push({ name: "col" + (colDefs.length + 1), type: "text" });
      renderCols();
    });

    el.generate.addEventListener("click", function () {
      var table = el.table.value || "table";
      var nRows = TK.num(el.rows.value, 10);
      if (!isFinite(nRows) || nRows < 1) nRows = 1;
      if (nRows > 10000) nRows = 10000;

      var lines = [];
      var colNames = colDefs.map(function (c) { return c.name; });
      var colTypes = colDefs.map(function (c) { return c.type; });

      lines.push("INSERT INTO " + table + " (" + colNames.join(", ") + ") VALUES");
      for (var r = 0; r < nRows; r++) {
        var vals = colTypes.map(function (t) { return randValue(t); });
        lines.push("  (" + vals.join(", ") + ")" + (r < nRows - 1 ? "," : ";"));
      }
      var sql = lines.join("\n");
      el.out.value = sql;
      el.rowCount.textContent = nRows;
      el.size.textContent = new TextEncoder().encode(sql).length + " B";
    });

    el.copy.addEventListener("click", function () {
      if (!el.out.value) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, el.out.value);
    });

    el.download.addEventListener("click", function () {
      if (!el.out.value) return TK.toast("Nothing to download yet");
      var name = (el.table.value || "table") + "_seed.sql";
      TK.download(name, el.out.value, "application/sql");
    });

    renderCols();
    el.generate.click();
  }

  render.about =
    "<p><b>What it does.</b> Generates SQL <code>INSERT</code> statements for " +
    "seeding a database table. Choose the table name, number of rows and " +
    "columns with data types (integer, text, real, date, boolean). Each row " +
    "gets random, plausible data.</p>" +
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
  TK.mount("sql-seed-generator", mount);
})();
