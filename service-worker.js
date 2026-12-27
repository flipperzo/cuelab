/* service-worker.js: keeps CueLab on the device, so it opens without internet after the first visit.
   It only stores the app itself (the files listed below). Songs and settings are not here: they are in this device's own database (IndexedDB). */
const VERSION = 'cuelab-f2c3dead03';                       // changes with every new version of the app
const APP = ['./', 'manifest.json'], MORE = ['icon-180.png', 'icon-192.png', 'icon-512.png'];
const fresh = path => new Request(path, { cache: 'reload' });

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(VERSION);
  await c.addAll(APP.map(fresh));                     // without these the app can't open, so they have to arrive
  await Promise.allSettled(MORE.map(p => c.add(fresh(p))));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('cuelab-') && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));

/* the stored copy opens at once. Online, a newer one is fetched quietly and used the next time the app is opened */
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), home = new URL('./', self.registration.scope);
  if (e.request.method !== 'GET' || url.origin !== home.origin || !url.pathname.startsWith(home.pathname)) return;
  const page = e.request.mode === 'navigate', name = url.pathname.slice(home.pathname.length);
  if (page ? name && name !== 'index.html' : !APP.includes(name) && !MORE.includes(name)) return;
  const key = page ? './' : name;
  e.respondWith((async () => {
    const c = await caches.open(VERSION), old = await c.match(key);
    const next = fetch(key, { cache: 'no-cache' }).then(async r => { if (r.ok && !r.redirected) await c.put(key, r.clone()); return r; });
    if (!old) return next;
    e.waitUntil(next.catch(() => { /* offline: the stored copy is all there is, and all it needs */ }));
    return old;
  })());
});
