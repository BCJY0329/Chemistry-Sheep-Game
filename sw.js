/* Service worker: lets the installed app open and play with no internet.
   When you change any game file, bump VERSION so phones download the update. */
var VERSION = 'chemsheep-v53';
var FILES = [
  './', './index.html', './manifest.webmanifest', './css/styles.css', './fonts/baloo-2-800.woff2', './fonts/lilita-one-400.woff2', './fonts/ibm-plex-mono-600.woff2',
  './js/data.js', './js/engine.js', './js/deco.js', './js/scene.js', './js/chem.js', './js/snapeco.js', './js/festive.js', './js/molview.js', './js/quiz.js', './js/cloud.js', './js/vision.js', './js/draw.js', './js/flashpics.js', './js/plush.js', './js/lab.js', './js/labdata.js', './js/labplay.js', './js/me.js', './icons/share-qr.svg', './js/notespics.js', './js/study.js', './js/ui.js',
  './notes/acylchloride-1.svg', './notes/acylchloride-2.svg', './notes/alcohol-1.svg', './notes/alcohol-2.svg', './notes/aldehyde-1.svg', './notes/aldehyde-2.svg', './notes/alkane-1.svg', './notes/alkane-2.svg', './notes/alkene-1.svg', './notes/alkene-2.svg', './notes/alkyne-1.svg', './notes/alkyne-2.svg', './notes/amide-1.svg', './notes/amide-2.svg', './notes/amine-1.svg', './notes/amine-2.svg', './notes/anhydride-1.svg', './notes/anhydride-2.svg', './notes/arene-1.svg', './notes/arene-2.svg', './notes/carboxylic-1.svg', './notes/carboxylic-2.svg', './notes/ester-1.svg', './notes/ester-2.svg', './notes/ether-1.svg', './notes/ether-2.svg', './notes/haloalkane-1.svg', './notes/haloalkane-2.svg', './notes/ketone-1.svg', './notes/ketone-2.svg', './notes/nitrile-1.svg', './notes/nitrile-2.svg', './notes/phenol-1.svg', './notes/phenol-2.svg',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* Network first (so updates show up when online), falling back to the saved copy offline. */
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;  // weather lookups go straight to the network, never cached
  if (e.request.headers.has('range') || /\/music\//.test(new URL(e.request.url).pathname)) return;   // music streams straight from the network
  e.respondWith(
    fetch(e.request).then(function (res) {
      if (res && res.ok && new URL(e.request.url).origin === location.origin) {
        var copy = res.clone();
        caches.open(VERSION).then(function (c) { c.put(e.request, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(e.request, { ignoreSearch: true }).then(function (hit) { return hit || caches.match('./index.html'); });
    })
  );
});
