/* Production-only GA4 with Google Consent Mode v2 (basic mode).
   Consent model: analytics is opt-in. Nothing is sent to Google until the
   reader explicitly allows analytics in the banner, and the Google tag is not
   loaded before that happens, so no data — not even the consent status —
   reaches Google ahead of the choice. The reader can change their mind at
   any time, and a Global Privacy Control signal keeps analytics off.
   No ad network is loaded. */
(function () {
  "use strict";
  if (location.hostname !== "www.devstackio.com") return;

  /* A page that handles an identity document says so in its <html> tag and
     gets no measurement at all, not even a pageview: a reader who allowed
     analytics elsewhere should still not have "visited the Aadhaar masking
     tool" recorded. */
  if (document.documentElement.hasAttribute("data-no-analytics")) return;

  var ID = "G-TLJG5X1F8F";
  var loaded = false;
  window.dataLayer = window.dataLayer || [];

  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  /* Consent Mode v2, basic mode: the default is denied and the tag itself
     is withheld until the reader allows analytics. wait_for_update lets an
     async consent update land before the tag fires. The default must come
     before any command that sends measurement data, so it comes first. */
  gtag("consent", "default", {
    analytics_storage: "denied",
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

  var privacy = window.TB_PRIVACY;
  if (!privacy) return; /* fail closed if the consent script is missing */

  /* Report the choice and, when it is a grant, let the Google tag in. */
  function apply(allowed) {
    updateConsent(allowed);
    if (allowed) loadGtag();
  }

  /* A choice made on an earlier page is applied here too: Google asks for
     the update command on subsequent pages, not only on the page where the
     reader clicks. */
  if (privacy.analyticsAllowed()) apply(true);

  /* When the reader changes their choice, report it and load or keep the tag
     out accordingly. */
  privacy.subscribe(apply);

  /* A Global Privacy Control signal keeps the loader off; the default above
     is already denied, so this only states it explicitly. */
  if (privacy.gpc) updateConsent(false);
})();