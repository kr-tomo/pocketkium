import Phaser from '../vendor/phaser-4.2.1.esm.min.js';
import { BootScene } from './scenes/BootScene.js';
import { ThemeSelectScene } from './scenes/ThemeSelectScene.js';
import { GameScene } from './scenes/GameScene.js';
import { MiniGameScene } from './scenes/MiniGameScene.js';
import { HelpScene } from './scenes/HelpScene.js';
import { CSS } from './data/palette.js';
import { initClock } from './clock.js';
import { W, H, DPR } from './layout.js';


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

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: CSS.cream,
  // 생성형 아트는 실제 픽셀 격자에 놓여 있지 않아 nearest 샘플링 시 줄무늬가 생긴다.
  // 그래서 기획서의 pixelArt:true 대신 선형 보간을 쓴다.
  pixelArt: false,
  antialias: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: W * DPR,
    height: H * DPR,
  },
  input: { activePointers: 2 },
  scene: [BootScene, ThemeSelectScene, GameScene, MiniGameScene, HelpScene],
});

globalThis.__poketkium = game;
