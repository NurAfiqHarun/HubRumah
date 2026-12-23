// Simpan halaman pembungkus supaya ikon tetap terbuka (dengan mesej) ketika tiada internet.
// Data Hub Rumah TIDAK disimpan di sini: app dalam bingkai datang terus daripada Google.
var CACHE = 'hubrumah-pwa-1';
var FAIL = ['./', 'manifest.webmanifest', 'icon-192.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FAIL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('hubrumah-pwa-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// Rangkaian dahulu, supaya versi baharu halaman terus digunakan; salinan simpanan hanya jika rangkaian gagal.
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(fetch(r).catch(function () {
    return caches.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true }).then(function (m) { return m || Response.error(); });
  }));
});
