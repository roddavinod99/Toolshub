/* ==========================================================================
   Devstackio Tools — Open Graph Preview
   Generates Open Graph and Twitter card meta tags for social sharing, with a
   preview of how the link card will look. Everything runs in this tab.
   ========================================================================== */

(function () {
  "use strict";

  function escAttr(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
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

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Tags</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="og-title"><span>title</span></label>' +
      '<input class="inp" id="og-title" type="text" spellcheck="false" autocomplete="off" ' +
      'value="How to build a QR code from scratch" placeholder="Open Graph title">' +
      '<p class="hint">The title shown in the link card when shared.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="og-description"><span>description</span></label>' +
      '<textarea class="tinp" id="og-description" rows="3" spellcheck="false">A step-by-step guide to generating QR codes, including error correction and module size.</textarea>' +
      '<p class="hint">The description shown in the link card.</p>' +
      "</div>" +

      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="og-type"><span>og type</span></label>' +
      '<select class="sel" id="og-type">' +
      '<option value="website">website</option>' +
      '<option value="article">article</option>' +
      '<option value="profile">profile</option>' +
      '<option value="product">product</option>' +
      "</select>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="og-twitter"><span>Twitter card</span></label>' +
      '<select class="sel" id="og-twitter">' +
      '<option value="summary_large_image">summary with large image</option>' +
      '<option value="summary">summary</option>' +
      '<option value="none">none</option>' +
      "</select>" +
      "</div>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="og-url"><span>URL</span></label>' +
      '<input class="inp" id="og-url" type="url" spellcheck="false" autocomplete="off" ' +
      'value="https://example.com/qr-code-guide" placeholder="https://example.com/page">' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="og-image"><span>image URL</span></label>' +
      '<input class="inp" id="og-image" type="url" spellcheck="false" autocomplete="off" ' +
      'value="https://example.com/og.png" placeholder="https://example.com/image.png">' +
      '<p class="hint">The image shown in the link card. At least 1200x630px for best results.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="og-site"><span>site name</span></label>' +
      '<input class="inp" id="og-site" type="text" spellcheck="false" autocomplete="off" ' +
      'value="Northwind Studio" placeholder="Site name">' +
      "</div>" +

      '<div class="field">' +
      '<div class="lbl"><span>include tags</span></div>' +
      '<label class="chk"><input type="checkbox" id="og-include-og" checked> Open Graph</label>' +
      '<label class="chk"><input type="checkbox" id="og-include-twitter" checked> Twitter card</label>' +
      '</div>' +

      '<div class="samples" style="margin-top:14px">' +
      '<button class="chip" type="button" data-og-sample="article">article</button>' +
      '<button class="chip" type="button" data-og-sample="product">product</button>' +
      '<button class="chip" type="button" data-og-sample="minimal">minimal</button>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="og-stat-count">—</b><span>tags</span></div>' +
      '<div class="stat"><b id="og-stat-bytes">—</b><span>bytes</span></div>' +
      "</div>" +

      '<div style="border:var(--hairline);border-radius:var(--radius);padding:18px 20px;background:var(--panel);max-width:600px">' +
      '<div style="font-size:13px;color:var(--ink-dim);margin-bottom:8px">' +
      '<span id="og-preview-domain" style="font-weight:600">example.com</span>' +
      '</div>' +
      '<div id="og-preview-image" style="width:100%;height:120px;background:var(--panel-2);border:var(--hairline);border-radius:var(--radius);margin-bottom:10px;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--ink-faint);font-family:var(--ff-mono)">no image</div>' +
      '<div id="og-preview-title" style="margin:0 0 4px;font-size:18px;line-height:1.3;color:var(--signal-text);font-weight:600;overflow-wrap:break-word">' +
      'How to build a QR code from scratch' +
      '</div>' +
      '<p id="og-preview-desc" style="font-size:14px;line-height:1.5;color:var(--ink-mid);margin:0;max-width:600px;overflow-wrap:break-word">' +
      'A step-by-step guide to generating QR codes, including error correction and module size.' +
      '</p>' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span id="og-output-title">open-graph-tags.txt</span>' +
      '<button class="copy" type="button" id="og-copy">copy tags</button></div>' +
      '<textarea class="tinp" id="og-output" rows="10" readonly spellcheck="false" ' +
      'aria-labelledby="og-output-title"></textarea>' +
      "</div>" +

      '<div class="note">Paste the tags inside the <head> of your HTML document.</div>' +

      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="og-copy-html">copy HTML head</button>' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      title: root.querySelector("#og-title"),
      description: root.querySelector("#og-description"),
      type: root.querySelector("#og-type"),
      twitter: root.querySelector("#og-twitter"),
      url: root.querySelector("#og-url"),
      image: root.querySelector("#og-image"),
      site: root.querySelector("#og-site"),
      includeOg: root.querySelector("#og-include-og"),
      includeTwitter: root.querySelector("#og-include-twitter"),
      statCount: root.querySelector("#og-stat-count"),
      statBytes: root.querySelector("#og-stat-bytes"),
      previewDomain: root.querySelector("#og-preview-domain"),
      previewTitle: root.querySelector("#og-preview-title"),
      previewDesc: root.querySelector("#og-preview-desc"),
      previewImage: root.querySelector("#og-preview-image"),
      output: root.querySelector("#og-output"),
      copy: root.querySelector("#og-copy"),
      copyHtml: root.querySelector("#og-copy-html")
    };

    var missing = [];
    Object.keys(el).forEach(function (key) {
      if (!el[key]) missing.push(key);
    });
    if (missing.length) {
      throw new Error("Missing elements: " + missing.join(", "));
    }

    var state = { text: "" };

    var SAMPLES = {
      article: {
        title: "How a QR code is built — data path and Reed-Solomon blocks",
        type: "article",
        twitter: "summary_large_image",
        url: "https://example.com/articles/qr-code",
        image: "https://example.com/og-qr.png",
        site: "Northwind Studio",
        desc: "The data path, error correction blocks and module grid of a QR code, explained step by step."
      },
      product: {
        title: "Stainless Steel Water Bottle — 750 ml, leak-proof",
        type: "product",
        twitter: "summary_large_image",
        url: "https://example.com/shop/water-bottle-750ml",
        image: "https://example.com/og-bottle.png",
        site: "Northwind Studio",
        desc: "Double-walled stainless steel bottle keeps drinks cold for 24 hours."
      },
      minimal: {
        title: "Hello",
        type: "website",
        twitter: "none",
        url: "https://example.com/",
        image: "",
        site: "",
        desc: ""
      }
    };

    function build() {
      var lines = [];
      var count = 0;

      var title = el.title.value.trim();
      var desc = el.description.value.trim();
      var url = cleanUrl(el.url.value.trim());
      var image = el.image.value.trim();
      var site = el.site.value.trim();
      var type = el.type.value;
      var twitter = el.twitter.value;

      if (el.includeOg.checked) {
        if (title) {
          lines.push("  <meta property=\"og:title\" content=\"" + escAttr(title) + "\">");
          count++;
        }
        if (type) {
          lines.push("  <meta property=\"og:type\" content=\"" + escAttr(type) + "\">");
          count++;
        }
        if (url) {
          lines.push("  <meta property=\"og:url\" content=\"" + escAttr(url) + "\">");
          count++;
        }
        if (desc) {
          lines.push("  <meta property=\"og:description\" content=\"" + escAttr(desc) + "\">");
          count++;
        }
        if (image) {
          lines.push("  <meta property=\"og:image\" content=\"" + escAttr(image) + "\">");
          count++;
        }
        if (site) {
          lines.push("  <meta property=\"og:site_name\" content=\"" + escAttr(site) + "\">");
          count++;
        }
      }

      if (el.includeTwitter.checked && twitter !== "none") {
        lines.push("  <meta name=\"twitter:card\" content=\"" + escAttr(twitter) + "\">");
        count++;
        if (title) {
          lines.push("  <meta name=\"twitter:title\" content=\"" + escAttr(title) + "\">");
          count++;
        }
        if (desc) {
          lines.push("  <meta name=\"twitter:description\" content=\"" + escAttr(desc) + "\">");
          count++;
        }
        if (image) {
          lines.push("  <meta name=\"twitter:image\" content=\"" + escAttr(image) + "\">");
          count++;
        }
      }

      var text = lines.join("\n") + (lines.length ? "\n" : "");
      state.text = text;
      el.output.value = text;

      var bytes = new TextEncoder().encode(text).length;
      el.statCount.textContent = TK.fmt(count);
      el.statBytes.textContent = TK.fmt(bytes);

      /* Preview */
      el.previewDomain.textContent = domainOf(url) || "example.com";
      el.previewTitle.textContent = title || "Page title";
      el.previewDesc.textContent = desc || "Page description";
      if (image && !/^https?:\/\/example\.com\//i.test(image)) {
        el.previewImage.style.backgroundImage = "url(" + image + ")";
        el.previewImage.style.backgroundSize = "cover";
        el.previewImage.style.backgroundPosition = "center";
        el.previewImage.textContent = "";
      } else {
        el.previewImage.style.backgroundImage = "none";
        el.previewImage.textContent = "no image";
      }
    }

    var update = TK.debounce(build, 80);

    [el.title, el.description, el.url, el.image, el.site].forEach(function (node) {
      node.addEventListener("input", update);
    });

    [el.type, el.twitter, el.includeOg, el.includeTwitter].forEach(function (node) {
      node.addEventListener("change", update);
    });

    TK.$$("[data-og-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var s = SAMPLES[btn.getAttribute("data-og-sample")];
        if (!s) return;
        el.title.value = s.title;
        el.description.value = s.desc;
        el.type.value = s.type;
        el.twitter.value = s.twitter;
        el.url.value = s.url;
        el.image.value = s.image;
        el.site.value = s.site;
        el.includeOg.checked = true;
        el.includeTwitter.checked = s.twitter !== "none";
        build();
      });
    });

    el.copy.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, state.text);
    });

    el.copyHtml.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      var head =
        '<!DOCTYPE html>\n' +
        '<html lang="en">\n' +
        '<head>\n' +
        '  <meta charset="utf-8">\n' +
        '  <meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        state.text +
        '</head>\n' +
        '<body>\n' +
        '</body>\n' +
        '</html>\n';
      TK.copyFrom(el.copyHtml, head);
    });

    build();
  }

  render.about =
    "<p><b>Open Graph.</b> The og:title, og:type, og:url, og:image and og:description "
    + "tags control how a link appears when shared on Facebook, LinkedIn, Discord "
    + "and other services. The og:site_name names the site the link belongs to.</p>"
    + "<p><b>Twitter cards.</b> The twitter:card tag chooses the card type "
    + "(summary or summary with large image). twitter:title and "
    + "twitter:description repeat the Open Graph values for X and other platforms.</p>"
    + "<p><b>Escaping.</b> All attribute values are escaped so quotes and angle "
    + "brackets cannot break out of the tag.</p>"
    + "<p><b>Privacy.</b> The tags are assembled in this tab. Nothing is uploaded "
    + "or stored.</p>";

  TK.mount("open-graph", render);
})();
