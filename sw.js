// Service Worker: hält die App auf dem Gerät vor, damit sie auch ohne Internet startet.
// Eigene Rezepte speichert die App selbst (IndexedDB) – hier geht es nur um die App-Dateien.
// Bei jeder neuen Version CACHE hochzählen – dann lädt das iPad die neuen Dateien still im Hintergrund.
const CACHE = 'kochfuchs-v1.2.0';
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/kitchen.js', './js/recipes.js', './js/store.js', './js/timer.js', './js/speak.js', './js/team.js', './js/edit.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];

// Dateien immer frisch vom Server holen (cache: 'reload'), sonst landen nach einem Update
// alte Dateien aus dem Browser-Zwischenspeicher im neuen Cache (GitHub Pages erlaubt 10 Minuten).
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

// Nur eigene alte Stände löschen: Die anderen Apps unter derselben Internetadresse teilen sich diesen Speicher.
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('kochfuchs-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Erst aus dem Cache (schnell und offline), dann im Hintergrund aktualisieren.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request.url, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    return hit || (await net) || c.match('./index.html');
  }));
});
