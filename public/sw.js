/* Offline-ondersteuning.
   - Pagina (navigatie): eerst het netwerk, zodat een nieuwe versie altijd binnenkomt;
     zonder verbinding de bewaarde kopie.
   - Overige bestanden (met hash in de naam, veranderen nooit): eerst de cache.
   Verhoog VERSION alleen als de lijst SHELL verandert. */
const VERSION = 'pto-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

const store = (request, response) => {
  if (response && response.ok) {
    const copy = response.clone();
    void caches.open(VERSION).then((cache) => cache.put(request, copy));
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => store('./index.html', response))
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./'))),
    );
    return;
  }

  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => store(request, response))));
});
