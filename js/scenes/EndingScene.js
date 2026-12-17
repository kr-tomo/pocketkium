// 엔딩: 성장 앨범 → 함께한 기록 → 칭호 → 인사 → 선택 (계속 함께 / 다음 세대).
// 화면을 누르면 다음 쪽으로 넘어간다. 엔딩은 한 번만 열리고, 다시 보기는 과제 창에서 할 수 있다.
import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../data/palette.js';
import { SPECIES, THEMES } from '../data/species.js';
import { loadState, saveState, loadFamily, mergeDexHard } from '../state.js';
import { endingSummary, markEndingSeen, wealthStatus, GRADES } from '../rules/legacy.js';
import { BRANCH_NAME } from '../rules/evolution.js';
import { josa } from '../rules/josa.js';
import { now } from '../clock.js';
import { W, H } from '../layout.js';
import { setupCamera, text, button, fitInto } from '../ui/widgets.js';
import { nextGenerationFlow } from '../ui/nextgen.js';

const PAGES = 5;

export class EndingScene extends Phaser.Scene {
  constructor() {
    super('Ending');
  }

  init(data) {
    this.replay = Boolean(data && data.replay);
  }

  create() {
    setupCamera(this);
    this.state = loadState();
    if (!this.state) {
      this.scene.start('Home');
      return;
    }
    this.theme = THEMES[this.state.theme];
    const sp = SPECIES[this.state.speciesId];
    this.summary = endingSummary(this.state, sp.name, now());
    this.add.rectangle(0, 0, W, H, PALETTE.cream).setOrigin(0);
    const bg = this.add.image(W / 2, 0, this.theme.bg).setOrigin(0.5, 0);
    bg.setScale(Math.max(W / bg.width, 520 / bg.height)).setAlpha(0.35);
    this.page = 0;
    this.items = [];
    this.input.on('pointerup', () => {
      if (this.page < PAGES - 1 && !this.lockTap) this.show(this.page + 1);
    });
    this.show(0);
  }

  clear() {
    this.items.forEach((o) => o.destroy());
    this.items = [];
  }

  add_(o) {
    this.items.push(o);
    return o;
  }

  hint() {
    this.add_(text(this, W / 2, H - 40, `${this.page + 1} / ${PAGES} · 화면을 누르면 넘어가요`, 12, CSS.plum).setAlpha(0.6));
  }

  show(page) {
    this.clear();
    this.page = page;
    this.lockTap = true;
    this.time.delayedCall(350, () => (this.lockTap = false));
    const s = this.summary;
    if (page === 0) {
      this.add_(text(this, W / 2, 90, '함께한 일주일', 28, CSS.plum, { fontStyle: 'bold' }));
      this.add_(text(this, W / 2, 128, '성장 앨범', 15, CSS.plum).setAlpha(0.7));
      const list = s.album;
      const n = Math.max(1, list.length);
      const cw = (W - 30) / n;
      list.forEach((a, i) => {
        const x = 15 + cw * (i + 0.5);
        const card = this.add_(this.add.graphics());
        card.fillStyle(PALETTE.white, 1).fillRoundedRect(x - cw / 2 + 4, 200, cw - 8, 190, 12);
        card.lineStyle(2, PALETTE.plum, 0.8).strokeRoundedRect(x - cw / 2 + 4, 200, cw - 8, 190, 12);
        const sp = SPECIES[a.speciesId];
        const img = this.add_(this.add.image(x, 330, this.theme.atlas, sp.scaleRef).setOrigin(0.5, 1));
        fitInto(img, cw - 16, 110);
        img.setAlpha(0);
        this.tweens.add({ targets: img, alpha: 1, delay: 200 + i * 250, duration: 300 });
        const d = new Date(a.at);
        this.add_(text(this, x, 350, a.stageName, 13, CSS.plum, { fontStyle: 'bold' }));
        this.add_(text(this, x, 372, `${d.getMonth() + 1}/${d.getDate()}`, 11, CSS.plum).setAlpha(0.7));
      });
      this.add_(text(this, W / 2, 450, `${s.name}`, 18, CSS.plum, { fontStyle: 'bold' }));
      this.hint();
    } else if (page === 1) {
      this.add_(text(this, W / 2, 110, '함께한 기록', 24, CSS.plum, { fontStyle: 'bold' }));
      const rows = [
        ['함께한 날', `${s.days}일`],
        ['주먹밥', `${s.meals}번`],
        ['컵케이크', `${s.snacks}번`],
        ['놀이', `${s.plays}판`],
        ['응가 치우기', `${s.cleans}번`],
        ['도장', `${s.stamps} / 7`],
        ['친밀도', `${s.bond} (Lv${s.bondLevel})`],
        ['케어 미스', `${s.careMistakes}번`],
      ];
      rows.forEach(([k, v], i) => {
        const y = 180 + i * 46;
        this.add_(text(this, 70, y, k, 16, CSS.plum, { align: 'left' }).setOrigin(0, 0.5));
        this.add_(text(this, W - 70, y, v, 16, CSS.plum, { fontStyle: 'bold', align: 'right' }).setOrigin(1, 0.5));
      });
      this.hint();
    } else if (page === 2) {
      this.add_(text(this, W / 2, 100, '칭호', 22, CSS.plum, { fontStyle: 'bold' }));
      const sp = SPECIES[this.state.speciesId];
      const img = this.add_(this.add.sprite(W / 2, 400, this.theme.atlas, sp.scaleRef).setOrigin(0.5, 1));
      fitInto(img, 240, 220);
      if (this.anims.exists(`${this.state.speciesId}:idle`)) img.play(`${this.state.speciesId}:idle`);
      const badge = this.add_(this.add.image(W / 2, 470, 'growth_ui', 'badge'));
      fitInto(badge, 64, 64);
      this.tweens.add({ targets: badge, scale: { from: badge.scale * 1.4, to: badge.scale }, duration: 500, ease: 'Back.easeOut' });
      this.add_(text(this, W / 2, 530, s.name, 22, CSS.plum, { fontStyle: 'bold' }));
      const color = s.grade === 'gold' ? '#c99a1c' : s.grade === 'silver' ? '#8a8a9a' : '#b0703c';
      const hard = this.state.difficulty === 'hard';
      this.add_(text(this, W / 2, 566, `${GRADES[s.grade].name}${hard ? ' ★' : ''}`, 20, color, { fontStyle: 'bold' }));
      this.add_(text(this, W / 2, 600, `${s.speciesName} · ${this.lineageLine()}${hard ? ' · 어려움' : ''}`, 13, CSS.plum).setAlpha(0.7));
      for (let i = 0; i < 5; i++) {
        const h = this.add_(this.add.image(W / 2 - 64 + i * 32, 640, 'growth_ui', i < s.bondLevel ? 'heart_full' : 'heart_empty'));
        fitInto(h, 24, 24);
      }
      this.cameras.main.flash(500, 255, 243, 176);
      this.hint();
    } else if (page === 3) {
      this.add_(text(this, W / 2, 300, '포켓키움을\n함께해 줘서 고마워요', 24, CSS.plum, { fontStyle: 'bold', lineSpacing: 8 }));
      this.add_(text(this, W / 2, 400, `${josa(s.name, '과', '와')} 보낸 ${s.days}일을 잊지 않을게요.`, 14, CSS.plum).setAlpha(0.8));
      const credits = ['기획 · 키움', '그림 · 파스텔 소프트 픽셀', '엔진 · Phaser 4'];
      credits.forEach((c, i) => this.add_(text(this, W / 2, 500 + i * 30, c, 13, CSS.plum).setAlpha(0.55)));
      this.hint();
    } else {
      this.showChoice();
    }
  }

