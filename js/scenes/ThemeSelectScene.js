import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../data/palette.js';
import { SPECIES, THEMES, DEX_ORDER } from '../data/species.js';
import { createState, loadState, saveState, clearState, loadDex, mergeDex } from '../state.js';
import { now } from '../clock.js';
import { W, H } from '../layout.js';
import { setupCamera, text, panel, button, dim, formatAge, fitInto } from '../ui/widgets.js';

export class ThemeSelectScene extends Phaser.Scene {
  constructor() {
    super('ThemeSelect');
  }

  create() {
    setupCamera(this);
    this.add.rectangle(0, 0, W, H, PALETTE.cream).setOrigin(0);
    text(this, W / 2, 64, '포켓키움', 34, CSS.plum, { fontStyle: 'bold' });
    text(this, W / 2, 98, 'PoketKium · 손안의 작은 친구', 13, CSS.plum).setAlpha(0.7);
    this.helpButton();

    const save = loadState();
    if (save) {
      this.buildContinue(save);
    } else {
      this.buildThemeCards(130, '함께 지낼 친구를 골라 주세요');
    }
  }

  /** 오른쪽 위 도움말 사전 아이콘 */
  helpButton() {
    const x = W - 38;
    const y = 40;
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    const draw = (pressed) => {
      g.clear();
      g.fillStyle(PALETTE.plum, 0.18);
      g.fillCircle(0, 3, 22);
      g.fillStyle(PALETTE.lemon, 1);
      g.fillCircle(0, pressed ? 2 : 0, 22);
      g.lineStyle(3, PALETTE.plum, 1);
      g.strokeCircle(0, pressed ? 2 : 0, 22);
    };
    draw(false);
    c.add([g, text(this, 0, 0, '?', 24, CSS.plum, { fontStyle: 'bold' })]);
    c.add(text(this, 0, 36, '도움말', 11, CSS.plum, { fontStyle: 'bold' }));
    c.setSize(56, 64);
    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, 56, 64), Phaser.Geom.Rectangle.Contains);
    c.on('pointerdown', () => draw(true));
    c.on('pointerout', () => draw(false));
    c.on('pointerup', () => {
      draw(false);
      this.scene.start('Help', { returnTo: 'ThemeSelect' });
    });
  }

  buildContinue(save) {
    const theme = THEMES[save.theme];
    const sp = SPECIES[save.speciesId];
    const y = 130;
    panel(this, 24, y, W - 48, 250, PALETTE.white);
    text(this, W / 2, y + 26, '이어하기', 18, CSS.plum, { fontStyle: 'bold' });
    const bg = this.add.image(W / 2, y + 125, theme.bg).setDisplaySize(W - 60, 150);
    bg.setCrop(0, 380, 896, 520);
    const pet = this.add.sprite(W / 2, y + 190, theme.atlas, sp.scaleRef).setOrigin(0.5, 1);
    fitInto(pet, 140, 120);
    pet.play(`${save.speciesId}:idle`);
    text(this, W / 2, y + 222, `${sp.name} · ${theme.name} · ${formatAge(now() - save.createdAt)}째`, 13, CSS.plum);

    button(this, W / 2, y + 300, 220, 56, {
      label: '계속 키우기',
      fill: PALETTE.coral,
      labelSize: 17,
      onTap: () => this.scene.start('Game'),
    });
    button(this, W / 2, y + 372, 180, 48, {
      label: '새로 시작',
      fill: PALETTE.creamDark,
      labelSize: 14,
      onTap: () => this.confirmReset(save),
    });
    this.dexSummary(H - 60);
  }

  confirmReset(save) {
    const d = dim(this, 0.6);
    const items = [d];
    items.push(panel(this, 30, 300, W - 60, 190, PALETTE.cream).setDepth(501));
    items.push(
      text(this, W / 2, 340, '정말 새로 시작할까요?', 18, CSS.plum, { fontStyle: 'bold' }).setDepth(502),
      text(this, W / 2, 376, '지금 친구와의 기록은 사라져요.\n도감 기록은 남아요.', 14, CSS.plum).setDepth(502),
    );
    const close = () => items.forEach((i) => i.destroy());
    items.push(
      button(this, W / 2 - 70, 440, 120, 48, { label: '취소', fill: PALETTE.creamDark, onTap: close }).setDepth(502),
      button(this, W / 2 + 70, 440, 120, 48, {
        label: '새로 시작',
        fill: PALETTE.coral,
        onTap: () => {
          mergeDex(save.discoveredIds);
          clearState();
          this.scene.restart();
        },
      }).setDepth(502),
    );
  }

  buildThemeCards(y, title) {
    text(this, W / 2, y, title, 15, CSS.plum);
    let cy = y + 28;
    for (const theme of Object.values(THEMES)) {
      this.themeCard(theme, cy);
      cy += 280;
    }
    this.dexSummary(H - 40);
  }

  themeCard(theme, y) {
    const w = W - 48;
    const h = 258;
    const egg = SPECIES[`${theme.id}_egg`];
    const baby = SPECIES[`${theme.id}_baby`];
    const c = this.add.container(W / 2, y + h / 2);
    const g = this.add.graphics();
    g.fillStyle(PALETTE.plum, 0.18);
    g.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 18);
    g.fillStyle(PALETTE.white, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
    g.lineStyle(3, PALETTE.plum, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
    c.add(g);
    const bg = this.add.image(0, -h / 2 + 90, theme.bg).setDisplaySize(w - 16, 160);
    bg.setCrop(0, 330, 896, 620);
    c.add(bg);
    const pet = this.add.sprite(-60, -h / 2 + 160, theme.atlas, baby.scaleRef).setOrigin(0.5, 1);
    fitInto(pet, 110, 100);
    pet.play(`${theme.id}_baby:idle`);
    const eggS = this.add.sprite(50, -h / 2 + 158, theme.atlas, egg.scaleRef).setOrigin(0.5, 1);
    fitInto(eggS, 70, 70);
    eggS.play(`${theme.id}_egg:idle`);
    c.add([pet, eggS]);
    c.add(text(this, 0, h / 2 - 56, theme.name, 20, CSS.plum, { fontStyle: 'bold' }));
    c.add(text(this, 0, h / 2 - 30, theme.desc, 13, CSS.plum).setAlpha(0.75));
    c.setSize(w, h);
    // 컨테이너는 히트 테스트 시 displayOrigin(w/2,h/2) 이 더해지므로 (0,0,w,h) 가 중앙 정렬 영역이 된다
  c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
    c.on('pointerdown', () => c.setScale(0.98));
    c.on('pointerout', () => c.setScale(1));
    c.on('pointerup', () => {
      c.setScale(1);
      const state = createState(theme.id, now());
      saveState(state);
      this.scene.start('Game');
    });
  }

  dexSummary(y) {
    const dex = new Set(loadDex());
    const save = loadState();
    if (save) save.discoveredIds.forEach((i) => dex.add(i));
    const total = DEX_ORDER.room.length + DEX_ORDER.field.length;
    text(this, W / 2, y, `도감 ${dex.size} / ${total}`, 13, CSS.plum).setAlpha(0.6);
  }
}
