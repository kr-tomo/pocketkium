// 상점 오버레이 (컨셉 아트: proposal/shop_ui_concept.png)
// "사기" 탭: 아이템 6종 카드 2열 x 3행. 카드를 누르면 배경에서 놓을 자리를 고른다.
// "내 배치" 탭: 놓인 아이템의 남은 수명·효과와 치우기.
import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../data/palette.js';
import { CONFIG } from '../rules/config.js';
import { DECOR_ITEMS, DECOR_BY_ID, EFFECT_KINDS, effectLines, decorFactor, decorAt, decorModifiers, slotsOpen } from '../rules/decor.js';
import { W } from '../layout.js';
import { text, button, fitInto, dim } from './widgets.js';

export const GOOD_COLOR = '#3f8f6b';
const PANEL_X = 20;
const PANEL_W = W - 40;
const PANEL_Y = 100;
const PANEL_H = 512;
const DEPTH = 600;

/**
 * @param scene  GameScene
 * @param opts   { tab, onClose(), onPick(kind), onRemove(slot) }
 */
export function openShop(scene, { tab = 'buy', onClose, onPick, onRemove }) {
  const items = [];
  let body = [];
  const close = () => {
    items.forEach((o) => o.destroy());
    body.forEach((o) => o.destroy());
    onClose && onClose();
  };
  const add = (o) => (items.push(o), o);

  add(dim(scene, 0.55, close).setDepth(DEPTH));
  // 패널 + 머리
  const g = add(scene.add.graphics().setDepth(DEPTH + 1));
  g.fillStyle(PALETTE.plum, 0.2).fillRoundedRect(PANEL_X, PANEL_Y + 5, PANEL_W, PANEL_H, 18);
  g.fillStyle(PALETTE.cream, 1).fillRoundedRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H, 18);
  g.lineStyle(3, PALETTE.plum, 1).strokeRoundedRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H, 18);
  g.fillStyle(PALETTE.peach, 1).fillRoundedRect(PANEL_X + 10, PANEL_Y + 100, PANEL_W - 20, PANEL_H - 110, 12);
  add(button(scene, PANEL_X + 44, PANEL_Y + 32, 64, 44, { label: '닫기', fill: PALETTE.cream, labelSize: 14, onTap: close }).setDepth(DEPTH + 2));
  add(text(scene, W / 2, PANEL_Y + 32, '상점', 22, CSS.plum, { fontStyle: 'bold' }).setDepth(DEPTH + 2));
  add(scene.add.image(PANEL_X + PANEL_W - 78, PANEL_Y + 32, 'coin').setDisplaySize(26, 26).setDepth(DEPTH + 2));
  const coinText = add(text(scene, PANEL_X + PANEL_W - 60, PANEL_Y + 32, '', 19, CSS.plum, { fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(DEPTH + 2));

  // 탭 (폴더 모양)
  const tabW = (PANEL_W - 30) / 2;
  const tabs = {};
  const makeTab = (id, x) => {
    const c = scene.add.container(x + tabW / 2, PANEL_Y + 80).setDepth(DEPTH + 2);
    const tg = scene.add.graphics();
    const label = text(scene, 0, 2, '', 16, CSS.plum, { fontStyle: 'bold' });
    c.add([tg, label]);
    c.setSize(tabW, 44);
    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, tabW, 44), Phaser.Geom.Rectangle.Contains);
    c.on('pointerup', () => render(id));
    c.draw = (active, str) => {
      tg.clear();
      tg.fillStyle(active ? PALETTE.peach : PALETTE.creamDark, 1);
      tg.fillRoundedRect(-tabW / 2, -20, tabW, 44, 12);
      tg.lineStyle(2.5, PALETTE.plum, active ? 1 : 0.5);
      tg.strokeRoundedRect(-tabW / 2, -20, tabW, 44, 12);
      label.setText(str).setAlpha(active ? 1 : 0.65);
    };
    tabs[id] = add(c);
  };
  makeTab('buy', PANEL_X + 10);
  makeTab('mine', PANEL_X + 20 + tabW);

  const render = (id) => {
    const s = scene.state;
    body.forEach((o) => o.destroy());
    body = [];
    coinText.setText(String(s.coins));
    const placed = (s.decor || []).length;
    tabs.buy.draw(id === 'buy', '사기');
    tabs.mine.draw(id === 'mine', `내 배치 (${placed}/${slotsOpen(s)})`);
    if (id === 'buy') renderBuy();
    else renderMine();
  };

  const renderBuy = () => {
    const s = scene.state;
    const gap = 8;
    const cw = (PANEL_W - 20 - gap * 3) / 2;
    const ch = 124;
    DECOR_ITEMS.forEach((d, i) => {
      const x = PANEL_X + 10 + gap + (i % 2) * (cw + gap);
      const y = PANEL_Y + 112 + Math.floor(i / 2) * (ch + gap);
      body.push(itemCard(scene, d, x, y, cw, ch, s.coins >= d.price, () => {
        if (s.coins < d.price) {
          scene.flashMessage(`코인이 부족해요 (${d.price} 필요)`);
          return;
        }
        close();
        onPick(d.id);
      }));
    });
  };

  const renderMine = () => {
    const s = scene.state;
    const rowH = 104;
    for (let slot = 0; slot < CONFIG.DECOR_SLOTS; slot++) {
      const y = PANEL_Y + 112 + slot * (rowH + 8);
      const x = PANEL_X + 20;
      const w = PANEL_W - 40;
      const rg = scene.add.graphics().setDepth(DEPTH + 2);
      rg.fillStyle(PALETTE.white, 1).fillRoundedRect(x, y, w, rowH, 12);
      rg.lineStyle(2, PALETTE.plum, 0.8).strokeRoundedRect(x, y, w, rowH, 12);
      body.push(rg);
      body.push(text(scene, x + 12, y + 14, `자리 ${slot + 1}`, 11, CSS.plum, { align: 'left' }).setOrigin(0, 0.5).setAlpha(0.6).setDepth(DEPTH + 3));
      const p = decorAt(s, slot);
      if (!p && slot >= slotsOpen(s)) {
        body.push(text(scene, x + w / 2, y + rowH / 2, `🔒 ${slot === 1 ? '어린이' : '청소년'}가 되면 열려요`.replace('청소년가', '청소년이'), 13, CSS.plum).setAlpha(0.5).setDepth(DEPTH + 3));
        continue;
      }
      if (!p) {
        body.push(text(scene, x + w / 2, y + rowH / 2, '빈 자리 · "사기" 에서 골라 놓아요', 13, CSS.plum).setAlpha(0.6).setDepth(DEPTH + 3));
        continue;
      }
      const d = DECOR_BY_ID[p.kind];
      const half = decorFactor(p) < 1;
      const img = scene.add.image(x + 46, y + 58, 'decor', d.frame).setDepth(DEPTH + 3);
      fitInto(img, 64, 64);
      if (half) img.setAlpha(0.7);
      body.push(img);
      body.push(text(scene, x + 92, y + 26, d.name, 15, CSS.plum, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0.5).setDepth(DEPTH + 3));
      // 수명 막대
      const ratio = Math.max(0, p.leftMin / p.lifeMin);
      const bw = 120;
      const bar = scene.add.graphics().setDepth(DEPTH + 3);
      bar.fillStyle(PALETTE.plum, 1).fillRoundedRect(x + 91, y + 43, bw + 2, 12, 6);
      bar.fillStyle(PALETTE.cream, 1).fillRoundedRect(x + 92, y + 44, bw, 10, 5);
      bar.fillStyle(half ? PALETTE.coral : PALETTE.mint, 1).fillRoundedRect(x + 92, y + 44, Math.max(10, bw * ratio), 10, 5);
      body.push(bar);
      const hours = Math.ceil(p.leftMin / 60);
      body.push(text(scene, x + 92, y + 70, `남은 수명 ${Math.round(ratio * 100)}% (약 ${hours}시간)`, 11, CSS.plum, { align: 'left' }).setOrigin(0, 0.5).setDepth(DEPTH + 3));
      body.push(
        text(scene, x + 92, y + 88, half ? '낡아서 효과 절반' : '효과 그대로', 11, half ? CSS.coralDark : GOOD_COLOR, { fontStyle: 'bold', align: 'left' })
          .setOrigin(0, 0.5)
          .setDepth(DEPTH + 3),
      );
      body.push(button(scene, x + w - 44, y + rowH / 2, 64, 48, { label: '치우기', fill: PALETTE.creamDark, labelSize: 13, onTap: () => onRemove(slot, () => render('mine')) }).setDepth(DEPTH + 3));
    }
    // 지금 적용 중인 효과 합계
    const mods = decorModifiers(s);
    const parts = Object.entries(mods)
      .filter(([, v]) => Math.abs(v) > 1e-9)
      .map(([k, v]) => `${EFFECT_KINDS[k].name} ${v > 0 ? '+' : ''}${Math.round(v * 100)}%${Math.abs(v) >= CONFIG.DECOR_EFFECT_CAP - 1e-9 ? '(최대)' : ''}`);
    body.push(
      text(scene, W / 2, PANEL_Y + PANEL_H - 34, parts.length ? `적용 중: ${parts.join(' · ')}` : '적용 중인 효과가 없어요', 11, CSS.plum, { wordWrap: { width: PANEL_W - 40 } })
        .setDepth(DEPTH + 3)
        .setAlpha(0.85),
    );
  };

  render(tab);
  return { close, render };
}

