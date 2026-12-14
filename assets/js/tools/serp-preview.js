/* ==========================================================================
   DevstackIO Tools — SERP Snippet Preview
   Shows how a page title, URL and description will appear in search results.
   Character counts and pixel-width warnings follow Google's typical limits:
   about 600px for the title and about 920px for the description on desktop.
   Everything runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* Pixel-width approximations for a typical desktop SERP.
     Titles are clipped at roughly 600px, descriptions at roughly 920px. */
  var TITLE_MAX_PX = 600;
  var DESC_MAX_PX = 920;

  /* Average character width for the system font stack at the sizes used.
     These are conservative estimates so warnings fire before truncation. */
  var TITLE_CHAR_PX = 7.6;
  var DESC_CHAR_PX = 6.2;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function cleanUrl(s) {
    var u = String(s).trim();
    if (!u) return "";
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    return u;
  }

  function domainOf(u) {
    var m = /^https?:\/\/([^\/?#]+)/i.exec(u);
    return m ? m[1] : "";
  }

  function pathOf(u) {
    var m = /^https?:\/\/[^\/?#]+(\/[^?#]*)?/i.exec(u);
    return m && m[1] ? m[1] : "/";
  }

  function truncateByPixels(text, maxPx, charPx) {
    /* Approximate pixel width by character count. Returns the text trimmed
       to the last whole character that fits, with an ellipsis if cut. */
    if (!text) return "";
    var maxChars = Math.floor(maxPx / charPx);
    if (text.length <= maxChars) return text;
    return text.slice(0, maxChars - 1) + "\u2026";
  }

  function estimatePx(text, charPx) {
    return Math.round((text.length || 0) * charPx);
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Snippet</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="serp-title"><span>page title</span><b id="serp-title-v">60</b></label>' +
      '<input class="inp" id="serp-title" type="text" spellcheck="false" autocomplete="off" ' +
      'value="How to build a QR code from scratch" placeholder="Page title">' +
      '<p class="hint">The blue link text in search results. Keep it under about 60 characters.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="serp-url"><span>URL</span></label>' +
      '<input class="inp" id="serp-url" type="url" spellcheck="false" autocomplete="off" ' +
      'value="https://example.com/qr-code-guide" placeholder="https://example.com/page">' +
      '<p class="hint">The page address shown below the title in search results.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="serp-desc"><span>description</span><b id="serp-desc-v">160</b></label>' +
      '<textarea class="tinp" id="serp-desc" rows="4" spellcheck="false">A step-by-step guide to generating QR codes, including error correction, module size and logo placement.</textarea>' +
      '<p class="hint">The grey description text below the URL. Keep it under about 160 characters.</p>' +
      "</div>" +

      '<div class="samples" style="margin-top:14px">' +
      '<button class="chip" type="button" data-serp-sample="home">homepage</button>' +
      '<button class="chip" type="button" data-serp-sample="article">article</button>' +
      '<button class="chip" type="button" data-serp-sample="product">product</button>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b><span id="serp-dev" class="dat">desktop</span></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="serp-stat-title-len">—</b><span>title chars</span></div>' +
      '<div class="stat"><b id="serp-stat-title-px">—</b><span>title width</span></div>' +
      '<div class="stat"><b id="serp-stat-desc-len">—</b><span>desc chars</span></div>' +
      '<div class="stat"><b id="serp-stat-desc-px">—</b><span>desc width</span></div>' +
      "</div>" +

      '<div style="border:var(--hairline);border-radius:var(--radius);padding:18px 20px;background:var(--panel);max-width:600px">' +
      '<div style="font-size:13px;color:var(--ink-faint);margin-bottom:6px">' +
      '<span style="color:var(--ink-dim)">example.com</span>' +
      ' <span style="color:var(--ink-faint)">›</span> ' +
      '<span id="serp-preview-path" style="color:var(--ink-dim)">qr-code-guide</span>' +
      '</div>' +
      '<div id="serp-preview-title" style="margin:8px 0 4px;font-size:20px;line-height:1.3;color:var(--signal-text);font-weight:600;overflow-wrap:break-word">' +
      'How to build a QR code from scratch' +
      '</div>' +
      '<div id="serp-preview-url" style="font-size:13px;color:var(--ink-dim);margin-bottom:8px">' +
      'https://example.com/qr-code-guide' +
      '</div>' +
      '<p id="serp-preview-desc" style="font-size:14px;line-height:1.5;color:var(--ink-mid);margin:0;max-width:920px;overflow-wrap:break-word">' +
      'A step-by-step guide to generating QR codes, including error correction, module size and logo placement.' +
      '</p>' +
      '</div>' +

      '<div class="note">The preview uses typical desktop search-result limits. Mobile results truncate earlier, so treat the warnings as a guide rather than a guarantee.</div>' +

      '<div class="btn-row" style="margin-top:14px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="serp-copy">copy preview text</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="serp-copy-html">copy HTML</button>' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      title: root.querySelector("#serp-title"),
      titleV: root.querySelector("#serp-title-v"),
      url: root.querySelector("#serp-url"),
      desc: root.querySelector("#serp-desc"),
      descV: root.querySelector("#serp-desc-v"),
      statTitleLen: root.querySelector("#serp-stat-title-len"),
      statTitlePx: root.querySelector("#serp-stat-title-px"),
      statDescLen: root.querySelector("#serp-stat-desc-len"),
      statDescPx: root.querySelector("#serp-stat-desc-px"),
      previewTitle: root.querySelector("#serp-preview-title"),
      previewUrl: root.querySelector("#serp-preview-url"),
      previewPath: root.querySelector("#serp-preview-path"),
      previewDesc: root.querySelector("#serp-preview-desc"),
      copy: root.querySelector("#serp-copy"),
      copyHtml: root.querySelector("#serp-copy-html")
    };

    var SAMPLES = {
      home: {
        title: "Northwind Studio — Calm, useful interfaces",
        url: "https://example.com/",
        desc: "A small design studio building accessible, performant websites for small teams."
      },
      article: {
        title: "How a QR code is built — data path and Reed-Solomon blocks",
        url: "https://example.com/articles/qr-code",
        desc: "The data path, error correction blocks and module grid of a QR code, explained step by step."
      },
      product: {
        title: "Stainless Steel Water Bottle — 750 ml, leak-proof",
        url: "https://example.com/shop/water-bottle-750ml",
        desc: "Double-walled stainless steel bottle keeps drinks cold for 24 hours. Free shipping on orders over $50."
      }
    };

    function paint() {
      var title = el.title.value.trim();
      var url = cleanUrl(el.url.value.trim());
      var desc = el.desc.value.trim();

      var domain = domainOf(url);
      var path = pathOf(url);

      var titleLen = title.length;
      var titlePx = estimatePx(title, TITLE_CHAR_PX);
      var descLen = desc.length;
      var descPx = estimatePx(desc, DESC_CHAR_PX);

      el.titleV.textContent = titleLen;
      el.descV.textContent = descLen;
      el.statTitleLen.textContent = TK.fmt(titleLen);
      el.statTitlePx.textContent = TK.fmt(titlePx) + "px";
      el.statDescLen.textContent = TK.fmt(descLen);
      el.statDescPx.textContent = TK.fmt(descPx) + "px";

      el.previewTitle.textContent = title || "Page title";
      el.previewPath.textContent = domain ? path.replace(/^\/+/, "") : "page";
      el.previewUrl.textContent = url || "https://example.com/page";
      el.previewDesc.textContent = desc || "Page description";

      /* Warn visually when a value is likely to be truncated. */
      var titleTone = titlePx > TITLE_MAX_PX ? "bad" : titlePx > TITLE_MAX_PX * 0.9 ? "warn" : "ok";
      var descTone = descPx > DESC_MAX_PX ? "bad" : descPx > DESC_MAX_PX * 0.9 ? "warn" : "ok";
      el.statTitlePx.setAttribute("data-tone", titleTone);
      el.statDescPx.setAttribute("data-tone", descTone);
    }

    var update = TK.debounce(paint, 80);

    [el.title, el.desc].forEach(function (node) {
      node.addEventListener("input", update);
    });

    el.url.addEventListener("input", update);
    el.url.addEventListener("blur", function () {
      var u = el.url.value.trim();
      if (u && !/^https?:\/\//i.test(u)) {
        el.url.value = "https://" + u;
        update();
      }
    });

    TK.$$("[data-serp-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var s = SAMPLES[btn.getAttribute("data-serp-sample")];
        if (!s) return;
        el.title.value = s.title;
        el.url.value = s.url;
        el.desc.value = s.desc;
        paint();
      });
    });

    el.copy.addEventListener("click", function () {
      var text =
        "Title: " + el.title.value + "\n" +
        "URL: " + cleanUrl(el.url.value.trim()) + "\n" +
        "Description: " + el.desc.value + "\n";
      TK.copyFrom(el.copy, text);
    });

    el.copyHtml.addEventListener("click", function () {
      var title = esc(el.title.value.trim() || "Page title");
      var url = esc(cleanUrl(el.url.value.trim()));
      var desc = esc(el.desc.value.trim());
      var html =
        '<!DOCTYPE html>\n' +
        '<html lang="en">\n' +
        '<head>\n' +
        '  <meta charset="utf-8">\n' +
        '  <meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '  <title>' + title + '</title>\n' +
        '  <meta name="description" content="' + desc + '">\n' +
        '</head>\n' +
        '<body>\n' +
        '  <h1>' + title + '</h1>\n' +
        '  <p>' + desc + '</p>\n' +
        '</body>\n' +
        '</html>\n';
      TK.copyFrom(el.copyHtml, html);
    });

    paint();
  }

  render.about =
    "<p><b>What this shows.</b> A search-result snippet is built from three "
    + "parts: the page title (the blue link), the URL and the meta description "
    + "(the grey text). Search engines may rewrite any of them, especially the "
    + "description, but the tags you write are the starting point.</p>"
    + "<p><b>Limits.</b> Desktop titles are usually clipped around 600px "
    + "(roughly 60 characters) and descriptions around 920px (roughly 160 "
    + "characters). Mobile clips earlier. The pixel figures are estimates; "
    + "wide characters such as capitals consume more space.</p>"
    + "<p><b>Privacy.</b> The preview is drawn in this tab. Nothing is sent "
    + "to a search engine or stored anywhere.</p>";

  TK.mount("serp-preview", render);
})();
