const CACHE_NAME = 'hymn-558-v3';
const ASSETS = [
  './',
  'index.html',
  'style.css?v=3',
  'app.js?v=3',
  'hymns.js',
  'topics.js',
  'manifest.json',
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

// HTML/JS/CSS는 네트워크 우선(업데이트 즉시 반영), 악보 이미지(.gif)는 캐시 우선(오프라인 빠른 로딩)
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
