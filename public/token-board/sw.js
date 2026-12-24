// Token Board offline copy. The app is one page, so keeping that page (and the
// icon) lets a clinic open it even when the internet is down at opening time.
// Network first: a new version is picked up whenever the clinic is online.
const CACHE = 'tokenboard-v1';
const FILES = ['/token-board/app', '/favicon.svg', '/token-board/manifest.webmanifest', '/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = url.pathname.replace(/\.html$/, '');
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok && FILES.includes(key)) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
      return res;
    }).catch(() => caches.match(key).then(hit => hit || caches.match('/token-board/app')))
  );
});
