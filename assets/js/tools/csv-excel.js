/* ==========================================================================
   DevstackIO Tools — CSV and Excel
   Convert CSV text to an Excel (.xlsx) file. Builds a minimal XLSX container
   (ZIP of XML) directly in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- csv */

  function parseCsv(text, delim, quote) {
    var rows = [];
    var lines = text.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (line === "" && i === lines.length - 1) continue;
      var fields = [];
      var cur = "";
      var inQuote = false;
      var j = 0;
      var len = line.length;
      while (j < len) {
        var ch = line.charAt(j);
        if (inQuote) {
          if (ch === quote) {
            if (line.charAt(j + 1) === quote) {
              cur += quote;
              j += 2;
              continue;
            }
            inQuote = false;
          } else {
            cur += ch;
          }
          j++;
          continue;
        }
        if (ch === quote) {
          inQuote = true;
          j++;
          continue;
        }
        if (ch === delim) {
          fields.push(cur);
          cur = "";
          j++;
          continue;
        }
        cur += ch;
        j++;
      }
      fields.push(cur);
      rows.push(fields);
    }
    return rows;
  }

  function escapeXml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  /* -------------------------------------------------------------- zip */

  /* Minimal ZIP writer: stored (uncompressed) entries only. Good enough for
     XLSX which does not require compression. */
  function zipCentralDirectoryHeader(fname, compSize, uncompSize, offset) {
    var nameBytes = stringToBytes(fname);
    var buf = [];
    /* signature PK\x01\x02 */
    buf.push(0x50, 0x4b, 0x01, 0x02);
    /* version made by */
    buf.push(0x3f, 0x00);
    /* version needed */
    buf.push(0x14, 0x00);
    /* general purpose bit flag */
    buf.push(0x00, 0x00);
    /* compression method: 0 = stored */
    buf.push(0x00, 0x00);
    /* mod time, mod date */
    buf.push(0x00, 0x00, 0x00, 0x00);
    /* crc32 */
    buf.push(0x00, 0x00, 0x00, 0x00);
    /* compressed size */
    buf.push((compSize & 0xff), ((compSize >> 8) & 0xff), ((compSize >> 16) & 0xff), ((compSize >>> 24) & 0xff));
    /* uncompressed size */
    buf.push((uncompSize & 0xff), ((uncompSize >> 8) & 0xff), ((uncompSize >> 16) & 0xff), ((uncompSize >>> 24) & 0xff));
    /* file name length */
    buf.push((nameBytes.length & 0xff), ((nameBytes.length >> 8) & 0xff));
    /* extra field length */
    buf.push(0x00, 0x00);
    /* file comment length */
    buf.push(0x00, 0x00);
    /* disk number start */
    buf.push(0x00, 0x00);
    /* internal file attributes */
    buf.push(0x00, 0x00);
    /* external file attributes */
    buf.push(0x20, 0x00, 0x00, 0x00);
    /* relative offset of local header */
    buf.push((offset & 0xff), ((offset >> 8) & 0xff), ((offset >> 16) & 0xff), ((offset >>> 24) & 0xff));
    buf = buf.concat(nameBytes);
    return buf;
  }

  function zipLocalHeader(fname, compSize, uncompSize) {
    var nameBytes = stringToBytes(fname);
    var buf = [];
    /* signature PK\x03\x04 */
    buf.push(0x50, 0x4b, 0x03, 0x04);
    /* version needed */
    buf.push(0x14, 0x00);
    /* general purpose bit flag */
    buf.push(0x00, 0x00);
    /* compression method: 0 = stored */
    buf.push(0x00, 0x00);
    /* mod time, mod date */
    buf.push(0x00, 0x00, 0x00, 0x00);
    /* crc32 */
    buf.push(0x00, 0x00, 0x00, 0x00);
    /* compressed size */
    buf.push((compSize & 0xff), ((compSize >> 8) & 0xff), ((compSize >> 16) & 0xff), ((compSize >>> 24) & 0xff));
    /* uncompressed size */
    buf.push((uncompSize & 0xff), ((uncompSize >> 8) & 0xff), ((uncompSize >> 16) & 0xff), ((uncompSize >>> 24) & 0xff));
    /* file name length */
    buf.push((nameBytes.length & 0xff), ((nameBytes.length >> 8) & 0xff));
    /* extra field length */
    buf.push(0x00, 0x00);
    buf = buf.concat(nameBytes);
    return buf;
  }

  function zipEndOfCentralDirectory(numEntries, cdSize, cdOffset) {
    var buf = [];
    /* signature PK\x05\x06 */
    buf.push(0x50, 0x4b, 0x05, 0x06);
    /* disk number */
    buf.push(0x00, 0x00);
    /* disk with CD */
    buf.push(0x00, 0x00);
    /* entries on this disk */
    buf.push((numEntries & 0xff), ((numEntries >> 8) & 0xff));
    /* total entries */
    buf.push((numEntries & 0xff), ((numEntries >> 8) & 0xff));
    /* CD size */
    buf.push((cdSize & 0xff), ((cdSize >> 8) & 0xff), ((cdSize >> 16) & 0xff), ((cdSize >>> 24) & 0xff));
    /* CD offset */
    buf.push((cdOffset & 0xff), ((cdOffset >> 8) & 0xff), ((cdOffset >> 16) & 0xff), ((cdOffset >>> 24) & 0xff));
    /* comment length */
    buf.push(0x00, 0x00);
    return buf;
  }

  function buildZip(entries) {
    /* entries: [{ name, bytes }] */
    var all = [];
    var cdOffset = 0;
    var cdEntries = [];
    var cdSize = 0;

    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      var local = zipLocalHeader(entry.name, entry.bytes.length, entry.bytes.length);
      var localBytes = new Uint8Array(local.length + entry.bytes.length);
      localBytes.set(local);
      localBytes.set(entry.bytes, local.length);
      all.push(localBytes);
      cdOffset += localBytes.length;

      var cdh = zipCentralDirectoryHeader(entry.name, entry.bytes.length, entry.bytes.length, cdOffset - localBytes.length);
      cdEntries.push(new Uint8Array(cdh));
      cdSize += cdh.length;
    }

    var eocd = zipEndOfCentralDirectory(entries.length, cdSize, cdOffset - cdSize);
    var eocdBytes = new Uint8Array(eocd);
    all.push(eocdBytes);

    var total = 0;
    all.forEach(function (b) { total += b.length; });
    var out = new Uint8Array(total);
    var pos = 0;
    all.forEach(function (b) {
      out.set(b, pos);
      pos += b.length;
    });
    return out;
  }

  function stringToBytes(s) {
    var bytes = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
    return bytes;
  }

  /* ------------------------------------------------------------- xlsx */

  function buildXlsx(rows) {
    var sheetXml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n" +
      "<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">\n" +
      "<sheetData>\n";

    for (var r = 0; r < rows.length; r++) {
      sheetXml += "<row r=\"" + (r + 1) + "\">\n";
      for (var c = 0; c < rows[r].length; c++) {
        var col = String.fromCharCode(65 + c);
        var val = rows[r][c];
        var isNum = /^-?\d+(\.\d+)?$/.test(val);
        sheetXml += "<c r=\"" + col + (r + 1) + "\" t=\"" + (isNum ? "n" : "str") + "\"><v>" +
          escapeXml(val) + "</v></c>\n";
      }
      sheetXml += "</row>\n";
    }

    sheetXml += "</sheetData>\n</worksheet>";

    var workbookXml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n" +
      "<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" " +
      "xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">\n" +
      "<sheets><sheet name=\"Sheet1\" sheetId=\"1\" r:id=\"rId1\"/></sheets>\n" +
      "</workbook>";

    var relsXml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n" +
      "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">\n" +
      "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/>\n" +
      "</Relationships>";

    var typesXml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n" +
      "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">\n" +
      "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>\n" +
      "<Default Extension=\"xml\" ContentType=\"application/xml\"/>\n" +
      "<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>\n" +
      "<Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>\n" +
      "</Types>";

    var rootRelsXml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n" +
      "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">\n" +
      "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/>\n" +
      "</Relationships>";

    var entries = [
      { name: "[Content_Types].xml", bytes: stringToBytes(typesXml) },
      { name: "_rels/.rels", bytes: stringToBytes(rootRelsXml) },
      { name: "xl/workbook.xml", bytes: stringToBytes(workbookXml) },
      { name: "xl/_rels/workbook.xml.rels", bytes: stringToBytes(relsXml) },
      { name: "xl/worksheets/sheet1.xml", bytes: stringToBytes(sheetXml) }
    ];

    return buildZip(entries);
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="csvx-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="csvx-in"><span>csv text</span>' +
      '<b id="csvx-count">0 characters</b></label>' +
      '<textarea class="tinp" id="csvx-in" rows="10" spellcheck="false" ' +
      'placeholder="Paste CSV text."></textarea>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>options</span></div>' +
      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="csvx-delim"><span>delimiter</span></label>' +
      '<select class="sel" id="csvx-delim">' +
      '<option value=",">comma (,)</option>' +
      '<option value="\t">tab</option>' +
      '<option value="|">pipe (|)</option>' +
      '<option value=";">semicolon (;)</option>' +
      '</select>' +
      '</div>' +
      '<div class="field">' +
      '<label class="lbl" for="csvx-quote"><span>quote char</span></label>' +
      '<select class="sel" id="csvx-quote">' +
      '<option value="&quot;">double quote ("")</option>' +
      '<option value="' + String.fromCharCode(39) + '">single quote (' + String.fromCharCode(39) + String.fromCharCode(39) + ')</option>' +
      '</select>' +
      '</div>' +
      '</div>' +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="csvx-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="csvx-stat" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="csvx-stats" class="statgrid" style="margin-top:10px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="csvx-download">download xlsx</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#csvx-in"),
      count: root.querySelector("#csvx-count"),
      delim: root.querySelector("#csvx-delim"),
      quote: root.querySelector("#csvx-quote"),
      samples: root.querySelector("#csvx-samples"),
      stats: root.querySelector("#csvx-stats"),
      stat: root.querySelector("#csvx-stat"),
      download: root.querySelector("#csvx-download"),
      clear: root.querySelector("#csvx-clear")
    };

    /* ------------------------------------------------------------- state */

    var state = {
      rows: [],
      delim: ",",
      quote: '"'
    };

    var SAMPLES = [
      {
        label: "example",
        text: "name,role,city\nAlice,Engineer,Berlin\nBob,Designer,Lisbon\nCarol,Manager,Madrid"
      }
    ];

    el.samples.innerHTML = SAMPLES.map(function (s, i) {
      return (
        '<button type="button" data-sample="' +
        i +
        '">' +
        escapeXml(s.label) +
        "</button>"
      );
    }).join("");

    function buildAndRender() {
      var text = el.input.value;
      var delim = el.delim.value;
      var quote = el.quote.value;
      state.rows = parseCsv(text, delim, quote);

      var maxCols = 0;
      state.rows.forEach(function (row) {
        if (row.length > maxCols) maxCols = row.length;
      });

      var xlsxBytes = buildXlsx(state.rows);
      el.stats.innerHTML =
        '<div class="stat"><b>' + state.rows.length + '</b><span>rows</span></div>' +
        '<div class="stat"><b>' + maxCols + '</b><span>columns</span></div>' +
        '<div class="stat"><b>' + TK.fmt(xlsxBytes.length, 0) + '</b><span>bytes</span></div>';

      el.stat.textContent = state.rows.length + " rows · " + maxCols + " columns · " +
        TK.fmt(xlsxBytes.length, 0) + " bytes";
      el.download.disabled = false;

      var xlsxBytesRef = xlsxBytes;
      el.download.onclick = function () {
        var blob = new Blob([xlsxBytesRef], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = "spreadsheet.xlsx";
        document.body.appendChild(link);
        link.click();
        setTimeout(function () {
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }, 400);
      };
    }

    el.input.addEventListener("input", TK.debounce(buildAndRender, 80));
    el.delim.addEventListener("change", buildAndRender);
    el.quote.addEventListener("change", buildAndRender);

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = SAMPLES[parseInt(btn.getAttribute("data-sample"), 10)].text;
      buildAndRender();
    });

    el.clear.addEventListener("click", function () {
      el.input.value = "";
      buildAndRender();
      el.input.focus();
    });

    /* Initialise */
    el.download.disabled = true;
    buildAndRender();
  }

  render.about =
    "<p><b>What it does.</b> Converts CSV text into an Excel (.xlsx) file. " +
    "Choose the delimiter (comma, tab, pipe or semicolon) and quote character, " +
    "then download the result as a spreadsheet that opens in Excel, " +
    "LibreOffice, Google Sheets and Numbers.</p>" +
    "<p><b>Format.</b> The .xlsx is a real Office Open XML file — a ZIP of XML " +
    "parts including workbook, worksheets and content types. It is built " +
    "directly in this tab with no external library.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Nothing is uploaded " +
    "or stored.</p>";

  TK.mount("csv-excel", render);
})();
