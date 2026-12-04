const CACHE_PREFIX = 'guia-telematica-v3-';
const CACHE_NAME = CACHE_PREFIX + '14';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg',
  './vendor/frappe-gantt/frappe-gantt.min.css',
  './vendor/frappe-gantt/frappe-gantt.min.js',
  './vendor/chartjs/chart.umd.min.js',
  './vendor/jspdf/jspdf.umd.min.js',
  './vendor/qrcode/qrcode.js',
  './vendor/shepherd/shepherd.css',
  './vendor/shepherd/theme.css',
  './vendor/shepherd/shepherd.mjs',
  './css/main.css',
  './css/components.css',
  './data/lineas-info.js',
  './data/sections-meta.js',
  './data/checklists.js',
  './js/storage.js',
  './js/scenario-adapter.js',
  './js/hydrate.js',
  './js/wizard.js',
  './js/gantt.js',
  './js/modals.js',
  './js/app.js',
  './js/tour.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((k) => (k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME) ? caches.delete(k) : null)
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isHtml = event.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
  if (isHtml) {
    event.respondWith(
      fetch(event.request)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return resp;
        })
        .catch(() => caches.match(event.request).then((c) => c || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        if (resp && resp.ok) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return resp;
      });
    })
  );
});
