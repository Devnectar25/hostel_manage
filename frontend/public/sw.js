// Keeps the app shell available so the gate console opens without internet. API data is never cached.
const CACHE = 'hostel-shell-v2'; // v2 drops copies saved by v1, which could hold a page in place of a script
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.add('/')).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return;
  // Only real files are kept: a missing script answered with the app page must never be saved as that script.
  const html = (res) => (res.headers.get('content-type') ?? '').includes('text/html');
  const save = (key, page) => (res) => { if (res.ok && (page || !html(res))) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); } return res; };
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).then(save('/', true)).catch(() => caches.match('/')));
  else e.respondWith(caches.match(e.request).then((hit) => hit ?? fetch(e.request).then(save(e.request))));
});
