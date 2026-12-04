/* Analytics choice only. Advertising has not been enabled or selected.

   Consent model: on the production host, analytics runs by default because
   using the site agrees to the Terms. The reader can turn it off at any
   time, and a Global Privacy Control signal keeps it off. */
(function () {
  "use strict";
  var KEY = "tb-consent";
  var choice = null;
  var listeners = [];
  var gpc = navigator.globalPrivacyControl === true;

  function parseChoice(raw) {
    try {
      var stored = JSON.parse(raw || "null");
      if (stored && typeof stored.analytics === "boolean" && typeof stored.updated === "string") {
        /* A refusal is kept until the reader changes it. Letting it expire
           would quietly turn analytics back on without anyone asking. */
        if (stored.analytics === false) return false;
        var age = Date.now() - Date.parse(stored.updated);
        if (age >= 0 && age < 180 * 24 * 60 * 60 * 1000) return true;
      }
    } catch (e) {}
    return null;
  }
  try { choice = parseChoice(localStorage.getItem(KEY)); } catch (e) {}
  if (gpc) {
    choice = false;
    try {
      localStorage.setItem(KEY, JSON.stringify({ analytics: false, updated: new Date().toISOString() }));
    } catch (e) {}
  }

  function clearAnalyticsCookies() {
    document.cookie.split(";").forEach(function (entry) {
      var name = entry.trim().split("=")[0];
      if (!/^_ga(?:_|$)/.test(name)) return;
      var host = location.hostname;
      var domains = ["", "; domain=" + host];
      var parts = host.split(".");
      if (parts.length > 2) domains.push("; domain=." + parts.slice(-2).join("."));
      domains.forEach(function (domain) {
        document.cookie = name + "=; Max-Age=0; path=/" + domain + "; SameSite=Lax";
      });
    });
  }

  /* Analytics is on unless the reader refused it or the browser sends
     Global Privacy Control. */
  function allowed() { return !gpc && choice !== false; }

  function update(value) {
    if (gpc && value) return;
    choice = value;
    try {
      localStorage.setItem(KEY, JSON.stringify({ analytics: value, updated: new Date().toISOString() }));
    } catch (e) {}
    if (!value) clearAnalyticsCookies();
    var banner = document.getElementById("consent-banner");
    if (banner) {
      var returnFocus = banner.contains(document.activeElement);
      banner.remove();
      var settings = document.getElementById("tb-consent-control");
      if (returnFocus && settings) settings.focus();
    }
    listeners.forEach(function (listener) { listener(allowed()); });
  }

  function showChoices() {
    if (!document.body || document.getElementById("consent-banner")) return;
    var banner = document.createElement("section");
    banner.id = "consent-banner";
    banner.className = "consent-banner";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Analytics choices");
    var base = document.body.getAttribute("data-root") || "";
    banner.innerHTML =
      '<div class="consent-inner wrap"><h2>Analytics choices</h2>' +
      '<p>Google Analytics 4 runs on this site by default. You can turn it off at any time.</p>' +
      (gpc ? '<p>Your browser has Global Privacy Control enabled, so analytics stays off.</p>' : '') +
      '<div class="consent-actions">' +
      '<button class="btn btn--primary" type="button" id="cb-reject">Turn off analytics</button>' +
      '<button class="btn btn--primary" type="button" id="cb-accept"' + (gpc ? ' disabled' : '') + '>Keep analytics on</button>' +
      '</div><p class="consent-note"><a href="' + base + 'cookies.html">Cookie Notice</a> · ' +
      '<a href="' + base + 'privacy.html">Privacy Policy</a></p></div>';
    var skip = document.querySelector(".skip-link");
    if (skip && skip.parentElement) skip.parentElement.insertBefore(banner, skip.nextSibling);
    else document.body.insertBefore(banner, document.body.firstChild);
    banner.querySelector("#cb-reject").addEventListener("click", function () { update(false); });
    banner.querySelector("#cb-accept").addEventListener("click", function () { update(true); });
    /* Deliberately no auto-focus: the skip link must be the first tab stop
       on a first visit, so the banner does not steal focus. */
  }

  window.TB_PRIVACY = {
    analyticsAllowed: function () { return allowed(); },
    showChoices: showChoices,
    withdrawAnalytics: function () { update(false); },
    setAnalytics: function (value) { update(value); },
    subscribe: function (listener) { listeners.push(listener); },
    gpc: gpc
  };

  window.addEventListener("storage", function (event) {
    if (event.key !== KEY && event.key !== null) return;
    choice = gpc ? false : parseChoice(event.key === null ? null : event.newValue);
    if (choice !== true) clearAnalyticsCookies();
    listeners.forEach(function (listener) { listener(choice === true); });
    if (choice === null) showChoices();
    else {
      var banner = document.getElementById("consent-banner");
      if (banner) banner.remove();
    }
  });

  function boot() { if (choice === null) showChoices(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
