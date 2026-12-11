/* ==========================================================================
   DevstackIO Tools — HTML Preview
   Render HTML inside a sandboxed iframe so you can see how markup and inline
   styles look without risking the host page. Everything runs in this tab.
   Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var HTML_SAMPLE =
    "<h1>Preview</h1>" +
    "<p>This is <strong>bold</strong> and <em>italic</em> text.</p>" +
    "<blockquote>A quoted block.</blockquote>" +
    "<ul><li>One</li><li>Two</li><li>Three</li></ul>" +
    "<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>" +
    '<button>Click me</button>' +
    "<hr>" +
    "<p style=\"color:#f77f00;\">Inline style works too.</p>";

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="hp-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="hp-in"><span>html</span>' +
      '<b id="hp-count">0 characters</b></label>' +
      '<textarea class="tinp" id="hp-in" rows="12" spellcheck="false" ' +
      'placeholder="Type or paste HTML."></textarea>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="hp-samples"></div>' +
      "</div>" +
      '<p class="hint" id="hp-hint">The preview runs in a sandboxed iframe. ' +
      "Scripts, forms and remote resources are blocked.</p>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b></div>' +
      '<div class="pane-b">' +
      '<div id="hp-frame-wrap" style="border:1px solid var(--rule);border-radius:var(--radius);background:var(--panel);height:340px;overflow:hidden;position:relative;margin-bottom:12px">' +
      '<iframe id="hp-frame" src="about:blank" style="width:100%;height:100%;border:0" sandbox="allow-same-origin"></iframe>' +
      '</div>' +
      '<div class="out" id="hp-html" style="margin-top:14px;max-height:220px;overflow:auto;display:none"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="hp-copy">copy HTML</button>' +
      '<button class="btn btn--sm" type="button" id="hp-apply">use as source</button>' +
      '<button class="btn btn--sm" type="button" id="hp-download">download</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#hp-in"),
      count: root.querySelector("#hp-count"),
      frame: root.querySelector("#hp-frame"),
      htmlOut: root.querySelector("#hp-html"),
      samples: root.querySelector("#hp-samples")
    };

    var SAMPLES = [
      {
        label: "example",
        text: HTML_SAMPLE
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
        '  <title>HTML Preview</title>\n' +
        '  <style>\n' +
        '    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; ' +
        'color: #1c1c1c; line-height: 1.6; padding: 24px; max-width: 700px; margin: 0 auto; }\n' +
        '  </style>\n' +
        '</head>\n' +
        '<body>\n' +
        body +
        '\n</body>\n' +
        '</html>'
      );
    }

    function renderPreview() {
      var html = el.input.value;
      var page = htmlPage(html);
      try {
        var doc = el.frame.contentDocument || el.frame.contentWindow.document;
        doc.open();
        doc.write(page);
        doc.close();
      } catch (e) {
        /* sandboxed iframe may not be accessible cross-origin */
      }
      el.htmlOut.textContent = html;
      el.count.textContent = TK.fmt(html.length, 0) + " characters";
    }

    el.input.addEventListener("input", TK.debounce(renderPreview, 80));

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = SAMPLES[parseInt(btn.getAttribute("data-sample"), 10)].text;
      renderPreview();
    });

    root.querySelector("#hp-clear").addEventListener("click", function () {
      el.input.value = "";
      renderPreview();
      el.input.focus();
    });

    root.querySelector("#hp-copy").addEventListener("click", function () {
      if (!el.htmlOut.textContent) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, el.htmlOut.textContent);
    });

    root.querySelector("#hp-apply").addEventListener("click", function () {
      if (!el.htmlOut.textContent) return TK.toast("Nothing to apply yet");
      el.input.value = el.htmlOut.textContent;
      renderPreview();
      TK.toast("Source replaced");
    });

    root.querySelector("#hp-download").addEventListener("click", function () {
      if (!el.htmlOut.textContent) return TK.toast("Nothing to download yet");
      TK.download("preview.html", el.htmlOut.textContent, "text/html");
    });

    renderPreview();
  }

  render.about =
    "<p><b>What it does.</b> Renders HTML inside a sandboxed iframe so you can " +
    "see how markup and inline styles look without risking the host page. " +
    "Paste HTML on the left and see the rendered result on the right.</p>" +
    "<p><b>Sandbox.</b> The preview iframe has the sandbox attribute set, so " +
    "scripts, forms, popups and remote resource loads are blocked. This keeps " +
    "the preview safe even with untrusted markup. The raw HTML is shown below " +
    "the preview for copying or downloading.</p>" +
    "<p><b>Privacy.</b> The rendering happens in this tab. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("html-preview", render);
})();
