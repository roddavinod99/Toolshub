/* ==========================================================================
   DevstackIO Tools — service worker
   Caches the app shell for offline use and faster repeat visits.
   ========================================================================== */

"use strict";

var CACHE_NAME = "devstackio-shell-v2";
var SHELL_URLs = [
  "/",
  "/manifest.json",
  "/about.html",
  "/all-tools.html",
  "/assets/css/base.css",
  "/assets/css/tools.css",
  "/assets/css/home.css",
  "/assets/css/page.css",
  "/assets/js/registry.js",
  "/assets/js/site.js",
  "/assets/js/home.js",
  "/assets/js/consent.js",
  "/assets/js/analytics.js",
  "/assets/js/lib/icons.js",
  "/assets/fonts/inter-tight-latin.woff2",
  "/assets/fonts/jetbrains-mono-latin.woff2",
  "/assets/icons/icon-192.svg",
  "/assets/icons/icon-512.svg"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(SHELL_URLs);
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (cacheNames) {
      return Promise.all(
        cacheNames.map(function (name) {
          if (name !== CACHE_NAME && (name === "devstackio-v1" || name.startsWith("devstackio-shell-"))) {
            return caches.delete(name);
          }
        })
      );
    })
  );
});

self.addEventListener("fetch", function (event) {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin ||
      url.search || request.headers.has("range") || !SHELL_URLs.includes(url.pathname)) return;

  // Unfingerprinted assets must revalidate online. Preserve HTTP errors.
  event.respondWith(
    fetch(request).catch(async function () {
      const cached = await caches.match(request, { cacheName: CACHE_NAME });
      return cached || Response.error();
    })
  );
});

/* ------------------------------------------------- background sync */

/* Retry failed tool submissions when the reader comes back online.
   Chromium 75+. The page registers the sync tag; when the network
   returns, the sync event fires here and we retry pending work. */
self.addEventListener("sync", function (event) {
  if (event.tag === "sync-tool-data") {
    event.waitUntil(
      /* Signal any listening page clients to retry pending submissions. */
      self.clients.matchAll({ includeUncontrolled: true }).then(function (clients) {
        return Promise.all(clients.map(function (client) {
          return client.postMessage({ type: "sync-tool-data" });
        }));
      })
    );
  }
});
