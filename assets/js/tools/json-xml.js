/* ==========================================================================
   DevstackIO Tools — JSON to XML and YAML
   Convert between JSON, XML and YAML without losing the order of the keys.
   The XML side is a real serialiser and a real parser, written here.
   ========================================================================== */

(function () {
  "use strict";

  /* --------------------------------------------------------------- helpers */

  function escText(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function escAttr(s) {
    return escText(s).replace(/"/g, "&quot;");
  }

  function repeat(str, n) {
    var out = "";
    for (var i = 0; i < n; i++) out += str;
    return out;
  }

  function decodeEntities(s) {
    return String(s).replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, function (m, code) {
      if (code.charAt(0) === "#") {
        var num =
          code.charAt(1) === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        if (!isFinite(num)) return m;
        try {
          return String.fromCodePoint(num);
        } catch (e) {
          return m;
        }
      }
      if (code === "amp") return "&";
      if (code === "lt") return "<";
      if (code === "gt") return ">";
      if (code === "quot") return '"';
      if (code === "apos") return "'";
      return m;
    });
  }

  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  /* ------------------------------------------------- JSON to XML serialiser */

  function serializeValue(name, value, opts, level) {
    var pad = opts.indent ? repeat(" ", opts.indent * level) : "";
    var nl = opts.indent ? "\n" : "";
    var i;

    if (value === null || value === undefined) {
      return pad + "<" + name + "/>" + nl;
    }

    if (Array.isArray(value)) {
      var out = "";
      for (i = 0; i < value.length; i++) {
        out += serializeValue(name, value[i], opts, level);
      }
      if (!value.length) out = pad + "<" + name + "/>" + nl;
      return out;
    }

    if (isPlainObject(value)) {
      var attrs = "";
      var text = null;
      var kids = [];
      var keys = Object.keys(value);
      for (i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (k.charAt(0) === "@") {
          attrs += " " + k.slice(1) + '="' + escAttr(value[k]) + '"';
        } else if (k === "#text") {
          text = value[k];
        } else if (k === "#cdata") {
          text = value[k];
        } else {
          kids.push([k, value[k]]);
        }
      }
      if (!kids.length && text === null) {
        return pad + "<" + name + attrs + "/>" + nl;
      }
      if (!kids.length) {
        var body = opts.cdata || text && text.__cdata ? cdata(text) : escText(text);
        return pad + "<" + name + attrs + ">" + body + "</" + name + ">" + nl;
      }
      var res = pad + "<" + name + attrs + ">" + nl;
      if (text !== null) {
        res += pad + "  " + (opts.cdata ? cdata(text) : escText(text)) + nl;
      }
      for (i = 0; i < kids.length; i++) {
        res += serializeValue(kids[i][0], kids[i][1], opts, level + 1);
      }
      res += pad + "</" + name + ">" + nl;
      return res;
    }

    var plain = String(value);
    if (opts.cdata) {
      return pad + "<" + name + ">" + cdata(plain) + "</" + name + ">" + nl;
    }
    return pad + "<" + name + ">" + escText(plain) + "</" + name + ">" + nl;
  }

  function cdata(text) {
    var s = String(text);
    return "<![CDATA[" + s.replace(/\]\]>/g, "]]]]><![CDATA[>") + "]]>";
  }

  function jsonToXml(value, rootName, opts) {
    var head = '<?xml version="1.0" encoding="UTF-8"?>\n';
    var root = rootName || "root";
    var body;
    if (Array.isArray(value)) {
      body = "";
      for (var i = 0; i < value.length; i++) {
        body += serializeValue(root, value[i], opts, 0);
      }
      if (!value.length) body = "<" + root + "/>\n";
    } else {
      body = serializeValue(root, value, opts, 0);
    }
    return head + body;
  }

  /* ------------------------------------------------------------ XML parsing */

  function parseXml(text) {
    var i = 0;
    var n = text.length;

    function fail(msg) {
      throw new Error(msg + " (at character " + i + ")");
    }

    function skipSpace() {
      while (i < n && /\s/.test(text.charAt(i))) i++;
    }

    function readName() {
      var start = i;
      while (i < n && /[A-Za-z0-9_.:\-]/.test(text.charAt(i))) i++;
      if (i === start) fail("expected a name");
      return text.slice(start, i);
    }

    function parseElement() {
      i++;
      var name = readName();
      var attrs = {};
      for (;;) {
        skipSpace();
        if (i >= n) fail("the tag " + name + " is never closed");
        var c = text.charAt(i);
        if (c === "/") {
          i++;
          if (text.charAt(i) !== ">") fail("expected > after /");
          i++;
          return { name: name, attrs: attrs, children: [], text: "" };
        }
        if (c === ">") {
          i++;
          break;
        }
        var aname = readName();
        skipSpace();
        if (text.charAt(i) !== "=") fail("expected = after the attribute " + aname);
        i++;
        skipSpace();
        var quote = text.charAt(i);
        if (quote !== '"' && quote !== "'") fail("the value of " + aname + " must be quoted");
        i++;
        var end = text.indexOf(quote, i);
        if (end < 0) fail("the value of " + aname + " is never closed");
        attrs[aname] = decodeEntities(text.slice(i, end));
        i = end + 1;
      }

      var children = [];
      var textParts = [];
      for (;;) {
        if (i >= n) fail("the element " + name + " is never closed");
        if (text.charAt(i) === "<") {
          if (text.substr(i, 4) === "<!--") {
            var cEnd = text.indexOf("-->", i);
            if (cEnd < 0) fail("a comment is never closed");
            i = cEnd + 3;
            continue;
          }
          if (text.substr(i, 9) === "<![CDATA[") {
            var dEnd = text.indexOf("]]>", i);
            if (dEnd < 0) fail("a CDATA section is never closed");
            textParts.push(text.slice(i + 9, dEnd));
            i = dEnd + 3;
            continue;
          }
          if (text.substr(i, 2) === "<?") {
            var pEnd = text.indexOf("?>", i);
            if (pEnd < 0) fail("a processing instruction is never closed");
            i = pEnd + 2;
            continue;
          }
          if (text.charAt(i + 1) === "/") {
            i += 2;
            var close = readName();
            skipSpace();
            if (text.charAt(i) !== ">") fail("expected > to close " + close);
            i++;
            if (close !== name) fail("the tag " + name + " is closed by " + close);
            break;
          }
          children.push(parseElement());
          continue;
        }
        var next = text.indexOf("<", i);
        if (next < 0) fail("the document ends in the middle of " + name);
        textParts.push(decodeEntities(text.slice(i, next)));
        i = next;
      }
      return { name: name, attrs: attrs, children: children, text: textParts.join("") };
    }

    skipSpace();
    var root = null;
    while (i < n) {
      skipSpace();
      if (i >= n) break;
      if (text.substr(i, 4) === "<!--") {
        var cEnd2 = text.indexOf("-->", i);
        if (cEnd2 < 0) fail("a comment is never closed");
        i = cEnd2 + 3;
        continue;
      }
      if (text.substr(i, 2) === "<?") {
        var pEnd2 = text.indexOf("?>", i);
        if (pEnd2 < 0) fail("a processing instruction is never closed");
        i = pEnd2 + 2;
        continue;
      }
      if (text.charAt(i) !== "<") fail("unexpected text outside the root element");
      root = parseElement();
      break;
    }
    if (!root) fail("the document has no root element");
    return root;
  }

  function elementToValue(el) {
    var attrs = Object.keys(el.attrs);
    var children = el.children;
    var text = el.text.replace(/\s+/g, " ").trim();
    var hasChildren = children.length > 0;
    var hasText = text !== "";

    if (!hasChildren && !attrs.length) {
      return text;
    }

    var obj = {};
    var i;
    for (i = 0; i < attrs.length; i++) {
      obj["@" + attrs[i]] = el.attrs[attrs[i]];
    }

    var order = [];
    var grouped = {};
    for (i = 0; i < children.length; i++) {
      var nm = children[i].name;
      if (!grouped[nm]) {
        grouped[nm] = [];
        order.push(nm);
      }
      grouped[nm].push(children[i]);
    }
    for (i = 0; i < order.length; i++) {
      var list = grouped[order[i]];
      var values = list.map(elementToValue);
      obj[order[i]] = values.length === 1 ? values[0] : values;
    }
    if (hasText) obj["#text"] = text;
    return obj;
  }

  function xmlToValue(text) {
    var root = parseXml(text);
    return { root: root.name, value: elementToValue(root) };
  }

  /* --------------------------------------------------------------- the walk */

  function countShape(value) {
    var keys = 0;
    var arrays = 0;
    var depth = 0;

    function walk(v, level) {
      if (level > depth) depth = level;
      if (Array.isArray(v)) {
        arrays++;
        for (var i = 0; i < v.length; i++) walk(v[i], level + 1);
        return;
      }
      if (isPlainObject(v)) {
        var ks = Object.keys(v);
        keys += ks.length;
        for (var j = 0; j < ks.length; j++) walk(v[ks[j]], level + 1);
      }
    }

    walk(value, 1);
    return { keys: keys, arrays: arrays, depth: depth };
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b><span id="jx-state" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="jx-from"><span>read</span></label>' +
      '<select class="sel" id="jx-from">' +
      '<option value="json">JSON</option>' +
      '<option value="xml">XML</option>' +
      '<option value="yaml">YAML</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="jx-to"><span>write</span></label>' +
      '<select class="sel" id="jx-to">' +
      '<option value="json">JSON</option>' +
      '<option value="xml">XML</option>' +
      '<option value="yaml">YAML</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="jx-input"><span>input</span><b id="jx-size">0 bytes</b></label>' +
      '<textarea class="tinp" id="jx-input" spellcheck="false"></textarea>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="jx-root"><span>xml root element</span></label>' +
      '<input class="inp" id="jx-root" type="text" value="root" spellcheck="false" autocomplete="off">' +
      '<p class="hint">Used when writing XML. Reading XML uses the name it finds.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="jx-indent"><span>indentation</span></label>' +
      '<select class="sel" id="jx-indent">' +
      '<option value="2">two spaces</option>' +
      '<option value="4">four spaces</option>' +
      '<option value="1">one tab</option>' +
      '<option value="0">none</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="chk" for="jx-cdata"><input type="checkbox" id="jx-cdata">' +
      "<span>write text as CDATA</span></label>" +
      '<label class="chk" for="jx-decl"><input type="checkbox" id="jx-decl" checked>' +
      "<span>include the xml declaration</span></label>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="jx-samples">' +
      '<button type="button" data-sample="person">a person</button>' +
      '<button type="button" data-sample="order">an order</button>' +
      '<button type="button" data-sample="xml">an xml document</button>' +
      '<button type="button" data-sample="yaml">a yaml document</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="jx-shape" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="jx-error"></div>' +
      '<div class="out" id="jx-out">—</div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--sm" type="button" id="jx-copy">copy</button>' +
      '<button class="btn btn--sm" type="button" id="jx-download">download</button>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><span>keys</span><b id="jx-keys">—</b></div>' +
      '<div class="stat"><span>arrays</span><b id="jx-arrays">—</b></div>' +
      '<div class="stat"><span>depth</span><b id="jx-depth">—</b></div>' +
      '<div class="stat"><span>root element</span><b id="jx-rootname">—</b></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      from: root.querySelector("#jx-from"),
      to: root.querySelector("#jx-to"),
      input: root.querySelector("#jx-input"),
      rootName: root.querySelector("#jx-root"),
      indent: root.querySelector("#jx-indent"),
      cdata: root.querySelector("#jx-cdata"),
      decl: root.querySelector("#jx-decl"),
      samples: root.querySelector("#jx-samples"),
      state: root.querySelector("#jx-state"),
      size: root.querySelector("#jx-size"),
      shape: root.querySelector("#jx-shape"),
      error: root.querySelector("#jx-error"),
      out: root.querySelector("#jx-out"),
      keys: root.querySelector("#jx-keys"),
      arrays: root.querySelector("#jx-arrays"),
      depth: root.querySelector("#jx-depth"),
      rootname: root.querySelector("#jx-rootname")
    };

    var SAMPLES = {
      person:
        '{\n  "name": "Ada Lovelace",\n  "@id": "p-01",\n  "email": "ada@example.com",\n' +
        '  "roles": ["engineer", "mathematician"],\n  "address": { "city": "London", "postcode": "W1" },\n' +
        '  "active": true,\n  "score": 42.5,\n  "note": null\n}',
      order:
        '{\n  "order": "A-100",\n  "items": [\n    { "sku": "x1", "qty": 2 },\n' +
        '    { "sku": "x2", "qty": 1 }\n  ],\n  "total": 19.98\n}',
      xml:
        '<?xml version="1.0" encoding="UTF-8"?>\n<library xmlns:dc="http://purl.org/dc/elements/1.1/">\n' +
        "  <!-- a comment -->\n  <book id=\"b1\" dc:lang=\"en\">\n    <title>The Name</title>\n" +
        "    <author>Someone</author>\n    <tags><tag>one</tag><tag>two</tag></tags>\n" +
        "    <summary><![CDATA[Text with <markup> & ampersands]]></summary>\n  </book>\n</library>",
      yaml:
        "name: Ada Lovelace\nid: p-01\nroles:\n  - engineer\n  - mathematician\n" +
        "address:\n  city: London\n  postcode: W1\nactive: true\nnote: null\n"
    };

    function parseSource(text, kind) {
      if (kind === "json") {
        var v = JSON.parse(text);
        return { ok: true, value: v, root: null };
      }
      if (kind === "yaml") {
        var y = jsyaml.load(text);
        if (y === undefined || y === null) return { ok: true, value: null, root: null };
        return { ok: true, value: y, root: null };
      }
      var x = xmlToValue(text);
      return { ok: true, value: x.value, root: x.root };
    }

    function writeTarget(value, kind, rootName) {
      if (kind === "json") {
        return JSON.stringify(value, null, 2);
      }
      if (kind === "yaml") {
        var indent = parseInt(el.indent.value, 10);
        return jsyaml.dump(value, {
          indent: indent === 1 ? 1 : indent,
          lineWidth: -1,
          noRefs: true,
          sortKeys: false
        });
      }
      var size = parseInt(el.indent.value, 10);
      var opts = {
        indent: size === 1 ? "\t" : size,
        cdata: el.cdata.checked
      };
      var xml = jsonToXml(value, rootName, opts);
      if (!el.decl.checked) xml = xml.replace(/^<\?xml[^>]*\?>\n/, "");
      return xml;
    }

    function paint() {
      var text = el.input.value;
      el.size.textContent = text.length + " chars";
      var from = el.from.value;
      var to = el.to.value;
      el.state.textContent = from + " to " + to;

      if (!text.trim()) {
        el.error.innerHTML = "";
        el.out.textContent = "—";
        el.keys.textContent = "—";
        el.arrays.textContent = "—";
        el.depth.textContent = "—";
        el.rootname.textContent = "—";
        el.shape.textContent = "—";
        return;
      }

      var parsed;
      try {
        parsed = parseSource(text, from);
      } catch (err) {
        var msg = err && err.message ? err.message : String(err);
        if (from === "json") {
          msg = msg.replace(/^JSON\.parse: /, "").replace(/ in JSON at position (\d+)/, " (at position $1)");
        }
        el.error.innerHTML = '<div class="callout" data-tone="bad">' + TK.esc(msg) + "</div>";
        el.out.textContent = "—";
        el.keys.textContent = "—";
        el.arrays.textContent = "—";
        el.depth.textContent = "—";
        el.rootname.textContent = "—";
        el.shape.textContent = "error";
        return;
      }

      var output;
      try {
        output = writeTarget(parsed.value, to, el.rootName.value.trim() || "root");
      } catch (err2) {
        el.error.innerHTML =
          '<div class="callout" data-tone="bad">' +
          TK.esc(err2 && err2.message ? err2.message : String(err2)) +
          "</div>";
        el.out.textContent = "—";
        el.shape.textContent = "error";
        return;
      }

      el.error.innerHTML = "";
      el.out.textContent = output;
      var shape = countShape(parsed.value);
      el.keys.textContent = String(shape.keys);
      el.arrays.textContent = String(shape.arrays);
      el.depth.textContent = String(shape.depth);
      el.rootname.textContent = parsed.root || el.rootName.value.trim() || "root";
      el.shape.textContent = shape.keys + " keys, depth " + shape.depth;
    }

    var update = TK.debounce(paint, 120);
    el.input.addEventListener("input", update);
    el.from.addEventListener("change", paint);
    el.to.addEventListener("change", paint);
    el.rootName.addEventListener("input", update);
    el.indent.addEventListener("change", paint);
    el.cdata.addEventListener("change", paint);
    el.decl.addEventListener("change", paint);

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      var which = btn.getAttribute("data-sample");
      el.input.value = SAMPLES[which];
      if (which === "xml") el.from.value = "xml";
      else if (which === "yaml") el.from.value = "yaml";
      else el.from.value = "json";
      paint();
    });

    root.querySelector("#jx-copy").addEventListener("click", function () {
      TK.copyFrom(this, el.out.textContent);
    });
    root.querySelector("#jx-download").addEventListener("click", function () {
      var ext = el.to.value === "json" ? "json" : el.to.value === "xml" ? "xml" : "yaml";
      TK.download("converted." + ext, el.out.textContent, "text/plain");
    });

    el.input.value = SAMPLES.person;
    paint();
  }

  render.about =
    "<p><b>What the XML side does.</b> JSON has no attributes, so a key that " +
    "starts with an at sign becomes one: <code>{\"@id\": \"p-01\"}</code> is " +
    "written as <code>&lt;root id=\"p-01\"&gt;</code>. The key " +
    "<code>#text</code> holds the text of an element that also has children. " +
    "An array repeats its parent element, one element per item, and a null " +
    "becomes an empty element.</p>" +
    "<p><b>Reading XML back.</b> The parser here is a small recursive descent " +
    "one. It reads attributes in either quote style, self closing tags, " +
    "comments, processing instructions, CDATA sections and the five named " +
    "entities plus numeric character references. A namespace declaration is " +
    "kept as an attribute and a prefixed name keeps its prefix, so nothing is " +
    "guessed at.</p>" +
    "<p><b>Key order.</b> The order of the keys in the source is kept all the " +
    "way through. YAML is written with sorting switched off and a very long " +
    "line width so that long strings are not folded. One caveat comes from " +
    "JavaScript itself: an object whose keys look like numbers is reordered " +
    "by the language, so a key called <code>2024</code> comes before " +
    "<code>name</code> no matter what this page does.</p>" +
    "<p><b>Privacy.</b> The conversion runs in this tab and nothing is sent " +
    "anywhere.</p>";

  TK.mount("json-xml", render);
})();
