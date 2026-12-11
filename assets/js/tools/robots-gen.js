/* ==========================================================================
   DevstackIO Tools — robots.txt Generator
   Writes a robots.txt file: allow or disallow paths, set crawl delay, add
   sitemap links. Output is downloadable as robots.txt. Everything runs in
   this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  function escText(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function cleanPath(s) {
    var p = String(s == null ? "" : s).trim();
    if (!p) return "";
    if (p.charAt(0) !== "/") p = "/" + p;
    return p;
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
      '<div class="pane-h"><b>Rules</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="robots-sitemap"><span>sitemap URL</span></label>' +
      '<input class="inp" id="robots-sitemap" type="url" spellcheck="false" autocomplete="off" ' +
      'value="https://example.com/sitemap.xml" placeholder="https://example.com/sitemap.xml">' +
      '<p class="hint">The location of your XML sitemap. Optional.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="robots-crawl"><span>crawl delay (seconds)</span></label>' +
      '<input class="inp" id="robots-crawl" type="number" min="0" max="3600" step="1" spellcheck="false" ' +
      'placeholder="optional">' +
      '<p class="hint">How long crawlers should wait between requests. Optional.</p>' +
      "</div>" +

      '<div class="field">' +
      '<div class="lbl"><span>default behaviour</span></div>' +
      '<label class="chk"><input type="checkbox" id="robots-allow-all" checked> allow all crawlers</label>' +
      '<label class="chk" style="margin-left:18px"><input type="checkbox" id="robots-disallow-all"> disallow all</label>' +
      "</div>" +

      '<div class="samples" style="margin-top:14px">' +
      '<button class="chip" type="button" data-robots-sample="open">open site</button>' +
      '<button class="chip" type="button" data-robots-sample="private">private site</button>' +
      '<button class="chip" type="button" data-robots-sample="blog">blog with admin</button>' +
      "</div>" +

      '<div class="field" id="robots-rules-field" style="margin-top:14px">' +
      '<label class="lbl" for="robots-rules"><span>additional rules</span></label>' +
      '<textarea class="tinp" id="robots-rules" rows="6" spellcheck="false" ' +
      'placeholder="User-agent: Googlebot&#10;Disallow: /private/&#10;Allow: /public/">' +
      '</textarea>' +
      '<p class="hint">Extra rules in robots.txt format. One rule block per user-agent.</p>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Output</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="robots-stat-rules">—</b><span>rules</span></div>' +
      '<div class="stat"><b id="robots-stat-bytes">—</b><span>bytes</span></div>' +
      "</div>" +

      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span id="robots-output-title">robots.txt</span>' +
      '<button class="copy" type="button" id="robots-copy">copy</button></div>' +
      '<textarea class="tinp" id="robots-output" rows="12" readonly spellcheck="false" ' +
      'aria-labelledby="robots-output-title"></textarea>' +
      "</div>" +

      '<div class="note">Save the output as robots.txt in the root of your website.</div>' +

      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="robots-download">download robots.txt</button>' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      sitemap: root.querySelector("#robots-sitemap"),
      crawl: root.querySelector("#robots-crawl"),
      allowAll: root.querySelector("#robots-allow-all"),
      disallowAll: root.querySelector("#robots-disallow-all"),
      rules: root.querySelector("#robots-rules"),
      rulesField: root.querySelector("#robots-rules-field"),
      output: root.querySelector("#robots-output"),
      statRules: root.querySelector("#robots-stat-rules"),
      statBytes: root.querySelector("#robots-stat-bytes"),
      copy: root.querySelector("#robots-copy"),
      download: root.querySelector("#robots-download")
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
      open: {
        sitemap: "https://example.com/sitemap.xml",
        crawl: "",
        allowAll: true,
        disallowAll: false,
        rules: ""
      },
      private: {
        sitemap: "",
        crawl: "",
        allowAll: false,
        disallowAll: true,
        rules: ""
      },
      blog: {
        sitemap: "https://example.com/sitemap.xml",
        crawl: "1",
        allowAll: true,
        disallowAll: false,
        rules: "User-agent: *\nDisallow: /admin/\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php"
      }
    };

    function build() {
      var lines = [];
      var count = 0;

      var sitemap = el.sitemap.value.trim();
      var crawl = el.crawl.value.trim();
      var allowAll = el.allowAll.checked;
      var disallowAll = el.disallowAll.checked;
      var extra = el.rules.value.trim();

      /* Sitemap */
      if (sitemap) {
        lines.push("Sitemap: " + escText(cleanUrl(sitemap)));
        count++;
      }

      /* Crawl delay */
      if (crawl) {
        lines.push("Crawl-delay: " + crawl);
        count++;
      }

      /* Default behaviour */
      if (disallowAll) {
        lines.push("User-agent: *");
        lines.push("Disallow: /");
        count += 2;
      } else if (allowAll) {
        lines.push("User-agent: *");
        lines.push("Disallow:");
        count += 2;
      }

      /* Extra rules */
      if (extra) {
        if (lines.length) lines.push("");
        lines.push(extra);
        /* Count non-empty lines in the extra rules */
        extra.split("\n").forEach(function (l) {
          if (l.trim()) count++;
        });
      }

      var text = lines.join("\n") + (lines.length ? "\n" : "");
      state.text = text;
      el.output.value = text;

      var bytes = new TextEncoder().encode(text).length;
      el.statRules.textContent = TK.fmt(count);
      el.statBytes.textContent = TK.fmt(bytes);
    }

    var update = TK.debounce(build, 80);

    [el.sitemap, el.crawl, el.rules].forEach(function (node) {
      node.addEventListener("input", update);
    });

    [el.allowAll, el.disallowAll].forEach(function (node) {
      node.addEventListener("change", update);
    });

    TK.$$("[data-robots-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var s = SAMPLES[btn.getAttribute("data-robots-sample")];
        if (!s) return;
        el.sitemap.value = s.sitemap;
        el.crawl.value = s.crawl;
        el.allowAll.checked = s.allowAll;
        el.disallowAll.checked = s.disallowAll;
        el.rules.value = s.rules;
        build();
      });
    });

    el.copy.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, state.text);
    });

    el.download.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to download yet");
      TK.download("robots.txt", state.text, "text/plain;charset=utf-8");
    });

    build();
  }

  render.about =
    "<p><b>robots.txt.</b> A robots.txt file tells web crawlers which parts of "
    + "your site they may visit. It lives at the root of your domain "
    + "(example.com/robots.txt) and is read by Googlebot, Bingbot and other "
    + "crawlers.</p>"
    + "<p><b>Directives.</b> User-agent names the crawler (or * for all). "
    + "Disallow blocks a path; Allow opens a path inside a blocked directory. "
    + "Crawl-delay asks crawlers to wait between requests. Sitemap points to "
    + "your XML sitemap.</p>"
    + "<p><b>Caveat.</b> robots.txt is a request, not a lock. Malicious bots "
    + "can ignore it. Never rely on it to hide private content.</p>"
    + "<p><b>Privacy.</b> The file is assembled in this tab. Nothing is "
    + "uploaded or stored.</p>";

  TK.mount("robots-gen", render);
})();
