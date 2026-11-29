/* ==========================================================================
   Devstackio Tools — URL Encode & Decode
   Percent encoding with a choice of safe character sets, a decoder that
   says what it could not read, and a query string reader that turns
   parameters into a table and back again.
   ========================================================================== */

(function () {
  "use strict";

  var ALPHA =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

  var PROFILES = [
    {
      id: "unreserved",
      label: "unreserved only — the strict RFC 3986 form",
      safe: ALPHA + "-._~",
      note:
        "Only the unreserved set survives: letters, digits, hyphen, full " +
        "stop, underscore and tilde. Everything else, including the " +
        "reserved characters, is written as percent escapes."
    },
    {
      id: "component",
      label: "component — what encodeURIComponent keeps",
      safe: ALPHA + "-_.!~*'()",
      note:
        "The safe set of encodeURIComponent. Good for one value inside a " +
        "query string or a path segment."
    },
    {
      id: "path",
      label: "path — what encodeURI keeps",
      safe: ALPHA + ";/?:@&=+$-_.!~*'()#",
      note:
        "The safe set of encodeURI. The path characters such as / ? : @ & " +
        "= + $ , ; and # are left as they are."
    }
  ];

  var SAMPLE = "https://example.com/a path?q=hello world&tag=a b#frag";

  var QUERY_SAMPLE = "?name=Ada%20Lovelace&role=engineer&tag=math&tag=code&empty=";

  /* ------------------------------------------------------------- helpers */

  function percentEncode(str, safe) {
    var out = "";
    var i = 0;
    while (i < str.length) {
      var cp = str.codePointAt(i);
      var ch = String.fromCodePoint(cp);
      i += ch.length;
      if (cp < 128 && safe.indexOf(ch) >= 0) {
        out += ch;
        continue;
      }
      var bytes = TK.utf8(ch);
      for (var j = 0; j < bytes.length; j++) {
        var b = bytes[j];
        out += "%" + (b < 16 ? "0" : "") + b.toString(16).toUpperCase();
      }
    }
    return out;
  }

  function percentDecode(str, plusIsSpace) {
    var out = "";
    var bytes = [];
    var warnings = [];
    var strict = new TextDecoder("utf-8", { fatal: true });
    var loose = new TextDecoder("utf-8");

    function flush() {
      if (!bytes.length) return;
      var arr = new Uint8Array(bytes);
      try {
        out += strict.decode(arr);
      } catch (e) {
        out += loose.decode(arr);
        warnings.push("a byte sequence was not valid UTF-8");
      }
      bytes = [];
    }

    var i = 0;
    while (i < str.length) {
      var ch = str.charAt(i);
      if (ch === "%") {
        var hex = str.substr(i + 1, 2);
        if (/^[0-9a-fA-F]{2}$/.test(hex)) {
          bytes.push(parseInt(hex, 16));
          i += 3;
          continue;
        }
        flush();
        warnings.push("a percent sign at position " + i + " is not an escape");
        out += ch;
        i++;
        continue;
      }
      flush();
      if (ch === "+" && plusIsSpace) {
        out += " ";
        i++;
        continue;
      }
      out += ch;
      i++;
    }
    flush();
    return { text: out, warnings: warnings };
  }

  function encodeURIComponentSafe(str) {
    try {
      return encodeURIComponent(str);
    } catch (e) {
      return percentEncode(str, ALPHA + "-_.!~*'()");
    }
  }

  function encodeURISafe(str) {
    try {
      return encodeURI(str);
    } catch (e) {
      return percentEncode(str, ALPHA + ";/?:@&=+$-_.!~*'()#");
    }
  }

  function differingChars(str) {
    var set = {};
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      var a;
      var b;
      try {
        a = encodeURIComponent(ch);
        b = encodeURI(ch);
      } catch (e) {
        continue;
      }
      if (a !== b) set[ch] = true;
    }
    var out = [];
    for (var k in set) {
      if (Object.prototype.hasOwnProperty.call(set, k)) out.push(k);
    }
    return out;
  }

  function parseQuery(text) {
    var q = String(text);
    var qm = q.indexOf("?");
    if (qm >= 0) q = q.slice(qm + 1);
    var hash = q.indexOf("#");
    if (hash >= 0) q = q.slice(0, hash);
    var pairs = [];
    if (!q.trim()) return pairs;
    var chunks = q.split(/[&;]/);
    for (var i = 0; i < chunks.length; i++) {
      if (chunks[i] === "") continue;
      var eq = chunks[i].indexOf("=");
      var rawKey = eq >= 0 ? chunks[i].slice(0, eq) : chunks[i];
      var rawVal = eq >= 0 ? chunks[i].slice(eq + 1) : "";
      pairs.push({
        rawKey: rawKey,
        rawValue: rawVal,
        key: percentDecode(rawKey, true).text,
        value: percentDecode(rawVal, true).text,
        include: true
      });
    }
    return pairs;
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      "<style>" +
      ".out-line b{min-width:0;overflow-wrap:anywhere;text-align:right}" +
      ".ue-warn{font-family:var(--ff-mono);font-size:var(--step--2);" +
      "color:var(--bad);margin-top:8px;line-height:1.5}" +
      "</style>" +
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Percent encoding</b><span id="ue-size" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="seg" id="ue-mode" style="margin-bottom:14px;flex-wrap:wrap">' +
      '<button type="button" id="ue-mode-encode" data-mode="encode" aria-pressed="true">encode</button>' +
      '<button type="button" id="ue-mode-decode" data-mode="decode" aria-pressed="false">decode</button>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ue-in"><span>text</span>' +
      '<b id="ue-count">0 characters</b></label>' +
      '<textarea class="tinp" id="ue-in" rows="5" spellcheck="false"></textarea>' +
      "</div>" +
      '<div class="field" id="ue-profile-wrap">' +
      '<label class="lbl" for="ue-profile"><span>safe characters</span></label>' +
      '<select class="sel" id="ue-profile"></select>' +
      '<p class="hint" id="ue-profile-note">—</p>' +
      "</div>" +
      '<div class="field" id="ue-plus-wrap">' +
      '<label class="chk"><input type="checkbox" id="ue-plus"> ' +
      "treat + as a space</label>" +
      "<p class=\"hint\">On in a query string, where a plus stands for a " +
      "space. Off for a path or a fragment.</p>" +
      "</div>" +
      '<div class="out-line"><span>result</span>' +
      '<b class="mono" id="ue-out">—</b>' +
      '<button class="copy" type="button" data-copy-from="ue-out">copy</button></div>' +
      '<div class="ue-warn" id="ue-warn"></div>' +
      "</div>" +
      '<div class="pane-h"><b>encodeURIComponent and encodeURI</b></div>' +
      '<div class="pane-b">' +
      '<div class="out-line"><span>encodeURIComponent</span>' +
      '<b class="mono" id="ue-euc">—</b>' +
      '<button class="copy" type="button" data-copy-from="ue-euc">copy</button></div>' +
      '<div class="out-line"><span>encodeURI</span>' +
      '<b class="mono" id="ue-eu">—</b>' +
      '<button class="copy" type="button" data-copy-from="ue-eu">copy</button></div>' +
      '<p class="hint" id="ue-diff">—</p>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Query string</b><span id="ue-qcount" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ue-query"><span>query string or whole URL</span></label>' +
      '<textarea class="tinp" id="ue-query" rows="4" spellcheck="false"></textarea>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--sm" type="button" id="ue-sort">sort A to Z</button>' +
      '<button class="btn btn--sm" type="button" id="ue-reverse">reverse</button>' +
      '<button class="btn btn--sm" type="button" id="ue-allsample">sample</button>' +
      "</div>" +
      '<label class="chk"><input type="checkbox" id="ue-drop-empty"> ' +
      "drop keys whose value is empty</label>" +
      '<div class="tbl-wrap" style="margin-top:10px"><table class="tbl">' +
      "<thead><tr><th>keep</th><th>key</th><th>value</th><th>raw</th></tr></thead>" +
      '<tbody id="ue-rows"></tbody></table></div>' +
      '<div class="out-line" style="margin-top:12px"><span>rebuilt query</span>' +
      '<b class="mono" id="ue-qout">—</b>' +
      '<button class="copy" type="button" data-copy-from="ue-qout">copy</button></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      mode: root.querySelector("#ue-mode"),
      input: root.querySelector("#ue-in"),
      profile: root.querySelector("#ue-profile"),
      profileWrap: root.querySelector("#ue-profile-wrap"),
      profileNote: root.querySelector("#ue-profile-note"),
      plus: root.querySelector("#ue-plus"),
      plusWrap: root.querySelector("#ue-plus-wrap"),
      count: root.querySelector("#ue-count"),
      size: root.querySelector("#ue-size"),
      out: root.querySelector("#ue-out"),
      warn: root.querySelector("#ue-warn"),
      euc: root.querySelector("#ue-euc"),
      eu: root.querySelector("#ue-eu"),
      diff: root.querySelector("#ue-diff"),
      query: root.querySelector("#ue-query"),
      rows: root.querySelector("#ue-rows"),
      qout: root.querySelector("#ue-qout"),
      qcount: root.querySelector("#ue-qcount"),
      dropEmpty: root.querySelector("#ue-drop-empty")
    };

    el.profile.innerHTML = PROFILES.map(function (p) {
      return (
        '<option value="' +
        p.id +
        '">' +
        TK.esc(p.label) +
        "</option>"
      );
    }).join("");

    var mode = "encode";
    var pairs = [];
    el.input.value = SAMPLE;
    el.query.value = QUERY_SAMPLE;

    function profile() {
      var id = el.profile.value;
      for (var i = 0; i < PROFILES.length; i++) {
        if (PROFILES[i].id === id) return PROFILES[i];
      }
      return PROFILES[0];
    }

    function paintCodec() {
      var text = el.input.value;
      el.count.textContent = TK.fmt(text.length, 0) + " characters";
      el.size.textContent = TK.fmt(TK.utf8(text).length, 0) + " B";
      el.profileNote.textContent = profile().note;

      if (mode === "encode") {
        var out = percentEncode(text, profile().safe);
        el.out.textContent = out;
        el.warn.textContent = "";
      } else {
        var res = percentDecode(text, el.plus.checked);
        el.out.textContent = res.text;
        el.warn.textContent = res.warnings.length
          ? res.warnings.join(". ") + "."
          : "";
      }

      el.euc.textContent = encodeURIComponentSafe(text);
      el.eu.textContent = encodeURISafe(text);
      var diff = differingChars(text);
      el.diff.textContent = diff.length
        ? "encodeURI leaves these characters alone, encodeURIComponent does " +
          "not: " +
          diff.join(" ")
        : "For this text the two functions agree.";
    }

    function rebuildQuery() {
      var parts = [];
      for (var i = 0; i < pairs.length; i++) {
        if (!pairs[i].include) continue;
        if (el.dropEmpty.checked && pairs[i].value === "") continue;
        parts.push(
          encodeURIComponentSafe(pairs[i].key) +
            "=" +
            encodeURIComponentSafe(pairs[i].value)
        );
      }
      return parts.join("&");
    }

    function paintQuery() {
      pairs = parseQuery(el.query.value);
      renderQuery();
    }

    function renderQuery() {
      var keys = {};
      var unique = 0;
      for (var i = 0; i < pairs.length; i++) {
        if (!Object.prototype.hasOwnProperty.call(keys, pairs[i].key)) {
          keys[pairs[i].key] = true;
          unique++;
        }
      }
      el.qcount.textContent =
        pairs.length +
        (pairs.length === 1 ? " pair" : " pairs") +
        ", " +
        unique +
        " key" +
        (unique === 1 ? "" : "s");

      el.rows.innerHTML = pairs.length
        ? pairs
            .map(function (p, i) {
              return (
                "<tr>" +
                '<td><input type="checkbox" id="ue-inc-' +
                i +
                '" data-inc="' +
                i +
                '" aria-label="include ' +
                TK.esc(p.key) +
                '"' +
                (p.include ? " checked" : "") +
                '></td>' +
                "<td>" +
                TK.esc(p.key) +
                "</td>" +
                "<td>" +
                TK.esc(p.value) +
                "</td>" +
                '<td class="faint">' +
                TK.esc(p.rawValue) +
                "</td>" +
                "</tr>"
              );
            })
            .join("")
        : '<tr><td colspan="4" class="faint">No parameters found.</td></tr>';

      el.qout.textContent = rebuildQuery() || "(empty)";
    }

    el.input.addEventListener("input", TK.debounce(paintCodec, 90));
    el.profile.addEventListener("change", paintCodec);
    el.plus.addEventListener("change", paintCodec);
    el.query.addEventListener("input", TK.debounce(paintQuery, 90));
    el.dropEmpty.addEventListener("change", paintQuery);

    el.mode.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      mode = btn.getAttribute("data-mode");
      var btns = TK.$$("[data-mode]", el.mode);
      btns.forEach(function (b) {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("data-mode") === mode ? "true" : "false"
        );
      });
      el.profileWrap.style.display = mode === "encode" ? "block" : "none";
      paintCodec();
    });

    el.rows.addEventListener("change", function (e) {
      var box = e.target.closest("[data-inc]");
      if (!box) return;
      var index = parseInt(box.getAttribute("data-inc"), 10);
      if (pairs[index]) pairs[index].include = box.checked;
      el.qout.textContent = rebuildQuery() || "(empty)";
    });

    root.querySelector("#ue-sort").addEventListener("click", function () {
      pairs.sort(function (a, b) {
        return a.key.localeCompare(b.key) || a.rawValue.localeCompare(b.rawValue);
      });
      renderQuery();
    });

    root.querySelector("#ue-reverse").addEventListener("click", function () {
      pairs.reverse();
      renderQuery();
    });

    root.querySelector("#ue-allsample").addEventListener("click", function () {
      el.query.value = QUERY_SAMPLE;
      paintQuery();
    });

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy-from]");
      if (!btn) return;
      var src = root.querySelector("#" + btn.getAttribute("data-copy-from"));
      if (!src) return;
      TK.copyFrom(btn, src.textContent);
    });

    paintCodec();
    paintQuery();
  }

  render.about =
    "<p><b>What gets encoded.</b> Three safe sets are offered. " +
    "<b>Unreserved only</b> is the strict form of RFC 3986, where the only " +
    "characters left alone are letters, digits, hyphen, full stop, " +
    "underscore and tilde. <b>Component</b> is the set encodeURIComponent " +
    "keeps, which is what you want for a single value inside a query " +
    "string. <b>Path</b> is the set encodeURI keeps, so the path characters " +
    "such as / ? : @ &amp; = + $ , ; and # stay as they are. Everything " +
    "outside the chosen set is written as its UTF-8 bytes in percent " +
    "escapes, with capital hex digits.</p>" +
    "<p><b>Reading the decoder.</b> Escapes are read as bytes and the bytes " +
    "are decoded as UTF-8, so <code>%C3%A9</code> comes back as a single " +
    "é rather than two characters. A percent sign that is not followed by " +
    "two hex digits is left alone and reported underneath the result, and " +
    "a byte sequence that is not valid UTF-8 is replaced rather than " +
    "thrown away.</p>" +
    "<p><b>The query panel.</b> Pasting a whole URL works as well as " +
    "pasting the query on its own: everything before the first question " +
    "mark is ignored and the fragment is dropped. The table shows the " +
    "decoded key and value beside the raw text they came from. Tick a row " +
    "to leave it out, use the buttons to sort or reverse the order, and " +
    "the rebuilt string at the bottom is written back with the component " +
    "rules, which is the correct encoding for a parameter name or value.</p>" +
    "<p><b>Privacy.</b> Everything runs in this tab. Nothing is sent " +
    "anywhere.</p>";

  TK.mount("url-encode", render);
})();
