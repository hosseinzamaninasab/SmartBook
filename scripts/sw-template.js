const VERSION = __VERSION__;
const FILES = __FILES__;
const prefix = 'smartbook-shell:' + self.registration.scope + ':';
const cacheName = prefix + VERSION;
const assets = new Set(FILES.map(path => new URL(path, self.registration.scope).href));
const start = new URL('./index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...assets].map(url => new Request(url, {cache:'reload'})));
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE') event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName);
    await Promise.all(names.slice(0,-1).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  const home = request.mode === 'navigate' &&
    (url.pathname === scope.pathname || url.pathname === new URL(start).pathname);
  if (!home && !assets.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(home ? start : request) || fetch(request);
  })());
});
