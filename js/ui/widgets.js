import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS, FONT } from '../data/palette.js';
import { W, H, ZOOM } from '../layout.js';

/**
 * 씬 카메라를 논리 좌표계(390x844)에 맞춘다. 모든 씬의 create() 첫 줄에서 호출.
 * 화면 크기가 바뀌면(kium-relayout) 다시 맞추고, 씬이 onRelayout() 을 가지면 함께 부른다.
 */
export function setupCamera(scene) {
  const cam = scene.cameras.main;
  const fit = () => {
    cam.setViewport(0, 0, scene.scale.width, scene.scale.height);
    cam.setZoom(ZOOM);
    cam.centerOn(W / 2, H / 2);
    if (scene.onRelayout) scene.onRelayout();
  };
  cam.setBackgroundColor(CSS.cream);
  fit();
  const game = scene.sys.game;
  game.events.on('kium-relayout', fit);
  scene.events.once('shutdown', () => game.events.off('kium-relayout', fit));
  return cam;
}

/** 캔버스 해상도에 맞춘 텍스트 해상도 */
export function textResolution() {
  return Math.max(1, ZOOM);
}

export function text(scene, x, y, str, size = 16, color = CSS.plum, extra = {}) {
  return scene.add
    .text(x, y, str, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color,
      resolution: textResolution(),
      align: 'center',
      ...extra,
    })
    .setOrigin(0.5);
}

/** 둥근 카드 패널 (테두리 Deep Plum) */
export function panel(scene, x, y, w, h, fill = PALETTE.cream, radius = 14, stroke = 3) {
  const g = scene.add.graphics();
  g.fillStyle(fill, 1);
  g.fillRoundedRect(x, y, w, h, radius);
  if (stroke > 0) {
    g.lineStyle(stroke, PALETTE.plum, 1);
    g.strokeRoundedRect(x, y, w, h, radius);
  }
  return g;
}

/**
 * 아이콘 + 라벨 버튼. 원점은 중앙. onTap 은 pointerup 시 호출.
 * 최소 터치 영역 48x48 보장.
 */
export function button(scene, x, y, w, h, { icon, iconSize = 40, label, fill = PALETTE.cream, onTap, labelSize = 13 }) {
  w = Math.max(48, w);
  h = Math.max(48, h);
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const draw = (f, pressed) => {
    g.clear();
    g.fillStyle(PALETTE.plum, 0.18);
    g.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, 14);
    g.fillStyle(f, 1);
    g.fillRoundedRect(-w / 2, -h / 2 + (pressed ? 3 : 0), w, h - (pressed ? 3 : 0), 14);
    g.lineStyle(3, PALETTE.plum, 1);
    g.strokeRoundedRect(-w / 2, -h / 2 + (pressed ? 3 : 0), w, h - (pressed ? 3 : 0), 14);
  };
  draw(fill, false);
  c.add(g);
  let img = null;
  if (icon) {
    img = scene.add.image(0, label ? -h / 2 + 10 + iconSize / 2 : 0, 'items_ui', icon);
    fitInto(img, iconSize, iconSize);
    c.add(img);
  }
  let lbl = null;
  if (label) {
    lbl = text(scene, 0, icon ? h / 2 - 16 : 0, label, labelSize, CSS.plum, { fontStyle: 'bold' });
    c.add(lbl);
  }
  c.setSize(w, h);
  // 컨테이너는 히트 테스트 시 displayOrigin(w/2,h/2) 이 더해지므로 (0,0,w,h) 가 중앙 정렬 영역이 된다
  c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
  c.enabled = true;
  c.on('pointerdown', () => {
    if (!c.enabled) return;
    draw(fill, true);
    c.setScale(0.97);
  });
  const release = () => {
    draw(fill, false);
    c.setScale(1);
  };
  c.on('pointerout', release);
  c.on('pointerup', () => {
    if (!c.enabled) return;
    release();
    onTap && onTap();
  });
  c.setEnabled = (v) => {
    c.enabled = v;
    c.setAlpha(v ? 1 : 0.45);
    return c;
  };
  c.setLabel = (s) => lbl && lbl.setText(s);
  c.setIcon = (f) => img && img.setFrame(f) && fitInto(img, iconSize, iconSize);
  return c;
}

/** 이미지를 w x h 박스 안에 비율 유지로 맞춘다 */
export function fitInto(img, w, h) {
  const s = Math.min(w / img.width, h / img.height);
  img.setScale(s);
  return img;
}

/** 스탯 바. set(value 0..100) */
export function bar(scene, x, y, w, h, color, depth = 41) {
  const bg = scene.add.graphics().setDepth(depth);
  bg.fillStyle(PALETTE.plum, 1);
  bg.fillRoundedRect(x - 1.5, y - 1.5, w + 3, h + 3, h / 2 + 1.5);
  bg.fillStyle(PALETTE.cream, 1);
  bg.fillRoundedRect(x, y, w, h, h / 2);
  const fg = scene.add.graphics().setDepth(depth);
  let last = -1;
  const api = {
    set(v) {
      v = Math.max(0, Math.min(100, v));
      if (Math.abs(v - last) < 0.5) return;
      last = v;
      fg.clear();
      const fw = Math.max(0, (w * v) / 100);
      if (fw > 0) {
        fg.fillStyle(v < 20 ? PALETTE.coralDark : color, 1);
        fg.fillRoundedRect(x, y, Math.max(fw, h), h, h / 2);
      }
    },
    destroy() {
      bg.destroy();
      fg.destroy();
    },
  };
  return api;
}

/** 화면 하단 중앙에 잠시 떠 있는 메시지 */
export function toast(scene, msg, y = 470, duration = 1800) {
  if (!scene.__toasts) scene.__toasts = [];
  scene.__toasts.forEach((t) => t.destroy());
  scene.__toasts = [];
  const t = text(scene, W / 2, y, msg, 15, CSS.cream, {
    backgroundColor: 'rgba(58,46,63,0.88)',
    padding: { x: 14, y: 8 },
    wordWrap: { width: W - 60 },
  }).setDepth(900);
  scene.__toasts.push(t);
  scene.tweens.add({ targets: t, y: y - 14, alpha: { from: 0, to: 1 }, duration: 180 });
  scene.time.delayedCall(duration, () => {
    scene.tweens.add({ targets: t, alpha: 0, duration: 250, onComplete: () => t.destroy() });
  });
  return t;
}

/** 알림을 차례로 보여 준다 (과제 완료·도장처럼 한꺼번에 여러 개 생길 때) */
export function notify(scene, msg, duration = 1700) {
  if (!scene.__notifyQ) scene.__notifyQ = [];
  scene.__notifyQ.push(msg);
  if (scene.__notifyBusy) return;
  const next = () => {
    const m = scene.__notifyQ.shift();
    if (m === undefined || !scene.sys.isActive()) {
      scene.__notifyBusy = false;
      return;
    }
    scene.__notifyBusy = true;
    toast(scene, m, 430, duration);
    scene.time.delayedCall(duration + 300, next);
  };
  next();
}

/** 전체 화면을 덮는 반투명 막. 아래 오브젝트로 입력이 내려가지 않는다. */
export function dim(scene, alpha = 0.55, onTap) {
  const r = scene.add.rectangle(0, 0, W, H, PALETTE.indigo, alpha).setOrigin(0).setDepth(500);
  r.setInteractive();
  if (onTap) r.on('pointerup', onTap);
  return r;
}

export function formatAge(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 60) return `${m}분`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}시간 ${m % 60}분`;
  return `${Math.floor(h / 24)}일 ${h % 24}시간`;
}
