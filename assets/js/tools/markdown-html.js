/* ==========================================================================
   Devstackio Tools — Markdown and HTML
   Markdown to HTML with marked, HTML to Markdown with turndown, a live
   sanitised preview and an allowlist sanitiser on every path.
   ========================================================================== */

(function () {
  "use strict";

  var MD_SAMPLE =
    "## Release notes\n\n" +
    "A **small** tool with *real* maths.\n\n" +
    "- [x] Markdown to HTML\n" +
    "- [ ] HTML back to Markdown\n\n" +
    "| Input | Output |\n" +
    "| --- | --- |\n" +
    "| `# Hi` | `<h1>Hi</h1>` |\n\n" +
    "> Everything runs in this tab.\n\n" +
    "```js\nconst answer = 42;\n```\n\n" +
    "[Privacy](https://example.com/privacy)";

  var HTML_SAMPLE =
    "<h2>Release notes</h2>" +
    "<p>A <strong>small</strong> tool with <em>real</em> maths.</p>" +
    "<ul><li>Markdown to HTML</li><li>HTML back to Markdown</li></ul>" +
    "<blockquote><p>Everything runs in this tab.</p></blockquote>" +
    "<pre><code class=\"language-js\">const answer = 42;</code></pre>" +
    "<p><a href=\"https://example.com/privacy\">Privacy</a></p>";

  var ALLOWED = {
    P: 1, BR: 1, HR: 1,
    H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1,
    UL: 1, OL: 1, LI: 1,
    BLOCKQUOTE: 1, PRE: 1, CODE: 1,
    EM: 1, STRONG: 1, DEL: 1, INS: 1, MARK: 1,
    A: 1, IMG: 1,
    TABLE: 1, THEAD: 1, TBODY: 1, TFOOT: 1, TR: 1, TH: 1, TD: 1,
    SUP: 1, SUB: 1,
    DL: 1, DT: 1, DD: 1,
    SPAN: 1, DIV: 1, FIGURE: 1, FIGCAPTION: 1,
    DETAILS: 1, SUMMARY: 1, KBD: 1, SAMP: 1, VAR: 1, ABBR: 1
  };

  var DROP = {
    SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1,
    FORM: 1, TEXTAREA: 1, SELECT: 1, BUTTON: 1,
    META: 1, LINK: 1, BASE: 1, TITLE: 1, HEAD: 1,
    NOSCRIPT: 1, TEMPLATE: 1, SVG: 1, MATH: 1
  };

  function safeUrl(value, image, allowLinkedImages) {
    var v = String(value == null ? "" : value).trim();
    if (!v) return null;
    var probe = v.replace(/[\u0000-\u0020\u007F]+/g, "").toLowerCase();
    if (/^data:/.test(probe)) {
      if (image && /^data:image\/(png|jpe?g|gif|webp|avif|bmp|svg\+xml);base64,/i.test(probe)) {
        return v;
      }
      return null;
    }
    if (/^(javascript|vbscript|file):/.test(probe)) return null;
    /* A rendered <img> fetches its source. Linked images are therefore
       blocked in the preview unless the reader asks for them, so pasting
       Markdown cannot quietly contact a third-party host. Data URLs are
       already handled above and never leave the page. */
    if (image && !allowLinkedImages) return null;
    return v;
  }

  /* An allowlist walk. Unknown tags are unwrapped so their text survives,
     dangerous tags are removed with their contents, and every attribute
     that is not explicitly understood is dropped. */
  function sanitize(html, opts) {
    var options = opts || {};
    var allowLinkedImages = !!options.allowLinkedImages;
    var forPreview = !!options.forPreview;
    var doc = new DOMParser().parseFromString(String(html == null ? "" : html), "text/html");
    var removed = 0;

    function clean(node) {
      var kids = Array.prototype.slice.call(node.childNodes);
      kids.forEach(function (child) {
        if (child.nodeType === 8) {
          node.removeChild(child);
          removed++;
          return;
        }
        if (child.nodeType !== 1) return;

        var tag = child.tagName;
        if (DROP[tag]) {
          node.removeChild(child);
          removed++;
          return;
        }

        clean(child);

        if (tag === "INPUT") {
          var type = (child.getAttribute("type") || "").toLowerCase();
          if (type !== "checkbox") {
            node.removeChild(child);
            removed++;
            return;
          }
          var checked = child.hasAttribute("checked");
          Array.prototype.slice.call(child.attributes).forEach(function (attr) {
            child.removeAttribute(attr.name);
          });
          child.setAttribute("type", "checkbox");
          child.setAttribute("disabled", "");
          if (checked) child.setAttribute("checked", "");
          return;
        }

        if (!ALLOWED[tag]) {
          while (child.firstChild) node.insertBefore(child.firstChild, child);
          node.removeChild(child);
          removed++;
          return;
        }

        Array.prototype.slice.call(child.attributes).forEach(function (attr) {
          var name = attr.name.toLowerCase();
          var value = attr.value;
          var keep = false;
          var countAttr = true;
          if (name === "href" && tag === "A") {
            var href = safeUrl(value, false, true);
            if (href) {
              child.setAttribute("href", href);
              keep = true;
            }
          } else if (name === "src" && tag === "IMG") {
            var src = safeUrl(value, true, allowLinkedImages);
            if (src) {
              child.setAttribute("src", src);
              keep = true;
            } else {
              /* The whole image is dropped below, so do not count the
                 attribute and the element as two separate removals. */
              countAttr = false;
            }
          } else if (name === "alt" || name === "title") {
            keep = true;
          } else if (name === "colspan" || name === "rowspan" || name === "start") {
            keep = /^\d+$/.test(value);
          } else if (name === "align" && (tag === "TH" || tag === "TD")) {
            keep = /^(left|right|center)$/i.test(value);
          } else if (name === "class" && tag === "CODE") {
            keep = /^language-[A-Za-z0-9_-]+$/.test(value);
          }
          if (!keep) {
            child.removeAttribute(attr.name);
            if (countAttr) removed++;
          }
        });

        if (tag === "IMG" && !child.getAttribute("src")) {
          node.removeChild(child);
          removed++;
          return;
        }
        if (tag === "A" && child.getAttribute("href") && forPreview) {
          child.setAttribute("target", "_blank");
          child.setAttribute("rel", "noopener noreferrer");
        }
      });
    }

    clean(doc.body);
    return { html: doc.body.innerHTML, removed: removed };
  }

  function textStats(html) {
    var doc = new DOMParser().parseFromString(String(html || ""), "text/html");
    var text = (doc.body.textContent || "").replace(/\s+/g, " ").trim();
    return {
      words: text ? text.split(" ").length : 0,
      headings: doc.querySelectorAll("h1,h2,h3,h4,h5,h6").length,
      links: doc.querySelectorAll("a").length
    };
  }

  function makeTurndown(opts) {
    var service = new window.TurndownService({
      headingStyle: opts.heading,
      hr: "---",
      bulletListMarker: opts.bullet,
      codeBlockStyle: opts.fence,
      fence: "```",
      emDelimiter: "*",
      strongDelimiter: "**",
      linkStyle: "inlined"
    });
    service.remove(["script", "style", "noscript", "template"]);
    service.addRule("gfmTable", {
      filter: function (node) {
        return node.nodeName === "TABLE";
      },
      replacement: function (content, node) {
        var rows = Array.prototype.slice.call(node.querySelectorAll("tr"));
        var lines = [];
        var headerDone = false;
        rows.forEach(function (tr) {
          var cells = Array.prototype.slice.call(tr.children).filter(function (cell) {
            return cell.nodeName === "TH" || cell.nodeName === "TD";
          });
          if (!cells.length) return;
          var values = cells.map(function (cell) {
            return String(cell.textContent || "")
              .replace(/\s+/g, " ")
              .trim()
              .replace(/\|/g, "\\|");
          });
          lines.push("| " + values.join(" | ") + " |");
          if (!headerDone) {
            lines.push("| " + values.map(function () { return "---"; }).join(" | ") + " |");
            headerDone = true;
          }
        });
        if (!lines.length) return content;
        return "\n\n" + lines.join("\n") + "\n\n";
      }
    });
    return service;
  }

  function render(root) {
    root.innerHTML =
      "<style>" +
      ".mdh-preview{border:1px solid var(--rule);border-radius:var(--radius);" +
      "background:var(--panel);padding:14px 16px;font-family:'Inter Tight',system-ui,sans-serif;" +
      "font-size:var(--step--1);line-height:1.65;color:var(--ink-mid);overflow-wrap:anywhere}" +
      ".mdh-preview>:first-child{margin-top:0}" +
      ".mdh-preview>:last-child{margin-bottom:0}" +
      ".mdh-preview h1,.mdh-preview h2,.mdh-preview h3,.mdh-preview h4,.mdh-preview h5,.mdh-preview h6" +
      "{font-family:'Inter Tight',system-ui,sans-serif;color:var(--ink);line-height:1.25;" +
      "margin:18px 0 8px;font-weight:600}" +
      ".mdh-preview h1{font-size:1.5em}.mdh-preview h2{font-size:1.28em}.mdh-preview h3{font-size:1.12em}" +
      ".mdh-preview p,.mdh-preview ul,.mdh-preview ol,.mdh-preview blockquote,.mdh-preview pre," +
      ".mdh-preview table{margin:0 0 12px}" +
      ".mdh-preview ul,.mdh-preview ol{padding-left:22px}" +
      ".mdh-preview li{margin:3px 0}" +
      ".mdh-preview a{color:var(--signal-text)}" +
      ".mdh-preview code{font-family:var(--ff-mono);font-size:.92em;background:var(--panel-3);" +
      "padding:1px 4px;border-radius:4px}" +
      ".mdh-preview pre{background:var(--panel-3);padding:12px 13px;border-radius:var(--radius);" +
      "overflow:auto;border:var(--hairline)}" +
      ".mdh-preview pre code{background:none;padding:0}" +
      ".mdh-preview blockquote{margin-left:0;padding-left:12px;border-left:2px solid var(--signal-line);" +
      "color:var(--ink-dim)}" +
      ".mdh-preview table{border-collapse:collapse;width:100%;font-size:.96em}" +
      ".mdh-preview th,.mdh-preview td{border:1px solid var(--rule);padding:6px 8px;text-align:left}" +
      ".mdh-preview th{background:var(--panel-3);color:var(--ink)}" +
      ".mdh-preview img{max-width:100%;height:auto}" +
      ".mdh-preview hr{border:0;border-top:1px solid var(--rule);margin:16px 0}" +
      ".mdh-preview input[type=checkbox]{margin-right:6px}" +
      "@media (max-width:760px){.mdh-preview{font-size:var(--step--2)}}" +
      "</style>" +

      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Convert</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>direction</span></div>' +
      '<div class="seg" role="group" aria-label="Conversion direction">' +
      '<button type="button" id="markdown-html-mode-md" aria-pressed="true">Markdown to HTML</button>' +
      '<button type="button" id="markdown-html-mode-html" aria-pressed="false">HTML to Markdown</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="markdown-html-input"><span id="markdown-html-input-label">Markdown</span></label>' +
      '<textarea class="tinp" id="markdown-html-input" rows="16" spellcheck="false"></textarea>' +
      "</div>" +
      '<div id="markdown-html-md-options">' +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="markdown-html-gfm" checked> GitHub flavoured tables, task lists and strikethrough</label>' +
      '<label class="chk"><input type="checkbox" id="markdown-html-breaks"> turn single line breaks into &lt;br&gt;</label>' +
      '<label class="chk"><input type="checkbox" id="markdown-html-sanitise" checked> sanitise the HTML output</label>' +
      "</div>" +
      "</div>" +
      '<div id="markdown-html-html-options" style="display:none">' +
      '<div class="field">' +
      '<label class="lbl" for="markdown-html-heading"><span>heading style</span></label>' +
      '<select class="sel" id="markdown-html-heading">' +
      '<option value="atx">ATX (# Heading)</option>' +
      '<option value="setext">Setext (underlined)</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="markdown-html-bullet"><span>bullet marker</span></label>' +
      '<select class="sel" id="markdown-html-bullet">' +
      '<option value="-">dash (-)</option>' +
      '<option value="*">asterisk (*)</option>' +
      '<option value="+">plus (+)</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="markdown-html-fence"><span>code block style</span></label>' +
      '<select class="sel" id="markdown-html-fence">' +
      '<option value="fenced">fenced (```)</option>' +
      '<option value="indented">indented</option>' +
      "</select>" +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="markdown-html-remote-images"> load linked images in the preview (contacts their host)</label>' +
      '<p class="hint">Off by default, so pasted Markdown cannot quietly fetch a picture from someone else\'s server. Data URLs always render.</p>' +
      "</div>" +
      '<div class="samples">' +
      '<button class="chip" type="button" id="markdown-html-sample">load sample</button>' +
      '<button class="chip" type="button" id="markdown-html-clear">clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="markdown-html-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="markdown-html-download">download</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="callout" data-tone="bad" id="markdown-html-error" hidden><span id="markdown-html-error-text"></span></div>' +
      '<div class="lbl"><span>preview</span><b id="markdown-html-preview-note">sanitised</b></div>' +
      '<div class="mdh-preview" id="markdown-html-preview"></div>' +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span id="markdown-html-output-label">HTML</span><b id="markdown-html-output-chars">0 characters</b></div>' +
      '<textarea class="tinp" id="markdown-html-output" rows="10" readonly aria-labelledby="markdown-html-output-label"></textarea>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat"><b id="markdown-html-in-chars">0</b><span>input characters</span></div>' +
      '<div class="stat"><b id="markdown-html-out-chars">0</b><span>output characters</span></div>' +
      '<div class="stat"><b id="markdown-html-words">0</b><span>words</span></div>' +
      '<div class="stat"><b id="markdown-html-headings">0</b><span>headings</span></div>' +
      '<div class="stat"><b id="markdown-html-links">0</b><span>links</span></div>' +
      '<div class="stat"><b id="markdown-html-removed">0</b><span>unsafe items removed</span></div>' +
      "</div>" +
      '<div class="note" id="markdown-html-note">The preview is always sanitised. Raw HTML in the input is allowed through marked, then checked against an allowlist before it is shown.</div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      modeMd: root.querySelector("#markdown-html-mode-md"),
      modeHtml: root.querySelector("#markdown-html-mode-html"),
      input: root.querySelector("#markdown-html-input"),
      inputLabel: root.querySelector("#markdown-html-input-label"),
      mdOptions: root.querySelector("#markdown-html-md-options"),
      htmlOptions: root.querySelector("#markdown-html-html-options"),
      gfm: root.querySelector("#markdown-html-gfm"),
      breaks: root.querySelector("#markdown-html-breaks"),
      sanitise: root.querySelector("#markdown-html-sanitise"),
      remoteImages: root.querySelector("#markdown-html-remote-images"),
      heading: root.querySelector("#markdown-html-heading"),
      bullet: root.querySelector("#markdown-html-bullet"),
      fence: root.querySelector("#markdown-html-fence"),
      sample: root.querySelector("#markdown-html-sample"),
      clear: root.querySelector("#markdown-html-clear"),
      error: root.querySelector("#markdown-html-error"),
      errorText: root.querySelector("#markdown-html-error-text"),
      preview: root.querySelector("#markdown-html-preview"),
      previewNote: root.querySelector("#markdown-html-preview-note"),
      output: root.querySelector("#markdown-html-output"),
      outputLabel: root.querySelector("#markdown-html-output-label"),
      outputChars: root.querySelector("#markdown-html-output-chars"),
      inChars: root.querySelector("#markdown-html-in-chars"),
      outChars: root.querySelector("#markdown-html-out-chars"),
      words: root.querySelector("#markdown-html-words"),
      headings: root.querySelector("#markdown-html-headings"),
      links: root.querySelector("#markdown-html-links"),
      removed: root.querySelector("#markdown-html-removed"),
      note: root.querySelector("#markdown-html-note"),
      copy: root.querySelector("#markdown-html-copy"),
      download: root.querySelector("#markdown-html-download")
    };

    var mode = "md";
    var last = null;

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
      el.preview.innerHTML = "";
      el.output.value = "";
      last = null;
    }

    function hideError() {
      el.error.hidden = true;
    }

    function paint() {
      var text = el.input.value;
      var clean;
      var output;
      var stats;

      try {
        if (mode === "md") {
          if (!window.marked || typeof window.marked.parse !== "function") {
            return showError("The Markdown library did not load. Reload the page and try again.");
          }
          var raw = window.marked.parse(text, {
            gfm: el.gfm.checked,
            breaks: el.breaks.checked
          });
          var outClean = sanitize(raw, { allowLinkedImages: true });
          clean = sanitize(raw, {
            allowLinkedImages: el.remoteImages.checked,
            forPreview: true
          });
          output = el.sanitise.checked ? outClean.html : raw;
          el.previewNote.textContent = el.remoteImages.checked
            ? "sanitised · linked images on"
            : "sanitised · linked images blocked";
          el.note.textContent =
            (el.sanitise.checked
              ? "The preview and the output are sanitised: scripts, event handlers and unsafe URLs are removed. "
              : "The preview is sanitised, but the output is raw marked HTML. Only copy it into a place you control. ") +
            (el.remoteImages.checked
              ? "Linked images are loaded, which contacts their host."
              : "Linked images are blocked in the preview, so nothing is fetched; data URLs still render.");
        } else {
          if (!window.TurndownService) {
            return showError("The HTML to Markdown library did not load. Reload the page and try again.");
          }
          var convClean = sanitize(text, { allowLinkedImages: true });
          clean = sanitize(text, {
            allowLinkedImages: el.remoteImages.checked,
            forPreview: true
          });
          var service = makeTurndown({
            heading: el.heading.value,
            bullet: el.bullet.value,
            fence: el.fence.value
          });
          output = service.turndown(convClean.html);
          el.previewNote.textContent = el.remoteImages.checked
            ? "sanitised input · linked images on"
            : "sanitised input · linked images blocked";
          el.note.textContent =
            "The input is sanitised before it is converted, so scripts and event handlers never reach the Markdown. " +
            (el.remoteImages.checked
              ? "Linked images are loaded in the preview, which contacts their host."
              : "Linked images are blocked in the preview, so nothing is fetched.");
        }
      } catch (e) {
        return showError("That input could not be converted: " + (e && e.message ? e.message : String(e)));
      }

      hideError();
      el.preview.innerHTML = clean.html;
      Array.prototype.forEach.call(
        el.preview.querySelectorAll('input[type="checkbox"]'),
        function (box, i) {
          box.id = "markdown-html-task-" + i;
          box.setAttribute("aria-label", "Task item " + (i + 1));
        }
      );
      el.output.value = output;
      stats = textStats(clean.html);

      el.outputLabel.textContent = mode === "md" ? "HTML" : "Markdown";
      el.inChars.textContent = String(text.length);
      el.outChars.textContent = String(output.length);
      el.outputChars.textContent = output.length + " characters";
      el.words.textContent = String(stats.words);
      el.headings.textContent = String(stats.headings);
      el.links.textContent = String(stats.links);
      el.removed.textContent = String(clean.removed);

      last = {
        output: output,
        name: mode === "md" ? "document.html" : "document.md",
        mime: mode === "md" ? "text/html" : "text/markdown"
      };
    }

    function setMode(next) {
      mode = next;
      el.modeMd.setAttribute("aria-pressed", next === "md" ? "true" : "false");
      el.modeHtml.setAttribute("aria-pressed", next === "html" ? "true" : "false");
      el.mdOptions.style.display = next === "md" ? "" : "none";
      el.htmlOptions.style.display = next === "html" ? "" : "none";
      el.inputLabel.textContent = next === "md" ? "Markdown" : "HTML";
      el.input.value = next === "md" ? MD_SAMPLE : HTML_SAMPLE;
      el.input.spellcheck = next !== "md";
      paint();
    }

    el.modeMd.addEventListener("click", function () { setMode("md"); });
    el.modeHtml.addEventListener("click", function () { setMode("html"); });

    TK.on(el.input, "input", TK.debounce(paint, 140));
    [el.gfm, el.breaks, el.sanitise, el.remoteImages, el.heading, el.bullet, el.fence].forEach(function (control) {
      TK.on(control, "change", paint);
    });

    el.sample.addEventListener("click", function () {
      el.input.value = mode === "md" ? MD_SAMPLE : HTML_SAMPLE;
      paint();
    });

    el.clear.addEventListener("click", function () {
      el.input.value = "";
      el.input.focus();
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, last.output);
    });

    el.download.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to download yet");
      TK.download(last.name, last.output, last.mime);
    });

    setMode("md");
  }

  render.about =
    "<p><b>Two parsers, one sanitiser.</b> Markdown is parsed by marked " +
    "with GitHub flavoured tables, task lists and strikethrough. HTML is " +
    "parsed by turndown, with options for ATX or Setext headings, the bullet " +
    "marker and fenced or indented code. Tables are written back as GFM pipe " +
    "tables rather than flattened into loose text.</p>" +
    "<p><b>Safety.</b> Markdown can contain raw HTML, so the converted HTML " +
    "is walked against an allowlist before it reaches the preview. Scripts, " +
    "styles, frames, forms and event handler attributes are removed, and " +
    "links are limited to safe schemes. The same sanitiser runs on the HTML " +
    "input before it is turned into Markdown. The counter shows how many " +
    "items were removed. Unticking the sanitise box only affects the HTML " +
    "output you copy; the preview stays sanitised.</p>" +
    "<p><b>Privacy.</b> Both libraries are bundled with the site and run in " +
    "this tab. Nothing is uploaded, logged or stored.</p>";

  TK.mount("markdown-html", render);
})();
