import Phaser from '../../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../../data/palette.js';
import { CONFIG } from '../../rules/config.js';
import { W, H } from '../../layout.js';
import { fitInto, text } from '../../ui/widgets.js';
import { BaseMiniGame } from './BaseMiniGame.js';

const G = CONFIG.GAMES.memory;
const COLS = 4;
const CARD_W = 80;
const CARD_H = 104;
const GAP = 12;
// 응가(icon_8)는 빼고 그림 8가지 중에서 고른다
const FACES = ['icon_0', 'icon_1', 'icon_2', 'icon_3', 'icon_4', 'icon_5', 'icon_6', 'icon_7'];

/** 짝꿍 카드 (보통): 같은 그림 짝 맞추기. 코인 보상 중심 */
export class MemoryCardScene extends BaseMiniGame {
  constructor() {
    super('MG_memory', 'memory');
  }

  drawBackground() {
    this.add.rectangle(0, 0, W, H, PALETTE.cream).setOrigin(0);
    const bg = this.add.image(W / 2, H / 2, 'minigame_bg');
    bg.setScale(Math.max(W / bg.width, H / bg.height)).setAlpha(0.25);
  }

  scoreLabel(v) {
    return `짝 ${v} / ${G.pairs}`;
  }

  setup() {
    this.pairs = 0;
    this.misses = 0;
    this.open = [];
    this.lock = true;
    this.missText = text(this, W / 2, 90, '', 15, CSS.plum, { fontStyle: 'bold' }).setDepth(31);
    this.updateMisses();

    const faces = Phaser.Utils.Array.Shuffle([...FACES]).slice(0, G.pairs);
    const deck = Phaser.Utils.Array.Shuffle([...faces, ...faces]);
    const rows = Math.ceil(deck.length / COLS);
    const totalW = COLS * CARD_W + (COLS - 1) * GAP;
    const totalH = rows * CARD_H + (rows - 1) * GAP;
    const x0 = (W - totalW) / 2 + CARD_W / 2;
    const y0 = (H - totalH) / 2 + CARD_H / 2 + 20;
    this.cards = deck.map((face, i) => this.makeCard(face, x0 + (i % COLS) * (CARD_W + GAP), y0 + Math.floor(i / COLS) * (CARD_H + GAP)));
  }

  makeCard(face, x, y) {
    const c = this.add.container(x, y).setDepth(5);
    const back = this.add.graphics();
    back.fillStyle(PALETTE.plum, 0.18).fillRoundedRect(-CARD_W / 2, -CARD_H / 2 + 4, CARD_W, CARD_H, 12);
    back.fillStyle(PALETTE.coral, 1).fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);
    back.lineStyle(3, PALETTE.plum, 1).strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);
    const q = text(this, 0, 0, '?', 34, CSS.cream, { fontStyle: 'bold' });
    const front = this.add.graphics();
    front.fillStyle(PALETTE.white, 1).fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);
    front.lineStyle(3, PALETTE.plum, 1).strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);
    const img = this.add.image(0, 0, 'items_ui', face);
    fitInto(img, CARD_W - 18, CARD_W - 18);
    c.add([back, q, front, img]);
    c.face = face;
    c.faceUp = false;
    c.matched = false;
    c.showFace = (up) => {
      back.setVisible(!up);
      q.setVisible(!up);
      front.setVisible(up);
      img.setVisible(up);
    };
    c.showFace(false);
    c.setSize(CARD_W, CARD_H);
    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, CARD_W, CARD_H), Phaser.Geom.Rectangle.Contains);
    c.on('pointerup', () => this.flip(c));
    return c;
  }

  startGame() {
    // 처음 1초 동안 모든 카드를 살짝 보여 준다
    this.cards.forEach((c) => c.showFace(true));
    this.time.delayedCall(1100, () => {
      this.cards.forEach((c) => c.showFace(false));
      this.lock = false;
    });
  }

  turn(card, up, done) {
    this.tweens.add({
      targets: card,
      scaleX: 0,
      duration: 90,
      onComplete: () => {
        card.showFace(up);
        card.faceUp = up;
        this.tweens.add({ targets: card, scaleX: 1, duration: 90, onComplete: done });
      },
    });
  }

  flip(card) {
    if (!this.running || this.lock || card.faceUp || card.matched) return;
    this.open.push(card);
    if (this.open.length === 2) this.lock = true;
    this.turn(card, true, () => {
      if (this.open.length === 2 && card === this.open[1]) this.check();
    });
  }

  check() {
    const [a, b] = this.open;
    this.open = [];
    if (a.face === b.face) {
      a.matched = b.matched = true;
      this.pairs += 1;
      this.setScore(this.pairs);
      this.floatText(b.x, b.y - 40, '짝!', true);
      [a, b].forEach((c) => this.tweens.add({ targets: c, scale: 1.08, duration: 120, yoyo: true }));
      this.lock = false;
      if (this.pairs >= G.pairs) this.time.delayedCall(350, () => this.finish());
      return;
    }
    this.misses += 1;
    this.updateMisses();
    this.cameras.main.shake(120, 0.004);
    if (this.misses >= G.maxMisses) {
      this.time.delayedCall(500, () => this.finish());
      return;
    }
    this.time.delayedCall(550, () => {
      this.turn(a, false);
      this.turn(b, false, () => (this.lock = false));
    });
  }

  updateMisses() {
    this.missText.setText(`틀림 ${this.misses} / ${G.maxMisses}`);
  }

  result() {
    // 다 맞혔을 때만 남은 시간을 보너스로 준다
    return { pairs: this.pairs, timeLeft: this.pairs >= G.pairs ? Math.max(0, this.timeLeft) : 0 };
  }

  onEnd() {
    this.lock = true;
  }
}