  /** "○○ 가문의 N번째 친구": 세대 수는 엔딩과 가족 앨범에만 숫자로 남긴다 */
  lineageLine() {
    const gen = this.state.generation || 1;
    if (gen === 1) return '가문의 첫 친구';
    const first = loadFamily().find((f) => f.lineageId === this.state.lineageId);
    return first ? `${first.name} 가문의 ${gen}번째 친구` : `가문의 ${gen}번째 친구`;
  }

  showChoice() {
    const st = this.state;
    const ws = wealthStatus(st.coins, st.schedule);
    this.add_(text(this, W / 2, 150, '이제 어떻게 할까요?', 22, CSS.plum, { fontStyle: 'bold' }));
    this.add_(this.add.image(W / 2 - 60, 214, 'coin').setDisplaySize(28, 28));
    this.add_(text(this, W / 2 - 40, 214, `물려줄 코인 ${st.coins}`, 17, CSS.plum, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0.5));
    const tierLine = ws.next
      ? `${ws.reached ? `지금 '${ws.reached.name}' · ` : ''}다음 목표 '${ws.next.name}'(꾸미기 ${ws.next.slots}자리 한 세대)까지 ${ws.next.coins - st.coins}코인`
      : `'${ws.reached.name}' 달성! 다음 세대가 꾸미기 3자리를 내내 채울 수 있어요`;
    this.add_(text(this, W / 2, 250, tierLine, 12, CSS.plum, { wordWrap: { width: W - 60 } }).setAlpha(0.8));
    const keep = () => {
      if (!this.replay) markEndingSeen(st, this.summary, now());
      if (st.difficulty === 'hard') mergeDexHard([st.speciesId]);
      saveState(st);
      this.scene.start('Game');
    };
    this.add_(
      button(this, W / 2, 360, 280, 72, { label: '계속 함께 지내기', fill: PALETTE.mint, labelSize: 17, onTap: keep }),
    );
    this.add_(text(this, W / 2, 410, '지금 친구와 그대로 지내요. 다음 세대는 나중에도 고를 수 있어요.', 11, CSS.plum, { wordWrap: { width: W - 80 } }).setAlpha(0.7));
    this.add_(
      button(this, W / 2, 490, 280, 72, {
        label: '다음 세대 맞이하기',
        fill: PALETTE.coral,
        labelSize: 17,
        onTap: () =>
          nextGenerationFlow(this, st, {
            beforeStart: () => {
              if (!this.replay) markEndingSeen(st, this.summary, now());
            },
            onStarted: () => this.scene.start('Game'),
          }),
      }),
    );
    this.add_(text(this, W / 2, 540, '코인을 물려받은 새 알을 키워요. 지금 친구는 가족 앨범으로 가요.', 11, CSS.plum, { wordWrap: { width: W - 80 } }).setAlpha(0.7));
  }
}
