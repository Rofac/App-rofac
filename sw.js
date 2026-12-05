/* Cache de la app (sólo sus archivos). Los datos viven en Firebase o en el celular, no acá. */
const CACHE = 'ctrl-lic-1.1.0';
const ARCHIVOS = ['./', './index.html', './app.css', './app.js', './config.js', './xlsx.js', './manifest.webmanifest', './logo.png', './favicon.png', './icono-180.png', './icono-192.png', './icono-512.png', './icono-maskable.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ctrl-lic-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // Firebase y CDN: directo a la red
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).catch(() => caches.match('./index.html'))));
});
