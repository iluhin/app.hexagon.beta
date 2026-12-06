const PREFIX = 'hexagon-beta-';
const VERSION = PREFIX + '2.0.0-beta.10';
const CORE = ['./', 'assets/app.css', 'assets/app.js', 'assets/engine.js', 'assets/ai-worker.js',
  'assets/appearance.js', 'assets/locale.js', 'assets/glass-scene.js', 'assets/vendor/liquid-glass.js',
  'assets/fonts/manrope-cyr.woff2', 'assets/fonts/manrope-lat.woff2',
  'assets/fonts/unbounded-cyr.woff2', 'assets/fonts/unbounded-lat.woff2',
  'assets/impulse/favicon.svg', 'assets/impulse/icon-192.png', 'assets/impulse/icon-512.png', 'assets/impulse/icon-maskable-512.png',
  'assets/impulse/logo.webp', 'assets/impulse/backdrop-plum.webp', 'assets/impulse/backdrop-midnight.webp', 'assets/impulse/backdrop-light.webp',
  'assets/impulse/glass-dark.svg', 'assets/impulse/glass-light.svg',
  'manifest.webmanifest', 'privacy.html'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(p => new Request(p, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (/\/(api\.php|update\.php|admin\/|data\/)/.test(url.pathname)) return;
  if (req.mode === 'navigate') {
    const root = new URL('./', self.location).pathname;
    const key = url.pathname === root || url.pathname === root + 'index.html' ? './' : req;
    e.respondWith(fetch(req).then(async r => {
      if (r.ok) await (await caches.open(VERSION)).put(key, r.clone());
      return r;
    }).catch(async () => (await (await caches.open(VERSION)).match(key)) || Response.error()));
    return;
  }
  e.respondWith(caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }).then(hit => {
    const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
    return hit || net.then(r => r || Response.error());
  })));
});
