/* ==========================================================================
   DevstackIO Tools — Invisible character detector
   Find the zero width, bidi and format characters that hide inside pasted
   text, show where they are, and strip them out.
   ========================================================================== */

(function () {
  "use strict";

  var RULES = [
    {
      lo: 0x00ad, hi: 0x00ad, tag: "SHY", name: "Soft hyphen",
      tone: "warn",
      why: "Only shows when a word breaks across a line. Hidden inside a word it makes two spellings of it compare unequal, which breaks passwords and search."
    },
    {
      lo: 0x034f, hi: 0x034f, tag: "CGJ", name: "Combining grapheme joiner",
      tone: "warn",
      why: "Invisible. It tells the renderer to keep the marks around it together, so it can change how a word breaks."
    },
    {
      lo: 0x061c, hi: 0x061c, tag: "ALM", name: "Arabic letter mark",
      tone: "warn",
      why: "Invisible. It forces the Arabic text after it to be laid out right to left."
    },
    {
      lo: 0x115f, hi: 0x1160, tag: "FILL", name: "Hangul choseong filler",
      tone: "warn",
      why: "A blank filler used while Hangul syllables are composed. It renders as nothing but counts as a character."
    },
    {
      lo: 0x180b, hi: 0x180d, tag: "FVS", name: "Mongolian free variation selector",
      tone: "warn",
      why: "Invisible. It picks a different shape for the Mongolian letter before it."
    },
    {
      lo: 0x180e, hi: 0x180e, tag: "MVS", name: "Mongolian vowel separator",
      tone: "warn",
      why: "Used to be a zero width space. Unicode turned it into a format character, but older systems still break words on it."
    },
    {
      lo: 0x200b, hi: 0x200b, tag: "ZWSP", name: "Zero width space",
      tone: "bad",
      why: "Nothing renders, but search engines and password checkers treat it as a word break. Two words that look identical are not the same string."
    },
    {
      lo: 0x200c, hi: 0x200c, tag: "ZWNJ", name: "Zero width non-joiner",
      tone: "bad",
      why: "Stops the next character from joining to the one before it. Hidden inside a word it makes it a different word."
    },
    {
      lo: 0x200d, hi: 0x200d, tag: "ZWJ", name: "Zero width joiner",
      tone: "warn",
      why: "Joins the next character to the one before it. This is how emoji sequences are built, so it is often harmless, but it can turn a letter into a pictograph."
    },
    {
      lo: 0x200e, hi: 0x200e, tag: "LRM", name: "Left-to-right mark",
      tone: "warn",
      why: "Invisible. It forces the text after it to run left to right, whatever the surrounding script."
    },
    {
      lo: 0x200f, hi: 0x200f, tag: "RLM", name: "Right-to-left mark",
      tone: "warn",
      why: "Invisible. It forces the text after it to run right to left, whatever the surrounding script."
    },
    {
      lo: 0x202a, hi: 0x202e, tag: "BIDI", name: "Bidirectional embedding or override",
      tone: "bad",
      why: "Invisible. It changes the order the characters after it are read in. A right-to-left override makes a file name read backwards."
    },
    {
      lo: 0x2060, hi: 0x2064, tag: "WJ", name: "Word joiner and invisible operators",
      tone: "warn",
      why: "Invisible. The word joiner stops a line break at that point; the invisible times, plus, separator and function application stand in for symbols that are not drawn."
    },
    {
      lo: 0x2066, hi: 0x2069, tag: "ISOL", name: "Bidirectional isolate",
      tone: "warn",
      why: "Invisible. It isolates a run of text so the direction of the text around it cannot reorder it."
    },
    {
      lo: 0x206a, hi: 0x206f, tag: "DEP", name: "Deprecated format character",
      tone: "warn",
      why: "Invisible and deprecated. Old systems still act on it."
    },
    {
      lo: 0x2800, hi: 0x2800, tag: "BLANK", name: "Braille pattern blank",
      tone: "bad",
      why: "Draws an empty braille cell, so it looks like a space but is not one. It survives trimming and comparison."
    },
    {
      lo: 0x3164, hi: 0x3164, tag: "FILL", name: "Hangul filler",
      tone: "warn",
      why: "A blank filler used in Hangul composition. It renders as nothing."
    },
    {
      lo: 0xfe00, hi: 0xfe0f, tag: "VS", name: "Variation selector",
      tone: "warn",
      why: "Invisible. It asks for a different glyph for the character before it, so the same text can look different on different machines."
    },
    {
      lo: 0xfeff, hi: 0xfeff, tag: "BOM", name: "Byte order mark",
      tone: "bad",
      why: "Marks the start of a UTF-8 file. Left in the middle of a string it behaves as a zero width no-break space."
    },
    {
      lo: 0xffa0, hi: 0xffa0, tag: "FILL", name: "Halfwidth Hangul filler",
      tone: "warn",
      why: "A blank filler used in Hangul composition. It renders as nothing."
    },
    {
      lo: 0xe0000, hi: 0xe007f, tag: "TAG", name: "Tag character",
      tone: "warn",
      why: "Invisible. Tag sequences carry the country codes behind flag emoji, and they are easy to leave behind when a symbol is copied."
    },
    {
      lo: 0xe0100, hi: 0xe01ef, tag: "VS", name: "Variation selector supplement",
      tone: "warn",
      why: "Invisible. It asks for a different glyph for the character before it."
    }
  ];

  function hex4(n) {
    var s = n.toString(16).toUpperCase();
    while (s.length < 4) s = "0" + s;
    return s;
  }

  function ruleFor(cp) {
    for (var i = 0; i < RULES.length; i++) {
      if (cp >= RULES[i].lo && cp <= RULES[i].hi) return RULES[i];
    }
    return null;
  }

  function codePoints(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff) {
        var d = str.charCodeAt(i + 1);
        if (d >= 0xdc00 && d <= 0xdfff) {
          out.push({ cp: (c - 0xd800) * 0x400 + (d - 0xdc00) + 0x10000, index: i, len: 2 });
          i++;
          continue;
        }
      }
      out.push({ cp: c, index: i, len: 1 });
    }
    return out;
  }

  function scan(text) {
    var hits = [];
    var pts = codePoints(text);
    for (var i = 0; i < pts.length; i++) {
      var r = ruleFor(pts[i].cp);
      if (!r) continue;
      hits.push({
        cp: pts[i].cp,
        index: pts[i].index,
        char: String.fromCodePoint(pts[i].cp),
        tag: r.tag,
        name: r.name,
        tone: r.tone,
        why: r.why,
        ordinal: i + 1
      });
    }
    return hits;
  }

  function stripAll(text) {
    var out = "";
    var pts = codePoints(text);
    for (var i = 0; i < pts.length; i++) {
      if (ruleFor(pts[i].cp)) continue;
      out += text.substr(pts[i].index, pts[i].len);
    }
    return out;
  }

  function visibleMap(text) {
    var out = "";
    var pts = codePoints(text);
    for (var i = 0; i < pts.length; i++) {
      var r = ruleFor(pts[i].cp);
      if (r) out += "[" + r.tag + "]";
      else out += text.substr(pts[i].index, pts[i].len);
    }
    return out;
  }

  function contextAt(text, index) {
    var start = Math.max(0, index - 12);
    var end = Math.min(text.length, index + 13);
    var before = text.slice(start, index);
    var after = text.slice(index + 1, end);
    var hit = "";
    var cp = text.charCodeAt(index);
    if (cp >= 0xd800 && cp <= 0xdbff) {
      hit = text.substr(index, 2);
      after = text.slice(index + 2, end);
    } else {
      hit = text.substr(index, 1);
    }
    return {
      before: visibleMap(before),
      hit: hit,
      after: visibleMap(after)
    };
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Text</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="inv-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="inv-in"><span>pasted text</span>' +
      '<b id="inv-count">0 characters</b></label>' +
      '<textarea class="tinp" id="inv-in" spellcheck="false" autocomplete="off" ' +
      'placeholder="Paste the text you want to check"></textarea>' +
      '<p class="hint">Nothing is uploaded. The scan runs in this tab.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>verdict</span></div>' +
      '<div id="inv-verdict" class="callout" data-tone="ok">Nothing to scan yet.</div>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary btn--sm" type="button" id="inv-strip">strip them</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="inv-copy-clean">copy cleaned</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Where they are</b><span id="inv-map-len">0 characters</span></div>' +
      '<div class="pane-b">' +
      '<div class="out" id="inv-map">Nothing to map yet.</div>' +
      "</div>" +
      '<div class="pane-h"><b>Cleaned text</b>' +
      '<span id="inv-removed">0 removed</span></div>' +
      '<div class="pane-b">' +
      '<div class="out" id="inv-clean"></div>' +
      "</div>" +
      '<div class="pane-h"><b>Findings</b><span id="inv-total">—</span></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>char</th><th>code point</th><th>name</th><th class=\"num\">at</th>" +
      "<th>context</th><th>why it matters</th>" +
      "</tr></thead><tbody id=\"inv-table\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#inv-in"),
      count: root.querySelector("#inv-count"),
      verdict: root.querySelector("#inv-verdict"),
      map: root.querySelector("#inv-map"),
      mapLen: root.querySelector("#inv-map-len"),
      clean: root.querySelector("#inv-clean"),
      removed: root.querySelector("#inv-removed"),
      table: root.querySelector("#inv-table"),
      total: root.querySelector("#inv-total")
    };

    var hits = [];
    var cleaned = "";

    function paint() {
      var text = el.input.value;
      hits = scan(text);
      cleaned = stripAll(text);

      el.count.textContent =
        text.length + (text.length === 1 ? " character" : " characters");
      el.mapLen.textContent =
        text.length + (text.length === 1 ? " character" : " characters");
      el.map.textContent = text ? visibleMap(text) : "Nothing to map yet.";
      el.clean.textContent = cleaned || "Nothing to clean yet.";
      el.removed.textContent = hits.length + " removed";

      if (!text) {
        el.verdict.setAttribute("data-tone", "ok");
        el.verdict.textContent = "Nothing to scan yet.";
      } else if (!hits.length) {
        el.verdict.setAttribute("data-tone", "ok");
        el.verdict.textContent =
          "Safe to share. No invisible or format characters found in this text.";
      } else {
        var bad = hits.filter(function (h) {
          return h.tone === "bad";
        }).length;
        el.verdict.setAttribute("data-tone", bad ? "bad" : "warn");
        el.verdict.textContent =
          "Not safe to share. " +
          hits.length +
          " invisible character" +
          (hits.length === 1 ? "" : "s") +
          " found, " +
          bad +
          " of them able to change what the text means.";
      }

      el.table.innerHTML = hits.length
        ? hits
            .map(function (h) {
              var ctx = contextAt(el.input.value, h.index);
              return (
                '<tr><td><span class="chip" style="border-color:' +
                (h.tone === "bad" ? "var(--bad)" : "var(--signal-line)") +
                '">[' +
                TK.esc(h.tag) +
                "]</span></td>" +
                "<td>U+" +
                hex4(h.cp) +
                "</td>" +
                "<td>" +
                TK.esc(h.name) +
                "</td>" +
                '<td class="num">' +
                h.index +
                "</td>" +
                "<td>" +
                TK.esc(ctx.before + "⟨" + h.tag + "⟩" + ctx.after) +
                "</td>" +
                "<td>" +
                TK.esc(h.why) +
                "</td></tr>"
              );
            })
            .join("")
        : '<tr><td colspan="6" class="dim">Nothing to report.</td></tr>';

      el.total.textContent = hits.length
        ? hits.length + (hits.length === 1 ? " finding" : " findings")
        : "clean";
    }

    el.input.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 90)
    );

    root.querySelector("#inv-clear").addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    root.querySelector("#inv-strip").addEventListener("click", function () {
      if (!el.input.value) return TK.toast("Nothing to strip");
      var removed = hits.length;
      el.input.value = cleaned;
      paint();
      TK.toast(removed + " invisible character" + (removed === 1 ? "" : "s") + " removed");
    });

    root.querySelector("#inv-copy-clean").addEventListener("click", function () {
      TK.copyFrom(this, cleaned);
    });

    paint();
  }

  render.about =
    "<p><b>Why they matter.</b> A zero width space renders as nothing but is a " +
    "character, so <code>paypal</code> and <code>pay&#8203;pal</code> are " +
    "different strings that look the same. A right-to-left override reverses " +
    "the characters after it, so a file name can be read the other way round. " +
    "A byte order mark left in the middle of a paste is a zero width " +
    "no-break space. None of these show up when you look at the text.</p>" +
    "<p><b>What is checked.</b> Zero width space, non-joiner and joiner, the " +
    "left-to-right and right-to-left marks, the whole bidirectional embedding " +
    "and isolate range, the word joiner and the invisible operators, the soft " +
    "hyphen, the byte order mark, the Mongolian vowel separator, the " +
    "variation selectors, the tag characters and the blank Hangul and braille " +
    "fillers.</p>" +
    "<p><b>Privacy.</b> The scan happens in this tab. The text is never sent " +
    "anywhere and nothing is stored.</p>";

  TK.mount("invisible", render);
})();
