/* ==========================================================================
   Devstackio Tools — HTML Boilerplate
   Build a complete HTML5 document: charset, viewport, title, description,
   canonical, Open Graph, Twitter card, an inline SVG favicon, optional
   landmarks and a small starter stylesheet. The preview is the generated
   document itself, sandboxed, so what is shown is what is copied.
   ========================================================================== */

(function () {
  "use strict";

  var LANGS = [
    { code: "en", label: "English", dir: "ltr" },
    { code: "en-GB", label: "English (UK)", dir: "ltr" },
    { code: "en-US", label: "English (US)", dir: "ltr" },
    { code: "de", label: "German", dir: "ltr" },
    { code: "fr", label: "French", dir: "ltr" },
    { code: "es", label: "Spanish", dir: "ltr" },
    { code: "pt", label: "Portuguese", dir: "ltr" },
    { code: "it", label: "Italian", dir: "ltr" },
    { code: "nl", label: "Dutch", dir: "ltr" },
    { code: "hi", label: "Hindi", dir: "ltr" },
    { code: "ja", label: "Japanese", dir: "ltr" },
    { code: "zh-CN", label: "Chinese (Simplified)", dir: "ltr" },
    { code: "ar", label: "Arabic", dir: "rtl" },
    { code: "he", label: "Hebrew", dir: "rtl" },
    { code: "fa", label: "Persian", dir: "rtl" },
    { code: "ur", label: "Urdu", dir: "rtl" }
  ];

  var PRESETS = {
    minimal: {
      title: "Hello",
      description: "",
      author: "",
      canonical: "",
      image: "",
      theme: "#111111",
      favicon: true,
      og: false,
      ogType: "website",
      twitter: "none",
      styles: true,
      landmarks: false,
      stylesheet: "",
      script: "",
      comments: false
    },
    landing: {
      title: "Northwind Studio",
      description: "A small design studio building calm, useful interfaces.",
      author: "",
      canonical: "https://example.com/",
      image: "https://example.com/og.png",
      theme: "#f77f00",
      favicon: true,
      og: true,
      ogType: "website",
      twitter: "summary_large_image",
      styles: true,
      landmarks: true,
      stylesheet: "",
      script: "",
      comments: true
    },
    article: {
      title: "How a QR code is built",
      description: "The data path, the Reed-Solomon blocks and the module grid, explained.",
      author: "Asha Rao",
      canonical: "https://example.com/articles/qr",
      image: "https://example.com/qr-cover.png",
      theme: "#394e6c",
      favicon: true,
      og: true,
      ogType: "article",
      twitter: "summary",
      styles: true,
      landmarks: true,
      stylesheet: "",
      script: "",
      comments: true
    }
  };

  function escText(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function escAttr(s) {
    return escText(s).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function langInfo(code) {
    for (var i = 0; i < LANGS.length; i++) {
      if (LANGS[i].code === code) return LANGS[i];
    }
    return LANGS[0];
  }

  function validUrl(s) {
    return /^https?:\/\/[^\s<>"']+$/i.test(String(s).trim());
  }

  function faviconUrl(colour) {
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' +
      '<rect width="32" height="32" rx="7" fill="' + colour + '"/>' +
      '<circle cx="16" cy="16" r="6" fill="#ffffff"/></svg>';
    return "data:image/svg+xml," + encodeURIComponent(svg);
  }

  /* The starter stylesheet is a real reset, not a colour scheme imposed on
     the page. Links and focus rings take the chosen theme colour. */
  function starterCss(theme, landmarks) {
    var css = [
      ":root {",
      "  color-scheme: light dark;",
      "  --page: #ffffff;",
      "  --ink: #1c1c1c;",
      "  --muted: #5a5a5a;",
      "  --rule: #e3e3e3;",
      "  --accent: " + theme + ";",
      "}",
      "@media (prefers-color-scheme: dark) {",
      "  :root {",
      "    --page: #141414;",
      "    --ink: #f1f1f1;",
      "    --muted: #b4b4b4;",
      "    --rule: #2e2e2e;",
      "  }",
      "}",
      "* { box-sizing: border-box; }",
      "html { -webkit-text-size-adjust: 100%; }",
      "body {",
      "  margin: 0;",
      "  background: var(--page);",
      "  color: var(--ink);",
      '  font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;',
      "}",
      "img, svg { max-width: 100%; height: auto; }",
      "a { color: inherit; text-decoration-thickness: 1px; text-underline-offset: 3px; }",
      "a:hover { color: var(--accent); }",
      ":focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }",
      ".wrap { max-width: 68ch; margin-inline: auto; padding: 0 20px; }"
    ];

    if (landmarks) {
      css = css.concat([
        ".skip-link {",
        "  position: absolute;",
        "  left: 12px;",
        "  top: -60px;",
        "  padding: 10px 14px;",
        "  background: var(--page);",
        "  border: 1px solid var(--rule);",
        "  border-radius: 6px;",
        "  z-index: 10;",
        "}",
        ".skip-link:focus { top: 12px; }",
        ".site-header, .site-footer { border-block: 1px solid var(--rule); }",
        ".site-header .wrap, .site-footer .wrap { padding-block: 16px; }",
        ".brand { font-weight: 700; text-decoration: none; }",
        ".site-nav { border-bottom: 1px solid var(--rule); }",
        ".site-nav ul {",
        "  display: flex;",
        "  gap: 20px;",
        "  margin: 0;",
        "  padding: 12px 20px;",
        "  max-width: 68ch;",
        "  margin-inline: auto;",
        "  list-style: none;",
        "}",
        "main { padding-block: 40px 64px; }"
      ]);
    } else {
      css = css.concat(["main { padding-block: 40px 64px; }"]);
    }

    return css;
  }

  function build(opts, preview) {
    var lang = langInfo(opts.lang);
    var unit = opts.indent;
    var lines = [];

    function ind(level) {
      var s = "";
      for (var i = 0; i < level; i++) s += unit;
      return s;
    }
    function comment(text, level) {
      if (opts.comments) lines.push(ind(level) + "<!-- " + text + " -->");
    }

    var title = opts.title.trim();
    var description = opts.description.trim();
    var author = opts.author.trim();
    var canonical = opts.canonical.trim();
    var image = opts.image.trim();
    var stylesheet = opts.stylesheet.trim();
    var script = opts.script.trim();

    lines.push("<!DOCTYPE html>");
    lines.push('<html lang="' + escAttr(lang.code) + '"' +
      (lang.dir === "rtl" ? ' dir="rtl"' : "") + ">");
    comment("Document head", 0);
    lines.push("<head>");
    lines.push(ind(1) + '<meta charset="utf-8">');
    lines.push(ind(1) + '<meta name="viewport" content="width=device-width, initial-scale=1">');
    lines.push(ind(1) + "<title>" + escText(title) + "</title>");
    if (description) {
      lines.push(ind(1) + '<meta name="description" content="' + escAttr(description) + '">');
    }
    if (author) {
      lines.push(ind(1) + '<meta name="author" content="' + escAttr(author) + '">');
    }
    lines.push(ind(1) + '<meta name="theme-color" content="' + escAttr(opts.theme) + '">');

    if (canonical) {
      lines.push(ind(1) + '<link rel="canonical" href="' + escAttr(canonical) + '">');
    }

    if (opts.og) {
      comment("Open Graph", 1);
      lines.push(ind(1) + '<meta property="og:type" content="' + escAttr(opts.ogType) + '">');
      lines.push(ind(1) + '<meta property="og:title" content="' + escAttr(title) + '">');
      if (description) {
        lines.push(ind(1) + '<meta property="og:description" content="' + escAttr(description) + '">');
      }
      if (canonical) {
        lines.push(ind(1) + '<meta property="og:url" content="' + escAttr(canonical) + '">');
      }
      if (image) {
        lines.push(ind(1) + '<meta property="og:image" content="' + escAttr(image) + '">');
      }
    }

    if (opts.twitter !== "none") {
      comment("Twitter card", 1);
      lines.push(ind(1) + '<meta name="twitter:card" content="' + escAttr(opts.twitter) + '">');
      lines.push(ind(1) + '<meta name="twitter:title" content="' + escAttr(title) + '">');
      if (description) {
        lines.push(ind(1) + '<meta name="twitter:description" content="' + escAttr(description) + '">');
      }
      if (image) {
        lines.push(ind(1) + '<meta name="twitter:image" content="' + escAttr(image) + '">');
      }
    }

    if (opts.favicon) {
      lines.push(ind(1) + '<link rel="icon" href="' + escAttr(faviconUrl(opts.theme)) + '">');
    }

    if (stylesheet && !preview) {
      lines.push(ind(1) + '<link rel="stylesheet" href="' + escAttr(stylesheet) + '">');
    }

    if (opts.styles) {
      comment("Starter styles", 1);
      lines.push(ind(1) + "<style>");
      starterCss(opts.theme, opts.landmarks).forEach(function (line) {
        lines.push(ind(2) + line);
      });
      lines.push(ind(1) + "</style>");
    }

    lines.push("</head>");
    comment("Document body", 0);
    lines.push("<body>");

    if (opts.landmarks) {
      lines.push(ind(1) + '<a class="skip-link" href="#main">Skip to content</a>');
      comment("Site header", 1);
      lines.push(ind(1) + '<header class="site-header">');
      lines.push(ind(2) + '<div class="wrap">');
      lines.push(ind(3) + '<a class="brand" href="/">' + escText(title) + "</a>");
      lines.push(ind(2) + "</div>");
      lines.push(ind(1) + "</header>");
      comment("Main navigation", 1);
      lines.push(ind(1) + '<nav class="site-nav" aria-label="Main">');
      lines.push(ind(2) + "<ul>");
      lines.push(ind(3) + '<li><a href="/" aria-current="page">Home</a></li>');
      lines.push(ind(2) + "</ul>");
      lines.push(ind(1) + "</nav>");
    }

    comment("Page content", 1);
    lines.push(ind(1) + '<main id="main" class="wrap">');
    lines.push(ind(2) + "<h1>" + escText(title) + "</h1>");
    lines.push(ind(2) + "<p>Replace this paragraph with your content.</p>");
    lines.push(ind(1) + "</main>");

    if (opts.landmarks) {
      comment("Site footer", 1);
      lines.push(ind(1) + '<footer class="site-footer">');
      lines.push(ind(2) + '<div class="wrap">');
      lines.push(ind(3) + "<p>&copy; " + new Date().getFullYear() + " " + escText(title) + "</p>");
      lines.push(ind(2) + "</div>");
      lines.push(ind(1) + "</footer>");
    }

    if (script && !preview) {
      lines.push(ind(1) + '<script src="' + escAttr(script) + '" defer></script>');
    }

    lines.push("</body>");
    lines.push("</html>");

    return lines.join("\n");
  }

  function render(root) {
    var langOptions = LANGS.map(function (l) {
      return '<option value="' + l.code + '"' + (l.code === "en" ? " selected" : "") + ">" +
        l.label + " (" + l.code + ")</option>";
    }).join("");

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Page</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="html-title"><span>title</span></label>' +
      '<input class="inp" id="html-title" type="text" autocomplete="off" value="Northwind Studio">' +
      '<p class="hint">Used for the title element, the h1, the brand and every social tag.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="html-description"><span>description</span></label>' +
      '<textarea class="tinp" id="html-description" rows="3" spellcheck="false">A small design studio building calm, useful interfaces.</textarea>' +
      "</div>" +

      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="html-lang"><span>language</span></label>' +
      '<select class="sel" id="html-lang">' + langOptions + "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="html-author"><span>author</span></label>' +
      '<input class="inp" id="html-author" type="text" autocomplete="off" placeholder="optional">' +
      "</div>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="html-canonical"><span>canonical URL</span></label>' +
      '<input class="inp" id="html-canonical" type="url" autocomplete="off" value="https://example.com/">' +
      '<p class="hint">The one address this page should be indexed under.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="html-theme"><span>theme colour</span><b id="html-theme-v">#f77f00</b></label>' +
      '<input class="inp" id="html-theme" type="color" value="#f77f00">' +
      "</div>" +

      '<div class="field">' +
      '<div class="lbl"><span>options</span></div>' +
      '<label class="chk"><input type="checkbox" id="html-favicon" checked> inline SVG favicon</label>' +
      '<label class="chk"><input type="checkbox" id="html-styles" checked> starter styles</label>' +
      '<label class="chk"><input type="checkbox" id="html-landmarks" checked> header, nav and footer</label>' +
      '<label class="chk"><input type="checkbox" id="html-comments" checked> section comments</label>' +
      "</div>" +

      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="html-og" checked> Open Graph tags</label>' +
      '<div class="grid2" style="margin-top:8px">' +
      '<div>' +
      '<label class="lbl" for="html-og-type"><span>og type</span></label>' +
      '<select class="sel" id="html-og-type">' +
      '<option value="website">website</option>' +
      '<option value="article">article</option>' +
      '<option value="profile">profile</option>' +
      "</select>" +
      "</div>" +
      '<div>' +
      '<label class="lbl" for="html-twitter"><span>Twitter card</span></label>' +
      '<select class="sel" id="html-twitter">' +
      '<option value="none">none</option>' +
      '<option value="summary">summary</option>' +
      '<option value="summary_large_image" selected>large image</option>' +
      "</select>" +
      "</div>" +
      "</div>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="html-image"><span>social image URL</span></label>' +
      '<input class="inp" id="html-image" type="url" autocomplete="off" value="https://example.com/og.png">' +
      "</div>" +

      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="html-stylesheet"><span>stylesheet</span></label>' +
      '<input class="inp" id="html-stylesheet" type="text" spellcheck="false" autocomplete="off" placeholder="styles.css">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="html-script"><span>script</span></label>' +
      '<input class="inp" id="html-script" type="text" spellcheck="false" autocomplete="off" placeholder="app.js">' +
      "</div>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="html-indent"><span>indent</span></label>' +
      '<select class="sel" id="html-indent">' +
      '<option value="  " selected>two spaces</option>' +
      '<option value="    ">four spaces</option>' +
      '<option value="&#9;">tab</option>' +
      "</select>" +
      "</div>" +

      '<div class="samples">' +
      '<button class="chip" type="button" data-html-preset="minimal">minimal</button>' +
      '<button class="chip" type="button" data-html-preset="landing">landing page</button>' +
      '<button class="chip" type="button" data-html-preset="article">article</button>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Preview and document</b><span id="html-stat-lang" class="dat">en</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" data-tone="bad" id="html-error" hidden><span id="html-error-text"></span></div>' +
      '<div style="border:var(--hairline);border-radius:var(--radius);overflow:hidden;background:#ffffff">' +
      '<iframe id="html-preview" title="Preview of the generated page" sandbox="" ' +
      'style="display:block;width:100%;height:300px;border:0;background:#ffffff"></iframe>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="html-stat-lines">—</b><span>lines</span></div>' +
      '<div class="stat"><b id="html-stat-bytes">—</b><span>bytes</span></div>' +
      '<div class="stat"><b id="html-stat-meta">—</b><span>meta tags</span></div>' +
      '<div class="stat"><b id="html-stat-landmarks">—</b><span>landmarks</span></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span id="html-output-title">index.html</span><button class="copy" type="button" id="html-copy">copy</button></div>' +
      '<textarea class="tinp" id="html-output" rows="16" readonly spellcheck="false" aria-labelledby="html-output-title"></textarea>' +
      "</div>" +
      '<div class="note">The document is generated from the settings on the left. The preview is the same markup, sandboxed, with the external stylesheet and script left out so it does not request a file that is not there.</div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="html-download">download index.html</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      title: root.querySelector("#html-title"),
      description: root.querySelector("#html-description"),
      lang: root.querySelector("#html-lang"),
      author: root.querySelector("#html-author"),
      canonical: root.querySelector("#html-canonical"),
      theme: root.querySelector("#html-theme"),
      themeV: root.querySelector("#html-theme-v"),
      favicon: root.querySelector("#html-favicon"),
      styles: root.querySelector("#html-styles"),
      landmarks: root.querySelector("#html-landmarks"),
      comments: root.querySelector("#html-comments"),
      og: root.querySelector("#html-og"),
      ogType: root.querySelector("#html-og-type"),
      twitter: root.querySelector("#html-twitter"),
      image: root.querySelector("#html-image"),
      stylesheet: root.querySelector("#html-stylesheet"),
      script: root.querySelector("#html-script"),
      indent: root.querySelector("#html-indent"),
      preview: root.querySelector("#html-preview"),
      error: root.querySelector("#html-error"),
      errorText: root.querySelector("#html-error-text"),
      statLines: root.querySelector("#html-stat-lines"),
      statBytes: root.querySelector("#html-stat-bytes"),
      statMeta: root.querySelector("#html-stat-meta"),
      statLandmarks: root.querySelector("#html-stat-landmarks"),
      statLang: root.querySelector("#html-stat-lang"),
      output: root.querySelector("#html-output"),
      copy: root.querySelector("#html-copy"),
      download: root.querySelector("#html-download")
    };

    var state = { text: "" };

    function options() {
      return {
        title: el.title.value,
        description: el.description.value,
        lang: el.lang.value,
        author: el.author.value,
        canonical: el.canonical.value,
        theme: el.theme.value,
        favicon: el.favicon.checked,
        styles: el.styles.checked,
        landmarks: el.landmarks.checked,
        comments: el.comments.checked,
        og: el.og.checked,
        ogType: el.ogType.value,
        twitter: el.twitter.value,
        image: el.image.value,
        stylesheet: el.stylesheet.value,
        script: el.script.value,
        indent: el.indent.value
      };
    }

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
      el.output.value = "";
      el.preview.removeAttribute("srcdoc");
      el.statLines.textContent = "—";
      el.statBytes.textContent = "—";
      el.statMeta.textContent = "—";
      el.statLandmarks.textContent = "—";
      state.text = "";
    }

    function paint() {
      var opts = options();
      el.themeV.textContent = opts.theme;

      if (!opts.title.trim()) {
        return showError("Give the page a title. It is used in the tab, the h1 and the social tags.");
      }
      if (opts.canonical.trim() && !validUrl(opts.canonical)) {
        return showError("The canonical URL needs to be an http or https address.");
      }
      if (opts.image.trim() && !validUrl(opts.image)) {
        return showError("The social image needs to be an http or https address.");
      }

      var text = build(opts, false);
      var previewText = build(opts, true);

      state.text = text;
      el.error.hidden = true;
      el.output.value = text;
      el.preview.srcdoc = previewText;

      var metaCount = (text.match(/<meta /g) || []).length;
      el.statLines.textContent = TK.fmt(text.split("\n").length);
      el.statBytes.textContent = TK.fmt(TK.utf8(text).length);
      el.statMeta.textContent = TK.fmt(metaCount);
      el.statLandmarks.textContent = opts.landmarks ? "4" : "1";
      el.statLang.textContent = opts.lang;
    }

    var update = TK.debounce(paint, 80);

    [
      el.title, el.description, el.author, el.canonical, el.image,
      el.stylesheet, el.script
    ].forEach(function (node) {
      node.addEventListener("input", update);
    });

    [el.lang, el.indent, el.ogType, el.twitter].forEach(function (node) {
      node.addEventListener("change", paint);
    });

    [el.favicon, el.styles, el.landmarks, el.comments, el.og].forEach(function (node) {
      node.addEventListener("change", paint);
    });

    el.theme.addEventListener("input", paint);

    TK.$$("[data-html-preset]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var name = btn.getAttribute("data-html-preset");
        var p = PRESETS[name];
        if (!p) return;
        el.title.value = p.title;
        el.description.value = p.description;
        el.author.value = p.author;
        el.canonical.value = p.canonical;
        el.image.value = p.image;
        el.theme.value = p.theme;
        el.favicon.checked = p.favicon;
        el.styles.checked = p.styles;
        el.landmarks.checked = p.landmarks;
        el.comments.checked = p.comments;
        el.og.checked = p.og;
        el.ogType.value = p.ogType;
        el.twitter.value = p.twitter;
        el.stylesheet.value = p.stylesheet;
        el.script.value = p.script;
        paint();
      });
    });

    el.copy.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, state.text);
    });

    el.download.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to download yet");
      TK.download("index.html", state.text + "\n", "text/html;charset=utf-8");
    });

    paint();
  }

  render.about =
    "<p><b>What is in the document.</b> The head carries the charset first, " +
    "then the viewport, the title and the description, because a browser can " +
    "only decode the rest correctly once it knows the encoding. The canonical " +
    "link names the address the page should be indexed under. Open Graph and " +
    "Twitter tags are optional: they control the card a link shows when it is " +
    "shared, and they repeat the title and description rather than replacing " +
    "the document ones.</p>" +
    "<p><b>Landmarks and starter styles.</b> The header, nav, main and footer " +
    "give the page the four landmarks a screen reader can jump between, and " +
    "the skip link is the first thing a keyboard reaches. The stylesheet is a " +
    "small reset: box sizing, a readable measure, a system font stack, a " +
    "visible focus ring and a light and dark palette driven by the reader's " +
    "own setting. Nothing in it is a framework.</p>" +
    "<p><b>Escaping.</b> The title, description, author and URLs are escaped " +
    "for their context, so a quote or an angle bracket in a title cannot break " +
    "out of an attribute or open a tag. The preview is the generated document " +
    "in a sandbox with no scripts, and the external stylesheet and script are " +
    "left out of it so it does not request files that do not exist.</p>" +
    "<p><b>Privacy.</b> The document is assembled in this tab. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("html-boilerplate", render);
})();
