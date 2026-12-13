/* ==========================================================================
   Devstackio Tools — ASCII table
   Decimal, hex, octal, binary, entity, C escape and description for every
   character from 0 to 255, with a filter and a search.
   ========================================================================== */

(function () {
  "use strict";

  /* Names and descriptions, indexed by code point. 0-31 are the C0 controls,
     127 is delete, 128-159 are the C1 controls, 160-255 are Latin-1. */

  var NAMES = [
    "NUL", "SOH", "STX", "ETX", "EOT", "ENQ", "ACK", "BEL",
    "BS", "HT", "LF", "VT", "FF", "CR", "SO", "SI",
    "DLE", "DC1", "DC2", "DC3", "DC4", "NAK", "SYN", "ETB",
    "CAN", "EM", "SUB", "ESC", "FS", "GS", "RS", "US",
    "Space", "Exclamation mark", "Quotation mark", "Number sign", "Dollar sign",
    "Percent sign", "Ampersand", "Apostrophe", "Left parenthesis",
    "Right parenthesis", "Asterisk", "Plus sign", "Comma", "Hyphen-minus",
    "Full stop", "Solidus", "Digit zero", "Digit one", "Digit two",
    "Digit three", "Digit four", "Digit five", "Digit six", "Digit seven",
    "Digit eight", "Digit nine", "Colon", "Semicolon", "Less-than sign",
    "Equals sign", "Greater-than sign", "Question mark", "Commercial at",
    "Capital letter A", "Capital letter B", "Capital letter C", "Capital letter D",
    "Capital letter E", "Capital letter F", "Capital letter G", "Capital letter H",
    "Capital letter I", "Capital letter J", "Capital letter K", "Capital letter L",
    "Capital letter M", "Capital letter N", "Capital letter O", "Capital letter P",
    "Capital letter Q", "Capital letter R", "Capital letter S", "Capital letter T",
    "Capital letter U", "Capital letter V", "Capital letter W", "Capital letter X",
    "Capital letter Y", "Capital letter Z", "Left square bracket",
    "Reverse solidus", "Right square bracket", "Circumflex accent",
    "Low line", "Grave accent", "Small letter a", "Small letter b",
    "Small letter c", "Small letter d", "Small letter e", "Small letter f",
    "Small letter g", "Small letter h", "Small letter i", "Small letter j",
    "Small letter k", "Small letter l", "Small letter m", "Small letter n",
    "Small letter o", "Small letter p", "Small letter q", "Small letter r",
    "Small letter s", "Small letter t", "Small letter u", "Small letter v",
    "Small letter w", "Small letter x", "Small letter y", "Small letter z",
    "Left curly bracket", "Vertical line", "Right curly bracket", "Tilde",
    "DEL",
    "PAD", "HOP", "BPH", "NBH", "IND", "NEL", "SSA", "ESA",
    "HTS", "HTJ", "VT", "FF", "CR", "SO", "SI", "DLE",
    "DC1", "DC2", "DC3", "DC4", "NAK", "SYN", "ETB", "CAN",
    "EM", "SUB", "ESC", "FS", "GS", "RS", "US", "SP",
    "No-break space", "Inverted exclamation mark", "Cent sign", "Pound sign",
    "Currency sign", "Yen sign", "Broken bar", "Section sign",
    "Diaeresis", "Copyright sign", "Feminine ordinal indicator",
    "Left double angle quotation mark", "Not sign", "Soft hyphen",
    "Registered sign", "Macron", "Degree sign", "Plus-minus sign",
    "Superscript two", "Superscript three", "Acute accent", "Micro sign",
    "Pilcrow sign", "Middle dot", "Cedilla", "Superscript one",
    "Masculine ordinal indicator", "Right double angle quotation mark",
    "Vulgar fraction one quarter", "Vulgar fraction one half",
    "Vulgar fraction three quarters", "Inverted question mark",
    "Capital A with grave", "Capital A with acute", "Capital A with circumflex",
    "Capital A with tilde", "Capital A with diaeresis", "Capital A with ring above",
    "Capital AE", "Capital C with cedilla", "Capital D with stroke",
    "Capital E with macron", "Capital E with breve", "Capital E with ogonek",
    "Capital E with caron", "Capital I with macron", "Capital I with breve",
    "Capital I with ogonek", "Capital I with caron", "Capital Eth",
    "Capital N with tilde", "Capital O with grave", "Capital O with acute",
    "Capital O with circumflex", "Capital O with tilde", "Capital O with diaeresis",
    "Multiply sign", "Capital O with stroke", "Capital U with grave",
    "Capital U with acute", "Capital U with circumflex", "Capital U with diaeresis",
    "Capital Y with acute", "Capital Thorn", "Sharp s",
    "Small a with grave", "Small a with acute", "Small a with circumflex",
    "Small a with tilde", "Small a with diaeresis", "Small a with ring above",
    "Small ae", "Small c with cedilla", "Small d with stroke",
    "Small e with macron", "Small e with breve", "Small e with ogonek",
    "Small e with caron", "Small i with macron", "Small i with breve",
    "Small i with ogonek", "Small i with caron", "Small eth",
    "Small n with tilde", "Small o with grave", "Small o with acute",
    "Small o with circumflex", "Small o with tilde", "Small o with diaeresis",
    "Division sign", "Small o with stroke", "Small u with grave",
    "Small u with acute", "Small u with circumflex", "Small u with diaeresis",
    "Small y with acute", "Small thorn", "Small y with diaeresis"
  ];

  var DESCS = [
    "Null. Marks the end of a string in C.",
    "Start of heading.",
    "Start of text.",
    "End of text.",
    "End of transmission.",
    "Enquiry. Asks the receiver to confirm.",
    "Acknowledge. Confirms a message.",
    "Bell. Rings the terminal.",
    "Backspace. Moves the cursor left.",
    "Horizontal tab. Moves to the next tab stop.",
    "Line feed. Moves down one line.",
    "Vertical tab.",
    "Form feed. Starts a new page.",
    "Carriage return. Moves to the start of the line.",
    "Shift out.",
    "Shift in.",
    "Data link escape.",
    "Device control 1. Also XON.",
    "Device control 2.",
    "Device control 3. Also XOFF.",
    "Device control 4.",
    "Negative acknowledge.",
    "Synchronous idle.",
    "End of transmission block.",
    "Cancel.",
    "End of medium.",
    "Substitute.",
    "Escape. Starts a control sequence.",
    "File separator.",
    "Group separator.",
    "Record separator.",
    "Unit separator.",
    "Space. The separator between words.",
    "Exclamation mark.",
    "Quotation mark.",
    "Number sign. Also called hash.",
    "Dollar sign.",
    "Percent sign.",
    "Ampersand. Written &amp; in HTML.",
    "Apostrophe. Written &#39; in HTML.",
    "Left parenthesis.",
    "Right parenthesis.",
    "Asterisk. Also called star.",
    "Plus sign.",
    "Comma.",
    "Hyphen-minus. The minus on the number row.",
    "Full stop. Also called period.",
    "Solidus. The forward slash.",
    "Digit zero.",
    "Digit one.",
    "Digit two.",
    "Digit three.",
    "Digit four.",
    "Digit five.",
    "Digit six.",
    "Digit seven.",
    "Digit eight.",
    "Digit nine.",
    "Colon.",
    "Semicolon.",
    "Less-than sign.",
    "Equals sign.",
    "Greater-than sign.",
    "Question mark.",
    "Commercial at.",
    "Capital letter A.",
    "Capital letter B.",
    "Capital letter C.",
    "Capital letter D.",
    "Capital letter E.",
    "Capital letter F.",
    "Capital letter G.",
    "Capital letter H.",
    "Capital letter I.",
    "Capital letter J.",
    "Capital letter K.",
    "Capital letter L.",
    "Capital letter M.",
    "Capital letter N.",
    "Capital letter O.",
    "Capital letter P.",
    "Capital letter Q.",
    "Capital letter R.",
    "Capital letter S.",
    "Capital letter T.",
    "Capital letter U.",
    "Capital letter V.",
    "Capital letter W.",
    "Capital letter X.",
    "Capital letter Y.",
    "Capital letter Z.",
    "Left square bracket.",
    "Reverse solidus. The backslash.",
    "Right square bracket.",
    "Circumflex accent.",
    "Low line. The underscore.",
    "Grave accent.",
    "Small letter a.",
    "Small letter b.",
    "Small letter c.",
    "Small letter d.",
    "Small letter e.",
    "Small letter f.",
    "Small letter g.",
    "Small letter h.",
    "Small letter i.",
    "Small letter j.",
    "Small letter k.",
    "Small letter l.",
    "Small letter m.",
    "Small letter n.",
    "Small letter o.",
    "Small letter p.",
    "Small letter q.",
    "Small letter r.",
    "Small letter s.",
    "Small letter t.",
    "Small letter u.",
    "Small letter v.",
    "Small letter w.",
    "Small letter x.",
    "Small letter y.",
    "Small letter z.",
    "Left curly bracket.",
    "Vertical line. Also called pipe.",
    "Right curly bracket.",
    "Tilde.",
    "Delete. Rub out.",
    "Padding character.",
    "High octet preserve.",
    "Backspace.",
    "No-break here.",
    "Index.",
    "Next line.",
    "Start of selected area.",
    "End of selected area.",
    "Horizontal tab set.",
    "Horizontal tab with justification.",
    "Vertical tab.",
    "Form feed.",
    "Carriage return.",
    "Shift out.",
    "Shift in.",
    "Data link escape.",
    "Device control 1.",
    "Device control 2.",
    "Device control 3.",
    "Device control 4.",
    "Negative acknowledge.",
    "Synchronous idle.",
    "End of transmission block.",
    "Cancel.",
    "End of medium.",
    "Substitute.",
    "Escape.",
    "File separator.",
    "Group separator.",
    "Record separator.",
    "Unit separator.",
    "Space. Often used as a filler.",
    "No-break space. Holds a line break back.",
    "Inverted exclamation mark.",
    "Cent sign.",
    "Pound sign. Also called sterling sign.",
    "Currency sign.",
    "Yen sign.",
    "Broken bar. Splits a cell in a table.",
    "Section sign.",
    "Diaeresis. Two dots over a letter.",
    "Copyright sign.",
    "Feminine ordinal indicator.",
    "Left double angle quotation mark.",
    "Not sign.",
    "Soft hyphen. Only shows when a word breaks.",
    "Registered sign.",
    "Macron. A bar over a letter.",
    "Degree sign.",
    "Plus-minus sign.",
    "Superscript two.",
    "Superscript three.",
    "Acute accent.",
    "Micro sign.",
    "Pilcrow sign.",
    "Middle dot.",
    "Cedilla.",
    "Superscript one.",
    "Masculine ordinal indicator.",
    "Right double angle quotation mark.",
    "Vulgar fraction one quarter.",
    "Vulgar fraction one half.",
    "Vulgar fraction three quarters.",
    "Inverted question mark.",
    "Capital A with grave.",
    "Capital A with acute.",
    "Capital A with circumflex.",
    "Capital A with tilde.",
    "Capital A with diaeresis.",
    "Capital A with ring above.",
    "Capital AE ligature.",
    "Capital C with cedilla.",
    "Capital D with stroke.",
    "Capital E with macron.",
    "Capital E with breve.",
    "Capital E with ogonek.",
    "Capital E with caron.",
    "Capital I with macron.",
    "Capital I with breve.",
    "Capital I with ogonek.",
    "Capital I with caron.",
    "Capital Eth.",
    "Capital N with tilde.",
    "Capital O with grave.",
    "Capital O with acute.",
    "Capital O with circumflex.",
    "Capital O with tilde.",
    "Capital O with diaeresis.",
    "Multiply sign.",
    "Capital O with stroke.",
    "Capital U with grave.",
    "Capital U with acute.",
    "Capital U with circumflex.",
    "Capital U with diaeresis.",
    "Capital Y with acute.",
    "Capital Thorn.",
    "Sharp s. The German eszett.",
    "Small a with grave.",
    "Small a with acute.",
    "Small a with circumflex.",
    "Small a with tilde.",
    "Small a with diaeresis.",
    "Small a with ring above.",
    "Small ae ligature.",
    "Small c with cedilla.",
    "Small d with stroke.",
    "Small e with macron.",
    "Small e with breve.",
    "Small e with ogonek.",
    "Small e with caron.",
    "Small i with macron.",
    "Small i with breve.",
    "Small i with ogonek.",
    "Small i with caron.",
    "Small eth.",
    "Small n with tilde.",
    "Small o with grave.",
    "Small o with acute.",
    "Small o with circumflex.",
    "Small o with tilde.",
    "Small o with diaeresis.",
    "Division sign.",
    "Small o with stroke.",
    "Small u with grave.",
    "Small u with acute.",
    "Small u with circumflex.",
    "Small u with diaeresis.",
    "Small y with acute.",
    "Small thorn.",
    "Small y with diaeresis."
  ];

  var ENTITIES = {
    34: "&quot;",
    38: "&amp;",
    39: "&#39;",
    60: "&lt;",
    62: "&gt;",
    160: "&nbsp;",
    161: "&iexcl;",
    162: "&cent;",
    163: "&pound;",
    164: "&curren;",
    165: "&yen;",
    166: "&brvbar;",
    167: "&sect;",
    168: "&uml;",
    169: "&copy;",
    170: "&ordf;",
    171: "&laquo;",
    172: "&not;",
    173: "&shy;",
    174: "&reg;",
    175: "&macr;",
    176: "&deg;",
    177: "&plusmn;",
    178: "&sup2;",
    179: "&sup3;",
    180: "&acute;",
    181: "&micro;",
    182: "&para;",
    183: "&middot;",
    184: "&cedil;",
    185: "&sup1;",
    186: "&ordm;",
    187: "&raquo;",
    188: "&frac14;",
    189: "&frac12;",
    190: "&frac34;",
    191: "&iquest;",
    215: "&times;",
    247: "&divide;"
  };

  var C_ESCAPES = {
    0: "\\0",
    7: "\\a",
    8: "\\b",
    9: "\\t",
    10: "\\n",
    11: "\\v",
    12: "\\f",
    13: "\\r",
    27: "\\e"
  };

  function hex2(n) {
    var s = n.toString(16).toUpperCase();
    while (s.length < 2) s = "0" + s;
    return s;
  }

  function oct3(n) {
    var s = n.toString(8);
    while (s.length < 3) s = "0" + s;
    return s;
  }

  function bin8(n) {
    var s = n.toString(2);
    while (s.length < 8) s = "0" + s;
    return s;
  }

  function cEscape(code, ch) {
    if (C_ESCAPES[code]) return C_ESCAPES[code];
    if (code < 32 || code === 127) return "\\x" + hex2(code);
    if (code >= 128) return "\\x" + hex2(code);
    return ch;
  }

  function htmlEntity(code) {
    if (ENTITIES[code]) return ENTITIES[code];
    return "&#" + code + ";";
  }

  function kindOf(code) {
    if (code <= 31 || code === 127) return "control";
    if (code >= 128 && code <= 159) return "c1";
    if (code >= 160) return "latin1";
    return "printable";
  }

  function buildRows() {
    var rows = [];
    for (var code = 0; code <= 255; code++) {
      var ch = String.fromCharCode(code);
      rows.push({
        code: code,
        dec: String(code),
        hex: "0x" + hex2(code),
        oct: oct3(code),
        bin: bin8(code),
        char: ch,
        display: code === 32 ? "␣" : code < 32 || code === 127 ? "·" : ch,
        entity: htmlEntity(code),
        escape: cEscape(code, ch),
        name: NAMES[code] || "Unknown",
        desc: DESCS[code] || "",
        kind: kindOf(code)
      });
    }
    return rows;
  }

  var ROWS = buildRows();

  function inFilter(row, filter) {
    if (filter === "printable") return row.kind === "printable";
    if (filter === "control") return row.kind === "control";
    if (filter === "extended") return row.kind === "latin1" || row.kind === "c1";
    return row.code <= 127;
  }

  function matches(row, q) {
    if (!q) return true;
    var s = q.toLowerCase();
    if (String(row.code) === q) return true;
    if (row.hex.toLowerCase() === s || row.hex.slice(2).toLowerCase() === s) return true;
    if (row.oct === q || row.bin === q) return true;
    if (row.char === q) return true;
    if (row.name.toLowerCase() === s) return true;
    if (row.desc.toLowerCase() === s) return true;
    if (row.entity.toLowerCase() === s) return true;
    if (row.escape.toLowerCase() === s) return true;
    if (row.name.toLowerCase().indexOf(s) === 0) return true;
    if (row.desc.toLowerCase().indexOf(s) === 0) return true;
    if (row.entity.toLowerCase().indexOf(s) === 0) return true;
    if (row.escape.toLowerCase().indexOf(s) === 0) return true;
    return false;
  }

  function copyValue(row, mode) {
    if (mode === "hex") return "&#x" + hex2(row.code) + ";";
    if (mode === "literal") return row.char;
    return "&#" + row.code + ";";
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Find</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="asc-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="asc-q"><span>search</span>' +
      '<b id="asc-hits">—</b></label>' +
      '<input class="inp" id="asc-q" type="text" autocomplete="off" ' +
      'spellcheck="false" placeholder="65, 0x41, 101, newline, ampersand">' +
      '<p class="hint">Matches a code point in decimal, hex, octal or binary, ' +
      "the character itself, its name or its description.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>range</span></div>' +
      '<div class="seg" id="asc-filter">' +
      '<button type="button" id="asc-f-all" data-filter="all" aria-pressed="true">0-127</button>' +
      '<button type="button" id="asc-f-print" data-filter="printable" aria-pressed="false">printable</button>' +
      '<button type="button" id="asc-f-ctrl" data-filter="control" aria-pressed="false">control</button>' +
      '<button type="button" id="asc-f-ext" data-filter="extended" aria-pressed="false">extended</button>' +
      "</div>" +
      '<p class="hint">Printable is 32 to 126. Control is 0 to 31 plus 127. ' +
      "Extended is the Latin-1 range, 128 to 255.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>copy a row as</span></div>' +
      '<div class="seg" id="asc-copyas">' +
      '<button type="button" id="asc-c-dec" data-copyas="dec" aria-pressed="true">&amp;#NN;</button>' +
      '<button type="button" id="asc-c-hex" data-copyas="hex" aria-pressed="false">&amp;#xNN;</button>' +
      '<button type="button" id="asc-c-lit" data-copyas="literal" aria-pressed="false">literal</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>selected</span></div>' +
      '<div id="asc-detail" class="out out--muted">Nothing selected.</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Character table</b><span id="asc-count">—</span></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th class="num">dec</th><th class="num">hex</th><th class="num">oct</th>' +
      '<th class="num">binary</th><th>char</th><th>html entity</th>' +
      "<th>c escape</th><th>description</th><th></th>" +
      "</tr></thead><tbody id=\"asc-table\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      q: root.querySelector("#asc-q"),
      hits: root.querySelector("#asc-hits"),
      filter: root.querySelector("#asc-filter"),
      copyas: root.querySelector("#asc-copyas"),
      table: root.querySelector("#asc-table"),
      count: root.querySelector("#asc-count"),
      detail: root.querySelector("#asc-detail")
    };

    var filter = "all";
    var copyas = "dec";
    var selected = null;

    function paint() {
      var q = el.q.value.trim();
      var shown = ROWS.filter(function (row) {
        return inFilter(row, filter) && matches(row, q);
      });

      el.table.innerHTML = shown
        .map(function (row) {
          var val = copyValue(row, copyas);
          return (
            '<tr data-code="' +
            row.code +
            '"><td class="num">' +
            row.dec +
            '</td><td class="num">' +
            row.hex +
            '</td><td class="num">' +
            row.oct +
            '</td><td class="num">' +
            row.bin +
            "</td>" +
            '<td style="font-size:16px">' +
            TK.esc(row.display) +
            "</td>" +
            "<td>" +
            TK.esc(row.entity) +
            "</td>" +
            "<td>" +
            TK.esc(row.escape) +
            "</td>" +
            "<td>" +
            TK.esc(row.desc) +
            "</td>" +
            '<td><button class="copy" type="button" data-copy="' +
            TK.esc(val) +
            '" title="copy ' +
            TK.esc(val) +
            '">copy</button></td></tr>'
          );
        })
        .join("");

      el.count.textContent =
        shown.length + (shown.length === 1 ? " row" : " rows");
      el.hits.textContent = q ? shown.length + " of " + ROWS.length : "—";

      if (selected !== null) {
        var row = ROWS[selected];
        el.detail.textContent =
          row.dec +
          " · " +
          row.hex +
          " · " +
          row.oct +
          " · " +
          row.bin +
          "  —  " +
          row.name +
          ". " +
          row.desc +
          "  Entity: " +
          row.entity +
          ".  C escape: " +
          row.escape +
          ".";
      }
    }

    el.q.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 90)
    );

    el.filter.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-filter]");
      if (!btn) return;
      filter = btn.getAttribute("data-filter");
      TK.$$("button", el.filter).forEach(function (b) {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("data-filter") === filter ? "true" : "false"
        );
      });
      paint();
    });

    el.copyas.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copyas]");
      if (!btn) return;
      copyas = btn.getAttribute("data-copyas");
      TK.$$("button", el.copyas).forEach(function (b) {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("data-copyas") === copyas ? "true" : "false"
        );
      });
      paint();
    });

    el.table.addEventListener("click", function (e) {
      var copy = e.target.closest("[data-copy]");
      if (copy) {
        TK.copyFrom(copy, copy.getAttribute("data-copy"));
        return;
      }
      var tr = e.target.closest("tr[data-code]");
      if (!tr) return;
      selected = parseInt(tr.getAttribute("data-code"), 10);
      paint();
    });

    root.querySelector("#asc-clear").addEventListener("click", function () {
      el.q.value = "";
      selected = null;
      el.detail.textContent = "Nothing selected.";
      paint();
      el.q.focus();
    });

    paint();
  }

  render.about =
    "<p><b>What the columns mean.</b> Every character has a number. The same " +
    "number written in decimal, hexadecimal, octal and binary is the same " +
    "character, and the encoding decides which form a system actually stores. " +
    "ASCII covers 0 to 127; the Latin-1 range 128 to 255 was added for Western " +
    "European text, and 128 to 159 are still control codes in Unicode even " +
    "though Latin-1 left them undefined.</p>" +
    "<p><b>C escapes.</b> The C language gives nine control characters a short " +
    "escape: <code>\\0</code>, <code>\\a</code>, <code>\\b</code>, " +
    "<code>\\t</code>, <code>\\n</code>, <code>\\v</code>, <code>\\f</code>, " +
    "<code>\\r</code> and <code>\\e</code>. Everything else below 32 is written " +
    "<code>\\x</code> plus two hex digits. Printable characters are shown as " +
    "themselves.</p>" +
    "<p><b>Privacy.</b> The table is built in the browser from a fixed list. " +
    "Nothing is uploaded and nothing is stored.</p>";

  TK.mount("ascii", render);
})();
