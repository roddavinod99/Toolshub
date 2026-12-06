/* ==========================================================================
   Devstackio Tools — unit tests: the keyboard-shortcut toggle

   WCAG 2.1 SC 2.1.4 (Character Key Shortcuts) asks for a mechanism to turn a
   single-character shortcut off. The site has one: a persisted toggle in the
   masthead, exposed as TB_keysEnabled() / TB_setKeys().

   These tests run the real site.js in a small browser stand-in, so they fail
   if the shipped code changes its mind about the contract:

   - no stored choice -> shortcuts on (the default is usable);
   - "off" -> shortcuts off;
   - any other stored value -> shortcuts on (a corrupt value must not lock
     the reader out of typing "/" into a form);
   - storage that throws -> shortcuts on (never break the page over it);
   - TB_setKeys writes or removes the key and announces the change.
   ========================================================================== */

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..", "..");
const SITE = path.join(ROOT, "assets", "js", "site.js");

/* Enough browser for site.js to load: the masthead is never built because
   the document is still "loading", so boot() does not run. */
function makeSite(options) {
  const settings = Object.assign({ stored: null, throwOnRead: false }, options || {});

  const storage = new Map();
  if (settings.stored !== null) storage.set("tb-keys", settings.stored);

  const events = [];

  const body = {
    getAttribute: function () { return ""; },
    dispatchEvent: function (event) { events.push(event); return true; },
    addEventListener: function () {}
  };

  const document = {
    readyState: "loading",
    body: body,
    documentElement: { getAttribute: function () { return null; }, setAttribute: function () {} },
    addEventListener: function () {},
    getElementById: function () { return null; },
    querySelector: function () { return null; }
  };

  const sandbox = {
    console: console,
    document: document,
    TB: { tools: [], catMap: {}, totals: { tools: 0 } },
    localStorage: {
      getItem: function (key) {
        if (settings.throwOnRead) throw new Error("storage blocked");
        return storage.has(key) ? storage.get(key) : null;
      },
      setItem: function (key, value) { storage.set(key, String(value)); },
      removeItem: function (key) { storage.delete(key); }
    },
    CustomEvent: function (type, init) {
      this.type = type;
      this.bubbles = !!(init && init.bubbles);
      this.detail = init ? init.detail : null;
    }
  };
  sandbox.window = sandbox;
  sandbox.window.addEventListener = function () {};

  const context = vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(SITE, "utf8"), context, { filename: "assets/js/site.js" });

  return {
    sandbox: sandbox,
    storage: storage,
    events: events
  };
}

test("the shortcuts are on when nothing is stored", () => {
  const site = makeSite();
  assert.equal(site.sandbox.TB_keysEnabled(), true);
});

test('a stored "off" turns the shortcuts off', () => {
  const site = makeSite({ stored: "off" });
  assert.equal(site.sandbox.TB_keysEnabled(), false);
});

test("any other stored value leaves the shortcuts on", () => {
  assert.equal(makeSite({ stored: "on" }).sandbox.TB_keysEnabled(), true);
  assert.equal(makeSite({ stored: "" }).sandbox.TB_keysEnabled(), true);
  assert.equal(makeSite({ stored: "OFF" }).sandbox.TB_keysEnabled(), true);
  assert.equal(makeSite({ stored: "0" }).sandbox.TB_keysEnabled(), true);
});

test("storage that throws leaves the shortcuts on", () => {
  const site = makeSite({ throwOnRead: true });
  assert.equal(site.sandbox.TB_keysEnabled(), true);
});

test("TB_setKeys(false) stores the refusal and announces the change", () => {
  const site = makeSite();
  site.sandbox.TB_setKeys(false);
  assert.equal(site.storage.get("tb-keys"), "off");
  assert.equal(site.sandbox.TB_keysEnabled(), false);

  const event = site.events[site.events.length - 1];
  assert.ok(event, "a tb:keys event should be dispatched");
  assert.equal(event.type, "tb:keys");
  assert.equal(event.bubbles, true);
});

test("TB_setKeys(true) removes the stored refusal", () => {
  const site = makeSite({ stored: "off" });
  site.sandbox.TB_setKeys(true);
  assert.equal(site.storage.has("tb-keys"), false);
  assert.equal(site.sandbox.TB_keysEnabled(), true);
});
