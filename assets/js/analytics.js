/* ==========================================================================
   Toolbench — page analytics

   GA4 is loaded only on the production host. Local development, the QA
   browser and file:// use never call Google, so the offline guarantee and
   the test suite stay intact. The measurement ID is deliberately the only
   third-party identifier in the project; AdSense is not loaded.

   Google's gtag.js guide says to put the tag as high as possible in <head>
   on every page. The local script is loaded there, and it appends the async
   gtag.js script before the page has finished parsing.

   GA4 does not log or store individual IP addresses, so the old Universal
   Analytics "anonymize_ip" flag is not used. The two signal flags below are
   the GA4 configuration controls that keep advertising personalisation and
   Google signals off for this site.
   ========================================================================== */

(function () {
  "use strict";

  if (location.hostname !== "tools.devstackio.com") return;

  var ID = "G-TLJG5X1F8F";

  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;

  gtag("js", new Date());
  gtag("config", ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false
  });

  var script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ID);
  document.head.appendChild(script);
})();
