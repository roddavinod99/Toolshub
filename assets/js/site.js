/* ==========================================================================
   DevstackIO Tools — shared site behaviour
   Masthead, footer, theme, and the global search index.
   Loaded on every page after registry.js. Plain script, no modules, so the
   site also works from the file system with no server.
   ========================================================================== */

(function () {
  "use strict";

  var ROOT = document.body.getAttribute("data-root") || "";

  /* -------------------------------------------------------------- helpers */

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function href(page) {
    return ROOT + page;
  }

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  window.TB_esc = esc;

  /* ------------------------------------------------------------- masthead */

  var MARK =
    '<svg class="brand-mark" viewBox="0 0 22 22" aria-hidden="true">' +
    '<rect x="1" y="1" width="9" height="9" rx="1.5"/>' +
    '<rect x="12" y="1" width="9" height="9" rx="1.5"/>' +
    '<rect x="1" y="12" width="9" height="9" rx="1.5"/>' +
    '<rect x="12" y="12" width="9" height="9" rx="1.5"/></svg>';

  var ICON_SEARCH =
    '<svg viewBox="0 0 16 16" fill="none" stroke-width="1.6" aria-hidden="true">' +
    '<circle cx="7" cy="7" r="4.6"/><path d="M10.4 10.4 14 14"/></svg>';

  var ICON_SUN =
    '<svg class="icon-sun" viewBox="0 0 16 16" aria-hidden="true">' +
    '<circle cx="8" cy="8" r="3.2"/><path d="M8 .8v2M8 13.2v2M.8 8h2M13.2 8h2' +
    'M2.9 2.9l1.4 1.4M11.7 11.7l1.4 1.4M13.1 2.9l-1.4 1.4M4.3 11.7l-1.4 1.4"/></svg>';

  var ICON_MOON =
    '<svg class="icon-moon" viewBox="0 0 16 16" aria-hidden="true">' +
    '<path d="M13.4 9.6A5.8 5.8 0 0 1 6.4 2.6a5.9 5.9 0 1 0 7 7Z"/></svg>';

  /* a half-filled disc: the usual mark for a contrast control */
  var ICON_CONTRAST =
    '<svg class="icon-contrast" viewBox="0 0 16 16" aria-hidden="true">' +
    '<circle cx="8" cy="8" r="5.4"/>' +
    '<path d="M8 2.6v10.8a5.4 5.4 0 0 0 0-10.8Z" fill="currentColor" stroke="none"/></svg>';

  /* a keyboard: the single-key shortcut toggle */
  var ICON_KEYS =
    '<svg class="icon-keys" viewBox="0 0 16 16" aria-hidden="true">' +
    '<rect x="1.3" y="3.8" width="13.4" height="8.4" rx="1.6"/>' +
    '<path d="M4 6.4h.01M6.6 6.4h.01M9.2 6.4h.01M11.8 6.4h.01M4.2 9.6h7.6"/></svg>';

  function searchMarkup(big) {
    var placeholder = "Search " + TB.totals.tools + " tools";
    return (
      '<form class="search' + (big ? " search--big" : "") + '" id="search" role="search" data-open="false">' +
      '<div class="search-field">' + ICON_SEARCH +
      '<input id="q" type="text" role="combobox" autocomplete="off" spellcheck="false" ' +
      'aria-expanded="false" aria-controls="results" aria-autocomplete="list" ' +
      'aria-label="Search tools" placeholder="' + esc(placeholder) + '">' +
      "<kbd>/</kbd>" +
      '<button type="button" class="search-clear" aria-label="Clear search">esc</button>' +
      "</div>" +
      '<div class="results" id="results" role="listbox" aria-label="Search results"></div>' +
      "</form>"
    );
  }

  function mountSearch(el, big) {
    if (!el || document.getElementById("search")) return;
    el.innerHTML = searchMarkup(big);
    wireSearch();
  }

  function buildMasthead() {
    var host = document.getElementById("masthead");
    if (!host) return;

    host.innerHTML =
      '<div class="wrap masthead-in">' +
      '<a class="brand" href="/">' + MARK +
      '<span>DevstackIO <span class="brand-tools">Tools</span></span></a>' +
      '<nav class="masthead-nav" aria-label="Main navigation">' +
      '<ul class="masthead-nav-list">' +
      '<li><a href="/">Home</a></li>' +
      '<li><a href="' + href("all-tools.html") + '">All tools</a></li>' +
      '<li><a href="' + href("about.html") + '">About</a></li>' +
      '<li><a href="' + href("contact.html") + '">Contact</a></li>' +
      '<li><a href="https://www.devstackio.com" target="_blank" rel="noopener">devstackio.com</a></li>' +
      '</ul>' +
      '</nav>' +
      '<div id="head-search"></div>' +
      '<div class="masthead-actions">' +
      '<button class="theme-btn" id="contrast" type="button" aria-pressed="false" ' +
      'aria-label="Turn on high contrast">' +
      ICON_CONTRAST + "<span>contrast</span></button>" +
      '<button class="theme-btn" id="theme" type="button" aria-label="Switch colour theme">' +
      ICON_SUN + ICON_MOON + "<span>theme</span></button>" +
      '<button class="theme-btn" id="keys" type="button" aria-pressed="' +
      (keysEnabled() ? "true" : "false") + '" aria-label="' +
      keysLabel(keysEnabled()) + '">' +
      ICON_KEYS + "<span>keys</span></button>" +
      "</div>" +
      "</div>";

    wireTheme();
    wireContrast();

    if (document.body.getAttribute("data-search") !== "hero") {
      mountSearch(document.getElementById("head-search"), false);
    }
  }

  /* -------------------------------------------------------------- footer */

  function buildFooter() {
    var host = document.getElementById("footer");
    if (!host) return;

    var html =
      '<div class="wrap footer-in">' +
      '<div class="footer-brand"><h2>DevstackIO Tools</h2>' +
      "<p>Free browser-based calculators, converters and utilities. Most run locally in your browser.</p></div>" +
      '<nav aria-labelledby="footer-benches"><h2 id="footer-benches">Tools</h2><ul class="footer-cols">';

    TB.categories.forEach(function (c) {
      html +=
        '<li><a href="' + href("tools/" + c.id + ".html") + '">' + esc(c.name) + "</a></li>";
    });

    html +=
      "</ul></nav>" +
      '<nav aria-labelledby="footer-resources"><h2 id="footer-resources">Resources</h2><ul>' +
      '<li><a href="' + href("all-tools.html") + '">All tools</a></li>' +
      '<li><a href="' + href("search.html") + '">Search</a></li>' +
      '<li><a href="' + href("about.html") + '">About</a></li>' +
      '<li><a href="' + href("contact.html") + '">Contact</a></li>' +
      '</ul></nav>' +
      '<nav aria-labelledby="footer-legal"><h2 id="footer-legal">Legal</h2><ul>' +
      '<li><a href="' + href("privacy.html") + '">Privacy Policy</a></li>' +
      '<li><a href="' + href("cookies.html") + '">Cookie Notice</a></li>' +
      '<li><a href="' + href("terms.html") + '">Terms of Use</a></li>' +
      '<li><a href="' + href("accessibility.html") + '">Accessibility</a></li>' +
      "</ul></nav>" +
      "</div>";

    html +=
      '<div class="wrap footer-base">' +
      '<span>' + TB.totals.tools + " tools &middot; " + TB.totals.categories + " categories</span>" +
      '<span><button class="btn btn--quiet" id="tb-consent-control" type="button" aria-label="Change cookie choices">Change cookie choices</button></span>' +
      "</div>";

    host.innerHTML = html;
  }

  /* ---------------------------------------------------------------- theme */

  /* Dark is the default, on every device, whatever the operating system
     asks for. The reader can choose light or dark, and the choice is
     remembered and followed on the next visit, and in every other tab.

     The operating system's own preference is deliberately not consulted.
     A site that follows the system can never be dark for everyone, and
     this one is dark unless the reader says otherwise.

     The head of every page carries the markup `data-theme="dark"`, so a
     reader with no stored choice gets the dark theme before the first
     paint, with no flash. The snippet in the head only ever replaces
     that with "light" or "dark", so the attribute is always one of the
     two and a stale or hand-edited value cannot break the page. */

  var THEME_KEY = "tb-theme";
  var THEMES = ["dark", "light"];

  /* the theme in force, dark unless something says otherwise */
  function currentTheme() {
    var t = document.documentElement.getAttribute("data-theme");
    return THEMES.indexOf(t) > -1 ? t : "dark";
  }

  /* the browser chrome's colour: the tab strip on a desktop, the
     address bar on a phone. The meta is in the markup for the dark
     theme, and this keeps it in step with the theme in force, so a
     reader on the light theme gets a pale bar above a pale page. The
     value is read from the canvas token rather than written out here,
     so the palette stays the one place that decides. */
  function paintThemeColor(theme) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    var canvas = "";
    try {
      canvas = getComputedStyle(document.documentElement).getPropertyValue("--panel").trim();
    } catch (err) {}
    if (!canvas) canvas = theme === "light" ? "#f1faee" : "#111111";
    meta.setAttribute("content", canvas);
  }

  /* put a theme on the page, and say what the button will do next */
  function applyTheme(theme, remember) {
    if (THEMES.indexOf(theme) < 0) theme = "dark";
    document.documentElement.setAttribute("data-theme", theme);
    if (remember) {
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch (err) {}
    }
    labelTheme(theme);
    paintThemeColor(theme);
  }

  /* the button has to say what it does, not just what it is */
  function labelTheme(theme) {
    var btn = document.getElementById("theme");
    if (!btn) return;
    var to = theme === "light" ? "dark" : "light";
    btn.setAttribute("aria-label", "Switch to the " + to + " theme");
    btn.setAttribute("title", "Switch to the " + to + " theme");
  }

  function wireTheme() {
    var btn = document.getElementById("theme");
    if (!btn) return;
    labelTheme(currentTheme());
    paintThemeColor(currentTheme());
    btn.addEventListener("click", function () {
      applyTheme(currentTheme() === "light" ? "dark" : "light", true);
    });

    /* a choice made in another tab of this browser follows here too */
    window.addEventListener("storage", function (e) {
      if (e.key !== THEME_KEY) return;
      applyTheme(e.newValue, false);
    });
  }

  /* ----------------------------------------------------------- contrast */

  /* High contrast is a state, not a third theme: the same palette,
     with the ink, rules, brand and status steps re-pointed at AAA. It has
     to be reachable by keyboard and announced, so the button is a real
     toggle with aria-pressed, not an icon with a tooltip.

     With no stored choice the attribute is absent, which leaves the
     stylesheet's prefers-contrast query in charge. Turning the state off
     stores "normal" on purpose: a reader on a high-contrast OS who turns
     it off keeps their choice on the next page. */

  var CONTRAST_KEY = "tb-contrast";
  var CONTRASTS = ["normal", "high"];

  function osContrast() {
    try {
      return !!(window.matchMedia && window.matchMedia("(prefers-contrast: more)").matches);
    } catch (err) {
      return false;
    }
  }

  /* the state in force, which is the OS's while the reader has not chosen */
  function currentContrast() {
    var c = document.documentElement.getAttribute("data-contrast");
    if (CONTRASTS.indexOf(c) > -1) return c;
    return osContrast() ? "high" : "normal";
  }

  function labelContrast(state) {
    var btn = document.getElementById("contrast");
    if (!btn) return;
    var on = state === "high";
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", on ? "Turn off high contrast" : "Turn on high contrast");
    btn.setAttribute("title", on ? "Turn off high contrast" : "Turn on high contrast");
  }

  function applyContrast(state, remember) {
    if (state === "high" || state === "normal") {
      document.documentElement.setAttribute("data-contrast", state);
      if (remember) {
        try {
          localStorage.setItem(CONTRAST_KEY, state);
        } catch (err) {}
      }
    } else {
      /* no choice: drop the attribute and let the OS query decide again.
         This is the path a key removed in another tab takes. */
      document.documentElement.removeAttribute("data-contrast");
    }
    labelContrast(currentContrast());
  }

  function wireContrast() {
    var btn = document.getElementById("contrast");
    if (!btn) return;
    labelContrast(currentContrast());
    btn.addEventListener("click", function () {
      applyContrast(currentContrast() === "high" ? "normal" : "high", true);
    });

    /* follow a choice made in another tab, like the theme does */
    window.addEventListener("storage", function (e) {
      if (e.key !== CONTRAST_KEY) return;
      applyContrast(e.newValue, false);
    });
  }

  /* ------------------------------------------------- keyboard shortcuts */

  var KEYS_KEY = "tb-keys";

  /* WCAG 2.1 SC 2.1.4: a single-character shortcut has to be turn-off-able.
     The reader's choice is what counts, so only an explicit "off" turns the
     shortcuts off; any other stored value (including a corrupt one) leaves
     them on, and a browser that blocks storage must not break the page. */
  function keysEnabled() {
    try {
      return localStorage.getItem(KEYS_KEY) !== "off";
    } catch (err) {
      return true;
    }
  }

  /* the button has to say what it does next, not just what it is */
  function keysLabel(on) {
    return on ? "Turn off keyboard shortcuts" : "Turn on keyboard shortcuts";
  }

  function setKeys(on) {
    try {
      if (on) localStorage.removeItem(KEYS_KEY);
      else localStorage.setItem(KEYS_KEY, "off");
    } catch (err) {}
    if (document.body) {
      document.body.dispatchEvent(
        new CustomEvent("tb:keys", { bubbles: true, detail: { on: !!on } })
      );
    }
  }

  function labelKeys(on) {
    var btn = document.getElementById("keys");
    if (!btn) return;
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", keysLabel(on));
    btn.setAttribute("title", keysLabel(on));
  }

  function wireKeys() {
    var btn = document.getElementById("keys");
    if (!btn) return;
    labelKeys(keysEnabled());
    btn.addEventListener("click", function () {
      setKeys(!keysEnabled());
    });

    /* the event is the one place the state changes, so the button follows
       it whether the reader pressed the button or a script called the
       helper. */
    document.body.addEventListener("tb:keys", function (e) {
      labelKeys(!!(e.detail && e.detail.on));
    });

    /* follow a choice made in another tab, like the theme does */
    window.addEventListener("storage", function (e) {
      if (e.key !== KEYS_KEY) return;
      labelKeys(e.newValue !== "off");
    });
  }

  /* --------------------------------------------------------------- search */

  var HAY = TB.tools.map(function (t) {
    return {
      tool: t,
      cat: TB.catMap[t.cat],
      name: t.name.toLowerCase(),
      desc: t.desc.toLowerCase(),
      keys: (t.keys || []).join(" ").toLowerCase(),
      catName: TB.catMap[t.cat].name.toLowerCase(),
      code: TB.catMap[t.cat].code.toLowerCase()
    };
  });

  /* Search synonyms. The key is a token the reader may type; the value is the
     field word it also matches, so misspellings and variants are covered
     without touching the registry. */
  var SYNONYMS = {
    photo: "image",
    colour: "color",
    base64: "base64",
    formatter: "format"
  };

  function normalise(q) {
    return String(q)
      .toLowerCase()
      .trim()
      .replace(/[^\w\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function tokensOf(q) {
    var n = normalise(q);
    return n ? n.split(/\s+/) : [];
  }

  function expandTokens(tokens) {
    var out = [];
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      out.push(t);
      var syn = SYNONYMS[t];
      if (syn && syn !== t && out.indexOf(syn) === -1) out.push(syn);
    }
    return out;
  }

  /* field words for an entry, split on whitespace so each token is prefix
     matched against whole words rather than one contiguous haystack. */
  function fieldWords(entry) {
    return {
      name: entry.name.split(/\s+/),
      keys: entry.keys.split(/\s+/),
      catName: entry.catName.split(/\s+/),
      desc: entry.desc.split(/\s+/),
      code: entry.code.split(/\s+/)
    };
  }

  var WEIGHTS = { name: 5, keys: 4, catName: 2, desc: 1, code: 2 };

  /* Simple Levenshtein distance. Good enough for a one-edit fuzzy fallback. */
  function levenshtein(a, b) {
    var m = a.length, n = b.length, dp = [], i, j;
    for (i = 0; i <= m; i++) { dp[i] = []; dp[i][0] = i; }
    for (j = 0; j <= n; j++) dp[0][j] = j;
    for (i = 1; i <= m; i++) {
      for (j = 1; j <= n; j++) {
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1)
        );
      }
    }
    return dp[m][n];
  }

  /* Weight summed over the fields where `token` is a prefix of a field word. */
  function tokenWeight(token, words) {
    var m = 0, f;
    for (f in WEIGHTS) {
      var ws = words[f], matched = false;
      for (var i = 0; i < ws.length; i++) {
        if (ws[i].indexOf(token) === 0) { matched = true; break; }
      }
      if (matched) m += WEIGHTS[f];
    }
    return m;
  }

  function tokenMatchesExact(token, words) {
    return tokenWeight(token, words) > 0;
  }

  function tokenMatchesFuzzy(token, words) {
    if (token.length < 5) return 0;
    var m = 0, f;
    for (f in WEIGHTS) {
      var ws = words[f], matched = false;
      for (var i = 0; i < ws.length; i++) {
        if (levenshtein(token, ws[i]) <= 1) { matched = true; break; }
      }
      if (matched) m += WEIGHTS[f];
    }
    return m;
  }

  /* Score an entry for a normalised, expanded token list. Every token must
     match at least one field (by prefix or synonym expansion); a token that
     matches nothing disqualifies the entry. */
  function scoreTokens(entry, words, tokens) {
    var total = 0, i;
    for (i = 0; i < tokens.length; i++) {
      var m = tokenWeight(tokens[i], words);
      if (m === 0) return 0;
      total += m;
    }
    /* Bonus when a token is a prefix of the full name (not just a word). */
    for (i = 0; i < tokens.length; i++) {
      if (entry.name.indexOf(tokens[i]) === 0) { total += 2; break; }
    }
    return total;
  }

  function score(entry, q) {
    var tokens = expandTokens(tokensOf(q));
    if (tokens.length === 0) return 0;
    var words = fieldWords(entry);
    var s = scoreTokens(entry, words, tokens);
    if (s > 0) return s;
    /* Fuzzy fallback only when the exact pass returns nothing. */
    return fuzzyScore(entry, words, tokens);
  }

  function fuzzyScore(entry, words, tokens) {
    var total = 0;
    for (var i = 0; i < tokens.length; i++) {
      var m = tokenMatchesFuzzy(tokens[i], words);
      if (m === 0) return 0;
      total += m;
    }
    return total;
  }

  function mark(text, q) {
    var i = text.toLowerCase().indexOf(q);
    if (i < 0) return esc(text);
    return (
      esc(text.slice(0, i)) +
      "<mark>" + esc(text.slice(i, i + q.length)) + "</mark>" +
      esc(text.slice(i + q.length))
    );
  }

  function statusTag(t) {
    if (t.status === "live") return '<span class="tag tag--live">live</span>';
    if (t.status === "wip") return '<span class="tag tag--wip">in build</span>';
    return '<span class="tag">queued</span>';
  }

  /* One index and one ranking. The masthead dropdown and search.html both ask
     this, so the two surfaces cannot disagree about what matches or in what
     order. search.html used to carry its own copy of all of the above. */
  function find(q, limit) {
    return HAY.map(function (e) {
      return { e: e, s: score(e, q) };
    })
      .filter(function (r) {
        return r.s > 0;
      })
      .sort(function (a, b) {
        return b.s - a.s || a.e.name.localeCompare(b.e.name);
      })
      .slice(0, limit);
  }

  window.TB_SEARCH = {
    find: find,
    mark: mark,
    statusTag: statusTag,
    esc: esc
  };

  function wireSearch() {
    var form = document.getElementById("search");
    var input = document.getElementById("q");
    var out = document.getElementById("results");
    if (!form || !input || !out) return;

    var active = -1;
    var rows = [];

    function open(state) {
      form.setAttribute("data-open", state ? "true" : "false");
      out.setAttribute("data-open", state ? "true" : "false");
      input.setAttribute("aria-expanded", state ? "true" : "false");
      if (!state) {
        input.removeAttribute("aria-activedescendant");
        active = -1;
      }
    }

    function setActive(i) {
      rows.forEach(function (r, idx) {
        r.setAttribute("data-active", idx === i ? "true" : "false");
        r.setAttribute("aria-selected", idx === i ? "true" : "false");
      });
      active = i;
      input.setAttribute("aria-activedescendant", i >= 0 && rows[i] ? rows[i].id : "");
      if (rows[i]) rows[i].scrollIntoView({ block: "nearest" });
    }

    function go(cat, id) {
      var t = id ? TB.byId[id] : null;
      if (t && t.status === "live") {
        location.href = href("tools/" + cat + "/" + id + ".html");
        return;
      }
      location.href = href("tools/" + cat + ".html") + (id ? "#" + id : "");
    }

    function render(q) {
      var hits = find(q, 12);

      rows = [];

      if (!hits.length) {
        out.innerHTML =
          '<div class="results-empty">No tool matches <b>' + esc(q) +
          "</b>. Try a shorter word, or a category like security or color.</div>";
        open(true);
        positionResults();
        return;
      }

      var lastCat = null;
      var html = "";
      hits.forEach(function (r, idx) {
        if (r.e.catName !== lastCat) {
          html += '<div class="results-group" role="group" aria-label="' +
            esc(r.e.cat.name) + ' tools">' +
            esc(r.e.cat.code) + " " + esc(r.e.cat.name) + "</div>";
          lastCat = r.e.catName;
        }
        html +=
          '<div id="result-' + idx + '" class="result" role="option" ' +
          'aria-selected="false" data-cat="' +
          r.e.tool.cat + '" data-id="' + r.e.tool.id + '">' +
          '<span class="result-main">' +
          '<span class="result-name">' + mark(r.e.tool.name, q) + "</span>" +
          '<span class="result-desc">' + mark(r.e.tool.desc, q) + "</span>" +
          "</span>" +
          '<span class="result-meta">' + statusTag(r.e.tool) + "</span></div>";
      });

      out.innerHTML = html;
      rows = Array.prototype.slice.call(out.querySelectorAll(".result"));
      rows.forEach(function (row) {
        row.addEventListener("click", function () {
          go(row.getAttribute("data-cat"), row.getAttribute("data-id"));
        });
        row.addEventListener("mousemove", function () {
          setActive(rows.indexOf(row));
        });
      });

      /* Open first so the panel has a measurable height, then place it. */
      open(true);
      positionResults();

      setActive(-1);
    }

    /* Place the results panel on whichever side of the search field has
       room, and cap its height to that space. The consent banner is fixed
       at the bottom of the viewport, so space below the field ends where
       the banner begins. Capping matters most when the panel flips above:
       an uncapped panel grows past the top of the viewport and its first
       results are clipped out of sight. */
    function positionResults() {
      var banner = document.getElementById("consent-banner");
      var bannerHeight = banner && !banner.hidden &&
        getComputedStyle(banner).display !== "none" ? banner.offsetHeight : 0;

      out.classList.remove("results--above");
      out.style.maxHeight = "";

      var rect = input.getBoundingClientRect();
      var gap = 6;
      var panelHeight = Math.max(out.scrollHeight, out.offsetHeight) || 260;
      var spaceBelow = window.innerHeight - rect.bottom - gap - bannerHeight;
      var spaceAbove = rect.top - gap;

      if (spaceBelow < panelHeight && spaceAbove > spaceBelow) {
        out.classList.add("results--above");
        out.style.maxHeight = Math.max(spaceAbove, 96) + "px";
      } else if (bannerHeight && spaceBelow < panelHeight) {
        out.style.maxHeight = Math.max(spaceBelow, 96) + "px";
      }
    }

    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase();
      if (!q) {
        open(false);
        out.innerHTML = "";
        return;
      }
      render(q);
    });

    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (!rows.length) return;
        setActive(active + 1 >= rows.length ? 0 : active + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (!rows.length) return;
        setActive(active - 1 < 0 ? rows.length - 1 : active - 1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        var row = rows[active] || rows[0];
        if (row) {
          go(row.getAttribute("data-cat"), row.getAttribute("data-id"));
        }
      } else if (e.key === "Escape") {
        if (input.value) {
          input.value = "";
          open(false);
          out.innerHTML = "";
        } else {
          input.blur();
        }
      }
    });

    form.querySelector(".search-clear").addEventListener("click", function () {
      input.value = "";
      open(false);
      out.innerHTML = "";
      input.focus();
    });

    document.addEventListener("click", function (e) {
      if (!form.contains(e.target)) open(false);
    });

    document.addEventListener("keydown", function (e) {
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      var typing = tag === "INPUT" || tag === "TEXTAREA";
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && keysEnabled()) {
        e.preventDefault();
        input.focus();
        input.select();
      }
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        input.focus();
      }
    });

    input.addEventListener("focus", function () {
      if (input.value.trim()) render(input.value.trim().toLowerCase());
    });

    /* Reposition the results panel when the viewport changes — for example
       when the consent banner is dismissed, the mobile keyboard appears or
       disappears, or the reader rotates the device. */
    window.addEventListener("resize", function () {
      if (form.getAttribute("data-open") === "true") positionResults();
    });

    /* Reposition when the consent banner appears or disappears, so results
       are never hidden behind it. */
    document.addEventListener("tb:consent-banner", function () {
      if (form.getAttribute("data-open") === "true") positionResults();
    });
  }

  /* --------------------------------------------------------------- tools sidebar */

  function isHomePage() {
    var p = location.pathname;
    return p === "/" || p === "" || /index\.html$/i.test(p);
  }

  function buildSidebar() {
    /* The drawer is off-canvas when closed, so it must also be inert: a
       transform keeps it hidden from sight but not from the tab order, and
       its close button and links would sit in front of the skip link. */
    var html =
      '<div class="tb-sidebar" id="tb-sidebar" role="dialog" aria-modal="true" ' +
      'aria-labelledby="tb-sidebar-title" aria-hidden="true" inert>' +
      '<div class="tb-sidebar-head">' +
      '<h2 id="tb-sidebar-title">All tools</h2>' +
      '<button class="tb-sidebar-close" id="tb-sidebar-close" type="button" aria-label="Close tools list">&times;</button>' +
      '</div>' +
      '<div class="tb-sidebar-filter">' +
      '<label for="tb-sidebar-filter-input">Filter tools</label>' +
      '<input id="tb-sidebar-filter-input" type="search" autocomplete="off" ' +
      'spellcheck="false" placeholder="Filter by name or category" ' +
      'aria-controls="tb-sidebar-list">' +
      '</div>' +
      '<ul class="tb-sidebar-list" id="tb-sidebar-list">';

    function populateDrawer() {
      var list = document.getElementById("tb-sidebar-list");
      if (list.firstChild) return;

      /* The category of the page being read starts expanded, so its tools
         are one tap away; elsewhere the first group opens. */
      var pathMatch = /\/tools\/([a-z0-9-]+)(?:\/|\.html)/.exec(location.pathname);
      var currentCat = pathMatch && TB.catMap[pathMatch[1]] ? pathMatch[1] : "";
      if (!currentCat) currentCat = TB.categories[0] ? TB.categories[0].id : "";

      var html = "";
      var groupIndex = 0;
      TB.categories.forEach(function (cat) {
        var catTools = TB.byCat[cat.id].filter(function (t) {
          return t.status === "live";
        });
        if (!catTools.length) return;
        var open = cat.id === currentCat;
        var btnId = "tb-catbtn-" + groupIndex;
        var subId = "tb-group-" + groupIndex;
        html += '<li class="tb-sidebar-group" data-default-open="' + open + '">' +
          '<button type="button" class="tb-sidebar-cat" id="' + btnId + '" ' +
          'aria-expanded="' + open + '" aria-controls="' + subId + '">' +
          "<span>" + esc(cat.name) + "</span>" +
          '<span class="tb-sidebar-count">' + catTools.length + "</span></button>" +
          '<ul class="tb-sidebar-sub" id="' + subId + '"' + (open ? "" : " hidden") + ">";
        catTools.forEach(function (t) {
          var rel = "tools/" + t.cat + "/" + t.id + ".html";
          var isCurrent = location.pathname.indexOf("/" + rel) !== -1;
          var searchText = esc((t.name + " " + cat.name + " " + (t.keys || []).join(" ")).toLowerCase());
          html += '<li class="tb-sidebar-tool"><a href="' + href(rel) + '" data-search="' +
            searchText + '"' + (isCurrent ? ' class="is-current" aria-current="page"' : "") +
            ">" + esc(t.name) + "</a></li>";
        });
        html += "</ul></li>";
        groupIndex++;
      });
      list.innerHTML = html;

      /* collapsible groups */
      list.querySelectorAll(".tb-sidebar-cat").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var sub = document.getElementById(btn.getAttribute("aria-controls"));
          if (!sub) return;
          var openNow = btn.getAttribute("aria-expanded") === "true";
          btn.setAttribute("aria-expanded", openNow ? "false" : "true");
          sub.hidden = openNow;
        });
      });

      /* filter: matching groups open, others close; clearing the filter
         restores the default open group */
      var filter = document.getElementById("tb-sidebar-filter-input");
      var empty = document.getElementById("tb-sidebar-empty");
      if (filter) {
        filter.addEventListener("input", function () {
          var q = filter.value.trim().toLowerCase();
          var anyVisible = false;
          list.querySelectorAll(".tb-sidebar-group").forEach(function (group) {
            var btn = group.querySelector(".tb-sidebar-cat");
            var sub = group.querySelector(".tb-sidebar-sub");
            var groupVisible = false;
            sub.querySelectorAll(".tb-sidebar-tool").forEach(function (li) {
              var link = li.querySelector("a");
              var match = !q || (link && (link.getAttribute("data-search") || "").indexOf(q) !== -1);
              li.hidden = !match;
              if (match) groupVisible = true;
            });
            group.style.display = groupVisible ? "" : "none";
            if (groupVisible) anyVisible = true;
            var openNow = q ? groupVisible : group.getAttribute("data-default-open") === "true";
            if (btn) btn.setAttribute("aria-expanded", openNow ? "true" : "false");
            sub.hidden = !openNow;
          });
          if (empty) empty.hidden = anyVisible;
        });
      }
    }

    html += "</ul>" +
      '<p class="tb-sidebar-empty" id="tb-sidebar-empty" hidden>No tools match your filter.</p>' +
      '<div class="tb-sidebar-foot"><a href="' + href("all-tools.html") + '">Browse all tools →</a></div>' +
      "</div>";
    html += '<div class="tb-sidebar-overlay" id="tb-sidebar-overlay"></div>';

    document.body.insertAdjacentHTML("afterbegin", html);

    /* add toggle button into the masthead (first item, before brand) */
    var masthead = document.getElementById("masthead");
    if (masthead) {
      var mastheadIn = masthead.querySelector(".masthead-in");
      if (mastheadIn) {
        mastheadIn.insertAdjacentHTML(
          "afterbegin",
          '<button class="tb-sidebar-toggle" id="tb-sidebar-toggle" type="button" aria-label="Browse all tools" aria-expanded="false" aria-controls="tb-sidebar">&#9776;</button>'
        );
      }
    }

    var sidebar = document.getElementById("tb-sidebar");
    var overlay = document.getElementById("tb-sidebar-overlay");
    var toggle = document.getElementById("tb-sidebar-toggle");
    var closeBtn = document.getElementById("tb-sidebar-close");

    var lastFocused = null;

    function lockScroll() {
      /* Hiding the page scrollbar would shift a centred layout sideways, so
         the reclaimed width is paid back as body padding. */
      var gap = window.innerWidth - document.documentElement.clientWidth;
      if (gap > 0) document.body.style.paddingRight = gap + "px";
      document.documentElement.classList.add("tb-no-scroll");
    }

    function unlockScroll() {
      document.documentElement.classList.remove("tb-no-scroll");
      document.body.style.paddingRight = "";
    }

    function openSidebar() {
      populateDrawer();
      lastFocused = document.activeElement;
      sidebar.removeAttribute("inert");
      sidebar.removeAttribute("aria-hidden");
      sidebar.classList.add("is-open");
      overlay.classList.add("is-open");
      if (toggle) toggle.setAttribute("aria-expanded", "true");
      lockScroll();
      if (closeBtn) closeBtn.focus();
    }

    function closeSidebar(restoreFocus) {
      sidebar.classList.remove("is-open");
      overlay.classList.remove("is-open");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      unlockScroll();
      /* Inert while hidden: the drawer is still in the DOM and animating. */
      sidebar.setAttribute("inert", "");
      sidebar.setAttribute("aria-hidden", "true");
      if (restoreFocus) {
        var target = lastFocused && document.body.contains(lastFocused) ? lastFocused : toggle;
        if (target) target.focus();
      }
    }

    function isOpen() {
      return sidebar.classList.contains("is-open");
    }

    if (toggle) {
      toggle.addEventListener("click", function () {
        if (isOpen()) closeSidebar(true);
        else openSidebar();
      });
    }
    if (closeBtn) closeBtn.addEventListener("click", function () { closeSidebar(true); });
    if (overlay) {
      overlay.setAttribute("aria-hidden", "true");
      overlay.addEventListener("click", function () { closeSidebar(true); });
    }

    /* Escape closes the drawer, and Tab cycles inside it: the overlay blocks
       the pointer, so focus must not wander into the page behind it. */
    function sidebarKeys(e) {
      if (!isOpen()) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeSidebar(true);
        return;
      }
      if (e.key !== "Tab") return;
      /* Collapsed groups and filtered-out tools stay in the DOM but must
         not join the tab cycle, so only rendered targets are trapped. */
      var items = Array.prototype.slice.call(
        sidebar.querySelectorAll("a[href], button:not([disabled]), input:not([disabled])")
      ).filter(function (el) {
        return el.getClientRects().length > 0;
      });
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    sidebar.addEventListener("keydown", sidebarKeys);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen()) {
        e.preventDefault();
        closeSidebar(true);
      }
    });

    sidebar.addEventListener("click", function (event) {
      if (event.target.closest(".tb-sidebar-tool a")) closeSidebar(false);
    });
  }

  /* ----------------------------------------------------------------- boot */

  function boot() {
    buildMasthead();
    buildSidebar();
    buildFooter();
    wireConsentControl();
    wireKeys();
    document.documentElement.setAttribute("data-tb-ready", "true");
    /* bubbles: true so a listener on document sees it too. The event is
       dispatched on document.body, and a CustomEvent does not bubble unless
       it is asked to — a listener on document would otherwise never run,
       with no error to show for it. */
    document.body.dispatchEvent(new CustomEvent("tb:ready", { bubbles: true }));
  }

  function wireConsentControl() {
    var btn = document.getElementById("tb-consent-control");
    if (!btn) return;
    btn.addEventListener("click", function () {
      if (window.TB_PRIVACY && typeof window.TB_PRIVACY.showChoices === "function") {
        window.TB_PRIVACY.showChoices();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  /* Register the service worker for offline support and faster repeat visits.
     The service worker is same-origin, so the existing `worker-src 'self'`
     CSP directive already covers it. Guarded for non-browser environments. */
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(function () {
      /* Service worker registration failure is not fatal — the site works
         offline or not, the reader just loses the cache benefit. */
    });
  }

  /* ----------------------------------------------------------- broadcast channel */

  /* Keep theme/contrast/keyboard settings in sync across open tabs of this
     site using the Broadcast Channel API. When a reader changes their choice
     in one tab, other tabs follow automatically. Guarded so unit tests that
     load site.js without toolkit.js don't break. */
  if (typeof TK !== "undefined" && TK.broadcastChannel) {
    TK.onBroadcast("theme", function (theme) {
      document.documentElement.setAttribute("data-theme", theme);
      TK.paintThemeColor(theme);
    });
    TK.onBroadcast("contrast", function (contrast) {
      document.documentElement.setAttribute("data-contrast", contrast);
    });
    TK.onBroadcast("keys", function (on) {
      document.body.dispatchEvent(new CustomEvent("tb:keys", { bubbles: true, detail: { on: !!on } }));
    });
  }

  /* When the theme or contrast changes in this tab, broadcast it so other
     tabs can follow. Wrapped so the existing toggle handlers keep working. */
  if (typeof TK !== "undefined") {
    var _applyTheme = TK.applyTheme;
    TK.applyTheme = function (theme, remember) {
      _applyTheme(theme, remember);
      if (TK.broadcastChannel) TK.broadcastChannel.postMessage({ type: "theme", payload: theme });
    };
    var _applyContrast = TK.applyContrast;
    TK.applyContrast = function (contrast, remember) {
      _applyContrast(contrast, remember);
      if (TK.broadcastChannel) TK.broadcastChannel.postMessage({ type: "contrast", payload: contrast });
    };
    var _setKeys = TK.setKeys;
    TK.setKeys = function (on) {
      _setKeys(on);
      if (TK.broadcastChannel) TK.broadcastChannel.postMessage({ type: "keys", payload: on });
    };
  }

  /* ------------------------------------------------------ page lifecycle */

  /* Pause and resume tool work when the page is backgrounded or foregrounded,
     so a reader switching tabs doesn't burn CPU on image processing or other
     work that only matters while visible. */
  if ("addEventListener" in document) {
    document.addEventListener("freeze", function () {
      document.body.dispatchEvent(new CustomEvent("tb:freeze", { bubbles: true }));
    });
    document.addEventListener("resume", function () {
      document.body.dispatchEvent(new CustomEvent("tb:resume", { bubbles: true }));
    });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") {
        document.body.dispatchEvent(new CustomEvent("tb:pause", { bubbles: true }));
      } else if (document.visibilityState === "visible") {
        document.body.dispatchEvent(new CustomEvent("tb:resume", { bubbles: true }));
      }
    });
  }

  /* ---------------------------------------------------- view transitions */

  /* Smooth transitions between tool pages. Supported in Chromium 111+. */
  if (typeof TK !== "undefined") {
    TK.viewTransition = function (callback) {
      if (document.startViewTransition) {
        return document.startViewTransition(callback);
      }
      callback();
      return { finished: Promise.resolve() };
    };
  }

  /* ------------------------------------------------------- speculation rules */

  /* Prefetch tool category pages on hover so they load instantly when the
     reader clicks. Supported in Chromium 108+. Guarded against test
     environments where document.createElement may not exist. */
  if (typeof document !== "undefined" && document.createElement) {
    (function () {
      var spec = document.createElement("meta");
      spec.httpEquiv = "speculation-rules";
      spec.content = JSON.stringify({
        prefetch: [
          {
            source: "list",
            urls: ["/tools/*"]
          }
        ],
        prerender: []
      });
      document.head.appendChild(spec);
    })();
  }

  /* ------------------------------------------------------- virtual keyboard */

  if (typeof TK !== "undefined" && TK.virtualKeyboard) {
    TK.virtualKeyboard.overlay(document.activeElement);
  }

  /* ----------------------------------------------------- picture-in-picture */

  if (typeof TK !== "undefined") {
    TK.pictureInPicture = {
      supported: !!document.pictureInPictureEnabled,
      request: function (element) {
        if (!document.pictureInPictureEnabled) return Promise.reject(new Error("PiP not supported"));
        return element.requestPictureInPicture();
      },
      exit: function () {
        if (!document.pictureInPictureEnabled) return Promise.resolve();
        return document.exitPictureInPicture();
      },
      toggle: function (element) {
        if (!document.pictureInPictureEnabled) return Promise.resolve();
        if (document.pictureInPictureElement) {
          return document.exitPictureInPicture();
        }
        return element.requestPictureInPicture();
      }
    };
  }

  /* ------------------------------------------------------- local fonts */

  if (typeof TK !== "undefined") {
    TK.fontAccess = {
      supported: !!window.queryLocalFonts,
      list: function () {
        if (!window.queryLocalFonts) return Promise.resolve([]);
        return window.queryLocalFonts().then(function (fonts) {
          return fonts.map(function (f) {
            return { family: f.family, fullName: f.fullName, postscriptName: f.postscriptName, style: f.style };
          });
        });
      }
    };
  }

  /* ----------------------------------------------------- window management */

  if (typeof TK !== "undefined") {
    TK.windowManagement = {
      supported: !!window.getScreenDetails,
      getScreens: function () {
        if (!window.getScreenDetails) return Promise.resolve([]);
        return window.getScreenDetails().then(function (details) {
          return details.screens;
        });
      }
    };
  }

  /* ---------------------------------------------------- media devices */

  if (typeof TK !== "undefined") {
    TK.mediaDevices = {
      supported: !!navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function",
      cameras: function () {
        if (!TK.mediaDevices.supported) return Promise.resolve([]);
        return navigator.mediaDevices.enumerateDevices().then(function (devices) {
          return devices.filter(function (d) { return d.kind === "videoinput"; });
        });
      },
      capture: function (videoElement) {
        if (!TK.mediaDevices.supported) return Promise.reject(new Error("getUserMedia not supported"));
        return navigator.mediaDevices.getUserMedia({ video: true }).then(function (stream) {
          videoElement.srcObject = stream;
          return stream;
        });
      }
    };
  }

  window.TB_pad = pad;
  window.TB_mountSearch = mountSearch;
  window.TB_keysEnabled = keysEnabled;
  window.TB_setKeys = setKeys;
})();