/** 사기 탭의 아이템 카드 (카드 전체가 누르는 영역) */
function itemCard(scene, d, x, y, w, h, affordable, onTap) {
  const c = scene.add.container(x + w / 2, y + h / 2).setDepth(DEPTH + 2);
  const g = scene.add.graphics();
  g.fillStyle(PALETTE.plum, 0.15).fillRoundedRect(-w / 2, -h / 2 + 4, w, h, 14);
  g.fillStyle(PALETTE.white, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
  g.lineStyle(2.5, PALETTE.plum, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
  c.add(g);
  c.add(text(scene, 0, -h / 2 + 16, d.name, 15, CSS.plum, { fontStyle: 'bold' }));
  const img = scene.add.image(-w / 2 + 36, -4, 'decor', d.frame);
  fitInto(img, 58, 52);
  c.add(img);
  const lines = effectLines(d);
  const lx = -w / 2 + 70;
  const maxW = w / 2 - lx - 6; // 카드 오른쪽 안쪽까지
  const fit = (t) => (t.width > maxW ? t.setScale(maxW / t.width) : t);
  lines.forEach((l, i) => {
    c.add(fit(text(scene, lx, -h / 2 + 34 + i * 14, `${l.good ? '▼' : '▲'}${l.text}`, 11, l.good ? GOOD_COLOR : CSS.coralDark, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0.5)));
  });
  c.add(text(scene, lx, -h / 2 + 34 + lines.length * 14, `${d.lifeHours}시간`, 11, CSS.plum, { align: 'left' }).setOrigin(0, 0.5).setAlpha(0.75));
  // 가격 알약
  const pg = scene.add.graphics();
  pg.fillStyle(affordable ? PALETTE.mint : PALETTE.creamDark, 1).fillRoundedRect(-40, h / 2 - 30, 80, 24, 12);
  pg.lineStyle(2, PALETTE.plum, affordable ? 1 : 0.4).strokeRoundedRect(-40, h / 2 - 30, 80, 24, 12);
  c.add(pg);
  c.add(text(scene, -8, h / 2 - 18, String(d.price), 14, CSS.plum, { fontStyle: 'bold' }).setAlpha(affordable ? 1 : 0.5));
  c.add(scene.add.image(18, h / 2 - 18, 'coin').setDisplaySize(16, 16).setAlpha(affordable ? 1 : 0.5));
  c.setSize(w, h);
  c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
  c.on('pointerdown', () => c.setScale(0.97));
  c.on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => {
    c.setScale(1);
    onTap();
  });
  return c;
}
