/* Copie des fichiers de l'app pour qu'elle s'ouvre vite et même sans réseau.
 * Toujours la version en ligne d'abord (mises à jour immédiates), la copie seulement sans réseau.
 * Les appels au Google Sheet ne passent pas par ici. */
var CACHE = 'nettoyage-v1';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(function (r) {
    var c = r.clone(); caches.open(CACHE).then(function (k) { k.put(e.request, c); });
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
