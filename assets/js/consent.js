/* Analytics choice only. Advertising has not been enabled or selected.

   Consent model: analytics is opt-in. Nothing is sent to Google until the
   reader explicitly allows analytics in the banner, and the Google tag is
   not loaded before that happens. The reader can change their mind at any
   time, and a Global Privacy Control signal keeps analytics off. */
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
  /* A Global Privacy Control signal is honoured as a standing opt-out: it
     keeps analytics off on its own, and it is not written to storage. The
     reader can switch the signal off later, and a stored refusal would
     outlive it and leave no way back in except clearing site data. */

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

  /* A withdrawal can land while the Google tag is still downloading, and the
     tag sets its cookies a moment after it runs. Clearing once would leave
     that cookie behind for two years, so the jar is swept for a few seconds
     after a withdrawal and the sweep stops as soon as analytics is allowed
     again. */
  var sweepTimer = null;
  var sweepCount = 0;

  function sweepCookies() {
    clearAnalyticsCookies();
    if (sweepCount >= 3) { sweepTimer = null; return; }
    sweepCount += 1;
    sweepTimer = setTimeout(sweepCookies, sweepCount === 1 ? 1000 : 2000);
  }

  function stopSweep() {
    if (sweepTimer) { clearTimeout(sweepTimer); sweepTimer = null; }
    sweepCount = 0;
  }

  /* Analytics is off until the reader allows it. A stored refusal is kept
     for good; a stored acceptance lasts 180 days; GPC always wins. */
  function allowed() { return !gpc && choice === true; }

  function update(value) {
    if (gpc && value) return;
    choice = value;
    try {
      localStorage.setItem(KEY, JSON.stringify({ analytics: value, updated: new Date().toISOString() }));
    } catch (e) {}
    if (value) stopSweep();
    else {
      sweepCount = 0;
      sweepCookies();
    }
    var banner = document.getElementById("consent-banner");
    if (banner) banner.remove();
    listeners.forEach(function (listener) { listener(allowed()); });
    if (typeof document !== "undefined" && typeof CustomEvent !== "undefined") {
      document.body.dispatchEvent(new CustomEvent("tb:consent-banner", {
        bubbles: true, detail: { visible: false }
      }));
    }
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
      '<p>Google Analytics 4 runs only if you allow it. You can change this at any time.</p>' +
      (gpc ? '<p>Your browser has Global Privacy Control enabled, so analytics cannot run here.</p>' : '') +
      '<div class="consent-actions">' +
      '<button class="btn btn--primary" type="button" id="cb-accept"' + (gpc ? ' disabled' : '') + '>Allow analytics</button>' +
      '<button class="btn btn--quiet" type="button" id="cb-reject">No thanks</button>' +
      '</div><p class="consent-note"><a href="' + base + 'cookies.html">Cookie Notice</a> · ' +
      '<a href="' + base + 'privacy.html">Privacy Policy</a></p></div>';
    var skip = document.querySelector(".skip-link");
    if (skip && skip.parentElement) skip.parentElement.insertBefore(banner, skip.nextSibling);
    else document.body.insertBefore(banner, document.body.firstChild);
    banner.querySelector("#cb-reject").addEventListener("click", function () { update(false); });
    banner.querySelector("#cb-accept").addEventListener("click", function () { update(true); });
    /* Deliberately no auto-focus: the skip link must be the first tab stop
       on a first visit, so the banner does not steal focus. */
    if (typeof document !== "undefined" && typeof CustomEvent !== "undefined") {
      document.body.dispatchEvent(new CustomEvent("tb:consent-banner", {
        bubbles: true, detail: { visible: true }
      }));
    }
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
