import Phaser from '../vendor/phaser-4.2.1.esm.min.js';
import { BootScene } from './scenes/BootScene.js';
import { ThemeSelectScene } from './scenes/ThemeSelectScene.js';
import { GameScene } from './scenes/GameScene.js';
import { StarCatchScene } from './scenes/minigames/StarCatchScene.js';
import { FoodCatchScene } from './scenes/minigames/FoodCatchScene.js';
import { MemoryCardScene } from './scenes/minigames/MemoryCardScene.js';
import { BallBounceScene } from './scenes/minigames/BallBounceScene.js';
import { HelpScene } from './scenes/HelpScene.js';
import { EndingScene } from './scenes/EndingScene.js';
import { CSS } from './data/palette.js';
import { initClock } from './clock.js';
import { DPR, computeZoom } from './layout.js';

// --- 줌 / 더블탭 / 컨텍스트 메뉴 차단 -------------------------------------
['dblclick', 'contextmenu', 'gesturestart', 'gesturechange'].forEach((type) =>
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false }),
);
let lastTouchEnd = 0;
document.addEventListener(
  'touchend',
  (e) => {
    const t = Date.now();
    if (t - lastTouchEnd < 300) e.preventDefault();
    lastTouchEnd = t;
  },
  { passive: false },
);
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

// --- Service Worker ------------------------------------------------------------
// 로컬 개발 중(localhost)에는 캐시가 수정 사항을 가리므로 등록하지 않는다.
const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !isLocal) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  });
}

initClock();

// --- 세로 고정 ---------------------------------------------------------------
// 설치한 앱(standalone)이나 전체 화면에서는 방향을 잠글 수 있다. 일반 브라우저는 거부하므로
// 실패는 무시하고, 가로로 돌렸을 때는 styles.css 의 #rotate 안내가 게임을 가린다.
function lockPortrait() {
  try {
    const p = screen.orientation && screen.orientation.lock && screen.orientation.lock('portrait');
    if (p && p.catch) p.catch(() => {});
  } catch {
    /* 지원하지 않는 브라우저 */
  }
}
lockPortrait();
document.addEventListener('pointerdown', lockPortrait, { once: true });

const parent = document.getElementById('game');
const initial = computeZoom(parent.clientWidth || window.innerWidth, parent.clientHeight || window.innerHeight);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: CSS.cream,
  // 생성형 아트는 실제 픽셀 격자에 놓여 있지 않아 nearest 샘플링 시 줄무늬가 생긴다.
  // 그래서 기획서의 pixelArt:true 대신 선형 보간을 쓰고, 정지한 오브젝트는 정수 픽셀에 맞춘다.
  pixelArt: false,
  antialias: true,
  roundPixels: true,
  // 캔버스는 실제 표시 크기 x DPR 로 직접 맞춘다 (FIT 으로 늘리면 브라우저가 한 번 더 축소해 자글거린다)
  scale: {
    mode: Phaser.Scale.NONE,
    width: initial.width,
    height: initial.height,
    zoom: 1 / DPR,
  },
  input: { activePointers: 2 },
  scene: [BootScene, ThemeSelectScene, GameScene, HelpScene, EndingScene, StarCatchScene, FoodCatchScene, MemoryCardScene, BallBounceScene],
});

// 화면 크기가 바뀌면 캔버스 해상도와 모든 씬의 카메라를 다시 맞춘다
let resizeQueued = false;
function relayout() {
  resizeQueued = false;
  const size = computeZoom(parent.clientWidth, parent.clientHeight);
  if (size.width !== game.scale.width || size.height !== game.scale.height) {
    game.scale.resize(size.width, size.height);
    game.events.emit('kium-relayout');
  }
}
window.addEventListener('resize', () => {
  if (!resizeQueued) {
    resizeQueued = true;
    requestAnimationFrame(relayout);
  }
});

globalThis.__poketkium = game;
