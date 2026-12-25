const CACHE_NAME = 'hymn-558-v11';
const ASSETS = [
  './',
  'index.html',
  'style.css?v=11',
  'app.js?v=11',
  'hymns.js',
  'topics.js',
  'manifest.json?v=8',
  'icon.png?v=8',
  'icon-192.png?v=8',
  'apple-touch-icon.png?v=8',
  'icon-maskable.png?v=8',
  'old_new_index/index.csv'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.hostname === 'localhost' || reqUrl.hostname === '127.0.0.1') return;
  const url = event.request.url;

  if (url.includes('.gif')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request).then((response) => {
      if (response.ok) {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
      }
      return response;
    }).catch(() => caches.match(event.request))
  );
});
