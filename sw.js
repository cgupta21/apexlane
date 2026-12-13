/* APEXLANE versioned service worker (GitHub Pages subdirectory safe) */
var CACHE_PREFIX = 'apexlane-pwa-';
var CACHE_VERSION = 'v1';
var CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

var ESSENTIAL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/fonts.css',
  './css/base.css',
  './css/menu.css',
  './css/panels.css',
  './css/hud.css',
  './css/touch.css',
  './css/responsive.css',
  './css/cinematic.css',
  './css/branding.css',
  './css/mobile.css',
  './libs/three.bundle.js',
  './js/error-handler.js',
  './js/ui/mobile-viewport.js',
  './js/ui/menu-navigation.js',
  './js/game.bundle.js',
  './assets/branding/favicon.svg',
  './assets/branding/favicon.png',
  './assets/branding/favicon.ico',
  './assets/branding/logo-horizontal.svg',
  './assets/branding/monogram.svg',
  './assets/branding/icon-192.png',
  './assets/branding/icon-512.png',
  './assets/branding/icon-192-maskable.png',
  './assets/branding/icon-512-maskable.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(
        ESSENTIAL_ASSETS.map(function (asset) {
          return fetch(new Request(asset, { cache: 'reload' })).then(function (res) {
            if (!res || !res.ok) throw new Error('Failed to cache ' + asset);
            return cache.put(asset, res);
          });
        })
      );
    }).then(function () {
      if (!self.registration.active) return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('message', function (event) {
  if (!event || !event.data || typeof event.data !== 'object') return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (!req || req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  var scopePath = new URL(self.registration.scope).pathname;
  if (url.pathname.indexOf(scopePath) !== 0) return;

  /* Never intercept dev/source/test/git paths or PeerJS signaling */
  var rel = url.pathname.slice(scopePath.length);
  if (/^(src\/|tests\/|scripts\/|\.git\/|README\.md)/.test(rel)) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (c) { c.put('./index.html', copy); }).catch(function () {});
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (cached) {
          return cached || caches.match('./');
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (res && res.ok && ESSENTIAL_ASSETS.indexOf('./' + rel) >= 0) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return res;
      });
    })
  );
});
