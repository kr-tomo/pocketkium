import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../data/palette.js';
import { ICONS } from '../data/species.js';
import { CONFIG } from '../rules/config.js';
import { W, H } from '../layout.js';
import { setupCamera, text, panel, button, fitInto } from '../ui/widgets.js';

const KINDS = [
  { key: 'star', points: CONFIG.MINIGAME_POINTS.star, weight: 3, size: 76 },
  { key: 'berry', points: CONFIG.MINIGAME_POINTS.berry, weight: 5, size: 66 },
  { key: 'poop', points: CONFIG.MINIGAME_POINTS.poop, weight: 2, size: 58 },
];

export class MiniGameScene extends Phaser.Scene {
  constructor() {
    super('MiniGame');
  }

  create() {
    setupCamera(this);
    const bg = this.add.image(W / 2, H / 2, 'minigame_bg');
    const s = Math.max(W / bg.width, H / bg.height);
    bg.setScale(s);
    // 배경에 그려진 별·열매가 떨어지는 아이템과 헷갈리지 않도록 톤을 낮춘다
    this.add.rectangle(0, 0, W, H, PALETTE.cream, 0.45).setOrigin(0);

    this.score = 0;
    this.timeLeft = CONFIG.MINIGAME_SECONDS;
    this.running = false;
    this.items = this.add.group();

    panel(this, 10, 12, 150, 44, PALETTE.cream, 12).setDepth(10);
    panel(this, W - 160, 12, 150, 44, PALETTE.cream, 12).setDepth(10);
    this.scoreText = text(this, 85, 34, '점수 0', 17, CSS.plum, { fontStyle: 'bold' }).setDepth(11);
    this.timeText = text(this, W - 85, 34, `${this.timeLeft}초`, 17, CSS.plum, { fontStyle: 'bold' }).setDepth(11);

    this.showIntro();
  }

  showIntro() {
    const items = [];
    items.push(this.add.rectangle(0, 0, W, H, PALETTE.indigo, 0.45).setOrigin(0).setDepth(20));
    items.push(panel(this, 30, 250, W - 60, 300, PALETTE.cream).setDepth(21));
    items.push(text(this, W / 2, 290, '별 따기 놀이', 24, CSS.plum, { fontStyle: 'bold' }).setDepth(22));
    const pts = (n) => (n > 0 ? `+${n}` : `${n}`);
    const P = CONFIG.MINIGAME_POINTS;
    const rows = [
      ['star', `별 ${pts(P.star)}점`],
      ['berry', `열매 ${pts(P.berry)}점`],
      ['poop', `응가 ${pts(P.poop)}점`],
    ];
    rows.forEach(([k, label], i) => {
      const img = k === 'poop' ? this.add.image(W / 2 - 60, 345 + i * 46, 'items_ui', ICONS.poop) : this.add.image(W / 2 - 60, 345 + i * 46, k);
      fitInto(img, 36, 36);
      img.setDepth(22);
      items.push(img, text(this, W / 2 + 10, 345 + i * 46, label, 16, CSS.plum).setDepth(22));
    });
    items.push(text(this, W / 2, 478, `${CONFIG.MINIGAME_SECONDS}초 동안 떨어지는 것을 터치하세요\n점수만큼 코인을 받아요`, 13, CSS.plum).setDepth(22).setAlpha(0.8));
    items.push(
      button(this, W / 2, 600, 200, 56, {
        label: '시작!',
        fill: PALETTE.coral,
        labelSize: 18,
        onTap: () => {
          items.forEach((i) => i.destroy());
          this.startGame();
        },
      }).setDepth(22),
    );
  }

  startGame() {
    this.running = true;
    this.spawnTimer = this.time.addEvent({ delay: 520, loop: true, callback: () => this.spawn() });
    this.clock = this.time.addEvent({
      delay: 1000,
      repeat: CONFIG.MINIGAME_SECONDS - 1,
      callback: () => {
        this.timeLeft -= 1;
        this.timeText.setText(`${this.timeLeft}초`);
        if (this.timeLeft <= 0) this.endGame();
      },
    });
    this.spawn();
  }

  pickKind() {
    const total = KINDS.reduce((a, k) => a + k.weight, 0);
    let r = Math.random() * total;
    for (const k of KINDS) {
      r -= k.weight;
      if (r <= 0) return k;
    }
    return KINDS[0];
  }

  spawn() {
    if (!this.running) return;
    const kind = this.pickKind();
    const x = Phaser.Math.Between(40, W - 40);
    const img = kind.key === 'poop' ? this.add.image(x, -40, 'items_ui', ICONS.poop) : this.add.image(x, -40, kind.key);
    fitInto(img, kind.size, kind.size);
    img.kind = kind;
    img.vy = Phaser.Math.Between(150, 240) + (CONFIG.MINIGAME_SECONDS - this.timeLeft) * 6;
    img.vx = Phaser.Math.Between(-40, 40);
    img.spin = Phaser.Math.Between(-60, 60);
    // 터치 영역을 48px 이상으로
    img.setInteractive(new Phaser.Geom.Rectangle(0, 0, img.width, img.height), Phaser.Geom.Rectangle.Contains);
    img.on('pointerdown', () => this.hit(img));
    this.items.add(img);
  }

  hit(img) {
    if (!this.running || !img.active) return;
    const k = img.kind;
    this.score = Math.max(0, this.score + k.points);
    this.scoreText.setText(`점수 ${this.score}`);
    const label = text(this, img.x, img.y - 10, k.points > 0 ? `+${k.points}` : `${k.points}`, 22, k.points > 0 ? CSS.plum : CSS.coralDark, { fontStyle: 'bold' }).setDepth(15);
    this.tweens.add({ targets: label, y: label.y - 50, alpha: 0, duration: 500, onComplete: () => label.destroy() });
    img.disableInteractive();
    this.tweens.add({ targets: img, scale: img.scale * 1.5, alpha: 0, duration: 160, onComplete: () => img.destroy() });
  }

  update(_t, dt) {
    if (!this.running) return;
    const d = dt / 1000;
    this.items.getChildren().forEach((img) => {
      img.y += img.vy * d;
      img.x += img.vx * d;
      img.angle += img.spin * d;
      if (img.x < 20 || img.x > W - 20) img.vx *= -1;
      if (img.y > H + 50) img.destroy();
    });
  }

  endGame() {
    this.running = false;
    this.spawnTimer.remove();
    this.items.getChildren().slice().forEach((i) => i.disableInteractive());
    this.add.rectangle(0, 0, W, H, PALETTE.indigo, 0.45).setOrigin(0).setDepth(20).setInteractive();
    panel(this, 30, 280, W - 60, 250, PALETTE.cream).setDepth(21);
    text(this, W / 2, 322, '놀이 끝!', 24, CSS.plum, { fontStyle: 'bold' }).setDepth(22);
    text(this, W / 2, 372, `점수 ${this.score}`, 30, CSS.plum, { fontStyle: 'bold' }).setDepth(22);
    const happy = Math.min(CONFIG.MINIGAME_HAPPINESS_MAX, this.score * CONFIG.MINIGAME_HAPPINESS_PER_POINT);
    text(this, W / 2, 416, `코인 +${this.score} · 행복 +${happy}`, 15, CSS.plum).setDepth(22);
    button(this, W / 2, 480, 200, 56, {
      label: '돌아가기',
      fill: PALETTE.coral,
      labelSize: 18,
      onTap: () => this.scene.start('Game', { minigameScore: this.score }),
    }).setDepth(22);
  }
}
