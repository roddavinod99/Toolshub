/* ==========================================================================
   Devstackio Tools — unit tests: analytics choice and loader

   The production host runs GA4 by default (using the site agrees to the
   Terms). The reader can turn analytics off, and a Global Privacy Control
   signal keeps it off. These tests pin that boundary:

   - the consent module reports the effective state (default on, refusal off,
     GPC off, a refusal that does not quietly expire);
   - the loader starts once, stays off when the reader refuses, stops when
     the reader refuses after it started, and never runs off the production
     host;
   - the public notices describe the loader that actually ships.
   ========================================================================== */

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..", "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");

const GA_ID = "G-TLJG5X1F8F";
const PRODUCTION_HOST = "www.devstackio.com";
const DAY = 24 * 60 * 60 * 1000;

function daysAgo(days) {
  return new Date(Date.now() - days * DAY).toISOString();
}

/* A very small browser: enough DOM for the consent banner, a localStorage
   stand-in and a document.head that records the scripts the loader adds. */
function makeBrowser(options) {
  const settings = Object.assign(
    { hostname: PRODUCTION_HOST, gpc: false, stored: null },
    options || {}
  );

  const storage = new Map();
  if (settings.stored !== null) storage.set("tb-consent", settings.stored);

  const scripts = [];
  const subscribers = [];
  const windowListeners = {};
  const banner = { mounted: false, removed: false, html: "", buttons: {} };

  function makeButton(id) {
    return {
      id: id,
      handlers: {},
      addEventListener: function (type, fn) { this.handlers[type] = fn; },
      focus: function () {},
      click: function () { if (this.handlers.click) this.handlers.click(); }
    };
  }

  const bannerEl = {
    id: "consent-banner",
    className: "",
    attributes: {},
    setAttribute: function (key, value) { this.attributes[key] = value; },
    querySelector: function (selector) {
      const id = String(selector).replace("#", "");
      if (!banner.buttons[id]) banner.buttons[id] = makeButton(id);
      return banner.buttons[id];
    },
    contains: function () { return false; },
    remove: function () { banner.removed = true; banner.mounted = false; }
  };
  Object.defineProperty(bannerEl, "innerHTML", {
    get: function () { return banner.html; },
    set: function (value) { banner.html = String(value); }
  });

  const body = {
    firstChild: null,
    getAttribute: function () { return ""; },
    insertBefore: function () { banner.mounted = true; },
    contains: function () { return false; }
  };

  const document = {
    readyState: "complete",
    cookie: "",
    body: body,
    head: {
      appendChild: function (el) { scripts.push(el.src); }
    },
    createElement: function (tag) {
      if (String(tag).toLowerCase() === "section") return bannerEl;
      return { tagName: String(tag).toUpperCase(), src: "", async: false, setAttribute: function () {} };
    },
    getElementById: function (id) {
      return id === "consent-banner" && banner.mounted ? bannerEl : null;
    },
    addEventListener: function () {},
    querySelector: function () { return null; }
  };

  const sandbox = {
    console: console,
    location: { hostname: settings.hostname },
    navigator: { globalPrivacyControl: settings.gpc },
    document: document,
    localStorage: {
      getItem: function (key) { return storage.has(key) ? storage.get(key) : null; },
      setItem: function (key, value) { storage.set(key, String(value)); },
      removeItem: function (key) { storage.delete(key); }
    }
  };
  sandbox.window = sandbox;
  sandbox.window.addEventListener = function (type, fn) {
    (windowListeners[type] = windowListeners[type] || []).push(fn);
  };

  const context = vm.createContext(sandbox);

  return {
    sandbox: sandbox,
    context: context,
    storage: storage,
    scripts: scripts,
    banner: banner,
    subscribers: subscribers,
    run: function (file) { vm.runInContext(read(file), context, { filename: file }); },
    loadAll: function () {
      this.run("assets/js/consent.js");
      this.run("assets/js/analytics.js");
      return sandbox.TB_PRIVACY;
    },
    click: function (id) {
      const button = banner.buttons[id];
      if (!button) throw new Error("banner button not found: " + id);
      button.click();
    }
  };
}

