/* ==========================================================================
   Devstackio Tools — Emoji and symbol picker
   Search the Unicode emoji catalogue and the printable symbol blocks by
   name, group or code point. Click a result to copy it.
   ========================================================================== */

(function () {
  "use strict";

  var EMOJI = window.TB_EMOJI || [];
  var SYMBOLS = window.TB_SYMBOLS || [];

  var RECENT_KEY = "emoji-recent";
  var PAGE = 240;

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

  /* The catalogue is normalised into one shape: char, name, group, code points. */
  var ALL = [];
  EMOJI.forEach(function (e) {
    ALL.push({
      char: e[0],
      name: e[1],
      group: e[2],
      cps: e[3],
      kind: "emoji"
    });
  });
  SYMBOLS.forEach(function (s) {
    ALL.push({
      char: s[0],
      name: s[1],
      group: s[2],
      cps: s[3],
      kind: "symbol"
    });
  });

  var EMOJI_GROUPS = [];
  var SYMBOL_BLOCKS = [];
  EMOJI.forEach(function (e) {
    if (EMOJI_GROUPS.indexOf(e[2]) < 0) EMOJI_GROUPS.push(e[2]);
  });
  SYMBOLS.forEach(function (s) {
    if (SYMBOL_BLOCKS.indexOf(s[2]) < 0) SYMBOL_BLOCKS.push(s[2]);
  });
  EMOJI_GROUPS.sort();
  SYMBOL_BLOCKS.sort();

  function hex4(n) {
    var s = n.toString(16).toUpperCase();
    while (s.length < 4) s = "0" + s;
    return s;
  }

  function codePointList(entry) {
    return entry.cps.split(/\s+/).filter(function (x) {
      return x.length;
    });
  }

  function utf8Bytes(entry) {
    var out = [];
    codePointList(entry).forEach(function (h) {
      var cp = parseInt(h, 16);
      if (cp < 0x80) {
        out.push(cp);
      } else if (cp < 0x800) {
        out.push(0xc0 | (cp >> 6));
        out.push(0x80 | (cp & 0x3f));
      } else if (cp < 0x10000) {
        out.push(0xe0 | (cp >> 12));
        out.push(0x80 | ((cp >> 6) & 0x3f));
        out.push(0x80 | (cp & 0x3f));
      } else {
        out.push(0xf0 | (cp >> 18));
        out.push(0x80 | ((cp >> 12) & 0x3f));
        out.push(0x80 | ((cp >> 6) & 0x3f));
        out.push(0x80 | (cp & 0x3f));
      }
    });
    return out;
  }

  function hex2(n) {
    var s = n.toString(16).toUpperCase();
    while (s.length < 2) s = "0" + s;
    return s;
  }

  function numericEntity(entry) {
    var cps = codePointList(entry);
    if (cps.length === 1 && ENTITIES[parseInt(cps[0], 16)]) {
      return ENTITIES[parseInt(cps[0], 16)];
    }
    return cps
      .map(function (h) {
        return "&#" + parseInt(h, 16) + ";";
      })
      .join("");
  }

  function hexEntity(entry) {
    return codePointList(entry)
      .map(function (h) {
        return "&#x" + h + ";";
      })
      .join("");
  }

  function stripU(t) {
    return t.replace(/^u\+/, "");
  }

  /* A token that looks like a code point is one of four to six hex digits
     starting with a digit, or anything written with a U+ prefix. Words like
     "face" stay words. */
  function isCodePointToken(t) {
    var s = stripU(t);
    if (/^u\+/i.test(t)) return /^[0-9a-f]{1,6}$/i.test(s);
    return /^[0-9][0-9a-f]{3,5}$/i.test(s);
  }

  function unitList(entry) {
    return codePointList(entry).map(function (h) {
      return h.toUpperCase();
    });
  }

  /* -1 no match, 0 the whole sequence matches, 1 part of it does,
     2 a name or group match */
  function rank(entry, q) {
    if (!q) return 2;
    var tokens = q.split(/\s+/).filter(function (t) {
      return t.length;
    });
    if (!tokens.length) return 2;
    var units = unitList(entry);

    if (tokens.every(isCodePointToken)) {
      var seq = tokens.map(function (t) {
        return stripU(t).toUpperCase();
      });
      var exact = seq.length === units.length;
      for (var i = 0; i + seq.length <= units.length; i++) {
        var same = true;
        for (var j = 0; j < seq.length; j++) {
          if (units[i + j] !== seq[j]) {
            same = false;
            break;
          }
        }
        if (same) return exact ? 0 : 1;
      }
      /* no code point matched, so fall through and look at the names */
    }

    var ok = tokens.every(function (t) {
      var s = stripU(t);
      var low = entry.name.toLowerCase();
      if (low.indexOf(s) > -1) return true;
      if (entry.group.toLowerCase().indexOf(s) > -1) return true;
      if (entry.char === t) return true;
      if (units.indexOf(s.toUpperCase()) > -1) return true;
      return false;
    });
    return ok ? 2 : -1;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Search</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="emo-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="emo-q"><span>name, group or code point</span>' +
      '<b id="emo-hits">—</b></label>' +
      '<input class="inp" id="emo-q" type="text" autocomplete="off" ' +
      'spellcheck="false" placeholder="rocket, cat, smiley, 1F680, arrows">' +
      '<p class="hint">Searches ' +
      TK.fmt(EMOJI.length) +
      " emoji and " +
      TK.fmt(SYMBOLS.length) +
      " symbols. A code point can be typed as 1F680 or U+1F680.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>collection</span></div>' +
      '<div class="seg" id="emo-set">' +
      '<button type="button" id="emo-s-all" data-set="all" aria-pressed="true">all</button>' +
      '<button type="button" id="emo-s-emoji" data-set="emoji" aria-pressed="false">emoji</button>' +
      '<button type="button" id="emo-s-symbol" data-set="symbol" aria-pressed="false">symbols</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="emo-group"><span>category</span></label>' +
      '<select class="sel" id="emo-group"></select>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>recently used</span><b id="emo-recent-count">0</b></div>' +
      '<div class="chips" id="emo-recent"></div>' +
      '<p class="hint">Kept in this browser only.</p>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Selected</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="emo-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div id="emo-detail">Nothing selected yet.</div>' +
      "</div>" +
      '<div class="pane-h"><b>Results</b><span id="emo-total">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="emo-grid" style="display:grid;grid-template-columns:' +
      "repeat(auto-fill, minmax(54px, 1fr));gap:6px\"></div>" +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" ' +
      'id="emo-more">show more</button></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      q: root.querySelector("#emo-q"),
      hits: root.querySelector("#emo-hits"),
      set: root.querySelector("#emo-set"),
      group: root.querySelector("#emo-group"),
      recent: root.querySelector("#emo-recent"),
      recentCount: root.querySelector("#emo-recent-count"),
      detail: root.querySelector("#emo-detail"),
      grid: root.querySelector("#emo-grid"),
      total: root.querySelector("#emo-total"),
      more: root.querySelector("#emo-more")
    };

    var set = "all";
    var group = "";
    var limit = PAGE;
    var results = [];
    var selected = null;
    var recent = TK.load(RECENT_KEY, []);
    if (!Array.isArray(recent)) recent = [];

    function fillGroups() {
      var html = '<option value="">All categories</option>';
      if (set === "all" || set === "emoji") {
        html += '<optgroup label="Emoji groups">';
        EMOJI_GROUPS.forEach(function (g) {
          html += '<option value="g:' + TK.esc(g) + '">' + TK.esc(g) + "</option>";
        });
        html += "</optgroup>";
      }
      if (set === "all" || set === "symbol") {
        html += '<optgroup label="Symbol blocks">';
        SYMBOL_BLOCKS.forEach(function (g) {
          html += '<option value="s:' + TK.esc(g) + '">' + TK.esc(g) + "</option>";
        });
        html += "</optgroup>";
      }
      el.group.innerHTML = html;
      group = "";
    }

    function paintRecent() {
      el.recentCount.textContent = String(recent.length);
      if (!recent.length) {
        el.recent.innerHTML =
          '<span class="chip chip--dead">nothing yet</span>';
        return;
      }
      el.recent.innerHTML = recent
        .map(function (r) {
          return (
            '<button type="button" class="chip" data-copy="' +
            TK.esc(r.c) +
            '" title="' +
            TK.esc(r.n) +
            '">' +
            TK.esc(r.c) +
            "</button>"
          );
        })
        .join("");
    }

    function paintDetail(entry) {
      selected = entry;
      if (!entry) {
        el.detail.innerHTML =
          '<p class="hint">Click any character in the grid to see its code ' +
          "points and copy it.</p>";
        return;
      }
      var cps = codePointList(entry);
      var bytes = utf8Bytes(entry);
      var lines = [
        { label: "Name", value: entry.name },
        { label: "Category", value: entry.group },
        {
          label: "Code points",
          value: cps
            .map(function (h) {
              return "U+" + h;
            })
            .join(" ")
        },
        {
          label: "UTF-8 bytes",
          value:
            bytes
              .map(function (b) {
                return hex2(b);
              })
              .join(" ") + "  (" + bytes.length + " bytes)"
        },
        { label: "HTML entity", value: numericEntity(entry) },
        { label: "HTML entity (hex)", value: hexEntity(entry) },
        { label: "Decimal code points", value: cps.map(function (h) { return parseInt(h, 16); }).join(" ") }
      ];

      el.detail.innerHTML =
        '<div style="display:grid;grid-template-columns:104px minmax(0,1fr);' +
        'gap:14px;align-items:center">' +
        '<div id="emo-big" style="font-size:56px;line-height:1.05;text-align:center;' +
        'border:1px solid var(--rule);border-radius:var(--radius);' +
        'background:var(--panel);padding:6px 0;overflow:hidden">' +
        TK.esc(entry.char) +
        "</div>" +
        '<div>' +
        lines
          .map(function (l) {
            return (
              '<div class="out-line"><span>' +
              TK.esc(l.label) +
              '</span><b class="mono" style="color:var(--ink)">' +
              TK.esc(l.value) +
              '</b><button class="copy" type="button" data-copy="' +
              TK.esc(l.value) +
              '">copy</button></div>'
            );
          })
          .join("") +
        "</div></div>";
    }

    function paint() {
      var q = el.q.value.trim().toLowerCase();
      var scored = [];
      ALL.forEach(function (e) {
        if (set === "emoji" && e.kind !== "emoji") return;
        if (set === "symbol" && e.kind !== "symbol") return;
        if (group) {
          var kind = group.slice(0, 1);
          var name = group.slice(2);
          if (e.group !== name) return;
          if (kind === "g" && e.kind !== "emoji") return;
          if (kind === "s" && e.kind !== "symbol") return;
        }
        var r = rank(e, q);
        if (r >= 0) scored.push({ e: e, r: r });
      });
      scored.sort(function (a, b) {
        return a.r - b.r;
      });
      results = scored.map(function (s) {
        return s.e;
      });

      var shown = Math.min(results.length, limit);
      el.grid.innerHTML = results
        .slice(0, shown)
        .map(function (e, i) {
          return (
            '<button type="button" data-i="' +
            i +
            '" title="' +
            TK.esc(e.name) +
            '" style="font-size:23px;line-height:1.2;padding:6px 0;' +
            'border:1px solid var(--rule);border-radius:var(--radius);' +
            'background:var(--panel);color:var(--ink);cursor:pointer;' +
            'overflow:hidden">' +
            TK.esc(e.char) +
            "</button>"
          );
        })
        .join("");

      el.total.textContent =
        shown < results.length
          ? TK.fmt(results.length) + " results (showing " + shown + ")"
          : TK.fmt(results.length) + " results";
      el.hits.textContent = q
        ? TK.fmt(results.length) + " of " + TK.fmt(ALL.length)
        : TK.fmt(ALL.length) + " entries";
      el.more.style.display = shown < results.length ? "" : "none";
    }

    function remember(entry) {
      var row = { c: entry.char, n: entry.name };
      recent = recent.filter(function (r) {
        return r.c !== row.c;
      });
      recent.unshift(row);
      if (recent.length > 12) recent = recent.slice(0, 12);
      TK.save(RECENT_KEY, recent);
      paintRecent();
    }

    el.q.addEventListener(
      "input",
      TK.debounce(function () {
        limit = PAGE;
        paint();
      }, 110)
    );

    el.set.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-set]");
      if (!btn) return;
      set = btn.getAttribute("data-set");
      TK.$$("button", el.set).forEach(function (b) {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("data-set") === set ? "true" : "false"
        );
      });
      fillGroups();
      limit = PAGE;
      paint();
    });

    el.group.addEventListener("change", function () {
      group = el.group.value;
      limit = PAGE;
      paint();
    });

    el.grid.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-i]");
      if (!btn) return;
      var entry = results[parseInt(btn.getAttribute("data-i"), 10)];
      if (!entry) return;
      paintDetail(entry);
      remember(entry);
      TK.copy(entry.char).then(
        function () {
          TK.toast("Copied " + entry.char);
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    el.recent.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      TK.copyFrom(btn, btn.getAttribute("data-copy"));
    });

    root.addEventListener("click", function (e) {
      var copy = e.target.closest("[data-copy]");
      if (copy && !el.grid.contains(copy) && !el.recent.contains(copy)) {
        TK.copyFrom(copy, copy.getAttribute("data-copy"));
      }
    });

    root.querySelector("#emo-copy").addEventListener("click", function () {
      if (!selected) return TK.toast("Nothing selected yet");
      TK.copy(selected.char).then(
        function () {
          TK.toast("Copied " + selected.char);
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    root.querySelector("#emo-more").addEventListener("click", function () {
      limit += PAGE;
      paint();
    });

    root.querySelector("#emo-clear").addEventListener("click", function () {
      el.q.value = "";
      group = "";
      set = "all";
      TK.$$("button", el.set).forEach(function (b) {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("data-set") === set ? "true" : "false"
        );
      });
      fillGroups();
      limit = PAGE;
      paint();
      el.q.focus();
    });

    fillGroups();
    paintRecent();
    paintDetail(null);
    paint();
  }

  render.about =
    "<p><b>Two catalogues, one search.</b> The emoji list is the Unicode " +
    "emoji data, with the group each pictograph belongs to and the full code " +
    "point sequence, so a pictograph made of several code points (a face with " +
    "a zero width joiner, for example) comes back whole. The symbol list is " +
    "the printable characters from the symbol blocks: arrows, mathematics, " +
    "currency, dingbats, box drawing and the Latin-1 range.</p>" +
    "<p><b>Finding a character.</b> The search matches the name, the group, " +
    "the code point in hex and the character itself. A code point can be typed " +
    "as <code>1F680</code> or <code>U+1F680</code>. Names in the symbol " +
    "catalogue are stored in lower case, so <code>arrow</code> finds the " +
    "arrows and <code>ARROW</code> finds them too.</p>" +
    "<p><b>Privacy.</b> The catalogues ship with the page and the search runs " +
    "in the browser. The recently used list is stored in this browser's local " +
    "storage and nowhere else. Nothing is uploaded.</p>";

  TK.mount("emoji", render);
})();
