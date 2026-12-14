/* ==========================================================================
   DevstackIO Tools — Sitemap Generator
   Builds an XML sitemap from a list of URLs, with change frequency and
   priority for each URL. Output is downloadable as sitemap.xml. Everything
   runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var FREQS = ["always", "hourly", "daily", "weekly", "monthly", "yearly", "never"];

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

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>URLs</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="sitemap-urls"><span>URLs (one per line)</span></label>' +
      '<textarea class="tinp" id="sitemap-urls" rows="8" spellcheck="false" ' +
      'placeholder="https://example.com/page-one&#10;https://example.com/page-two">https://example.com/' +
      '</textarea>' +
      '<p class="hint">Enter one URL per line. Empty lines are ignored.</p>' +
      "</div>" +

      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="sitemap-freq"><span>change frequency</span></label>' +
      '<select class="sel" id="sitemap-freq">' +
      '<option value="">not set</option>' +
      '<option value="always">always</option>' +
      '<option value="hourly">hourly</option>' +
      '<option value="daily" selected>daily</option>' +
      '<option value="weekly">weekly</option>' +
      '<option value="monthly">monthly</option>' +
      '<option value="yearly">yearly</option>' +
      '<option value="never">never</option>' +
      "</select>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="sitemap-priority"><span>priority</span></label>' +
      '<input class="rng" id="sitemap-priority" type="range" min="0" max="1" step="0.1" value="0.5">' +
      '<label class="lbl" style="margin-left:8px"><span id="sitemap-prio-v">0.5</span></label>' +
      "</div>" +
      "</div>" +

      '<div class="samples" style="margin-top:14px">' +
      '<button class="chip" type="button" data-sitemap-sample="small">small site</button>' +
      '<button class="chip" type="button" data-sitemap-sample="medium">medium site</button>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Output</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="sitemap-stat-urls">—</b><span>URLs</span></div>' +
      '<div class="stat"><b id="sitemap-stat-bytes">—</b><span>bytes</span></div>' +
      "</div>" +

      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span id="sitemap-output-title">sitemap.xml</span>' +
      '<button class="copy" type="button" id="sitemap-copy">copy</button></div>' +
      '<textarea class="tinp" id="sitemap-output" rows="12" readonly spellcheck="false" ' +
      'aria-labelledby="sitemap-output-title"></textarea>' +
      "</div>" +

      '<div class="note">Save the output as sitemap.xml in the root of your website and submit it to search engines.</div>' +

      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sitemap-download">download sitemap.xml</button>' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      urls: root.querySelector("#sitemap-urls"),
      freq: root.querySelector("#sitemap-freq"),
      priority: root.querySelector("#sitemap-priority"),
      priorityV: root.querySelector("#sitemap-prio-v"),
      output: root.querySelector("#sitemap-output"),
      statUrls: root.querySelector("#sitemap-stat-urls"),
      statBytes: root.querySelector("#sitemap-stat-bytes"),
      copy: root.querySelector("#sitemap-copy"),
      download: root.querySelector("#sitemap-download")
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
      small: {
        urls: "https://example.com/\nhttps://example.com/about\nhttps://example.com/contact",
        freq: "weekly",
        priority: "0.8"
      },
      medium: {
        urls: "https://example.com/\nhttps://example.com/products\nhttps://example.com/products/widget-a\nhttps://example.com/products/widget-b\nhttps://example.com/blog\nhttps://example.com/about\nhttps://example.com/contact",
        freq: "daily",
        priority: "0.5"
      }
    };

    function build() {
      var raw = el.urls.value;
      var freq = el.freq.value;
      var priority = el.priority.value;

      el.priorityV.textContent = priority;

      var urlList = [];
      raw.split("\n").forEach(function (line) {
        var u = cleanUrl(line.trim());
        if (u) urlList.push(u);
      });

      var lines = [];
      var count = 0;

      lines.push('<?xml version="1.0" encoding="UTF-8"?>');
      lines.push('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');

      urlList.forEach(function (u) {
        lines.push("  <url>");
        lines.push("    <loc>" + escAttr(u) + "</loc>");
        if (freq) {
          lines.push("    <changefreq>" + escAttr(freq) + "</changefreq>");
        }
        lines.push("    <priority>" + priority + "</priority>");
        lines.push("  </url>");
        count++;
      });

      lines.push("</urlset>");

      var text = lines.join("\n") + "\n";
      state.text = text;
      el.output.value = text;

      var bytes = new TextEncoder().encode(text).length;
      el.statUrls.textContent = TK.fmt(count);
      el.statBytes.textContent = TK.fmt(bytes);
    }

    var update = TK.debounce(build, 80);

    [el.urls, el.freq, el.priority].forEach(function (node) {
      node.addEventListener("input", update);
    });

    TK.$$("[data-sitemap-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var s = SAMPLES[btn.getAttribute("data-sitemap-sample")];
        if (!s) return;
        el.urls.value = s.urls;
        el.freq.value = s.freq;
        el.priority.value = s.priority;
        el.priorityV.textContent = s.priority;
        build();
      });
    });

    el.copy.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, state.text);
    });

    el.download.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to download yet");
      TK.download("sitemap.xml", state.text, "application/xml;charset=utf-8");
    });

    build();
  }

  render.about =
    "<p><b>Sitemap.</b> An XML sitemap lists the pages on your site so search "
    + "engines can find and crawl them. Each URL can have a change frequency "
    + "and a priority from 0.0 to 1.0.</p>"
    + "<p><b>Format.</b> The output follows the sitemaps.org protocol: a "
    + "<urlset> root with one <url> entry per page, each containing <loc>, "
    + "<changefreq> and <priority>.</p>"
    + "<p><b>Submission.</b> Save the file as sitemap.xml in your site root "
    + "and submit it through Google Search Console and Bing Webmaster Tools.</p>"
    + "<p><b>Privacy.</b> The sitemap is assembled in this tab. Nothing is "
    + "uploaded or stored.</p>";

  TK.mount("sitemap-gen", render);
})();
