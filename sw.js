// 오프라인 캐싱용 Service Worker. 배포 시 CACHE_VERSION 을 올리면 이전 캐시를 버린다.
const CACHE_VERSION = 'poketkium-v1';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './vendor/phaser-4.2.1.esm.min.js',
  './js/main.js',
  './js/state.js',
  './js/clock.js',
  './js/layout.js',
  './js/data/species.js',
  './js/data/palette.js',
  './js/data/help.js',
  './js/rules/config.js',
  './js/rules/timeSimulation.js',
  './js/rules/careActions.js',
  './js/rules/evolution.js',
  './js/ui/widgets.js',
  './js/scenes/BootScene.js',
  './js/scenes/ThemeSelectScene.js',
  './js/scenes/GameScene.js',
  './js/scenes/MiniGameScene.js',
  './js/scenes/HelpScene.js',
  './assets/room_bg.png',
  './assets/field_bg.png',
  './assets/minigame_bg.png',
  './assets/pokedex_frame.png',
  './assets/pokedex_slots.json',
  './assets/pet_room.png',
  './assets/pet_room.json',
  './assets/pet_field.png',
  './assets/pet_field.json',
  './assets/items_ui.png',
  './assets/items_ui.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// 캐시 우선, 없으면 네트워크. 네트워크로 받은 같은 출처 응답은 캐시에 넣는다.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
