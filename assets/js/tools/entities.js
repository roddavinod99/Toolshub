/* ==========================================================================
   DevstackIO Tools — HTML entity encoder
   Escape text for HTML, XML, JavaScript, a URL, a shell command, a CSV cell
   or a JSON string, and decode entity references back to plain text.
   ========================================================================== */

(function () {
  "use strict";

  /* The named references from HTML 4.01, plus the handful of HTML 5 names
     that turn up in real markup. */
  var NAMED = {
    quot: "\"", amp: "&", apos: "'", lt: "<", gt: ">",
    nbsp: "\u00a0", iexcl: "\u00a1", cent: "\u00a2", pound: "\u00a3",
    curren: "\u00a4", yen: "\u00a5", brvbar: "\u00a6", sect: "\u00a7",
    uml: "\u00a8", copy: "\u00a9", ordf: "\u00aa", laquo: "\u00ab",
    not: "\u00ac", shy: "\u00ad", reg: "\u00ae", macr: "\u00af",
    deg: "\u00b0", plusmn: "\u00b1", sup2: "\u00b2", sup3: "\u00b3",
    acute: "\u00b4", micro: "\u00b5", para: "\u00b6", middot: "\u00b7",
    cedil: "\u00b8", sup1: "\u00b9", ordm: "\u00ba", raquo: "\u00bb",
    frac14: "\u00bc", frac12: "\u00bd", frac34: "\u00be", iquest: "\u00bf",
    Agrave: "\u00c0", Aacute: "\u00c1", Acirc: "\u00c2", Atilde: "\u00c3",
    Auml: "\u00c4", Aring: "\u00c5", AElig: "\u00c6", Ccedil: "\u00c7",
    Egrave: "\u00c8", Eacute: "\u00c9", Ecirc: "\u00ca", Euml: "\u00cb",
    Igrave: "\u00cc", Iacute: "\u00cd", Icirc: "\u00ce", Iuml: "\u00cf",
    ETH: "\u00d0", Ntilde: "\u00d1", Ograve: "\u00d2", Oacute: "\u00d3",
    Ocirc: "\u00d4", Otilde: "\u00d5", Ouml: "\u00d6", times: "\u00d7",
    Oslash: "\u00d8", Ugrave: "\u00d9", Uacute: "\u00da", Ucirc: "\u00db",
    Uuml: "\u00dc", Yacute: "\u00dd", THORN: "\u00de", szlig: "\u00df",
    agrave: "\u00e0", aacute: "\u00e1", acirc: "\u00e2", atilde: "\u00e3",
    auml: "\u00e4", aring: "\u00e5", aelig: "\u00e6", ccedil: "\u00e7",
    egrave: "\u00e8", eacute: "\u00e9", ecirc: "\u00ea", euml: "\u00eb",
    igrave: "\u00ec", iacute: "\u00ed", icirc: "\u00ee", iuml: "\u00ef",
    eth: "\u00f0", ntilde: "\u00f1", ograve: "\u00f2", oacute: "\u00f3",
    ocirc: "\u00f4", otilde: "\u00f5", ouml: "\u00f6", divide: "\u00f7",
    oslash: "\u00f8", ugrave: "\u00f9", uacute: "\u00fa", ucirc: "\u00fb",
    uuml: "\u00fc", yacute: "\u00fd", thorn: "\u00fe", yuml: "\u00ff",
    OElig: "\u0152", oelig: "\u0153", Scaron: "\u0160", scaron: "\u0161",
    Yuml: "\u0178", fnof: "\u0192", circ: "\u02c6", tilde: "\u02dc",
    Alpha: "\u0391", Beta: "\u0392", Gamma: "\u0393", Delta: "\u0394",
    Epsilon: "\u0395", Zeta: "\u0396", Eta: "\u0397", Theta: "\u0398",
    Iota: "\u0399", Kappa: "\u039a", Lambda: "\u039b", Mu: "\u039c",
    Nu: "\u039d", Xi: "\u039e", Omicron: "\u039f", Pi: "\u03a0",
    Rho: "\u03a1", Sigma: "\u03a3", Tau: "\u03a4", Upsilon: "\u03a5",
    Phi: "\u03a6", Chi: "\u03a7", Psi: "\u03a8", Omega: "\u03a9",
    alpha: "\u03b1", beta: "\u03b2", gamma: "\u03b3", delta: "\u03b4",
    epsilon: "\u03b5", zeta: "\u03b6", eta: "\u03b7", theta: "\u03b8",
    iota: "\u03b9", kappa: "\u03ba", lambda: "\u03bb", mu: "\u03bc",
    nu: "\u03bd", xi: "\u03be", omicron: "\u03bf", pi: "\u03c0",
    rho: "\u03c1", sigmaf: "\u03c2", sigma: "\u03c3", tau: "\u03c4",
    upsilon: "\u03c5", phi: "\u03c6", chi: "\u03c7", psi: "\u03c8",
    omega: "\u03c9", thetasym: "\u03d1", upsih: "\u03d2", piv: "\u03d6",
    ensp: "\u2002", emsp: "\u2003", thinsp: "\u2009", zwnj: "\u200c",
    zwj: "\u200d", lrm: "\u200e", rlm: "\u200f", ndash: "\u2013",
    mdash: "\u2014", lsquo: "\u2018", rsquo: "\u2019", sbquo: "\u201a",
    ldquo: "\u201c", rdquo: "\u201d", bdquo: "\u201e", dagger: "\u2020",
    Dagger: "\u2021", bull: "\u2022", hellip: "\u2026", permil: "\u2030",
    prime: "\u2032", Prime: "\u2033", lsaquo: "\u2039", rsaquo: "\u203a",
    oline: "\u203e", frasl: "\u2044", euro: "\u20ac", image: "\u2111",
    weierp: "\u2118", real: "\u211c", trade: "\u2122", alefsym: "\u2135",
    larr: "\u2190", uarr: "\u2191", rarr: "\u2192", darr: "\u2193",
    harr: "\u2194", crarr: "\u21b5", lArr: "\u21d0", uArr: "\u21d1",
    rArr: "\u21d2", dArr: "\u21d3", hArr: "\u21d4", forall: "\u2200",
    part: "\u2202", exist: "\u2203", empty: "\u2205", nabla: "\u2207",
    isin: "\u2208", notin: "\u2209", ni: "\u220b", prod: "\u220f",
    sum: "\u2211", minus: "\u2212", lowast: "\u2217", radic: "\u221a",
    prop: "\u221d", infin: "\u221e", ang: "\u2220", and: "\u2227",
    or: "\u2228", cap: "\u2229", cup: "\u222a", int: "\u222b",
    there4: "\u2234", sim: "\u223c", cong: "\u2245", asymp: "\u2248",
    ne: "\u2260", equiv: "\u2261", le: "\u2264", ge: "\u2265",
    sub: "\u2282", sup: "\u2283", nsub: "\u2284", sube: "\u2286",
    supe: "\u2287", oplus: "\u2295", otimes: "\u2297", perp: "\u22a5",
    sdot: "\u22c5", lceil: "\u2308", rceil: "\u2309", lfloor: "\u230a",
    rfloor: "\u230b", lang: "\u2329", rang: "\u232a", loz: "\u25ca",
    spades: "\u2660", clubs: "\u2663", hearts: "\u2665", diams: "\u2666",
    NewLine: "\n", Tab: "\t", excl: "!", colon: ":", lpar: "(",
    rpar: ")", lbrack: "[", rbrack: "]", lbrace: "{", rbrace: "}",
    num: "#", dollar: "$", percnt: "%", comma: ",", period: ".",
    semi: ";", quest: "?", commat: "@", ast: "*", plus: "+",
    equals: "=", sol: "/", bsol: "\\", verbar: "|", Verbar: "||",
    grave: "`", Hat: "^", lowbar: "_"
  };

  var TARGETS = [
    { id: "html", label: "HTML" },
    { id: "xml", label: "XML" },
    { id: "js", label: "JavaScript" },
    { id: "url", label: "URL" },
    { id: "shell", label: "Shell" },
    { id: "csv", label: "CSV cell" },
    { id: "json", label: "JSON string" }
  ];

  var UNRESERVED = /[A-Za-z0-9\-_.~]/;

  function byteLen(s) {
    return TK.utf8(s).length;
  }

  function cpOf(ch) {
    return ch.codePointAt ? ch.codePointAt(0) : ch.charCodeAt(0);
  }

  function hexOf(cp) {
    var s = cp.toString(16).toUpperCase();
    while (s.length < 4) s = "0" + s;
    return s;
  }

  function showChar(ch) {
    var cp = cpOf(ch);
    if (cp === 32) return "space";
    if (cp < 32 || cp === 127) return "U+" + hexOf(cp);
    return ch;
  }

  /* ----------------------------------------------------------- encoders */

  function encodeHtml(text, aposEntity) {
    var map = [];
    var out = "";
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      var to = ch;
      var why = "no escape needed";
      if (ch === "&") {
        to = "&amp;";
        why = "starts a character reference, so & must be escaped";
      } else if (ch === "<") {
        to = "&lt;";
        why = "starts a tag, so < must be escaped";
      } else if (ch === ">") {
        to = "&gt;";
        why = "ends a tag, so > must be escaped";
      } else if (ch === "\"") {
        to = "&quot;";
        why = "closes an attribute value, so \" must be escaped";
      } else if (ch === "'") {
        to = aposEntity;
        why = "closes an attribute value, so ' must be escaped";
      }
      out += to;
      map.push({ src: ch, to: to, why: why });
    }
    return { out: out, map: map };
  }

  function encodeJs(text) {
    var map = [];
    var body = "";
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      var to = ch;
      var why = "no escape needed";
      var code = text.charCodeAt(i);
      if (ch === "\\") {
        to = "\\\\";
        why = "backslash would start an escape, so it is doubled";
      } else if (ch === '"') {
        to = "\\\"";
        why = "would close the string literal";
      } else if (ch === "\n") {
        to = "\\n";
        why = "a raw newline is not allowed in a string literal";
      } else if (ch === "\r") {
        to = "\\r";
        why = "a raw carriage return is not allowed in a string literal";
      } else if (ch === "\t") {
        to = "\\t";
        why = "a raw tab is not allowed in a string literal";
      } else if (code === 0x2028) {
        to = "\\u2028";
        why = "a line separator, which breaks older JavaScript parsers";
      } else if (code === 0x2029) {
        to = "\\u2029";
        why = "a paragraph separator, which breaks older JavaScript parsers";
      } else if (code < 32 || code === 127) {
        to = "\\x" + ("0" + code.toString(16).toUpperCase()).slice(-2);
        why = "a control character, which cannot be written raw";
      }
      body += to;
      map.push({ src: ch, to: to, why: why });
    }
    return { out: '"' + body + '"', map: map };
  }

  function encodeUrl(text) {
    var map = [];
    var out = "";
    var bytes = TK.utf8(text);
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      var to = ch;
      var why = "unreserved, left as it is";
      if (UNRESERVED.test(ch)) {
        to = ch;
      } else {
        var enc = "";
        var chunk = TK.utf8(ch);
        for (var b = 0; b < chunk.length; b++) {
          var h = chunk[b].toString(16).toUpperCase();
          enc += "%" + (h.length < 2 ? "0" + h : h);
        }
        to = enc;
        if (ch === " ") why = "a space is not allowed in a URL";
        else if (ch === "&") why = "separates query parameters";
        else if (ch === "=") why = "separates a key from its value";
        else if (ch === "?") why = "starts the query string";
        else if (ch === "#") why = "starts the fragment";
        else if (ch === "/") why = "separates path segments";
        else if (ch === "%") why = "starts a percent escape";
        else if (chunk.length > 1) why = "not an ASCII character, sent as UTF-8 bytes";
        else why = "a reserved character";
      }
      out += to;
      map.push({ src: ch, to: to, why: why });
    }
    return { out: out, map: map };
  }

  function encodeShell(text) {
    var map = [];
    var out = "";
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      var to = ch;
      var why = "safe inside single quotes";
      if (ch === "'") {
        to = "'\\''";
        why = "a single quote would end the quoting, so it is closed and reopened";
      }
      out += to;
      map.push({ src: ch, to: to, why: why });
    }
    return { out: "'" + out + "'", map: map };
  }

  function encodeCsv(text) {
    var needs = /[",\r\n]/.test(text);
    var map = [];
    var body = "";
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      var to = ch;
      var why = "left as it is";
      if (ch === '"') {
        to = '""';
        why = "a quote inside a quoted cell is doubled";
      } else if (ch === ",") {
        to = ch;
        why = "a comma, so the whole cell is quoted";
      } else if (ch === "\n" || ch === "\r") {
        to = ch;
        why = "a line break, so the cell is quoted";
      }
      body += to;
      map.push({ src: ch, to: to, why: why });
    }
    return { out: needs ? '"' + body + '"' : body, map: map };
  }

  function encodeJson(text) {
    var map = [];
    var out = "";
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      var to = ch;
      var why = "no escape needed";
      var code = text.charCodeAt(i);
      if (ch === "\\") {
        to = "\\\\";
        why = "backslash would start an escape, so it is doubled";
      } else if (ch === '"') {
        to = '\\"';
        why = "would close the string";
      } else if (ch === "\n") {
        to = "\\n";
        why = "a raw newline is not allowed in a JSON string";
      } else if (ch === "\r") {
        to = "\\r";
        why = "a raw carriage return is not allowed in a JSON string";
      } else if (ch === "\t") {
        to = "\\t";
        why = "a raw tab is not allowed in a JSON string";
      } else if (code < 32) {
        to = "\\u" + ("000" + code.toString(16).toUpperCase()).slice(-4);
        why = "a control character, which JSON escapes as a code unit";
      }
      out += to;
      map.push({ src: ch, to: to, why: why });
    }
    return { out: '"' + out + '"', map: map };
  }

  function encode(text, target) {
    if (target === "html") return encodeHtml(text, "&#39;");
    if (target === "xml") return encodeHtml(text, "&apos;");
    if (target === "js") return encodeJs(text);
    if (target === "url") return encodeUrl(text);
    if (target === "shell") return encodeShell(text);
    if (target === "csv") return encodeCsv(text);
    return encodeJson(text);
  }

  /* ----------------------------------------------------------- decoder */

  function decodeEntities(text) {
    var out = "";
    var items = [];
    var i = 0;
    while (i < text.length) {
      var ch = text[i];
      if (ch !== "&") {
        out += ch;
        i++;
        continue;
      }
      var num = /^&#(x?)([0-9a-fA-F]+);/.exec(text.slice(i));
      if (num) {
        var cp = parseInt(num[2], num[1] ? 16 : 10);
        if (isFinite(cp) && cp >= 0 && cp <= 0x10ffff) {
          var s = String.fromCodePoint(cp);
          out += s;
          items.push({
            src: num[0],
            to: s,
            cp: cp,
            why: "numeric reference, " + (num[1] ? "hex" : "decimal")
          });
          i += num[0].length;
          continue;
        }
      }
      var named = /^&([a-zA-Z][a-zA-Z0-9]*);/.exec(text.slice(i));
      if (named && Object.prototype.hasOwnProperty.call(NAMED, named[1])) {
        var v = NAMED[named[1]];
        out += v;
        items.push({
          src: named[0],
          to: v,
          cp: cpOf(v),
          why: "named entity"
        });
        i += named[0].length;
        continue;
      }
      items.push({
        src: "&",
        to: "&",
        cp: 38,
        why: named ? "unknown entity name, left as it is" : "not a reference, left as it is"
      });
      out += "&";
      i++;
    }
    return { out: out, items: items };
  }

  /* ------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Text</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ent-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ent-in"><span>input</span>' +
      '<b id="ent-in-len">0 characters</b></label>' +
      '<textarea class="tinp" id="ent-in" spellcheck="false" autocomplete="off" ' +
      'placeholder="Type or paste text"></textarea>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>direction</span></div>' +
      '<div class="seg" id="ent-mode">' +
      '<button type="button" id="ent-m-enc" data-mode="encode" aria-pressed="true">encode</button>' +
      '<button type="button" id="ent-m-dec" data-mode="decode" aria-pressed="false">decode</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ent-target"><span>target</span></label>' +
      '<select class="sel" id="ent-target">' +
      TARGETS.map(function (t) {
        return '<option value="' + t.id + '">' + TK.esc(t.label) + "</option>";
      }).join("") +
      "</select>" +
      '<p class="hint" id="ent-hint">Escapes the five characters that can ' +
      "change the meaning of HTML markup.</p>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Encoded</b>' +
      '<span id="ent-enc-len">0 bytes</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ent-copy-enc">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="ent-enc"></div>' +
      "</div>" +
      '<div class="pane-h"><b>Decoded</b>' +
      '<span id="ent-dec-len">0 bytes</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ent-copy-dec">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="ent-dec"></div>' +
      "</div>" +
      '<div class="pane-h"><b>What changed</b><span id="ent-count">—</span></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>source</th><th>code point</th><th>became</th><th>why</th>" +
      "</tr></thead><tbody id=\"ent-table\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#ent-in"),
      inLen: root.querySelector("#ent-in-len"),
      mode: root.querySelector("#ent-mode"),
      target: root.querySelector("#ent-target"),
      hint: root.querySelector("#ent-hint"),
      enc: root.querySelector("#ent-enc"),
      dec: root.querySelector("#ent-dec"),
      encLen: root.querySelector("#ent-enc-len"),
      decLen: root.querySelector("#ent-dec-len"),
      table: root.querySelector("#ent-table"),
      count: root.querySelector("#ent-count")
    };

    var mode = "encode";
    var current = { enc: "", dec: "" };

    var HINTS = {
      html: "Escapes the five characters that can change the meaning of HTML markup.",
      xml: "Same five characters as HTML, with the XML name for the apostrophe.",
      js: "Produces a JavaScript string literal, quotes included.",
      url: "Percent encodes everything that is not unreserved, for a path segment or query value.",
      shell: "Wraps the value in single quotes, the safe way to pass it to a shell.",
      csv: "Quotes the cell when it holds a comma, a quote or a line break.",
      json: "Produces a JSON string literal, quotes included."
    };

    function paint() {
      var text = el.input.value;
      el.inLen.textContent =
        text.length + (text.length === 1 ? " character" : " characters");

      var enc = "";
      var dec = "";
      var rows = [];

      if (mode === "encode") {
        var res = encode(text, el.target.value);
        enc = res.out;
        dec = text;
        rows = res.map;
      } else {
        var back = decodeEntities(text);
        enc = text;
        dec = back.out;
        rows = back.items;
      }

      current.enc = enc;
      current.dec = dec;

      el.enc.textContent = enc;
      el.dec.textContent = dec;
      el.encLen.textContent = byteLen(enc) + (byteLen(enc) === 1 ? " byte" : " bytes");
      el.decLen.textContent = byteLen(dec) + (byteLen(dec) === 1 ? " byte" : " bytes");

      el.table.innerHTML = rows
        .map(function (r) {
          var cp = r.cp == null ? cpOf(r.src) : r.cp;
          return (
            "<tr><td>" +
            TK.esc(showChar(r.src)) +
            "</td><td>U+" +
            hexOf(cp) +
            "</td><td>" +
            TK.esc(r.to === " " ? "space" : r.to) +
            "</td><td>" +
            TK.esc(r.why) +
            "</td></tr>"
          );
        })
        .join("");

      var changed = rows.filter(function (r) {
        return r.src !== r.to;
      }).length;
      el.count.textContent = rows.length
        ? changed + " of " + rows.length + " changed"
        : "nothing to change";
    }

    el.input.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 80)
    );

    el.mode.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      mode = btn.getAttribute("data-mode");
      TK.$$("button", el.mode).forEach(function (b) {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("data-mode") === mode ? "true" : "false"
        );
      });
      el.target.disabled = mode === "decode";
      el.hint.textContent =
        mode === "decode"
          ? "Decodes named entities and numeric references, decimal or hex."
          : HINTS[el.target.value];
      paint();
    });

    el.target.addEventListener("change", function () {
      el.hint.textContent =
        mode === "decode" ? el.hint.textContent : HINTS[el.target.value];
      paint();
    });

    root.querySelector("#ent-clear").addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    root.querySelector("#ent-copy-enc").addEventListener("click", function () {
      TK.copyFrom(this, current.enc);
    });

    root.querySelector("#ent-copy-dec").addEventListener("click", function () {
      TK.copyFrom(this, current.dec);
    });

    el.input.value = "<a href=\"x\">Tom & Jerry's</a>";
    paint();
  }

  render.about =
    "<p><b>Different targets, different rules.</b> HTML and XML escape the five " +
    "characters that can change the meaning of a document: <code>&amp;</code>, " +
    "<code>&lt;</code>, <code>&gt;</code>, <code>&quot;</code> and the " +
    "apostrophe. A URL is percent encoded down to the unreserved set " +
    "(letters, digits, dash, underscore, dot and tilde). A shell command is " +
    "wrapped in single quotes, and a single quote inside the value closes the " +
    "quoting, adds an escaped quote and opens it again, which is the only " +
    "form a shell reads correctly. A CSV cell is quoted when it holds a " +
    "comma, a quote or a line break, and a quote inside it is doubled. JSON " +
    "and JavaScript both produce a quoted string literal.</p>" +
    "<p><b>Decoding.</b> The decoder reads named entities from the HTML 4.01 " +
    "set, numeric references in decimal (<code>&amp;#233;</code>) and in hex " +
    "(<code>&amp;#xE9;</code>). A reference it does not recognise is left " +
    "exactly as it was rather than silently dropped.</p>" +
    "<p><b>Privacy.</b> Everything runs in the browser. Nothing is uploaded " +
    "and nothing is stored.</p>";

  TK.mount("entities", render);
})();
