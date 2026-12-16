import Phaser from '../../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../../data/palette.js';
import { CONFIG } from '../../rules/config.js';
import { ICONS, SPECIES, THEMES } from '../../data/species.js';
import { W, H } from '../../layout.js';
import { fitInto, text } from '../../ui/widgets.js';
import { BaseMiniGame } from './BaseMiniGame.js';

const G = CONFIG.GAMES.food;
const KINDS = [
  { key: 'meal', frame: ICONS.meal, points: G.points.meal, weight: 5 },
  { key: 'snack', frame: ICONS.snack, points: G.points.snack, weight: 2 },
  { key: 'poop', frame: ICONS.poop, points: G.points.poop, weight: 2 },
];
const PET_Y = H - 96; // 펫 발 위치
const PET_BOX = 110;
const COMBO_BONUS_EVERY = 5;
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

/** 냠냠 받아먹기 (쉬움): 펫을 좌우로 끌어 음식을 받는다. 배고픔 보상 중심 */
export class FoodCatchScene extends BaseMiniGame {
  constructor() {
    super('MG_food', 'food');
  }

  drawBackground() {
    // 친구가 사는 곳에서 논다
    const theme = THEMES[this.save?.theme || 'room'];
    const bg = this.add.image(W / 2, H / 2, theme.bg);
    bg.setScale(Math.max(W / bg.width, H / bg.height));
    this.add.rectangle(0, 0, W, H, PALETTE.cream, 0.25).setOrigin(0);
  }

  setup() {
    this.items = this.add.group();
    this.meals = 0;
    this.combo = 0;
    const theme = THEMES[this.save?.theme || 'room'];
    const speciesId = this.save && this.save.stage !== 'egg' ? this.save.speciesId : `${theme.id}_baby`;
    const sp = SPECIES[speciesId];
    this.speciesId = speciesId;
    this.add.ellipse(W / 2, PET_Y + 4, 90, 16, PALETTE.plum, 0.18).setName('shadow');
    this.pet = this.add.sprite(W / 2, PET_Y, theme.atlas, sp.scaleRef).setOrigin(0.5, 1).setDepth(5);
    fitInto(this.pet, PET_BOX, PET_BOX);
    this.pet.play(`${speciesId}:idle`);
    this.shadow = this.children.getByName('shadow');
    this.targetX = W / 2;
    this.comboText = text(this, W / 2, 80, '', 15, CSS.plum, { fontStyle: 'bold' }).setDepth(31);

    this.input.on('pointerdown', (p) => (this.targetX = p.worldX));
    this.input.on('pointermove', (p) => {
      if (p.isDown) this.targetX = p.worldX;
    });
  }

  introRows() {
    return [
      { icon: { atlas: 'items_ui', frame: ICONS.meal }, label: `주먹밥 ${signed(G.points.meal)}점 · 배고픔 +${G.hungerPerMeal}` },
      { icon: { atlas: 'items_ui', frame: ICONS.snack }, label: `컵케이크 ${signed(G.points.snack)}점` },
      { icon: { atlas: 'items_ui', frame: ICONS.poop }, label: `응가 ${signed(G.points.poop)}점 · 연속 끊김` },
    ];
  }

  startGame() {
    this.spawnTimer = this.time.addEvent({ delay: 640, loop: true, callback: () => this.spawn() });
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
    const img = this.add.image(Phaser.Math.Between(36, W - 36), -30, 'items_ui', kind.frame).setDepth(4);
    fitInto(img, 52, 52);
    img.kind = kind;
    img.vy = Phaser.Math.Between(170, 230) + (G.seconds - this.timeLeft) * 7;
    this.items.add(img);
  }

  update(_t, dt) {
    if (!this.running) return;
    const d = dt / 1000;
    // 펫은 손가락 위치로 빠르게 따라간다
    const maxStep = 900 * d;
    const dx = Phaser.Math.Clamp(this.targetX - this.pet.x, -maxStep, maxStep);
    this.pet.x = Phaser.Math.Clamp(this.pet.x + dx, 40, W - 40);
    if (Math.abs(dx) > 1) this.pet.setFlipX(dx < 0);
    this.shadow.x = this.pet.x;

    const mouthTop = PET_Y - this.pet.displayHeight * 0.85;
    const mouthBottom = PET_Y - this.pet.displayHeight * 0.3;
    this.items.getChildren().forEach((img) => {
      img.y += img.vy * d;
      if (img.y > mouthTop && img.y < mouthBottom && Math.abs(img.x - this.pet.x) < 48) this.catchItem(img);
      else if (img.y > H + 40) {
        if (img.kind.key !== 'poop') this.combo = 0;
        img.destroy();
        this.updateCombo();
      }
    });
  }

  catchItem(img) {
    const k = img.kind;
    let pts = k.points;
    if (k.key === 'poop') {
      this.combo = 0;
    } else {
      this.combo += 1;
      if (k.key === 'meal') this.meals += 1;
      if (this.combo % COMBO_BONUS_EVERY === 0) pts += 1;
      const eat = `${this.speciesId}:eat`;
      if (this.anims.exists(eat)) {
        this.pet.play(eat);
        this.pet.once('animationcomplete', () => this.pet.play(`${this.speciesId}:idle`));
      } else if (!this.munching) {
        // 먹기 프레임이 없는 종은 오물오물 움직임으로 대신한다
        this.munching = true;
        const sy = this.pet.scaleY;
        this.tweens.add({ targets: this.pet, scaleY: sy * 0.88, duration: 90, yoyo: true, onComplete: () => {
          this.pet.setScale(this.pet.scaleX, sy);
          this.munching = false;
        } });
      }
    }
    this.setScore(this.score + pts);
    this.floatText(img.x, img.y - 20, signed(pts), pts > 0);
    this.updateCombo();
    img.destroy();
  }

  updateCombo() {
    this.comboText.setText(this.combo >= 2 ? `연속 ${this.combo}! (${COMBO_BONUS_EVERY}번마다 +1)` : '');
  }

  result() {
    return { meals: this.meals };
  }

  onEnd() {
    if (this.spawnTimer) this.spawnTimer.remove();
  }
}
