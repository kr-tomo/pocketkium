import Phaser from '../../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../../data/palette.js';
import { CONFIG } from '../../rules/config.js';
import { ICONS } from '../../data/species.js';
import { W, H } from '../../layout.js';
import { fitInto, text } from '../../ui/widgets.js';
import { BaseMiniGame } from './BaseMiniGame.js';

const G = CONFIG.GAMES.bounce;
const FLOOR_Y = H - 90;
const BALL = 72;
const APEX = 360; // 튕긴 뒤 올라가는 높이 (px)
const GRAVITY0 = 900;
const SPEED_UP = 1.05; // 튕길 때마다 중력이 이 배율로 커진다 (= 빨라진다)
const HIT_RADIUS = 64;

/** 공 튕기기 (어려움): 떨어지는 공을 바닥에 닿기 전에 탭. 행복 보상 중심 */
export class BallBounceScene extends BaseMiniGame {
  constructor() {
    super('MG_bounce', 'bounce');
  }

  scoreLabel(v) {
    return `튕김 ${v}`;
  }

  rightLabel() {
    return '놓치면 끝';
  }

  setup() {
    const g = this.add.graphics();
    g.fillStyle(PALETTE.mint, 1).fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    g.lineStyle(3, PALETTE.plum, 1).lineBetween(0, FLOOR_Y, W, FLOOR_Y);
    this.ball = this.add.image(W / 2, 220, 'items_ui', ICONS.play).setDepth(5);
    fitInto(this.ball, BALL, BALL);
    this.ballShadow = this.add.ellipse(W / 2, FLOOR_Y + 2, 60, 12, PALETTE.plum, 0.2);
    this.hint = text(this, W / 2, FLOOR_Y + 40, '떨어질 때 톡!', 15, CSS.plum, { fontStyle: 'bold' }).setDepth(31);
    this.gravity = GRAVITY0;
    this.vx = 0;
    this.vy = 0;
    this.input.on('pointerdown', (p) => this.tap(p));
  }

  introRows() {
    return [
      { icon: { atlas: 'items_ui', frame: ICONS.play }, label: '떨어지는 공을 톡 → 튕김 +1' },
      { icon: { atlas: 'items_ui', frame: ICONS.heart }, label: `튕김마다 행복 +${G.happinessPerBounce}` },
      { icon: { atlas: 'items_ui', frame: ICONS.medicine }, label: `${G.healthBonusAt}번 넘기면 건강 +${G.healthBonus}` },
    ];
  }

  startGame() {
    this.vy = 0;
    this.vx = Phaser.Math.Between(-60, 60);
  }

  tap(p) {
    if (!this.running) return;
    const dist = Phaser.Math.Distance.Between(p.worldX, p.worldY, this.ball.x, this.ball.y);
    if (dist > HIT_RADIUS) return;
    if (this.vy < 0) {
      // 올라가는 중에는 튕길 수 없다
      this.tweens.add({ targets: this.ball, angle: this.ball.angle + 10, duration: 60, yoyo: true });
      return;
    }
    this.setScore(this.score + 1);
    this.floatText(this.ball.x, this.ball.y - 50, '+1', true);
    this.gravity *= SPEED_UP;
    this.vy = -Math.sqrt(2 * this.gravity * APEX);
    const sway = 80 + this.score * 8;
    this.vx = Phaser.Math.Between(-sway, sway);
    this.hint.setText(this.score >= G.healthBonusAt ? '대단해요!' : '');
  }

  update(_t, dt) {
    if (!this.running) return;
    const d = Math.min(dt, 50) / 1000;
    this.vy += this.gravity * d;
    this.ball.y += this.vy * d;
    this.ball.x += this.vx * d;
    this.ball.angle += this.vx * d;
    if (this.ball.x < BALL / 2 || this.ball.x > W - BALL / 2) {
      this.vx *= -1;
      this.ball.x = Phaser.Math.Clamp(this.ball.x, BALL / 2, W - BALL / 2);
    }
    this.ballShadow.x = this.ball.x;
    this.ballShadow.setScale(Phaser.Math.Clamp(1 - (FLOOR_Y - this.ball.y) / 700, 0.3, 1));
    if (this.ball.y + BALL / 2 >= FLOOR_Y) {
      this.ball.y = FLOOR_Y - BALL / 2;
      this.cameras.main.shake(160, 0.006);
      this.finish();
    }
  }
}
