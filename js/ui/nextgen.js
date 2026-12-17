// 다음 세대 맞이하기: 테마 고르기 → 지금 친구를 가족 앨범에 남기고 → 코인을 물려받은 새 알로 시작.
// 엔딩 화면과 첫 화면에서 함께 쓴다.
import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../data/palette.js';
import { SPECIES, THEMES } from '../data/species.js';
import { createState, saveState, mergeDex, addFamily, mergeDexHard } from '../state.js';
import { endingSummary, familyEntry, nextGeneration, petName } from '../rules/legacy.js';
import { openNaming } from './naming.js';
import { BRANCH_NAME } from '../rules/evolution.js';
import { CONFIG } from '../rules/config.js';
import { difficultyName } from '../rules/difficulty.js';
import { now } from '../clock.js';
import { W, H } from '../layout.js';
import { text, panel, button, fitInto } from './widgets.js';

/** 새 세대 상태를 만들어 저장한다 */
export function startNextGeneration(save, theme, name = null) {
  const t = now();
  const summary = endingSummary(save, SPECIES[save.speciesId].name, t);
  addFamily(familyEntry(save, summary, t));
  mergeDex(save.discoveredIds);
  if (save.difficulty === 'hard') mergeDexHard([save.speciesId]);
  const child = nextGeneration(save, theme, t, createState, summary, name);
  saveState(child);
  return child;
}

/**
 * 다음 세대 맞이하기: 테마 고르기 → 새 알 이름 짓기 → 시작.
 * beforeStart(): 새 세대를 만들기 직전 (엔딩을 봤다고 적기 등), onStarted(child)
 */
export function nextGenerationFlow(scene, save, { beforeStart, onStarted } = {}) {
  const parentName = petName(save, SPECIES[save.speciesId].name);
  const pick = () =>
    openThemePicker(scene, save, (themeId) =>
      openNaming(scene, {
        title: '다음 세대 맞이하기',
        step: '② 새 알의 이름을 지어 주세요',
        sub: `${parentName}의 아이예요. 어떤 이름이 좋을까요?`,
        themeId,
        parent: save,
        parentName,
        okLabel: '맞이하기',
        onBack: pick,
        onDone: (name) => {
          if (beforeStart) beforeStart();
          const child = startNextGeneration(save, themeId, name);
          if (onStarted) onStarted(child);
        },
      }),
    );
  pick();
}

/** 테마 고르기 창. onPick(themeId) */
export function openThemePicker(scene, save, onPick, depth = 800) {
  const items = [];
  const close = () => items.forEach((o) => o.destroy());
  items.push(scene.add.rectangle(0, 0, W, H, PALETTE.indigo, 0.6).setOrigin(0).setDepth(depth).setInteractive());
  items.push(panel(scene, 16, 64, W - 32, 752, PALETTE.cream).setDepth(depth + 1));
  items.push(text(scene, W / 2, 98, '다음 세대 맞이하기', 20, CSS.plum, { fontStyle: 'bold' }).setDepth(depth + 2));
  const inherit = save.branch ? CONFIG.INHERIT[save.branch] : null;
  const inheritText = inherit
    ? inherit.happinessDecay
      ? `행복 감소 ${Math.round(inherit.happinessDecay * 100)}%`
      : inherit.coinBonus
        ? `놀이 코인 +${Math.round(inherit.coinBonus * 100)}%`
        : `친밀도 오름 +${Math.round(inherit.bondBonus * 100)}%`
    : '없음';
  items.push(
    text(scene, W / 2, 142, `물려받는 것: 코인 ${save.coins} · ${BRANCH_NAME[save.branch] || ''} 성향 (${inheritText})\n난이도 ${difficultyName(save.difficulty)} 그대로 · 지금 친구는 가족 앨범으로 가요 · 꾸미기 아이템은 남지 않아요`, 12, CSS.plum, {
      wordWrap: { width: W - 80 },
      lineSpacing: 4,
    }).setDepth(depth + 2),
  );
  items.push(text(scene, W / 2, 192, '새 알을 키울 곳을 골라 주세요', 14, CSS.plum, { fontStyle: 'bold' }).setDepth(depth + 2));
  themeGrid(scene, items, 210, depth + 2, (id) => {
    close();
    onPick(id);
  }, { cardH: 168 });
  items.push(button(scene, W / 2, 782, 160, 48, { label: '취소', fill: PALETTE.creamDark, labelSize: 15, onTap: close }).setDepth(depth + 2));
  return close;
}

