/* ==========================================================================
   DevstackIO Tools — Slug & Title Generator
   Turn a headline into a URL slug and a set of heading cases.
   ========================================================================== */

(function () {
  "use strict";

  var SMALL_WORDS = [
    "a", "an", "and", "as", "at", "but", "by", "en", "for", "if", "in", "nor",
    "of", "on", "or", "per", "the", "to", "v", "v.", "via", "vs", "vs.", "from",
    "into", "over", "with", "yet", "so", "but", "nor", "off", "out", "up"
  ];

  /* Symbols that have a word of their own. */
  var SYMBOLS = {
    "&": " and ",
    "@": " at ",
    "%": " percent ",
    "+": " plus ",
    "€": " euro ",
    "£": " pound ",
    "$": " dollar ",
    "¥": " yen ",
    "©": " copyright ",
    "®": " registered ",
    "°": " degrees ",
    "±": " plus or minus ",
    "×": " times ",
    "÷": " divided by ",
    "#": " number ",
    "½": " one half ",
    "¼": " one quarter "
  };

  /* Strip the accents without a transliteration table. */
  function stripDiacritics(s) {
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      out += ch;
    }
    var norm = out.normalize ? out.normalize("NFD") : out;
    return norm.replace(/[\u0300-\u036f]/g, "");
  }

  function applySymbols(s) {
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (SYMBOLS[ch]) out += SYMBOLS[ch];
      else out += ch;
    }
    return out;
  }

  /* Split on anything that is not a letter or a digit. The unicode property
     escapes keep the accented letters in one piece; older engines fall back
     to a latin range. */
  var SPLIT_RE = (function () {
    try {
      new RegExp("\\p{L}", "u");
      return /[^\p{L}\p{N}]+/u;
    } catch (e) {
      return /[^A-Za-z0-9À-ɏͰ-῿]+/;
    }
  })();

  function words(text) {
    var t = applySymbols(text);
    return t.split(SPLIT_RE).filter(function (w) {
      return w.length > 0;
    });
  }

  function buildSlug(text, opts) {
    var list = words(text);
    var parts = [];
    for (var i = 0; i < list.length; i++) {
      var w = list[i];
      if (opts.diacritics) w = stripDiacritics(w);
      if (opts.lower) w = w.toLowerCase();
      parts.push(w);
    }

    var sep = opts.separator;
    var slug = parts.join(sep);

    /* keep at least the requested number of words, even if that is too long */
    var limit = opts.maxLength;
    if (limit > 0) {
      var suffix = opts.suffix ? sep + opts.suffix : "";
      var room = limit - suffix.length;
      if (slug.length > room) {
        var kept = [];
        var used = 0;
        for (var j = 0; j < parts.length; j++) {
          var add = parts[j].length + (kept.length ? sep.length : 0);
          if (used + add > room) break;
          kept.push(parts[j]);
          used += add;
        }
        while (kept.length < opts.minWords && kept.length < parts.length) {
          var nxt = parts[kept.length];
          var add2 = nxt.length + (kept.length ? sep.length : 0);
          kept.push(nxt);
          used += add2;
        }
        slug = kept.join(sep);
      }
      if (suffix) slug += suffix;
    } else if (opts.suffix) {
      slug += sep + opts.suffix;
    }
    return slug;
  }

  function sentenceCase(text) {
    var t = String(text).toLowerCase();
    return t.replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g, function (m) {
      return m.toUpperCase();
    });
  }

  function titleCase(text) {
    var list = words(text);
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var w = list[i].toLowerCase();
      var isEdge = i === 0 || i === list.length - 1;
      if (!isEdge && SMALL_WORDS.indexOf(w) >= 0 && w.length <= 4) out.push(w);
      else out.push(w.charAt(0).toUpperCase() + w.slice(1));
    }
    return out.join(" ");
  }

  function camelCase(text, upper) {
    var list = words(text);
    var out = "";
    for (var i = 0; i < list.length; i++) {
      var w = list[i].toLowerCase();
      var piece = i === 0 && !upper ? w : w.charAt(0).toUpperCase() + w.slice(1);
      out += piece;
    }
    return out;
  }

  function kebabCase(text) {
    return words(text)
      .map(function (w) {
        return w.toLowerCase();
      })
      .join("-");
  }

  function snakeCase(text) {
    return words(text)
      .map(function (w) {
        return w.toLowerCase();
      })
      .join("_");
  }

  function constantCase(text) {
    return words(text)
      .map(function (w) {
        return w.toUpperCase();
      })
      .join("_");
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Title</b><span id="sl-words" class="dat">0 words</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="sl-title"><span>headline</span></label>' +
      '<input class="inp" id="sl-title" type="text" value="The Café at Beaulieu: 5 Tasty Crème Brûlée Recipes" ' +
      'spellcheck="false" autocomplete="off">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="sl-sep"><span>separator</span></label>' +
      '<select class="sel" id="sl-sep">' +
      '<option value="-">hyphen  -</option>' +
      '<option value="_">underscore  _</option>' +
      '<option value=".">dot  .</option>' +
      '<option value=" ">space</option>' +
      '<option value="">nothing</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="sl-max"><span>maximum length</span><b id="sl-max-v">60</b></label>' +
      '<input class="rng" id="sl-max" type="range" min="0" max="120" step="1" value="60">' +
      '<p class="hint">Zero means no limit. The limit counts the suffix.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="sl-min"><span>always keep at least</span><b id="sl-min-v">2 words</b></label>' +
      '<input class="rng" id="sl-min" type="range" min="1" max="10" step="1" value="2">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="sl-suffix"><span>suffix</span></label>' +
      '<input class="inp" id="sl-suffix" type="text" value="" spellcheck="false" autocomplete="off" ' +
      'placeholder="html">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="sl-base"><span>base url</span></label>' +
      '<input class="inp" id="sl-base" type="text" value="https://example.com/blog/" spellcheck="false" ' +
      'autocomplete="off">' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk" for="sl-lower"><input type="checkbox" id="sl-lower" checked>' +
      "<span>lowercase</span></label>" +
      '<label class="chk" for="sl-diacritics"><input type="checkbox" id="sl-diacritics" checked>' +
      "<span>remove accents</span></label>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Slug</b><span id="sl-len" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="out out--big" id="sl-slug">—</div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--sm" type="button" id="sl-copy">copy slug</button>' +
      "</div>" +
      '<div class="out-line" style="margin-top:10px"><span>percent encoded</span>' +
      '<b class="mono" id="sl-encoded">—</b>' +
      '<button class="copy" type="button" data-copy="encoded">copy</button></div>' +
      '<div class="out-line"><span>full url</span>' +
      '<b class="mono" id="sl-url">—</b>' +
      '<button class="copy" type="button" data-copy="url">copy</button></div>' +
      '<div class="out-line"><span>32 character path limit</span>' +
      '<b class="mono" id="sl-limit">—</b></div>' +
      '<div class="meter" id="sl-meter" data-tone="ok" style="margin-top:10px"><i></i></div>' +
      "</div>" +
      '<div class="pane-h"><b>Cases</b></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      "<th>case</th><th>value</th><th class=\"num\">chars</th>" +
      "</tr></thead><tbody id=\"sl-cases\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      title: root.querySelector("#sl-title"),
      sep: root.querySelector("#sl-sep"),
      max: root.querySelector("#sl-max"),
      maxV: root.querySelector("#sl-max-v"),
      min: root.querySelector("#sl-min"),
      minV: root.querySelector("#sl-min-v"),
      suffix: root.querySelector("#sl-suffix"),
      base: root.querySelector("#sl-base"),
      lower: root.querySelector("#sl-lower"),
      diacritics: root.querySelector("#sl-diacritics"),
      words: root.querySelector("#sl-words"),
      slug: root.querySelector("#sl-slug"),
      encoded: root.querySelector("#sl-encoded"),
      url: root.querySelector("#sl-url"),
      limit: root.querySelector("#sl-limit"),
      meter: root.querySelector("#sl-meter"),
      len: root.querySelector("#sl-len"),
      cases: root.querySelector("#sl-cases")
    };

    function paint() {
      var text = el.title.value;
      var opts = {
        separator: el.sep.value,
        lower: el.lower.checked,
        diacritics: el.diacritics.checked,
        maxLength: parseInt(el.max.value, 10) || 0,
        minWords: parseInt(el.min.value, 10) || 1,
        suffix: el.suffix.value.trim()
      };
      el.maxV.textContent = opts.maxLength ? opts.maxLength + " chars" : "no limit";
      el.minV.textContent = opts.minWords + (opts.minWords === 1 ? " word" : " words");
      el.words.textContent = words(text).length + " words";

      var slug = buildSlug(text, opts);
      el.slug.textContent = slug || "(empty)";
      el.len.textContent = slug.length + " chars";
      el.encoded.textContent = encodeURIComponent(slug);
      var base = el.base.value.trim();
      var url = base && slug ? base.replace(/\/+$/, "") + "/" + slug : slug;
      el.url.textContent = url;

      var fits = slug.length <= 32;
      el.limit.textContent = fits
        ? "fits, " + (32 - slug.length) + " chars to spare"
        : "too long by " + (slug.length - 32) + " chars";
      el.limit.style.color = fits ? "var(--ok)" : "var(--bad)";
      var pct = Math.min(100, Math.round((slug.length / 32) * 100));
      el.meter.setAttribute("data-tone", fits ? "ok" : "bad");
      el.meter.firstChild.style.width = pct + "%";

      var rows = [
        ["sentence case", sentenceCase(text)],
        ["title case", titleCase(text)],
        ["camel case", camelCase(text, false)],
        ["pascal case", camelCase(text, true)],
        ["kebab case", kebabCase(text)],
        ["snake case", snakeCase(text)],
        ["constant case", constantCase(text)]
      ];
      el.cases.innerHTML = rows
        .map(function (r) {
          return (
            "<tr><td>" + TK.esc(r[0]) + '</td><td class="mono">' + TK.esc(r[1] || "—") +
            '</td><td class="num">' + r[1].length + "</td></tr>"
          );
        })
        .join("");
    }

    var update = TK.debounce(paint, 90);
    el.title.addEventListener("input", update);
    el.sep.addEventListener("change", paint);
    el.max.addEventListener("input", paint);
    el.min.addEventListener("input", paint);
    el.suffix.addEventListener("input", update);
    el.base.addEventListener("input", update);
    el.lower.addEventListener("change", paint);
    el.diacritics.addEventListener("change", paint);

    root.querySelector("#sl-copy").addEventListener("click", function () {
      TK.copyFrom(this, el.slug.textContent);
    });
    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      if (btn.getAttribute("data-copy") === "encoded") TK.copyFrom(btn, el.encoded.textContent);
      else if (btn.getAttribute("data-copy") === "url") TK.copyFrom(btn, el.url.textContent);
    });

    paint();
  }

  render.about =
    "<p><b>How a slug is built.</b> The headline is split into words, the " +
    "accents are folded away, the words are lowercased and joined with the " +
    "separator. The maximum length is applied by dropping whole words from " +
    "the end rather than cutting one in half, and the minimum word count " +
    "overrides the maximum so a short but meaningful slug survives. The suffix " +
    "is added last and counts towards the limit.</p>" +
    "<p><b>Accents and symbols.</b> Diacritics are removed by splitting the " +
    "character into its base letter and its combining mark and dropping the " +
    "mark, which works for every letter Latin has an accent on. A handful of " +
    "symbols have a word of their own: an ampersand becomes and, an at sign " +
    "becomes at, and a percent sign becomes percent. Everything else that is " +
    "not a letter or a digit is treated as a word break.</p>" +
    "<p><b>Heading cases.</b> Title case lowercases the short words in the " +
    "middle of a heading, the way a style guide would, but keeps the first " +
    "and the last word capitalised. Sentence case only lifts the first letter " +
    "of each sentence.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab.</p>";

  TK.mount("slug", render);
})();
