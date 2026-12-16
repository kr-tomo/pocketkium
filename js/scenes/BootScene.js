import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../data/palette.js';
import { SPECIES, THEMES } from '../data/species.js';
import { W, H, assetSet, ASSET_SETS } from '../layout.js';
import { setupCamera, text } from '../ui/widgets.js';

const ANIM_RATE = { idle: 2, jump: 5, eat: 3, sleep: 1, sick: 1.2, hatch: 3, pose: 1.5 };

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

    // 화면 배율에 맞는 해상도 세트 하나만 불러온다
    this.assetSetName = assetSet();
    this.registry.set('assetSet', this.assetSetName);
    this.load.setPath('./assets/');
    this.load.json('pokedex_slots', 'pokedex_slots.json');
    this.load.setPath(`./assets/${this.assetSetName}/`);
    this.load.image('room_bg', 'room_bg.png');
    this.load.image('field_bg', 'field_bg.png');
    this.load.image('minigame_bg', 'minigame_bg.png');
    this.load.image('pokedex_frame', 'pokedex_frame.png');
    this.load.atlas('pet_room', 'pet_room.png', 'pet_room.json');
    this.load.atlas('pet_field', 'pet_field.png', 'pet_field.json');
    this.load.atlas('items_ui', 'items_ui.png', 'items_ui.json');
    this.load.atlas('decor', 'decor.png', 'decor.json');
    this.load.atlas('growth_ui', 'growth_ui.png', 'growth_ui.json');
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
    // 미니게임용 도형 텍스처. 고해상도 화면에서도 선명하도록 세트 배율만큼 크게 그린다.
    // 쓰는 쪽은 fitInto/setDisplaySize 로 논리 크기를 정하므로 배율과 무관하다.
    this.R = ASSET_SETS.find((x) => x.name === this.assetSetName).scale * 1.25;
    this.makeStarTexture();
    this.makeBerryTexture();
    this.makeCoinTexture();
    this.scene.start('ThemeSelect');
  }

  makeStarTexture() {
    const R = this.R;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    const pts = [];
    const cx = 32 * R;
    const cy = 32 * R;
    for (let i = 0; i < 10; i++) {
      const r = (i % 2 === 0 ? 28 : 13) * R;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    g.fillStyle(PALETTE.lemon, 1);
    g.fillPoints(pts, true);
    g.lineStyle(3 * R, PALETTE.plum, 1);
    g.strokePoints(pts, true);
    g.fillStyle(PALETTE.white, 0.8);
    g.fillCircle(cx - 7 * R, cy - 6 * R, 4 * R);
    g.generateTexture('star', Math.ceil(64 * R), Math.ceil(64 * R));
    g.destroy();
  }

  makeBerryTexture() {
    const R = this.R;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(PALETTE.coral, 1);
    g.fillCircle(32 * R, 36 * R, 22 * R);
    g.lineStyle(3 * R, PALETTE.plum, 1);
    g.strokeCircle(32 * R, 36 * R, 22 * R);
    g.fillStyle(PALETTE.mint, 1);
    g.fillEllipse(38 * R, 14 * R, 18 * R, 10 * R);
    g.lineStyle(2 * R, PALETTE.plum, 1);
    g.strokeEllipse(38 * R, 14 * R, 18 * R, 10 * R);
    g.fillStyle(PALETTE.white, 0.7);
    g.fillCircle(24 * R, 28 * R, 5 * R);
    g.generateTexture('berry', Math.ceil(64 * R), Math.ceil(64 * R));
    g.destroy();
  }

  makeCoinTexture() {
    const R = this.R;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(PALETTE.plum, 1);
    g.fillCircle(16 * R, 16 * R, 15 * R);
    g.fillStyle(PALETTE.lemon, 1);
    g.fillCircle(16 * R, 16 * R, 12 * R);
    g.lineStyle(2.5 * R, PALETTE.plum, 1);
    g.strokeCircle(16 * R, 16 * R, 7 * R);
    g.generateTexture('coin', Math.ceil(32 * R), Math.ceil(32 * R));
    g.destroy();
  }
}
