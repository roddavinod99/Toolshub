/* ==========================================================================
   Devstackio Tools — UTM Link Builder
   Builds campaign tracking URLs with source, medium, campaign, term and
   content parameters. Output is copyable and downloadable. Everything runs
   in this tab. Nothing is uploaded.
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

  function paramValue(s) {
    return encodeURIComponent(String(s == null ? "" : s).trim());
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Parameters</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="utm-url"><span>website URL</span></label>' +
      '<input class="inp" id="utm-url" type="url" spellcheck="false" autocomplete="off" ' +
      'value="https://example.com/product" placeholder="https://example.com/page">' +
      '<p class="hint">The destination page address.</p>' +
      "</div>" +

      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="utm-source"><span>utm_source</span></label>' +
      '<input class="inp" id="utm-source" type="text" spellcheck="false" autocomplete="off" ' +
      'placeholder="newsletter">' +
      '<p class="hint">The source of the traffic (e.g. newsletter, google, facebook).</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="utm-medium"><span>utm_medium</span></label>' +
      '<input class="inp" id="utm-medium" type="text" spellcheck="false" autocomplete="off" ' +
      'placeholder="email">' +
      '<p class="hint">The marketing medium (e.g. email, cpc, social).</p>' +
      "</div>" +
      "</div>" +

      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="utm-campaign"><span>utm_campaign</span></label>' +
      '<input class="inp" id="utm-campaign" type="text" spellcheck="false" autocomplete="off" ' +
      'placeholder="spring-sale">' +
      '<p class="hint">The campaign name.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="utm-term"><span>utm_term</span></label>' +
      '<input class="inp" id="utm-term" type="text" spellcheck="false" autocomplete="off" ' +
      'placeholder="running-shoes">' +
      '<p class="hint">Paid search keywords. Optional.</p>' +
      "</div>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="utm-content"><span>utm_content</span></label>' +
      '<input class="inp" id="utm-content" type="text" spellcheck="false" autocomplete="off" ' +
      'placeholder="logo-link">' +
      '<p class="hint">Differentiates ads or links pointing to the same URL. Optional.</p>' +
      "</div>" +

      '<div class="samples" style="margin-top:14px">' +
      '<button class="chip" type="button" data-utm-sample="newsletter">newsletter</button>' +
      '<button class="chip" type="button" data-utm-sample="cpc">cpc</button>' +
      '<button class="chip" type="button" data-utm-sample="social">social</button>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Output</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="utm-stat-params">—</b><span>parameters</span></div>' +
      '<div class="stat"><b id="utm-stat-length">—</b><span>URL length</span></div>' +
      "</div>" +

      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span id="utm-output-title">utm-link.txt</span>' +
      '<button class="copy" type="button" id="utm-copy">copy</button></div>' +
      '<textarea class="tinp" id="utm-output" rows="6" readonly spellcheck="false" ' +
      'aria-labelledby="utm-output-title"></textarea>' +
      "</div>" +

      '<div class="note">UTM parameters are appended to the URL as a query string. Analytics platforms read them to attribute traffic to campaigns.</div>' +

      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="utm-download">download utm-link.txt</button>' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      url: root.querySelector("#utm-url"),
      source: root.querySelector("#utm-source"),
      medium: root.querySelector("#utm-medium"),
      campaign: root.querySelector("#utm-campaign"),
      term: root.querySelector("#utm-term"),
      content: root.querySelector("#utm-content"),
      output: root.querySelector("#utm-output"),
      statParams: root.querySelector("#utm-stat-params"),
      statLength: root.querySelector("#utm-stat-length"),
      copy: root.querySelector("#utm-copy"),
      download: root.querySelector("#utm-download")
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
      newsletter: {
        url: "https://example.com/product",
        source: "newsletter",
        medium: "email",
        campaign: "spring-sale",
        term: "",
        content: "logo-link"
      },
      cpc: {
        url: "https://example.com/landing",
        source: "google",
        medium: "cpc",
        campaign: "summer-campaign",
        term: "running+shoes",
        content: "banner-ad"
      },
      social: {
        url: "https://example.com/blog/post",
        source: "facebook",
        medium: "social",
        campaign: "product-launch",
        term: "",
        content: "image-1"
      }
    };

    function build() {
      var baseUrl = cleanUrl(el.url.value.trim());
      var params = [];

      var source = el.source.value.trim();
      var medium = el.medium.value.trim();
      var campaign = el.campaign.value.trim();
      var term = el.term.value.trim();
      var content = el.content.value.trim();

      if (source) params.push("utm_source=" + paramValue(source));
      if (medium) params.push("utm_medium=" + paramValue(medium));
      if (campaign) params.push("utm_campaign=" + paramValue(campaign));
      if (term) params.push("utm_term=" + paramValue(term));
      if (content) params.push("utm_content=" + paramValue(content));

      var query = params.length ? "?" + params.join("&") : "";
      var text = baseUrl + query + "\n";
      state.text = text;
      el.output.value = text;

      el.statParams.textContent = TK.fmt(params.length);
      el.statLength.textContent = TK.fmt(text.length);
    }

    var update = TK.debounce(build, 80);

    [el.url, el.source, el.medium, el.campaign, el.term, el.content].forEach(function (node) {
      node.addEventListener("input", update);
    });

    TK.$$("[data-utm-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var s = SAMPLES[btn.getAttribute("data-utm-sample")];
        if (!s) return;
        el.url.value = s.url;
        el.source.value = s.source;
        el.medium.value = s.medium;
        el.campaign.value = s.campaign;
        el.term.value = s.term;
        el.content.value = s.content;
        build();
      });
    });

    el.copy.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, state.text);
    });

    el.download.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to download yet");
      TK.download("utm-link.txt", state.text, "text/plain;charset=utf-8");
    });

    build();
  }

  render.about =
    "<p><b>UTM parameters.</b> UTM tags are query parameters added to a URL to "
    + "track where traffic comes from. Analytics platforms such as Google "
    + "Analytics read them to attribute sessions to campaigns, sources and "
    + "mediums.</p>"
    + "<p><b>Parameters.</b> utm_source names the referrer (newsletter, google, "
    + "facebook). utm_medium names the marketing channel (email, cpc, social). "
    + "utm_campaign names the campaign. utm_term tracks paid keywords. "
    + "utm_content differentiates ads or links that point to the same URL.</p>"
    + "<p><b>Privacy.</b> The URL is assembled in this tab. Nothing is uploaded "
    + "or stored.</p>";

  TK.mount("utm-builder", render);
})();
