/* ==========================================================================
   DevstackIO Tools — service worker
   Caches the app shell for offline use and faster repeat visits.
   ========================================================================== */

("use strict");

var CACHE_NAME = "devstackio-v1";
var SHELL_URLs = [
  "/",
  "/index.html",
  "/about.html",
  "/all-tools.html",
  "/assets/css/base.css",
  "/assets/css/tool.css",
  "/assets/css/home.css",
  "/assets/css/page.css",
  "/assets/js/registry.js",
  "/assets/js/site.js",
  "/assets/js/toolkit.js",
  "/assets/js/lib/icons.js",
  "/assets/fonts/inter-tight-latin.woff2",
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
          if (name !== CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    })
  );
});

self.addEventListener("fetch", function (event) {
  var url = new URL(event.request.url);

  /* Never cache API calls — always go to the network. */
  if (url.pathname.indexOf("/api/") === 0) {
    event.respondWith(fetch(event.request));
    return;
  }

  /* HTML documents: network first, cache fallback. */
  if (event.request.mode === "navigate" || url.pathname.endsWith(".html")) {
    event.respondWith(
      fetch(event.request).catch(function () {
        return caches.match(event.request);
      })
    );
    return;
  }

  /* Static assets: cache first, network fallback. */
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (response) {
        return caches.open(CACHE_NAME).then(function (cache) {
          cache.put(event.request, response.clone());
          return response;
        });
      });
    })
  );
});