/* ------------------------------------------------------------ consent state */

test("analytics runs by default when the reader has made no choice", () => {
  const browser = makeBrowser();
  const privacy = browser.loadAll();
  assert.equal(privacy.analyticsAllowed(), true);
  assert.equal(privacy.gpc, false);
});

test("a stored refusal keeps analytics off", () => {
  const browser = makeBrowser({
    stored: JSON.stringify({ analytics: false, updated: new Date().toISOString() })
  });
  const privacy = browser.loadAll();
  assert.equal(privacy.analyticsAllowed(), false);
});

test("a stored acceptance keeps analytics on", () => {
  const browser = makeBrowser({
    stored: JSON.stringify({ analytics: true, updated: new Date().toISOString() })
  });
  const privacy = browser.loadAll();
  assert.equal(privacy.analyticsAllowed(), true);
});

test("Global Privacy Control overrides a stored acceptance", () => {
  const browser = makeBrowser({
    gpc: true,
    stored: JSON.stringify({ analytics: true, updated: new Date().toISOString() })
  });
  const privacy = browser.loadAll();
  assert.equal(privacy.analyticsAllowed(), false);
  assert.equal(privacy.gpc, true);
});

test("a malformed choice falls back to the default", () => {
  const browser = makeBrowser({ stored: "{not json" });
  const privacy = browser.loadAll();
  assert.equal(privacy.analyticsAllowed(), true);
});

test("an expired acceptance falls back to the default", () => {
  const browser = makeBrowser({
    stored: JSON.stringify({ analytics: true, updated: daysAgo(200) })
  });
  const privacy = browser.loadAll();
  assert.equal(privacy.analyticsAllowed(), true);
});

test("a refusal is remembered even when the record is old", () => {
  const browser = makeBrowser({
    stored: JSON.stringify({ analytics: false, updated: daysAgo(400) })
  });
  const privacy = browser.loadAll();
  assert.equal(
    privacy.analyticsAllowed(),
    false,
    "a refusal must not quietly expire and turn analytics back on"
  );
});

test("turning analytics off is reported to subscribers and stored", () => {
  const browser = makeBrowser();
  const privacy = browser.loadAll();
  const seen = [];
  privacy.subscribe(function (allowed) { seen.push(allowed); });
  browser.click("cb-reject");
  assert.deepEqual(seen, [false]);
  assert.equal(privacy.analyticsAllowed(), false);
  const stored = JSON.parse(browser.storage.get("tb-consent"));
  assert.equal(stored.analytics, false);
});

test("keeping analytics on is reported to subscribers", () => {
  const browser = makeBrowser();
  const privacy = browser.loadAll();
  const seen = [];
  privacy.subscribe(function (allowed) { seen.push(allowed); });
  browser.click("cb-accept");
  assert.deepEqual(seen, [true]);
  assert.equal(privacy.analyticsAllowed(), true);
});

test("the banner says analytics runs by default instead of asking for permission", () => {
  const browser = makeBrowser();
  browser.loadAll();
  const html = browser.banner.html;
  assert.match(html, /runs on this site by default/i);
  assert.doesNotMatch(html, /with your permission/i);
  assert.match(html, /cookies\.html/);
  assert.match(html, /privacy\.html/);
});

/* ------------------------------------------------------------- ga4 loader */

test("GA4 loads gtag.js on the production host", () => {
  const browser = makeBrowser();
  browser.loadAll();
  assert.equal(browser.scripts.length, 1);
  assert.match(browser.scripts[0], /googletagmanager\.com\/gtag\/js/);
});

