/* ==========================================================================
   DevstackIO Tools — Markdown Preview
   Convert Markdown to HTML with a live sandboxed iframe preview. Uses the
   vendored marked library. Everything runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var MD_SAMPLE =
    "# Release notes\n\n" +
    "A **small** tool with *real* maths.\n\n" +
    "- [x] Markdown to HTML\n" +
    "- [ ] HTML back to Markdown\n\n" +
    "| Input | Output |\n" +
    "| --- | --- |\n" +
    "| `# Hi` | `<h1>Hi</h1>` |\n\n" +
    "> Everything runs in this tab.\n\n" +
    "```js\nconst answer = 42;\n```\n\n" +
    "[Privacy](https://example.com/privacy)";

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mdp-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="mdp-in"><span>markdown</span>' +
      '<b id="mdp-count">0 characters</b></label>' +
      '<textarea class="tinp" id="mdp-in" rows="12" spellcheck="false" ' +
      'placeholder="Type or paste Markdown."></textarea>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="mdp-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b><span id="mdp-mode-name" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="mdp-frame-wrap" style="border:1px solid var(--rule);border-radius:var(--radius);background:var(--panel);height:340px;overflow:hidden;position:relative;margin-bottom:12px">' +
      '<iframe id="mdp-frame" src="about:blank" style="width:100%;height:100%;border:0" sandbox=""></iframe>' +
      '</div>' +
      '<div class="out" id="mdp-html" style="margin-top:14px;max-height:220px;overflow:auto;display:none"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="mdp-copy">copy HTML</button>' +
      '<button class="btn btn--sm" type="button" id="mdp-apply">use as source</button>' +
      '<button class="btn btn--sm" type="button" id="mdp-download">download</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#mdp-in"),
      count: root.querySelector("#mdp-count"),
      frame: root.querySelector("#mdp-frame"),
      frameWrap: root.querySelector("#mdp-frame-wrap"),
      htmlOut: root.querySelector("#mdp-html"),
      samples: root.querySelector("#mdp-samples")
    };

    var SAMPLES = [
      {
        label: "example",
        text: MD_SAMPLE
      }
    ];

    el.samples.innerHTML = SAMPLES.map(function (s, i) {
      return (
        '<button type="button" data-sample="' +
        i +
        '">' +
        TK.esc(s.label) +
        "</button>"
      );
    }).join("");

    function htmlPage(body) {
      return (
        '<!DOCTYPE html>\n' +
        '<html lang="en">\n' +
        '<head>\n' +
        '  <meta charset="utf-8">\n' +
        '  <title>Markdown Preview</title>\n' +
        '  <style>\n' +
        '    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; ' +
        'color: #1c1c1c; line-height: 1.6; padding: 24px; max-width: 700px; margin: 0 auto; }\n' +
        '    h1 { font-size: 28px; border-bottom: 2px solid #1c1c1c; padding-bottom: 8px; }\n' +
        '    h2 { font-size: 22px; border-bottom: 1px solid #1c1c1c; padding-bottom: 6px; }\n' +
        '    h3 { font-size: 18px; }\n' +
        '    p { margin: 12px 0; }\n' +
        '    a { color: #f77f00; }\n' +
        '    code { background: #f3f3f3; padding: 2px 6px; border-radius: 4px; }\n' +
        '    pre { background: #f3f3f3; padding: 12px; border-radius: 6px; overflow-x: auto; }\n' +
        '    pre code { background: transparent; padding: 0; }\n' +
        '    blockquote { border-left: 4px solid #f77f00; margin: 12px 0; padding-left: 16px; color: #555; }\n' +
        '    table { border-collapse: collapse; width: 100%; margin: 12px 0; }\n' +
        '    th, td { border: 1px solid #ccc; padding: 6px 10px; text-align: left; }\n' +
        '    th { background: #f3f3f3; }\n' +
        '    ul, ol { margin: 12px 0; padding-left: 24px; }\n' +
        '    hr { border: 0; border-top: 1px solid #ccc; margin: 24px 0; }\n' +
        '  </style>\n' +
        '</head>\n' +
        '<body>\n' +
        body +
        '\n</body>\n' +
        '</html>'
      );
    }

    function sanitizePreview(rawHtml) {
      var doc = new DOMParser().parseFromString(String(rawHtml == null ? "" : rawHtml), "text/html");
      var dropTags = {
        SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1,
        FORM: 1, TEXTAREA: 1, SELECT: 1, BUTTON: 1,
        META: 1, LINK: 1, BASE: 1, TITLE: 1, HEAD: 1,
        NOSCRIPT: 1, TEMPLATE: 1, SVG: 1, MATH: 1
      };
      function cleanNode(node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (child) {
          if (child.nodeType === 8) { node.removeChild(child); return; }
          if (child.nodeType !== 1) return;
          if (dropTags[child.tagName]) { node.removeChild(child); return; }
          cleanNode(child);
          Array.prototype.slice.call(child.attributes).forEach(function (attr) {
            var name = attr.name.toLowerCase();
            var val = attr.value || "";
            if (name.indexOf("on") === 0 || name === "srcdoc") {
              child.removeAttribute(attr.name);
              return;
            }
            if (name === "href" || name === "src" || name === "xlink:href" || name === "formaction") {
              var probe = val.replace(/[\u0000-\u0020\u007F]+/g, "").toLowerCase();
              if (/^(javascript|vbscript|file):/.test(probe) ||
                  (/^data:/.test(probe) && !(name === "src" && child.tagName === "IMG" && /^data:image\/(png|jpe?g|gif|webp|avif|bmp);base64,/i.test(probe)))) {
                child.removeAttribute(attr.name);
              }
            }
          });
        });
      }
      cleanNode(doc.body);
      return doc.body.innerHTML;
    }

    function renderPreview() {
      var md = el.input.value;
      var html;
      try {
        html = window.marked ? window.marked.parse(md) : md;
      } catch (e) {
        html = "<p>Markdown parse error.</p>";
      }
      var page = htmlPage(sanitizePreview(html));
      el.frame.srcdoc = page;
      el.htmlOut.textContent = html;
      el.count.textContent = TK.fmt(md.length, 0) + " characters";
    }

    el.input.addEventListener("input", TK.debounce(renderPreview, 80));

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = SAMPLES[parseInt(btn.getAttribute("data-sample"), 10)].text;
      renderPreview();
    });

    root.querySelector("#mdp-clear").addEventListener("click", function () {
      el.input.value = "";
      renderPreview();
      el.input.focus();
    });

    root.querySelector("#mdp-copy").addEventListener("click", function () {
      if (!el.htmlOut.textContent) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, el.htmlOut.textContent);
    });

    root.querySelector("#mdp-apply").addEventListener("click", function () {
      if (!el.htmlOut.textContent) return TK.toast("Nothing to apply yet");
      el.input.value = el.htmlOut.textContent;
      renderPreview();
      TK.toast("Source replaced");
    });

    root.querySelector("#mdp-download").addEventListener("click", function () {
      if (!el.htmlOut.textContent) return TK.toast("Nothing to download yet");
      TK.download("preview.html", el.htmlOut.textContent, "text/html");
    });

    renderPreview();
  }

  render.about =
    "<p><b>What it does.</b> Converts Markdown to HTML with a live preview " +
    "rendered inside a sandboxed iframe. Paste Markdown on the left and see " +
    "the rendered result on the right.</p>" +
    "<p><b>Sandbox.</b> The preview runs in an iframe with the sandbox attribute " +
    "set, so scripts and forms in the rendered Markdown cannot execute. The " +
    "raw HTML is also shown below the preview for copying or downloading.</p>" +
    "<p><b>Privacy.</b> The conversion happens in this tab. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("markdown-preview", render);
})();
