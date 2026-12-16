import Phaser from '../../../vendor/phaser-4.2.1.esm.min.js';
import { CONFIG } from '../../rules/config.js';
import { ICONS } from '../../data/species.js';
import { W, H } from '../../layout.js';
import { fitInto } from '../../ui/widgets.js';
import { BaseMiniGame } from './BaseMiniGame.js';

const G = CONFIG.GAMES.star;
const KINDS = [
  { key: 'star', points: G.points.star, weight: 3, size: 76 },
  { key: 'berry', points: G.points.berry, weight: 5, size: 66 },
  { key: 'poop', points: G.points.poop, weight: 2, size: 58 },
];
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

/** 별 따기 (보통): 떨어지는 별·열매를 탭, 응가는 피한다 */
export class StarCatchScene extends BaseMiniGame {
  constructor() {
    super('MG_star', 'star');
  }

  setup() {
    this.items = this.add.group();
  }

  introRows() {
    return [
      { icon: { atlas: 'star', frame: null }, label: `별 ${signed(G.points.star)}점` },
      { icon: { atlas: 'berry', frame: null }, label: `열매 ${signed(G.points.berry)}점` },
      { icon: { atlas: 'items_ui', frame: ICONS.poop }, label: `응가 ${signed(G.points.poop)}점` },
    ];
  }

  startGame() {
    this.spawnTimer = this.time.addEvent({ delay: 520, loop: true, callback: () => this.spawn() });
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
    img.vy = Phaser.Math.Between(150, 240) + (G.seconds - this.timeLeft) * 6;
    img.vx = Phaser.Math.Between(-40, 40);
    img.spin = Phaser.Math.Between(-60, 60);
    img.setInteractive(new Phaser.Geom.Rectangle(0, 0, img.width, img.height), Phaser.Geom.Rectangle.Contains);
    img.on('pointerdown', () => this.hit(img));
    this.items.add(img);
  }

  hit(img) {
    if (!this.running || !img.active) return;
    const k = img.kind;
    this.setScore(this.score + k.points);
    this.floatText(img.x, img.y - 10, signed(k.points), k.points > 0);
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

  onEnd() {
    if (this.spawnTimer) this.spawnTimer.remove();
    this.items.getChildren().slice().forEach((i) => i.disableInteractive());
  }
}
