/* Offline-ondersteuning.
   - Pagina (navigatie): eerst het netwerk, zodat een nieuwe versie altijd binnenkomt;
     zonder verbinding de bewaarde kopie.
   - Overige bestanden (met hash in de naam, veranderen nooit): eerst de cache.
   Verhoog VERSION als de lijst SHELL verandert (bijvoorbeeld een nieuwe afbeelding). */
const VERSION = 'pto-v4';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  // Oefenafbeeldingen: vooraf bewaard, zodat ze ook zonder bereik in de sportschool zichtbaar zijn.
  './exercises/bb_split.webp',
  './exercises/db_complex.webp',
  './exercises/db_incline.webp',
  './exercises/db_press.webp',
  './exercises/db_rdl.webp',
  './exercises/db_row.webp',
  './exercises/db_split.webp',
  './exercises/fr_bil.webp',
  './exercises/fr_ham.webp',
  './exercises/fr_kuit.webp',
  './exercises/fr_quad.webp',
  './exercises/fr_rug.webp',
  './exercises/goblet.webp',
  './exercises/groiner.webp',
  './exercises/hip_thrust.webp',
  './exercises/kll.webp',
  './exercises/kll_ham.webp',
  './exercises/lat_pull.webp',
  './exercises/leg_curl.webp',
  './exercises/mwgs.webp',
  './exercises/pallof.webp',
  './exercises/plank.webp',
  './exercises/pulley_row.webp',
  './exercises/quadrup.webp',
  './exercises/rev_fly.webp',
  './exercises/rollout.webp',
  './exercises/side_raise.webp',
  './exercises/squat_rot.webp',
  './exercises/wave_fiets.webp',
  './exercises/woodchop.webp',
  './exercises/wu_cross.webp',
  './exercises/wu_roei.webp',
];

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
