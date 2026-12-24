// Token Board has been taken off the site. Browsers that installed the old
// offline copy fetch this file on their next visit: it deletes that copy and
// removes itself, so nothing of the old app keeps opening.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('tokenboard')).map(k => caches.delete(k)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach(c => c.navigate('/'));
  })());
});
