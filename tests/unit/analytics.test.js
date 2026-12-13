/* ==========================================================================
   Devstackio Tools — unit tests: analytics choice and loader

   Google Analytics 4 is opt-in. Nothing is sent to Google until the reader
   explicitly allows analytics in the banner, and the Google tag is not even
   loaded before that happens (Google's basic consent mode). These tests pin
   that boundary:

   - the consent module reports the effective state (no choice off, acceptance
     on, refusal off, GPC off, a refusal that does not quietly expire);
   - the loader stays unloaded until a grant, loads exactly once, reports the
     change when the reader withdraws, and never runs off the production host;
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

  /* A cookie jar: enough of the document.cookie contract to see a _ga
     cookie appear and disappear. */
  const jar = new Map();

  /* Timers the test can fire by hand, so the cookie sweep is deterministic. */
  const timers = [];

  const scripts = [];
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
    body: body,
    documentElement: {
      hasAttribute: function (name) {
        return name === "data-no-analytics" && settings.noAnalytics === true;
      }
    },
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
  Object.defineProperty(document, "cookie", {
    get: function () {
      return Array.from(jar, function (entry) { return entry[0] + "=" + entry[1]; }).join("; ");
    },
    set: function (value) {
      const parts = String(value).split(";");
      const first = parts[0].split("=");
      const name = first[0].trim();
      const val = first.slice(1).join("=");
      const expired = /max-age\s*=\s*0/i.test(value);
      if (expired) jar.delete(name);
      else jar.set(name, val);
    }
  });

  const sandbox = {
    console: console,
    location: { hostname: settings.hostname },
    navigator: { globalPrivacyControl: settings.gpc },
    document: document,
    localStorage: {
      getItem: function (key) { return storage.has(key) ? storage.get(key) : null; },
      setItem: function (key, value) { storage.set(key, String(value)); },
      removeItem: function (key) { storage.delete(key); }
    },
    setTimeout: function (fn, ms) { timers.push({ fn: fn, ms: ms, cancelled: false }); return timers.length; },
    clearTimeout: function (id) { const t = timers[id - 1]; if (t) t.cancelled = true; }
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
    jar: jar,
    /* Fire the pending timers, as if the delay had passed. */
    runTimers: function () {
      const pending = timers.filter(function (t) { return !t.cancelled; });
      timers.length = 0;
      pending.forEach(function (t) { t.fn(); });
    },
    setCookie: function (name, value) { document.cookie = name + "=" + value + "; path=/"; },
    getCookie: function (name) {
      const found = Array.from(jar, function (entry) { return entry[0] + "=" + entry[1]; })
        .find(function (c) { return c.split("=")[0] === name; });
      return found === undefined ? null : found.split("=").slice(1).join("=");
    },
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
    },
    consentCalls: function (kind) {
      return (sandbox.dataLayer || []).filter(function (call) {
        return call[0] === "consent" && call[1] === kind;
      });
    }
  };
}

/* ------------------------------------------------------------ consent state */

/* A page marked data-no-analytics is never measured: the tool pages that
   handle an Aadhaar or PAN image opt out, so not even a pageview reaches
   Google even when the reader allowed analytics elsewhere. */
test("a page marked data-no-analytics sends nothing at all", () => {
  const browser = makeBrowser({
    noAnalytics: true,
    stored: JSON.stringify({ analytics: true, updated: new Date().toISOString() })
  });
  browser.loadAll();
  assert.equal(browser.sandbox.dataLayer, undefined, "no dataLayer, no consent command, no tag");
  assert.equal(browser.sandbox.gtag, undefined, "no gtag function either");
  assert.deepEqual(browser.scripts, [], "no Google script was added");
});

test("the identity-document tool pages carry the opt-out", () => {
  ["tools/gov/aadhaar-masking.html", "tools/gov/pan-photo-resizer.html"].forEach(function (file) {
    assert.match(read(file), /<html [^>]*data-no-analytics/, file + " must opt out of analytics");
  });
});

test("analytics is off until the reader accepts", () => {
  const browser = makeBrowser();
  const privacy = browser.loadAll();
  assert.equal(privacy.analyticsAllowed(), false);
  assert.equal(privacy.gpc, false);
});

test("a stored refusal keeps analytics off", () => {
  const browser = makeBrowser({
    stored: JSON.stringify({ analytics: false, updated: new Date().toISOString() })
  });
  const privacy = browser.loadAll();
  assert.equal(privacy.analyticsAllowed(), false);
});

