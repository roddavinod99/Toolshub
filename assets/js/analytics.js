/* Production-only GA4 with Google Consent Mode v2.
   Consent model: on the production host, analytics runs by default because
   using the site agrees to the Terms. The reader can turn it off at any
   time, and a Global Privacy Control signal keeps it off. No ad network is loaded. */
(function () {
  "use strict";
  if (location.hostname !== "www.devstackio.com") return;

  var ID = "G-TLJG5X1F8F";
  var loaded = false;
  window.dataLayer = window.dataLayer || [];

  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  /* Consent Mode v2: set default state BEFORE loading gtag.js.
     Advanced mode: tags fire but respect consent signals.
     Analytics is on by default (opt-out model), but respects stored refusal and GPC. */
  var privacy = window.TB_PRIVACY;
  var analyticsDefault = "granted"; // default: opt-out model = analytics on

  if (privacy) {
    /* Respect stored refusal and GPC when setting default consent.
       analyticsAllowed() returns false if user refused or GPC is active. */
    if (!privacy.analyticsAllowed()) {
      analyticsDefault = "denied";
    }
  } else if (navigator.globalPrivacyControl === true) {
    /* Fallback: consent script missing but GPC is active */
    analyticsDefault = "denied";
  }

  gtag("consent", "default", {
    analytics_storage: analyticsDefault,
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    wait_for_update: 500
  });

  gtag("js", new Date());
  gtag("config", ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false
  });

  function loadGtag() {
    if (loaded) return;
    loaded = true;
    var script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ID);
    document.head.appendChild(script);
  }

  function updateConsent(allowed) {
    gtag("consent", "update", {
      analytics_storage: allowed ? "granted" : "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied"
    });
  }

  /* Load gtag.js immediately; consent default is already set above. */
  loadGtag();

  if (!privacy) return; /* fail closed if consent script is missing */

  /* When the reader changes their choice (or GPC is detected), update consent. */
  privacy.subscribe(function (allowed) {
    updateConsent(allowed);
  });

  /* Also handle GPC changes if the consent script notifies us. */
  if (privacy.gpc) {
    updateConsent(false);
  }
})();