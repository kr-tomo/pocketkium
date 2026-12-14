import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../data/palette.js';
import { SPECIES, THEMES } from '../data/species.js';
import { W, H } from '../layout.js';
import { setupCamera, text } from '../ui/widgets.js';

const ANIM_RATE = { idle: 2, jump: 5, eat: 3, sleep: 1, sick: 1.2, hatch: 3 };

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    setupCamera(this);
    const label = text(this, W / 2, H / 2 - 30, '포켓키움', 30, CSS.plum, { fontStyle: 'bold' });
    const sub = text(this, W / 2, H / 2 + 8, '불러오는 중...', 14, CSS.plum);
    const g = this.add.graphics();
    const drawBar = (p) => {
      g.clear();
      g.fillStyle(PALETTE.plum, 1);
      g.fillRoundedRect(W / 2 - 101, H / 2 + 29, 202, 16, 8);
      g.fillStyle(PALETTE.cream, 1);
      g.fillRoundedRect(W / 2 - 99, H / 2 + 31, 198, 12, 6);
      g.fillStyle(PALETTE.coral, 1);
      if (p > 0) g.fillRoundedRect(W / 2 - 99, H / 2 + 31, Math.max(12, 198 * p), 12, 6);
    };
    drawBar(0);
    this.load.on('progress', drawBar);
    this.load.on('complete', () => {
      label.destroy();
      sub.destroy();
      g.destroy();
    });

    this.load.setPath('./assets/');
    this.load.image('room_bg', 'room_bg.png');
    this.load.image('field_bg', 'field_bg.png');
    this.load.image('minigame_bg', 'minigame_bg.png');
    this.load.image('pokedex_frame', 'pokedex_frame.png');
    this.load.json('pokedex_slots', 'pokedex_slots.json');
    this.load.atlas('pet_room', 'pet_room.png', 'pet_room.json');
    this.load.atlas('pet_field', 'pet_field.png', 'pet_field.json');
    this.load.atlas('items_ui', 'items_ui.png', 'items_ui.json');
  }

  create() {
    // 종별 애니메이션 등록 (전역 애니메이션 매니저)
    for (const [id, sp] of Object.entries(SPECIES)) {
      const theme = THEMES[id.split('_')[0]];
      for (const [anim, frames] of Object.entries(sp.anims)) {
        this.anims.create({
          key: `${id}:${anim}`,
          frames: frames.map((frame) => ({ key: theme.atlas, frame })),
          frameRate: ANIM_RATE[anim] || 2,
          repeat: anim === 'hatch' || anim === 'jump' || anim === 'eat' ? 0 : -1,
          yoyo: anim === 'sick' || anim === 'sleep',
        });
      }
    }
    // 미니게임용 도형 텍스처
    this.makeStarTexture();
    this.makeBerryTexture();
    this.makeCoinTexture();
    this.scene.start('ThemeSelect');
  }

  makeStarTexture() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    const pts = [];
    const cx = 32;
    const cy = 32;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 28 : 13;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    g.fillStyle(PALETTE.lemon, 1);
    g.fillPoints(pts, true);
    g.lineStyle(3, PALETTE.plum, 1);
    g.strokePoints(pts, true);
    g.fillStyle(PALETTE.white, 0.8);
    g.fillCircle(cx - 7, cy - 6, 4);
    g.generateTexture('star', 64, 64);
    g.destroy();
  }

  makeBerryTexture() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(PALETTE.coral, 1);
    g.fillCircle(32, 36, 22);
    g.lineStyle(3, PALETTE.plum, 1);
    g.strokeCircle(32, 36, 22);
    g.fillStyle(PALETTE.mint, 1);
    g.fillEllipse(38, 14, 18, 10);
    g.lineStyle(2, PALETTE.plum, 1);
    g.strokeEllipse(38, 14, 18, 10);
    g.fillStyle(PALETTE.white, 0.7);
    g.fillCircle(24, 28, 5);
    g.generateTexture('berry', 64, 64);
    g.destroy();
  }

  makeCoinTexture() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(PALETTE.plum, 1);
    g.fillCircle(16, 16, 15);
    g.fillStyle(PALETTE.lemon, 1);
    g.fillCircle(16, 16, 12);
    g.lineStyle(2.5, PALETTE.plum, 1);
    g.strokeCircle(16, 16, 7);
    g.generateTexture('coin', 32, 32);
    g.destroy();
  }
}
