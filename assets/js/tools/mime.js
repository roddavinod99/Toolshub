/* ==========================================================================
   Toolbench — MIME Type Lookup
   Uses the vendored mime-db 1.54.0 data (MIT). Extension to type and type to
   extension are both indexed at load, so the lookup is local and instant.
   ========================================================================== */

(function () {
  "use strict";

  var PREFERRED = {
    "html": "text/html",
    "htm": "text/html",
    "css": "text/css",
    "js": "text/javascript",
    "mjs": "text/javascript",
    "json": "application/json",
    "xml": "application/xml",
    "xsl": "application/xml",
    "xsd": "application/xml",
    "txt": "text/plain",
    "text": "text/plain",
    "md": "text/markdown",
    "markdown": "text/markdown",
    "csv": "text/csv",
    "yaml": "text/yaml",
    "yml": "text/yaml",
    "pdf": "application/pdf",
    "zip": "application/zip",
    "gz": "application/gzip",
    "tar": "application/x-tar",
    "rar": "application/vnd.rar",
    "7z": "application/x-7z-compressed",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
    "gif": "image/gif",
    "webp": "image/webp",
    "avif": "image/avif",
    "svg": "image/svg+xml",
    "ico": "image/x-icon",
    "bmp": "image/bmp",
    "tif": "image/tiff",
    "tiff": "image/tiff",
    "mp3": "audio/mpeg",
    "wav": "audio/wav",
    "ogg": "audio/ogg",
    "m4a": "audio/mp4",
    "mp4": "video/mp4",
    "webm": "video/webm",
    "mov": "video/quicktime",
    "avi": "video/x-msvideo",
    "woff": "font/woff",
    "woff2": "font/woff2",
    "ttf": "font/ttf",
    "otf": "font/otf",
    "eot": "application/vnd.ms-fontobject",
    "wasm": "application/wasm",
    "doc": "application/msword",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "xls": "application/vnd.ms-excel",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "ppt": "application/vnd.ms-powerpoint",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "epub": "application/epub+zip",
    "rtf": "application/rtf",
    "ics": "text/calendar"
  };

  function splitExts(csv) {
    if (!csv) return [];
    return csv.split(",").filter(function (e) { return e.length > 0; });
  }

  function titleCase(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  function parseQuery(raw) {
    var q = String(raw || "").replace(/^\s+|\s+$/g, "");
    if (!q) return { kind: "all", value: "" };
    var base = q.split(";")[0].replace(/^\s+|\s+$/g, "");
    if (/^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/i.test(base)) {
      return { kind: "mime", value: base.toLowerCase() };
    }
    if (/[\\/]/.test(q)) {
      q = q.split(/[\\/]/).pop() || q;
    }
    q = q.toLowerCase().replace(/^\s+|\s+$/g, "");
    if (q.indexOf(".") > -1) q = q.slice(q.lastIndexOf(".") + 1);
    q = q.replace(/^\./, "");
    return { kind: "ext", value: q };
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Look up a type</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="mime-query"><span>extension or MIME type</span></label>' +
      '<input class="inp" id="mime-query" type="text" value="pdf" spellcheck="false" placeholder="pdf, report.docx, image/png">' +
      '<p class="hint">A filename is accepted; the part after the last dot is used. A type with a slash is matched as a MIME type.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="mime-cat"><span>browse category</span></label>' +
      '<select class="sel" id="mime-cat"></select>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="mime-samples">' +
      '<button type="button" data-q="pdf">pdf</button>' +
      '<button type="button" data-q=".docx">.docx</button>' +
      '<button type="button" data-q="image/png">image/png</button>' +
      '<button type="button" data-q="font/woff2">font/woff2</button>' +
      '<button type="button" data-q="json">json</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>database</span></div>' +
      '<div class="out" id="mime-db-note">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<span class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mime-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mime-download">download</button>' +
      "</span>" +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="mime-main-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>extensions</span><b id="mime-ext-stat">—</b></div>' +
      '<div class="stat"><span>compressible</span><b id="mime-comp-stat">—</b></div>' +
      '<div class="stat"><span>charset</span><b id="mime-charset-stat">—</b></div>' +
      '<div class="stat"><span>category</span><b id="mime-cat-stat">—</b></div>' +
      "</div>" +
      '<div class="field" id="mime-error" hidden>' +
      '<div class="callout" data-tone="bad" id="mime-error-text">—</div>' +
      "</div>" +
      '<div class="field" id="mime-empty" hidden>' +
      '<div class="callout" data-tone="warn" id="mime-empty-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>matches</span><b id="mime-table-note"></b></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>MIME type</th><th>extensions</th><th class="num">compressible</th><th>charset</th>' +
      '</tr></thead><tbody id="mime-rows"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="mime-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      query: root.querySelector("#mime-query"),
      cat: root.querySelector("#mime-cat"),
      samples: root.querySelector("#mime-samples"),
      dbNote: root.querySelector("#mime-db-note"),
      mainOut: root.querySelector("#mime-main-out"),
      extStat: root.querySelector("#mime-ext-stat"),
      compStat: root.querySelector("#mime-comp-stat"),
      charsetStat: root.querySelector("#mime-charset-stat"),
      catStat: root.querySelector("#mime-cat-stat"),
      error: root.querySelector("#mime-error"),
      errorText: root.querySelector("#mime-error-text"),
      empty: root.querySelector("#mime-empty"),
      emptyText: root.querySelector("#mime-empty-text"),
      tableNote: root.querySelector("#mime-table-note"),
      rows: root.querySelector("#mime-rows"),
      detail: root.querySelector("#mime-detail"),
      copy: root.querySelector("#mime-copy"),
      download: root.querySelector("#mime-download")
    };

    var data = window.TB_MIME;
    if (!data || typeof data !== "object") {
      el.error.hidden = false;
      el.errorText.textContent = "The MIME database did not load. Check the mime bundle in the page.";
      el.dbNote.textContent = "mime-db unavailable";
      return;
    }

    var TYPES = Object.keys(data).sort();
    var byExt = Object.create(null);
    var cats = Object.create(null);
    var extensionCount = 0;

    for (var i = 0; i < TYPES.length; i++) {
      var type = TYPES[i];
      var row = data[type];
      var exts = splitExts(row[0]);
      var cat = type.split("/")[0];
      cats[cat] = (cats[cat] || 0) + 1;
      for (var j = 0; j < exts.length; j++) {
        if (!byExt[exts[j]]) byExt[exts[j]] = [];
        byExt[exts[j]].push(type);
      }
    }

    Object.keys(byExt).forEach(function (ext) { extensionCount++; });

    var CATS = Object.keys(cats).sort();
    el.cat.innerHTML = '<option value="all">all categories (' + TYPES.length + ")</option>" +
      CATS.map(function (cat) {
        return '<option value="' + TK.esc(cat) + '">' + TK.esc(titleCase(cat)) +
          " (" + cats[cat] + ")</option>";
      }).join("");

    el.dbNote.textContent = "mime-db 1.54.0, " + TYPES.length + " media types, " +
      extensionCount + " extensions. MIT licence; bundled locally.";

    var selectedType = null;
    var matches = [];
    var last = null;
    var lastQuery = null;

    function info(type) {
      var row = data[type];
      if (!row) return null;
      return {
        type: type,
        extensions: splitExts(row[0]),
        compressible: row[1] === 1,
        charset: row[2] || ""
      };
    }

    function preference(type, ext) {
      if (ext && PREFERRED[ext] === type) return 1000;
      if (type.indexOf("application/x-") === 0) return 1;
      return 0;
    }

    function rank(list, ext) {
      var copy = list.slice();
      copy.sort(function (a, b) {
        var pa = preference(a, ext);
        var pb = preference(b, ext);
        if (pa !== pb) return pb - pa;
        if (a.length !== b.length) return a.length - b.length;
        return a < b ? -1 : a > b ? 1 : 0;
      });
      return copy;
    }

    function fail(msg) {
      el.mainOut.textContent = "—";
      el.extStat.textContent = "—";
      el.compStat.textContent = "—";
      el.charsetStat.textContent = "—";
      el.catStat.textContent = "—";
      el.rows.innerHTML = "";
      el.tableNote.textContent = "";
      el.detail.textContent = "—";
      el.empty.hidden = true;
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function search() {
      var parsed = parseQuery(el.query.value);
      var cat = el.cat.value;
      var exactExt = false;
      var list = [];

      if (parsed.kind === "all") {
        list = TYPES.slice();
      } else if (parsed.kind === "mime") {
        if (data[parsed.value]) {
          list = [parsed.value];
        } else {
          list = TYPES.filter(function (type) {
            return type.indexOf(parsed.value) > -1;
          });
        }
      } else {
        if (byExt[parsed.value]) {
          exactExt = true;
          list = byExt[parsed.value].slice();
        } else {
          list = TYPES.filter(function (type) {
            if (type.indexOf(parsed.value) > -1) return true;
            var exts = splitExts(data[type][0]);
            for (var j = 0; j < exts.length; j++) {
              if (exts[j].indexOf(parsed.value) > -1) return true;
            }
            return false;
          });
        }
      }

      if (cat !== "all") {
        list = list.filter(function (type) {
          return type.split("/")[0] === cat;
        });
      }

      if (exactExt) list = rank(list, parsed.value);

      matches = list;
      if (!matches.length) {
        selectedType = null;
      } else if (!selectedType || matches.indexOf(selectedType) < 0) {
        selectedType = matches[0];
      }
      return parsed;
    }

    function paintSelected(parsed) {
      if (!selectedType) {
        el.mainOut.textContent = "—";
        el.extStat.textContent = "—";
        el.compStat.textContent = "—";
        el.charsetStat.textContent = "—";
        el.catStat.textContent = "—";
        last = null;
        return;
      }

      var item = info(selectedType);
      el.mainOut.textContent = item.type;
      el.extStat.textContent = String(item.extensions.length);
      el.compStat.textContent = item.compressible ? "yes" : "no";
      el.charsetStat.textContent = item.charset || "binary";
      el.catStat.textContent = titleCase(item.type.split("/")[0]);

      el.detail.textContent =
        "query: " + (parsed.kind === "all" ? "(browse)" : parsed.value) +
        "\nselected: " + item.type +
        "\nextensions:" + (item.extensions.length
          ? " " + item.extensions.map(function (e) { return "." + e; }).join(", ")
          : " none listed") +
        "\ncompressible: " + (item.compressible ? "yes" : "no") +
        "\ncharset: " + (item.charset || "not specified") +
        "\ncategory: " + item.type.split("/")[0] +
        "\nclick any type in the table to make it the main result";

      last = {
        type: item.type,
        extensions: item.extensions,
        compressible: item.compressible,
        charset: item.charset,
        query: el.query.value
      };
    }

    function paintTable() {
      var shown = matches.slice(0, 100);
      el.rows.innerHTML = shown.length
        ? shown.map(function (type) {
            var item = info(type);
            var selected = type === selectedType;
            return '<tr' + (selected ? ' style="background:var(--signal-soft)"' : "") + ">" +
              '<td><button class="btn btn--quiet btn--sm" type="button" data-mime="' +
              TK.esc(type) + '">' + TK.esc(type) + "</button></td>" +
              "<td>" + (item.extensions.length
                ? item.extensions.map(function (e) { return "<code>." + TK.esc(e) + "</code>"; }).join(" ")
                : '<span class="faint">none</span>') + "</td>" +
              '<td class="num">' + (item.compressible ? "yes" : "no") + "</td>" +
              "<td>" + (item.charset || '<span class="faint">binary</span>') + "</td></tr>";
          }).join("")
        : '<tr><td colspan="4" class="faint">No type in mime-db matches this query.</td></tr>';

      el.tableNote.textContent = matches.length > 100
        ? "showing the first 100 of " + matches.length
        : "";
    }

    function paint() {
      lastQuery = el.query.value;
      el.error.hidden = true;
      var parsed = search();
      el.empty.hidden = matches.length > 0;
      if (!matches.length) {
        el.emptyText.textContent = "No media type matches \"" + el.query.value +
          "\". Try an extension such as pdf, a filename, or a full type such as image/png.";
      }

      paintSelected(parsed);
      paintTable();

      if (matches.length) {
        el.detail.textContent += "\n" + matches.length + " match" + (matches.length === 1 ? "" : "es") +
          (matches.length > 100 ? " (first 100 shown)" : "");
      }
    }

    el.query.addEventListener("input", TK.debounce(function () {
      selectedType = null;
      paint();
    }, 90));
    el.query.addEventListener("change", function () {
      if (el.query.value === lastQuery) return;
      selectedType = null;
      paint();
    });
    el.cat.addEventListener("change", function () {
      selectedType = null;
      paint();
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-q]");
      if (!btn) return;
      el.query.value = btn.getAttribute("data-q");
      el.cat.value = "all";
      selectedType = null;
      paint();
    });

    el.rows.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mime]");
      if (!btn) return;
      selectedType = btn.getAttribute("data-mime");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text = last.type +
        "\nExtensions: " + (last.extensions.length
          ? last.extensions.map(function (e) { return "." + e; }).join(", ")
          : "none listed") +
        "\nCompressible: " + (last.compressible ? "yes" : "no") +
        "\nCharset: " + (last.charset || "not specified");
      TK.copy(text).then(
        function () { TK.toast("MIME type copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    el.download.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to download yet");
      var payload = {
        query: last.query,
        matches: matches.map(function (type) {
          var item = info(type);
          return {
            type: item.type,
            extensions: item.extensions,
            compressible: item.compressible,
            charset: item.charset || null
          };
        })
      };
      TK.download("mime-types.json", JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
      TK.toast("Download started");
    });

    paint();
  }

  render.about =
    "<p><b>One database, two directions.</b> The page indexes mime-db " +
    "1.54.0 by media type and by extension when it loads. An extension " +
    "query returns every registered type that uses it, with the most common " +
    "one selected first; a type query returns its extensions and flags. " +
    "A filename is accepted and only the part after the last dot is used.</p>" +
    "<p><b>Not every type is a standard.</b> mime-db includes IANA " +
    "registrations and widely deployed vendor types. Several extensions have " +
    "more than one type, and several types share an extension. The table " +
    "shows all the matches instead of pretending there is one universal " +
    "answer. The compressible flag and charset come from the database, not " +
    "from the file you are about to serve.</p>" +
    "<p><b>Privacy.</b> The lookup is a local table in this page. Nothing is " +
    "uploaded, and no filename is sent anywhere.</p>";

  TK.mount("mime", render);
})();
