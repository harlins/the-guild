// Menyimpan seluruh berkas game agar bisa dimainkan tanpa internet.
// VERSI diganti dengan commit saat deploy, sehingga setiap rilis memakai cache baru.
const PREFIX = 'wangsa-bandar-';
const CACHE = PREFIX + '__VERSI__';
const FILES = [
  'index.html',
  'icon.svg',
  'manifest.webmanifest',
  'css/style.css',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'js/data/careers.js',
  'js/data/goods.js',
  'js/data/names.js',
  'js/data/rivals.js',
  'js/main.js',
  'js/pwa.js',
  'js/save/store.js',
  'js/sim/map.js',
  'js/sim/market.js',
  'js/sim/move.js',
  'js/sim/rivals.js',
  'js/sim/rng.js',
  'js/sim/sim.js',
  'js/sim/skill.js',
  'js/ui/dom.js',
  'js/ui/ui.js',
  'js/world/kit.js',
  'js/world/models.js',
  'js/world/people.js',
  'js/world/town.js',
  'js/world/world.js',
  'vendor/three/addons/controls/MapControls.js',
  'vendor/three/addons/controls/OrbitControls.js',
  'vendor/three/build/three.core.js',
  'vendor/three/build/three.module.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

// Domain github.io dipakai bersama situs lain, jadi hanya cache milik game ini yang dihapus.
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => { if (e.data === 'pakai-versi-baru') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const key = request.mode === 'navigate' ? 'index.html' : request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key, { ignoreSearch: true })).then((hit) => hit ?? fetch(request)));
});