test("GA4 sets consent default to granted when no refusal and no GPC", () => {
  const browser = makeBrowser();
  browser.loadAll();
  const dataLayer = browser.sandbox.dataLayer;
  const consentDefault = dataLayer.find(call => call[0] === "consent" && call[1] === "default");
  assert.ok(consentDefault, "consent default command should be in dataLayer");
  assert.equal(consentDefault[2].analytics_storage, "granted");
  assert.equal(consentDefault[2].ad_storage, "denied");
  assert.equal(consentDefault[2].ad_user_data, "denied");
  assert.equal(consentDefault[2].ad_personalization, "denied");
});

test("GA4 sets consent default to denied when GPC is active", () => {
  const browser = makeBrowser({ gpc: true });
  browser.loadAll();
  const dataLayer = browser.sandbox.dataLayer;
  const consentDefault = dataLayer.find(call => call[0] === "consent" && call[1] === "default");
  assert.ok(consentDefault, "consent default command should be in dataLayer");
  assert.equal(consentDefault[2].analytics_storage, "denied");
});

test("GA4 sets consent default to denied when user has refused", () => {
  const browser = makeBrowser({
    stored: JSON.stringify({ analytics: false, updated: new Date().toISOString() })
  });
  browser.loadAll();
  const dataLayer = browser.sandbox.dataLayer;
  const consentDefault = dataLayer.find(call => call[0] === "consent" && call[1] === "default");
  assert.ok(consentDefault, "consent default command should be in dataLayer");
  assert.equal(consentDefault[2].analytics_storage, "denied");
});

test("GA4 does not load off the production host", () => {
  const browser = makeBrowser({ hostname: "127.0.0.1" });
  browser.loadAll();
  assert.equal(browser.scripts.length, 0);
});

test("turning analytics off after load updates consent to denied", () => {
  const browser = makeBrowser();
  browser.loadAll();
  const dataLayerBefore = browser.sandbox.dataLayer.length;
  browser.click("cb-reject");
  const dataLayer = browser.sandbox.dataLayer;
  const consentUpdate = dataLayer.find(call => call[0] === "consent" && call[1] === "update");
  assert.ok(consentUpdate, "consent update command should be in dataLayer after rejection");
  assert.equal(consentUpdate[2].analytics_storage, "denied");
});

test("keeping analytics on after refusal updates consent to granted", () => {
  const browser = makeBrowser({
    stored: JSON.stringify({ analytics: false, updated: new Date().toISOString() })
  });
  const privacy = browser.loadAll();
  /* Simulate the user clicking "Keep analytics on" - call setAnalytics directly since
     the banner isn't shown when there's already a stored refusal */
  privacy.setAnalytics(true);
  const dataLayer = browser.sandbox.dataLayer;
  const consentUpdate = dataLayer.find(call => call[0] === "consent" && call[1] === "update");
  assert.ok(consentUpdate, "consent update command should be in dataLayer after acceptance");
  assert.equal(consentUpdate[2].analytics_storage, "granted");
});

/* ------------------------------------------------------- public notices */

const NOTICES = [
  "privacy.html",
  "cookies.html",
  "about.html",
  "contact.html",
  "do-not-sell.html",
  "disclosures.html"
];

test("the public notices do not claim analytics is opt-in", () => {
  const offenders = [];
  NOTICES.forEach(function (file) {
    const text = read(file);
    if (/only after you\s+accept/i.test(text)) offenders.push(file + ": only after you accept");
    if (/opt-in\s+GA4/i.test(text)) offenders.push(file + ": opt-in GA4");
    if (/uses opt-in google analytics/i.test(text)) offenders.push(file + ": uses opt-in Google Analytics");
    if (/requires your analytics choice/i.test(text)) offenders.push(file + ": requires your analytics choice");
  });
  assert.deepEqual(offenders, [], "the notices must match the loader that ships");
});

test("the public notices say analytics runs by default on the production host", () => {
  const offenders = NOTICES.filter(function (file) {
    return !/runs by default|default to off|stays off|default and can be turned off|opt-out model/i.test(read(file));
  });
  assert.deepEqual(offenders, [], "every notice must describe the default-on model");
});
