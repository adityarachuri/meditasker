// MediTasker service worker.
// This file is a template: scripts/generate-sw.mjs replaces __BUILD_ID__
// at build time and writes the result to dist/sw.js (public/sw.js is no
// longer shipped, so the cache-busting id always changes per deploy).
//
// Caching strategy (fixes "site stops working after a redeploy" for
// returning visitors, where the old worker served a stale cached
// index.html cache-first and its hashed assets no longer existed):
//   - navigations (documents): network-first, cached index.html fallback
//   - /assets/* (content-hashed, immutable): cache-first
//   - everything else: network passthrough (no respondWith)
const BUILD_ID = '__BUILD_ID__';
const STATIC_CACHE = `meditasker-static-${BUILD_ID}`;
const PRECACHE_URLS = ['/', '/index.html', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        // Tolerate individual failures (e.g. /favicon.ico is not a real file)
        // so one missing asset can never abort installation.
        Promise.all(PRECACHE_URLS.map((url) => cache.add(url).catch(() => undefined)))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // Cache names are versioned per build, so every previous build's
      // caches (including the old unversioned v2.0.0 ones) are deleted here.
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name !== STATIC_CACHE)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigations: always try the network first so a new deploy is picked up
  // immediately; fall back to the cached shell only when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return response;
        })
        .catch(() =>
          caches.match('/index.html').then((cached) => cached || Response.error())
        )
    );
    return;
  }

  // Hashed build assets are immutable: safe to serve cache-first.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
    return;
  }

  // All other requests (api calls, images, fonts, ...): network passthrough.
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