test("a stored acceptance turns analytics on", () => {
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

test("a Global Privacy Control signal is not stored as a refusal", () => {
  const browser = makeBrowser({ gpc: true });
  browser.loadAll();
  assert.equal(
    browser.storage.get("tb-consent"),
    undefined,
    "the signal can be switched off later; a stored refusal would outlive it"
  );
});

test("the banner is shown under Global Privacy Control, with the allow button disabled", () => {
  const browser = makeBrowser({ gpc: true });
  browser.loadAll();
  assert.ok(browser.banner.mounted, "the banner should still explain the signal");
  assert.match(browser.banner.html, /Global Privacy Control/i);
  assert.match(browser.banner.html, /id="cb-accept"[^>]*disabled/);
});

test("a malformed choice falls back to off", () => {
  const browser = makeBrowser({ stored: "{not json" });
  const privacy = browser.loadAll();
  assert.equal(privacy.analyticsAllowed(), false);
});

test("an expired acceptance falls back to off", () => {
  const browser = makeBrowser({
    stored: JSON.stringify({ analytics: true, updated: daysAgo(200) })
  });
  const privacy = browser.loadAll();
  assert.equal(privacy.analyticsAllowed(), false);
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

test("the banner asks for permission", () => {
  const browser = makeBrowser();
  browser.loadAll();
  const html = browser.banner.html;
  assert.match(html, /only if you allow it/i);
  assert.doesNotMatch(html, /runs on this site by default/i);
  assert.doesNotMatch(html, /turn it off at any time/i);
  assert.match(html, /cookies\.html/);
  assert.match(html, /privacy\.html/);
});

test("the banner's accept button is the primary action and reject is quiet", () => {
  const browser = makeBrowser();
  browser.loadAll();
  const html = browser.banner.html;
  const accept = /<button[^>]*id="cb-accept"[^>]*>[^<]*<\/button>/.exec(html);
  const reject = /<button[^>]*id="cb-reject"[^>]*>[^<]*<\/button>/.exec(html);
  assert.ok(accept, "no accept button");
  assert.ok(reject, "no reject button");
  assert.match(accept[0], /btn--primary/, "the accept button is not primary");
  assert.match(reject[0], /btn--quiet/, "the reject button is not quiet");
  assert.match(accept[0], /Allow analytics/i);
  assert.match(reject[0], /No thanks/i);
});

/* ------------------------------------------------------------- ga4 loader */

test("GA4 does not request gtag.js before consent", () => {
  const browser = makeBrowser();
  browser.loadAll();
  assert.equal(browser.scripts.length, 0);
});

test("GA4 requests gtag.js once after acceptance", () => {
  const browser = makeBrowser();
  browser.loadAll();
  browser.click("cb-accept");
  assert.equal(browser.scripts.length, 1);
  assert.match(browser.scripts[0], /googletagmanager\.com\/gtag\/js/);
  assert.match(browser.scripts[0], new RegExp(GA_ID));
});

test("GA4 requests gtag.js once for a returning reader who already accepted", () => {
  const browser = makeBrowser({
    stored: JSON.stringify({ analytics: true, updated: new Date().toISOString() })
  });
  browser.loadAll();
  assert.equal(browser.scripts.length, 1);
  assert.match(browser.scripts[0], /googletagmanager\.com\/gtag\/js/);
});

test("GA4 does not request gtag.js for a stored refusal", () => {
  const browser = makeBrowser({
    stored: JSON.stringify({ analytics: false, updated: new Date().toISOString() })
  });
  browser.loadAll();
  assert.equal(browser.scripts.length, 0);
});

test("GA4 does not request gtag.js when Global Privacy Control is active", () => {
  const browser = makeBrowser({ gpc: true });
  browser.loadAll();
  assert.equal(browser.scripts.length, 0);
});

test("consent default is denied", () => {
  const browser = makeBrowser();
  browser.loadAll();
  const dataLayer = browser.sandbox.dataLayer;
  const consentDefault = dataLayer.find(call => call[0] === "consent" && call[1] === "default");
  assert.ok(consentDefault, "consent default command should be in dataLayer");
  assert.equal(consentDefault[2].analytics_storage, "denied");
  assert.equal(consentDefault[2].ad_storage, "denied");
  assert.equal(consentDefault[2].ad_user_data, "denied");
  assert.equal(consentDefault[2].ad_personalization, "denied");
});

test("consent default is denied even for a reader who already accepted", () => {
  const browser = makeBrowser({
    stored: JSON.stringify({ analytics: true, updated: new Date().toISOString() })
  });
  browser.loadAll();
  const consentDefault = browser.sandbox.dataLayer.find(
    call => call[0] === "consent" && call[1] === "default"
  );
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
  browser.click("cb-accept");
  browser.click("cb-reject");
  const consentUpdate = browser.consentCalls("update").pop();
  assert.ok(consentUpdate, "consent update command should be in dataLayer after rejection");
  assert.equal(consentUpdate[2].analytics_storage, "denied");
});

test("keeping analytics on after refusal updates consent to granted", () => {
  const browser = makeBrowser({
    stored: JSON.stringify({ analytics: false, updated: new Date().toISOString() })
  });
  const privacy = browser.loadAll();
  /* The banner is not shown when there is already a stored refusal, so the
     choice is made through the public API the footer's control uses. */
  privacy.setAnalytics(true);
  const consentUpdate = browser.consentCalls("update").pop();
  assert.ok(consentUpdate, "consent update command should be in dataLayer after acceptance");
  assert.equal(consentUpdate[2].analytics_storage, "granted");
  assert.equal(browser.scripts.length, 1, "the Google tag loads on a grant");
});

test("the Google tag is loaded at most once", () => {
  const browser = makeBrowser();
  browser.loadAll();
  browser.click("cb-accept");
  browser.click("cb-reject");
  browser.click("cb-accept");
  assert.equal(browser.scripts.length, 1);
});

/* ------------------------------------------------------------- cookie jar */

test("withdrawing analytics removes the GA cookies", () => {
  const browser = makeBrowser();
  browser.loadAll();
  browser.setCookie("_ga", "GA1.1.1");
  browser.setCookie("_ga_TLJG5X1F8F", "GS2.1.1");
  browser.setCookie("theme", "dark");
  browser.click("cb-accept");
  browser.click("cb-reject");
  assert.equal(browser.getCookie("_ga"), null);
  assert.equal(browser.getCookie("_ga_TLJG5X1F8F"), null);
  assert.equal(browser.getCookie("theme"), "dark", "other cookies are left alone");
});

test("a cookie set while the Google tag is still loading is swept away", () => {
  const browser = makeBrowser();
  browser.loadAll();
  browser.click("cb-accept");
  browser.click("cb-reject");

  /* The tag finishes loading after the withdrawal and sets its cookie. */
  browser.setCookie("_ga", "GA1.1.late");
  assert.ok(browser.getCookie("_ga"), "the late cookie is set before the sweep runs");

  browser.runTimers();
  assert.equal(browser.getCookie("_ga"), null, "the sweep removes the late cookie");
});

test("the sweep stops once analytics is allowed again", () => {
  const browser = makeBrowser();
  browser.loadAll();
  browser.click("cb-accept");
  browser.click("cb-reject");
  browser.click("cb-accept");

  browser.setCookie("_ga", "GA1.1.kept");
  browser.runTimers();
  assert.ok(browser.getCookie("_ga"), "the cookie survives once analytics is allowed");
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

/* The notices are read as a browser renders them: the source wraps sentences
   across lines, and a phrase can straddle a line break. */
function noticeText(file) {
  return read(file).replace(/\s+/g, " ");
}

test("the public notices do not claim analytics runs by default", () => {
  const offenders = [];
  NOTICES.forEach(function (file) {
    const text = noticeText(file);
    /* "opt-out" on its own is legitimate here: the US state sale and sharing
       rights are a different thing from the analytics model. */
    if (/runs by default|default to off|stays off|default and can be turned off|opt-out model/i.test(text)) {
      offenders.push(file);
    }
  });
  assert.deepEqual(offenders, [], "every notice must describe the opt-in model");
});

test("every public notice says analytics runs only if the reader allows it", () => {
  const offenders = NOTICES.filter(function (file) {
    return !/only if you allow/i.test(noticeText(file));
  });
  assert.deepEqual(offenders, [], "every notice must say analytics is opt-in");
});

test("the cookie notice lists the GA cookies as set only after consent", () => {
  const text = noticeText("cookies.html");
  assert.match(text, /_ga/);
  assert.match(text, /_ga_<container>/);
  assert.match(text, /only after you allow analytics/i);
});
