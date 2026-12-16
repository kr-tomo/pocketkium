import Phaser from '../../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../../data/palette.js';
import { GAME_BY_ID, finalReward, rewardText } from '../../rules/minigames.js';
import { loadState } from '../../state.js';
import { now } from '../../clock.js';
import { W, H } from '../../layout.js';
import { setupCamera, text, panel, button, fitInto } from '../../ui/widgets.js';

const DIFFICULTY = { 1: '쉬움', 2: '보통', 3: '어려움' };
const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

/**
 * 미니게임 공통 뼈대: 배경 → 안내 → (제한 시간) 진행 → 결과 → 육성 화면으로 결과 전달.
 * 하위 클래스가 구현하는 것:
 *   setup()        정적인 오브젝트 만들기 (안내 화면 뒤에 보인다)
 *   introRows()    안내에 보여 줄 [{ icon: {atlas, frame}, label }]
 *   startGame()    시작 버튼을 누른 뒤 호출
 *   result()       결과 객체에 더할 값 (score 는 공통)
 *   onEnd()        끝날 때 정리 (선택)
 * 보상 계산은 rules/minigames.js 가 하고, 실제 반영은 GameScene 이 한다.
 */
export class BaseMiniGame extends Phaser.Scene {
  constructor(key, gameId) {
    super(key);
    this.gameId = gameId;
  }

  init() {
    this.def = GAME_BY_ID[this.gameId];
    this.save = loadState();
  }

  create() {
    setupCamera(this);
    this.score = 0;
    this.running = false;
    this.ended = false;
    this.timeLeft = this.def.seconds;
    this.drawBackground();

    panel(this, 10, 12, 150, 44, PALETTE.cream, 12).setDepth(30);
    panel(this, W - 160, 12, 150, 44, PALETTE.cream, 12).setDepth(30);
    this.scoreText = text(this, 85, 34, '', 17, CSS.plum, { fontStyle: 'bold' }).setDepth(31);
    this.rightText = text(this, W - 85, 34, '', 17, CSS.plum, { fontStyle: 'bold' }).setDepth(31);
    this.setScore(0);
    this.setRight(this.def.seconds ? `${this.timeLeft}초` : this.rightLabel());

    this.setup();
    this.showIntro();
  }

  // ---- 하위 클래스가 덮어쓰는 것 -------------------------------------------
  drawBackground() {
    const bg = this.add.image(W / 2, H / 2, 'minigame_bg');
    bg.setScale(Math.max(W / bg.width, H / bg.height));
    // 배경 그림이 움직이는 아이템과 헷갈리지 않게 톤을 낮춘다
    this.add.rectangle(0, 0, W, H, PALETTE.cream, 0.45).setOrigin(0);
  }
  setup() {}
  introRows() {
    return [];
  }
  startGame() {}
  result() {
    return {};
  }
  onEnd() {}
  scoreLabel(v) {
    return `점수 ${v}`;
  }
  rightLabel() {
    return '';
  }

  // ---- 공통 ----------------------------------------------------------------
  setScore(v) {
    this.score = Math.max(0, v);
    this.scoreText.setText(this.scoreLabel(this.score));
  }

  setRight(s) {
    this.rightText.setText(s);
  }

  showIntro() {
    const items = [];
    const rows = this.introRows();
    const top = 190;
    const h = 250 + rows.length * 44;
    items.push(this.add.rectangle(0, 0, W, H, PALETTE.indigo, 0.45).setOrigin(0).setDepth(40).setInteractive());
    items.push(panel(this, 26, top, W - 52, h, PALETTE.cream).setDepth(41));
    items.push(text(this, W / 2, top + 36, this.def.name, 24, CSS.plum, { fontStyle: 'bold' }).setDepth(42));
    items.push(
      text(this, W / 2, top + 68, `${stars(this.def.difficulty)} ${DIFFICULTY[this.def.difficulty]} · ${this.def.focus}`, 14, CSS.coralDark, { fontStyle: 'bold' }).setDepth(42),
    );
    rows.forEach((r, i) => {
      const y = top + 108 + i * 44;
      const img = r.icon.frame ? this.add.image(W / 2 - 80, y, r.icon.atlas, r.icon.frame) : this.add.image(W / 2 - 80, y, r.icon.atlas);
      fitInto(img, 36, 36).setDepth(42);
      items.push(img, text(this, W / 2 - 52, y, r.label, 16, CSS.plum, { align: 'left' }).setOrigin(0, 0.5).setDepth(42));
    });
    const y = top + 108 + rows.length * 44;
    const limit = this.def.seconds ? `${this.def.seconds}초` : '놓칠 때까지';
    items.push(
      text(this, W / 2, y + 6, `${this.def.rule}\n${limit} · 에너지 -${this.def.energy}`, 13, CSS.plum, { wordWrap: { width: W - 90 }, lineSpacing: 4 })
        .setOrigin(0.5, 0)
        .setDepth(42)
        .setAlpha(0.85),
    );
    const best = this.save?.stats?.minigames?.[this.gameId]?.best;
    if (best) items.push(text(this, W / 2, y + 62, `최고 기록 ${best}`, 12, CSS.plum).setDepth(42).setAlpha(0.6));
    items.push(
      button(this, W / 2, top + h + 46, 200, 56, {
        label: '시작!',
        fill: PALETTE.coral,
        labelSize: 18,
        onTap: () => {
          items.forEach((o) => o.destroy());
          this.begin();
        },
      }).setDepth(42),
    );
  }

  begin() {
    this.running = true;
    if (this.def.seconds) {
      this.clockEvent = this.time.addEvent({
        delay: 1000,
        repeat: this.def.seconds - 1,
        callback: () => {
          this.timeLeft -= 1;
          this.setRight(`${this.timeLeft}초`);
          if (this.timeLeft <= 0) this.finish();
        },
      });
    }
    this.startGame();
  }

  /** 점수가 오르내릴 때 떠오르는 글자 */
  floatText(x, y, str, good = true) {
    const t = text(this, x, y, str, 22, good ? CSS.plum : CSS.coralDark, { fontStyle: 'bold' }).setDepth(25);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 520, onComplete: () => t.destroy() });
  }

  finish() {
    if (this.ended) return;
    this.ended = true;
    this.running = false;
    if (this.clockEvent) this.clockEvent.remove();
    this.onEnd();
    const result = { score: this.score, ...this.result() };
    const rw = this.save ? finalReward(this.save, this.gameId, result, now()) : null;

    this.add.rectangle(0, 0, W, H, PALETTE.indigo, 0.45).setOrigin(0).setDepth(40).setInteractive();
    panel(this, 30, 270, W - 60, 270, PALETTE.cream).setDepth(41);
    text(this, W / 2, 310, '놀이 끝!', 24, CSS.plum, { fontStyle: 'bold' }).setDepth(42);
    text(this, W / 2, 358, this.scoreLabel(this.score), 30, CSS.plum, { fontStyle: 'bold' }).setDepth(42);
    if (rw) {
      text(this, W / 2, 402, rewardText(rw), 15, CSS.plum, { wordWrap: { width: W - 90 } }).setDepth(42);
      text(this, W / 2, 432, `에너지 -${rw.energy}${rw.repeated ? ' · 연속 놀이라 코인·행복 절반' : ''}`, 12, CSS.plum).setDepth(42).setAlpha(0.7);
    }
    button(this, W / 2, 490, 200, 56, {
      label: '돌아가기',
      fill: PALETTE.coral,
      labelSize: 18,
      onTap: () => this.scene.start('Game', { minigame: { id: this.gameId, result } }),
    }).setDepth(42);
  }
}
