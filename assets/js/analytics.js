/* Production-only, opt-in GA4. No ad network is loaded. */
(function () {
  "use strict";
  if (location.hostname !== "www.devstackio.com") return;
  var privacy = window.TB_PRIVACY;
  if (!privacy) return; /* fail closed if consent script is missing */
  var ID = "G-TLJG5X1F8F";
  var loaded = false;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  function start() {
    if (!privacy.analyticsAllowed() || loaded) return;
    loaded = true;
    gtag("js", new Date());
    gtag("config", ID, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });
    var script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ID);
    document.head.appendChild(script);
  }
  privacy.subscribe(function (allowed) {
    if (allowed) {
      window["ga-disable-" + ID] = false;
      start();
    }
    else if (loaded) {
      window["ga-disable-" + ID] = true;
      /* Google may already have executed; prevent later pageviews/events. */
    }
  });
  start();
})();
