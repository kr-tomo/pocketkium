// 다음 세대 맞이하기: 테마 고르기 → 지금 친구를 가족 앨범에 남기고 → 코인을 물려받은 새 알로 시작.
// 엔딩 화면과 첫 화면에서 함께 쓴다.
import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../data/palette.js';
import { SPECIES, THEMES } from '../data/species.js';
import { createState, saveState, mergeDex, addFamily } from '../state.js';
import { endingSummary, familyEntry, nextGeneration } from '../rules/legacy.js';
import { BRANCH_NAME } from '../rules/evolution.js';
import { CONFIG } from '../rules/config.js';
import { now } from '../clock.js';
import { W, H } from '../layout.js';
import { text, panel, button, fitInto } from './widgets.js';

/** 새 세대 상태를 만들어 저장한다 */
export function startNextGeneration(save, theme) {
  const t = now();
  const summary = endingSummary(save, SPECIES[save.speciesId].name, t);
  addFamily(familyEntry(save, summary, t));
  mergeDex(save.discoveredIds);
  const child = nextGeneration(save, theme, t, createState);
  saveState(child);
  return child;
}

/** 테마 고르기 창. onPick(themeId) */
export function openThemePicker(scene, save, onPick, depth = 800) {
  const items = [];
  const close = () => items.forEach((o) => o.destroy());
  items.push(scene.add.rectangle(0, 0, W, H, PALETTE.indigo, 0.6).setOrigin(0).setDepth(depth).setInteractive());
  items.push(panel(scene, 20, 120, W - 40, 560, PALETTE.cream).setDepth(depth + 1));
  items.push(text(scene, W / 2, 156, '다음 세대 맞이하기', 20, CSS.plum, { fontStyle: 'bold' }).setDepth(depth + 2));
  const inherit = save.branch ? CONFIG.INHERIT[save.branch] : null;
  const inheritText = inherit
    ? inherit.happinessDecay
      ? `행복 감소 ${Math.round(inherit.happinessDecay * 100)}%`
      : inherit.coinBonus
        ? `놀이 코인 +${Math.round(inherit.coinBonus * 100)}%`
        : `친밀도 오름 +${Math.round(inherit.bondBonus * 100)}%`
    : '없음';
  items.push(
    text(scene, W / 2, 196, `물려받는 것: 코인 ${save.coins} · ${BRANCH_NAME[save.branch] || ''} 성향 (${inheritText})\n지금 친구는 가족 앨범으로 가요. 꾸미기 아이템은 남지 않아요.`, 12, CSS.plum, {
      wordWrap: { width: W - 80 },
      lineSpacing: 4,
    }).setDepth(depth + 2),
  );
  items.push(text(scene, W / 2, 244, '새 알을 키울 곳을 골라 주세요', 14, CSS.plum, { fontStyle: 'bold' }).setDepth(depth + 2));
  Object.values(THEMES).forEach((theme, i) => {
    const y = 270 + i * 186;
    const c = scene.add.container(W / 2, y + 85).setDepth(depth + 2);
    const g = scene.add.graphics();
    g.fillStyle(PALETTE.white, 1).fillRoundedRect(-(W - 80) / 2, -85, W - 80, 170, 16);
    g.lineStyle(3, PALETTE.plum, 1).strokeRoundedRect(-(W - 80) / 2, -85, W - 80, 170, 16);
    c.add(g);
    const bg = scene.add.image(0, -20, theme.bg).setDisplaySize(W - 100, 110);
    bg.setCrop(0, Math.round(bg.frame.height * 0.33), bg.frame.width, Math.round(bg.frame.height * 0.5));
    const egg = scene.add.sprite(0, 30, theme.atlas, SPECIES[`${theme.id}_egg`].scaleRef).setOrigin(0.5, 1);
    fitInto(egg, 70, 70);
    c.add([bg, egg, text(scene, 0, 58, theme.name, 17, CSS.plum, { fontStyle: 'bold' })]);
    c.setSize(W - 80, 170);
    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, W - 80, 170), Phaser.Geom.Rectangle.Contains);
    c.on('pointerdown', () => c.setScale(0.98));
    c.on('pointerout', () => c.setScale(1));
    c.on('pointerup', () => {
      close();
      onPick(theme.id);
    });
    items.push(c);
  });
  items.push(button(scene, W / 2, 720, 160, 48, { label: '취소', fill: PALETTE.creamDark, labelSize: 15, onTap: close }).setDepth(depth + 2));
  return close;
}
