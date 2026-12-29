// Офлайн. Після будь-якої зміни файлів збільште VERSION, інакше телефон показуватиме стару версію.
const VERSION = 'slova-5';
const FILES = ['./', 'style.css', 'core.js', 'store.js', 'app.js', 'train.js', 'modes.js', 'data.js', 'boot.js', 'manifest.webmanifest',
  'fonts/caveat-latin.woff2', 'fonts/caveat-cyrillic.woff2', 'fonts/onest-latin.woff2', 'fonts/onest-cyrillic.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-180.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('slova-') && k !== VERSION).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(VERSION).then(c => c.match(key)).then(r => r || fetch(e.request)));
});