/**
 * 테마 고르기 격자 (2열). 새 친구 맞이하기와 다음 세대 맞이하기가 함께 쓴다.
 * items 에 만든 것을 넣고, 카드를 누르면 onPick(themeId).
 */
export function themeGrid(scene, items, top, depth, onPick, { cardH = 178, gap = 10 } = {}) {
  const cw = (W - 64 - gap) / 2;
  Object.values(THEMES).forEach((theme, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const last = i === Object.keys(THEMES).length - 1 && i % 2 === 0;
    const cx = last ? W / 2 : 32 + cw / 2 + col * (cw + gap);
    const cy = top + cardH / 2 + row * (cardH + gap);
    const c = scene.add.container(cx, cy).setDepth(depth);
    const g = scene.add.graphics();
    g.fillStyle(PALETTE.plum, 0.16).fillRoundedRect(-cw / 2, -cardH / 2 + 4, cw, cardH, 14);
    g.fillStyle(PALETTE.white, 1).fillRoundedRect(-cw / 2, -cardH / 2, cw, cardH, 14);
    g.lineStyle(3, PALETTE.plum, 1).strokeRoundedRect(-cw / 2, -cardH / 2, cw, cardH, 14);
    c.add(g);
    // 배경 가운데 띠 (펫이 사는 바닥 쪽)
    const bh = cardH - 62;
    const bg = scene.add.image(0, 0, theme.bg);
    const fh = bg.frame.height;
    const band = 0.42;
    const top0 = 0.4;
    bg.setCrop(0, Math.round(fh * top0), bg.frame.width, Math.round(fh * band));
    bg.setScale((cw - 12) / bg.frame.width, bh / (fh * band));
    bg.setY(-cardH / 2 + 6 + bh / 2 - (top0 + band / 2 - 0.5) * fh * bg.scaleY);
    c.add(bg);
    const baby = scene.add.sprite(-cw / 4 + 4, -cardH / 2 + 6 + bh - 4, theme.atlas, SPECIES[`${theme.id}_baby`].scaleRef).setOrigin(0.5, 1);
    fitInto(baby, cw / 2 - 8, bh - 16);
    if (scene.anims.exists(`${theme.id}_baby:idle`)) baby.play(`${theme.id}_baby:idle`);
    const egg = scene.add.sprite(cw / 4 - 2, -cardH / 2 + 6 + bh - 4, theme.atlas, SPECIES[`${theme.id}_egg`].scaleRef).setOrigin(0.5, 1);
    fitInto(egg, cw / 3, bh * 0.55);
    c.add([baby, egg]);
    c.add(text(scene, 0, cardH / 2 - 40, theme.name, 15, CSS.plum, { fontStyle: 'bold' }));
    const desc = text(scene, 0, cardH / 2 - 18, theme.desc, 10, CSS.plum).setAlpha(0.75);
    desc.setScale(Math.min(1, (cw - 12) / Math.max(1, desc.width)));
    c.add(desc);
    c.setSize(cw, cardH);
    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, cw, cardH), Phaser.Geom.Rectangle.Contains);
    let pressed = false;
    c.on('pointerdown', () => {
      pressed = true;
      c.setScale(0.97);
    });
    c.on('pointerout', () => {
      pressed = false;
      c.setScale(1);
    });
    c.on('pointerup', () => {
      c.setScale(1);
      if (pressed) onPick(theme.id);
      pressed = false;
    });
    items.push(c);
  });
}
