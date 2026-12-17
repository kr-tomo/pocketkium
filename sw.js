// 오프라인 캐싱용 Service Worker. 배포 시 CACHE_VERSION 을 올리면 이전 캐시를 버린다.
const CACHE_VERSION = 'poketkium-v3';
// 앱 셸(코드)만 설치 때 미리 받는다. 이미지 에셋은 해상도 세트(s1/s15/s2/s3) 중 기기에 맞는 것만
// 처음 불러올 때 아래 fetch 핸들러가 캐시에 넣는다. 네 세트를 모두 받지 않기 위해서다.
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
  './js/rules/daycycle.js',
  './js/rules/minigames.js',
  './js/rules/decor.js',
  './js/rules/josa.js',
  './js/rules/bond.js',
  './js/rules/random.js',
  './js/rules/daily.js',
  './js/rules/events.js',
  './js/rules/rates.js',
  './js/rules/legacy.js',
  './js/rules/difficulty.js',
  './js/rules/marks.js',
  './js/rules/naming.js',
  './js/rules/hints.js',
  './js/ui/widgets.js',
  './js/ui/shop.js',
  './js/ui/nextgen.js',
  './js/ui/legacyDraw.js',
  './js/ui/nameplate.js',
  './js/ui/naming.js',
  './js/scenes/BootScene.js',
  './js/scenes/HomeScene.js',
  './js/scenes/GameScene.js',
  './js/scenes/minigames/BaseMiniGame.js',
  './js/scenes/minigames/StarCatchScene.js',
  './js/scenes/minigames/FoodCatchScene.js',
  './js/scenes/minigames/MemoryCardScene.js',
  './js/scenes/minigames/BallBounceScene.js',
  './js/scenes/HelpScene.js',
  './js/scenes/EndingScene.js',
  './assets/pokedex_slots.json',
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
