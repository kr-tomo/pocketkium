// "우리 집": 펫 카드 5칸. 카드를 누르면 이어 하기, 빈 칸을 누르면 새 친구 (테마 → 난이도).
// 카드 메뉴(···): 이어 하기 · 다음 세대 맞이하기 · 자리 옮기기 · 놓아주기.
// 화면에 없는 펫은 복사본으로 지금까지를 계산해 카드에만 보여 준다 (저장은 육성 화면이 한다).
import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../data/palette.js';
import { SPECIES, THEMES, DEX_TOTAL, ICONS } from '../data/species.js';
import { CONFIG } from '../rules/config.js';
import {
  createState,
  loadHome,
  loadPet,
  placePet,
  releaseSlot,
  swapSlots,
  setActiveSlot,
  loadDex,
  mergeDex,
  loadFamily,
  addFamily,
} from '../state.js';
import { simulate } from '../rules/timeSimulation.js';
import { displayName, petName, GRADES, releasedEntry } from '../rules/legacy.js';
import { HINT_STATS, statLevel, urgentNeed } from '../rules/hints.js';
import { STAGE_NAME, stageProgress } from '../rules/evolution.js';
import { DIFFICULTY_IDS, DIFFICULTY_COLOR, difficultyName, difficultyLines } from '../rules/difficulty.js';
import { eggPattern } from '../rules/marks.js';
import { drawEggPattern } from '../ui/legacyDraw.js';
import { nextGenerationFlow, themeGrid } from '../ui/nextgen.js';
import { openNaming } from '../ui/naming.js';
import { josa } from '../rules/josa.js';
import { now } from '../clock.js';
import { W, H } from '../layout.js';
import { setupCamera, text, panel, button, dim, fitInto } from '../ui/widgets.js';

const CARD_TOP = 122;
const CARD_H = 104;
const STAT_ICON = { hunger: ICONS.meal, happiness: ICONS.heart, energy: ICONS.bolt, health: ICONS.medicine };
const LEVEL_COLOR = { good: 0x7fcfb2, mid: 0xf2cf5b, low: 0xff8a94 };
const CARD_GAP = 10;
const HOLD_MS = 2000;

/** 카드에 보여 줄 펫 상태: 복사본으로 지금까지 계산한다 */
export function petSnapshot(pet, nowMs) {
  const s = structuredClone(pet);
  simulate(s, nowMs);
  return s;
}

export class HomeScene extends Phaser.Scene {
  constructor() {
    super('Home');
  }

  init(data) {
    this.wantNextGen = Boolean(data && data.nextGen);
  }

  create() {
    setupCamera(this);
    this.add.rectangle(0, 0, W, H, PALETTE.cream).setOrigin(0);
    text(this, W / 2, 50, '포켓키움', 30, CSS.plum, { fontStyle: 'bold' });
    text(this, W / 2, 84, '우리 집 · 카드를 누르면 이어서 키워요', 13, CSS.plum).setAlpha(0.7);
    this.helpButton();
    this.moveFrom = null;
    this.home = loadHome();
    this.cards = [];
    this.render();
    if (this.wantNextGen) {
      const slot = this.home.active;
      const pet = loadPet(this.home.slots[slot], this.home);
      if (pet && pet.endingDone) this.time.delayedCall(100, () => this.nextGen(slot, pet));
    }
  }

  render() {
    this.cards.forEach((o) => o.destroy());
    this.cards = [];
    this.home = loadHome();
    const t = now();
    this.snaps = this.home.slots.map((id) => {
      const pet = id ? loadPet(id, this.home) : null;
      return pet ? petSnapshot(pet, t) : null;
    });
    this.snaps.forEach((s, i) => {
      const y = CARD_TOP + i * (CARD_H + CARD_GAP);
      this.cards.push(s ? this.petCard(s, i, y) : this.emptyCard(i, y));
    });
    const by = CARD_TOP + 5 * (CARD_H + CARD_GAP) + 20;
    if (this.moveFrom !== null) {
      this.cards.push(
        text(this, W / 2, by + 4, '옮길 자리를 눌러 주세요', 15, CSS.plum, { fontStyle: 'bold' }),
        button(this, W / 2, by + 52, 140, 48, { label: '취소', fill: PALETTE.creamDark, labelSize: 14, onTap: () => {
          this.moveFrom = null;
          this.render();
        } }),
      );
      return;
    }
    if (loadFamily().length) {
      this.cards.push(button(this, 82, by + 30, 120, 48, { label: '가족 앨범', fill: PALETTE.mint, labelSize: 13, onTap: () => this.openFamily() }));
    }
    const dex = new Set(loadDex());
    this.snaps.forEach((s) => s && s.discoveredIds.forEach((id) => dex.add(id)));
    this.cards.push(text(this, W - 82, by + 30, `도감 ${dex.size} / ${DEX_TOTAL}`, 13, CSS.plum).setAlpha(0.6));
  }

  cardBase(y, onTap, dashed = false) {
    const w = W - 32;
    const c = this.add.container(W / 2, y + CARD_H / 2);
    const g = this.add.graphics();
    if (dashed) {
      g.fillStyle(PALETTE.white, 0.5).fillRoundedRect(-w / 2, -CARD_H / 2, w, CARD_H, 16);
      g.lineStyle(2, PALETTE.plum, 0.35);
      const step = 12;
      for (let x = -w / 2 + 16; x < w / 2 - 16; x += step) {
        g.lineBetween(x, -CARD_H / 2, x + 6, -CARD_H / 2);
        g.lineBetween(x, CARD_H / 2, x + 6, CARD_H / 2);
      }
      for (let yy = -CARD_H / 2 + 16; yy < CARD_H / 2 - 16; yy += step) {
        g.lineBetween(-w / 2, yy, -w / 2, yy + 6);
        g.lineBetween(w / 2, yy, w / 2, yy + 6);
      }
    } else {
      g.fillStyle(PALETTE.plum, 0.16).fillRoundedRect(-w / 2, -CARD_H / 2 + 4, w, CARD_H, 16);
      g.fillStyle(PALETTE.white, 1).fillRoundedRect(-w / 2, -CARD_H / 2, w, CARD_H, 16);
      g.lineStyle(3, PALETTE.plum, 1).strokeRoundedRect(-w / 2, -CARD_H / 2, w, CARD_H, 16);
    }
    c.add(g);
    c.setSize(w, CARD_H);
    // 컨테이너 히트 영역은 (0,0,w,h) 가 중앙 정렬 영역이 된다
    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, CARD_H), Phaser.Geom.Rectangle.Contains);
    // 누르기를 이 카드에서 시작했을 때만 받는다. 창이 닫히며 손을 뗀 터치가 아래 카드를 누르지 않게 한다
    let pressed = false;
    c.on('pointerdown', () => {
      if (this.overlay) return;
      pressed = true;
      c.setScale(0.985);
    });
    c.on('pointerout', () => {
      pressed = false;
      c.setScale(1);
    });
    c.on('pointerup', () => {
      c.setScale(1);
      const ok = pressed && !this.overlay;
      pressed = false;
      if (ok) onTap();
    });
    return c;
  }

  emptyCard(slot, y) {
    const c = this.cardBase(y, () => (this.moveFrom !== null ? this.moveTo(slot) : this.newFriend(slot)), true);
    c.add([
      text(this, 0, -10, this.moveFrom !== null ? '여기로 옮기기' : '+ 새 친구 맞이하기', 16, CSS.plum, { fontStyle: 'bold' }).setAlpha(0.6),
      text(this, 0, 16, `빈 자리 ${slot + 1}`, 11, CSS.plum).setAlpha(0.45),
    ]);
    return c;
  }

  petCard(s, slot, y) {
    const w = W - 32;
    const theme = THEMES[s.theme];
    const sp = SPECIES[s.speciesId];
    const moving = this.moveFrom !== null;
    const c = this.cardBase(y, () => {
      if (moving) this.moveTo(slot);
      else this.open(slot);
    });
    if (moving && this.moveFrom === slot) c.setAlpha(0.45);
    // 썸네일: 그 펫 방의 띠 그림 + 펫
    const tw = 116;
    const th = CARD_H - 16;
    const tx = -w / 2 + 8 + tw / 2;
    // 배경의 가로 띠(위에서 42%~72%)만 썸네일 칸에 맞춰 보여 준다
    const bg = this.add.image(tx, 0, theme.bg);
    const fh = bg.frame.height;
    bg.setCrop(0, Math.round(fh * 0.42), bg.frame.width, Math.round(fh * 0.3));
    bg.setScale(tw / bg.frame.width, th / (fh * 0.3));
    bg.setY(-(0.57 - 0.5) * fh * bg.scaleY);
    c.add(bg);
    const pet = this.add.sprite(tx, th / 2 - 2, theme.atlas, sp.scaleRef).setOrigin(0.5, 1);
    fitInto(pet, tw - 20, th - 10);
    if (this.anims.exists(`${s.speciesId}:idle`)) pet.play(`${s.speciesId}:idle`);
    const night = s.phase === 'night' && !s.isLightOn;
    if (night) pet.setTint(0x8f8fb8);
    c.add(pet);
    if (s.stage === 'egg' && (s.legacy || []).length) {
      const eg = this.add.graphics();
      eg.setPosition(pet.x, pet.y);
      drawEggPattern(eg, eggPattern(s.legacy, s.lineageId), pet.displayWidth, pet.displayHeight);
      c.add(eg);
    }
    const frame = this.add.graphics();
    frame.lineStyle(2, PALETTE.plum, 0.8).strokeRoundedRect(tx - tw / 2, -th / 2, tw, th, 10);
    c.add(frame);

    // 글: 이름 (팻말 그림 없이) · 종 · 단계 · 엔딩까지
    const lx = tx + tw / 2 + 12;
    const name = text(this, lx, -30, petName(s, sp.name), 16, CSS.plum, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0.5);
    name.setScale(Math.min(1, 120 / Math.max(1, name.width)));
    c.add(name);
    const dif = s.difficulty || 'normal';
    const badge = text(this, lx + name.displayWidth + 8, -30, difficultyName(dif), 10, CSS.plum, {
      fontStyle: 'bold',
      backgroundColor: CSS[DIFFICULTY_COLOR[dif]],
      padding: { x: 5, y: 2 },
    }).setOrigin(0, 0.5);
    c.add(badge);
    const sub = text(this, lx, -8, `${s.name ? `${displayName(s, sp.name)} · ` : ''}${STAGE_NAME[s.stage]} · ${this.progressText(s)}`, 11, CSS.plum, { align: 'left' })
      .setOrigin(0, 0.5)
      .setAlpha(0.75);
    sub.setScale(Math.min(1, (w / 2 - lx - 8) / Math.max(1, sub.width)));
    c.add(sub);
    // 스탯 힌트: 아이콘 + 짧은 막대, 숫자 없이 색 3단계
    if (s.stage === 'egg') {
      c.add(text(this, lx, 20, '알을 따뜻하게 지켜보는 중', 11, CSS.plum, { align: 'left' }).setOrigin(0, 0.5).setAlpha(0.6));
    } else {
      const g = this.add.graphics();
      HINT_STATS.forEach((key, i) => {
        const x = lx + i * 50;
        const ic = this.add.image(x + 7, 20, 'items_ui', STAT_ICON[key]);
        fitInto(ic, 15, 15);
        c.add(ic);
        const v = Math.max(0, Math.min(100, s[key]));
        g.fillStyle(0xe8ded2, 1).fillRoundedRect(x + 17, 17, 26, 6, 3);
        g.fillStyle(LEVEL_COLOR[statLevel(v)], 1).fillRoundedRect(x + 17, 17, Math.max(5, 26 * (v / 100)), 6, 3);
      });
      c.add(g);
    }
    if (night) pet.setAlpha(0.9);
    // 가장 급한 것 하나: ··· 버튼 아래 말풍선
    const need = urgentNeed(s);
    if (need) {
      const t = text(this, w / 2 - 22, 2, need, 10, CSS.plum, {
        fontStyle: 'bold',
        backgroundColor: need === '쿨쿨' ? CSS.creamDark : CSS.lemon,
        padding: { x: 6, y: 3 },
      }).setOrigin(1, 0.5);
      c.add(t);
    }
    if (s.endingDone) {
      const b = this.add.image(w / 2 - 34, 34, 'growth_ui', 'badge');
      fitInto(b, 22, 22);
      c.add(b);
    }
    if (!moving) {
      // 메뉴 버튼 (···): 카드 누르기와 겹치지 않게 따로 받는다
      const mb = this.add.container(w / 2 - 26, -CARD_H / 2 + 26);
      const mg = this.add.graphics();
      mg.fillStyle(PALETTE.creamDark, 1).fillCircle(0, 0, 18);
      mg.lineStyle(2, PALETTE.plum, 1).strokeCircle(0, 0, 18);
      mb.add([mg, text(this, 0, -3, '···', 16, CSS.plum, { fontStyle: 'bold' })]);
      mb.setSize(48, 48);
      mb.setInteractive(new Phaser.Geom.Rectangle(0, 0, 48, 48), Phaser.Geom.Rectangle.Contains);
      mb.on('pointerup', (p, x, y, ev) => {
        ev.stopPropagation();
        if (!this.overlay) this.cardMenu(slot);
      });
      mb.on('pointerdown', (p, x, y, ev) => ev.stopPropagation());
      c.add(mb);
    }
    return c;
  }

  progressText(s) {
    if (s.endingDone) return '엔딩을 봤어요';
    if (s.ending && !s.ending.seen) return '엔딩 준비됨';
    // 엔딩까지 남은 날: 지금 단계의 남은 시간 + 뒤 단계 기간
    const order = ['egg', 'baby', 'child', 'teen', 'adult'];
    const left = stageProgress(s, now()).left + order.slice(order.indexOf(s.stage) + 1).reduce((a, st) => a + CONFIG.STAGE_MIN[st], 0);
    const days = Math.ceil(left / 1440);
    return left <= 0 ? '다음 아침 엔딩' : `엔딩까지 ${days}일`;
  }

  open(slot) {
    setActiveSlot(slot);
    this.scene.start('Game');
  }

  // ------------------------------------------------------------------ 카드 메뉴
  overlayItems(items) {
    this.overlay = items;
    return () => {
      items.forEach((o) => o.destroy());
      this.overlay = null;
    };
  }

  cardMenu(slot) {
    const s = this.snaps[slot];
    const sp = SPECIES[s.speciesId];
    const items = [];
    const close = this.overlayItems(items);
    items.push(dim(this, 0.55, close));
    const rows = [
      { label: '이어 하기', fill: PALETTE.coral, onTap: () => { close(); this.open(slot); } },
      s.endingDone ? { label: '다음 세대 맞이하기', fill: PALETTE.lemon, onTap: () => { close(); this.nextGen(slot, loadPet(this.home.slots[slot], this.home)); } } : null,
      { label: '자리 옮기기', fill: PALETTE.mint, onTap: () => { close(); this.moveFrom = slot; this.render(); } },
      { label: '놓아주기', fill: PALETTE.creamDark, onTap: () => { close(); this.letGo(slot); } },
    ].filter(Boolean);
    const ph = 120 + rows.length * 62;
    const top = (H - ph) / 2;
    items.push(panel(this, 40, top, W - 80, ph, PALETTE.cream).setDepth(501));
    items.push(text(this, W / 2, top + 34, petName(s, sp.name), 18, CSS.plum, { fontStyle: 'bold' }).setDepth(502));
    rows.forEach((r, i) => items.push(button(this, W / 2, top + 88 + i * 62, 220, 50, { label: r.label, fill: r.fill, labelSize: 15, onTap: r.onTap }).setDepth(502)));
    items.push(text(this, W / 2, top + ph - 22, '바깥을 누르면 닫혀요', 11, CSS.plum).setAlpha(0.5).setDepth(502));
  }

  nextGen(slot, pet) {
    if (!pet) return;
    setActiveSlot(slot);
    nextGenerationFlow(this, pet, { onStarted: () => this.scene.start('Game') });
  }

  moveTo(slot) {
    const from = this.moveFrom;
    this.moveFrom = null;
    if (from !== null && from !== slot) swapSlots(from, slot);
    this.render();
  }

  // ------------------------------------------------------------------ 놓아주기 (확인 2단계)
  letGo(slot) {
    const s = this.snaps[slot];
    const name = petName(s, SPECIES[s.speciesId].name);
    const items = [];
    const close = this.overlayItems(items);
    items.push(dim(this, 0.6, close));
    const top = 200;
    items.push(panel(this, 28, top, W - 56, 360, PALETTE.cream).setDepth(501));
    items.push(text(this, W / 2, top + 36, `${josa(name, '을', '를')} 놓아줄까요?`, 18, CSS.plum, { fontStyle: 'bold', wordWrap: { width: W - 90 } }).setDepth(502));
    const decor = (s.decor || []).length;
    const lost = [`코인 ${s.coins}`, decor ? `꾸미기 아이템 ${decor}개` : '꾸미기 아이템', (s.legacy || []).length ? '이 가문의 흔적' : null].filter(Boolean).join(' · ');
    items.push(
      text(this, 52, top + 84, '사라지는 것', 13, CSS.coralDark, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0.5).setDepth(502),
      text(this, 52, top + 110, lost, 13, CSS.plum, { align: 'left', wordWrap: { width: W - 110 } }).setOrigin(0, 0.5).setDepth(502),
      text(this, 52, top + 150, '남는 것', 13, CSS.plum, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0.5).setDepth(502),
      text(this, 52, top + 176, '도감 기록 · 가족 앨범 ("놓아준 친구"로)', 13, CSS.plum, { align: 'left' }).setOrigin(0, 0.5).setDepth(502),
      text(this, W / 2, top + 222, '되돌릴 수 없어요.', 12, CSS.plum).setAlpha(0.7).setDepth(502),
    );
    items.push(
      button(this, W / 2 - 74, top + 290, 128, 50, { label: '취소', fill: PALETTE.creamDark, labelSize: 15, onTap: close }).setDepth(502),
      button(this, W / 2 + 74, top + 290, 128, 50, { label: '다음', fill: PALETTE.coral, labelSize: 15, onTap: () => {
        close();
        this.letGoHold(slot, name);
      } }).setDepth(502),
    );
  }

  letGoHold(slot, name) {
    const items = [];
    const close = this.overlayItems(items);
    items.push(dim(this, 0.6, close));
    const top = 250;
    items.push(panel(this, 28, top, W - 56, 260, PALETTE.cream).setDepth(501));
    items.push(text(this, W / 2, top + 36, '마지막 확인', 18, CSS.plum, { fontStyle: 'bold' }).setDepth(502));
    items.push(text(this, W / 2, top + 70, '버튼을 2초 동안 꾹 누르면 놓아줘요', 13, CSS.plum).setAlpha(0.8).setDepth(502));
    const bw = 240;
    const bh = 56;
    const by = top + 140;
    const g = this.add.graphics().setDepth(502);
    const label = text(this, W / 2, by, '꾹 눌러서 놓아주기', 15, CSS.plum, { fontStyle: 'bold' }).setDepth(503);
    const draw = (p) => {
      g.clear();
      g.fillStyle(PALETTE.white, 1).fillRoundedRect(W / 2 - bw / 2, by - bh / 2, bw, bh, 16);
      if (p > 0) g.fillStyle(PALETTE.coral, 1).fillRoundedRect(W / 2 - bw / 2, by - bh / 2, Math.max(16, bw * p), bh, 16);
      g.lineStyle(3, PALETTE.plum, 1).strokeRoundedRect(W / 2 - bw / 2, by - bh / 2, bw, bh, 16);
    };
    draw(0);
    const zone = this.add.rectangle(W / 2, by, bw, bh, 0x000000, 0.001).setDepth(504).setInteractive();
    let tween = null;
    const state = { p: 0 };
    let done = false;
    const cancel = () => {
      if (done) return;
      if (tween) tween.stop();
      tween = null;
      state.p = 0;
      draw(0);
    };
    zone.on('pointerdown', () => {
      cancel();
      tween = this.tweens.add({
        targets: state,
        p: 1,
        duration: HOLD_MS,
        onUpdate: () => draw(state.p),
        onComplete: () => {
          // 게이지가 다 차면 손을 뗄 때 놓아준다 (뗀 터치가 아래 카드에 닿지 않게)
          tween = null;
          done = true;
          label.setText('손을 떼면 놓아줘요');
          this.input.once('pointerup', () => this.time.delayedCall(0, () => {
            close();
            this.release(slot, name);
          }));
        },
      });
    });
    zone.on('pointerup', cancel);
    zone.on('pointerout', cancel);
    items.push(g, label, zone);
    items.push(button(this, W / 2, top + 214, 128, 48, { label: '취소', fill: PALETTE.creamDark, labelSize: 14, onTap: () => {
      cancel();
      close();
    } }).setDepth(502));
  }

  release(slot, name) {
    const pet = releaseSlot(slot);
    if (pet) {
      mergeDex(pet.discoveredIds || []);
      addFamily(releasedEntry(pet, name, now()));
    }
    this.render();
    const t = text(this, W / 2, H - 120, `${josa(name, '과', '와')} 인사했어요. 가족 앨범에 남았어요`, 13, CSS.plum, {
      backgroundColor: 'rgba(255,255,255,0.92)',
      padding: { x: 8, y: 5 },
    }).setDepth(600);
    this.tweens.add({ targets: t, alpha: 0, delay: 2200, duration: 500, onComplete: () => t.destroy() });
  }

  // ------------------------------------------------------------------ 새 친구: 테마 → 난이도
  newFriend(slot) {
    const items = [];
    const close = this.overlayItems(items);
    items.push(dim(this, 0.6, close));
    items.push(panel(this, 16, 70, W - 32, 740, PALETTE.cream).setDepth(501));
    items.push(text(this, W / 2, 104, '새 친구 맞이하기', 20, CSS.plum, { fontStyle: 'bold' }).setDepth(502));
    items.push(text(this, W / 2, 132, '① 함께 지낼 곳을 골라 주세요', 13, CSS.plum).setAlpha(0.75).setDepth(502));
    themeGrid(this, items, 152, 502, (id) => {
      close();
      this.pickDifficulty(slot, id);
    }, { cardH: 186 });
    items.push(button(this, W / 2, 774, 140, 48, { label: '취소', fill: PALETTE.creamDark, labelSize: 14, onTap: close }).setDepth(502));
  }

  pickDifficulty(slot, themeId, initial = 'normal') {
    const items = [];
    const close = this.overlayItems(items);
    items.push(dim(this, 0.6, close));
    items.push(panel(this, 20, 110, W - 40, 600, PALETTE.cream).setDepth(501));
    items.push(text(this, W / 2, 144, '새 친구 맞이하기', 20, CSS.plum, { fontStyle: 'bold' }).setDepth(502));
    items.push(text(this, W / 2, 172, '② 난이도를 골라 주세요', 13, CSS.plum).setAlpha(0.75).setDepth(502));
    items.push(text(this, W / 2, 196, '한 번 고르면 바꿀 수 없고, 다음 세대로 이어져요', 11, CSS.coralDark, { fontStyle: 'bold' }).setDepth(502));
    let pick = initial;
    const cards = [];
    const drawCards = () => cards.forEach((c) => c.draw(c.id === pick));
    DIFFICULTY_IDS.forEach((id, i) => {
      const y = 222 + i * 132;
      const cw = W - 80;
      const ch = 118;
      const c = this.add.container(W / 2, y + ch / 2).setDepth(502);
      const g = this.add.graphics();
      c.add(g);
      c.id = id;
      c.draw = (on) => {
        g.clear();
        g.fillStyle(on ? PALETTE[DIFFICULTY_COLOR[id]] : PALETTE.white, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 14);
        g.lineStyle(on ? 4 : 2, PALETTE.plum, on ? 1 : 0.6).strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 14);
      };
      c.add(text(this, -cw / 2 + 18, -ch / 2 + 22, difficultyName(id), 17, CSS.plum, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0.5));
      difficultyLines(id).forEach((line, k) => c.add(text(this, -cw / 2 + 18, -ch / 2 + 50 + k * 22, line, 12, CSS.plum, { align: 'left' }).setOrigin(0, 0.5).setAlpha(0.85)));
      c.setSize(cw, ch);
      c.setInteractive(new Phaser.Geom.Rectangle(0, 0, cw, ch), Phaser.Geom.Rectangle.Contains);
      c.on('pointerup', () => {
        pick = id;
        drawCards();
      });
      cards.push(c);
      items.push(c);
    });
    drawCards();
    items.push(
      button(this, W / 2 - 80, 660, 130, 52, { label: '뒤로', fill: PALETTE.creamDark, labelSize: 15, onTap: () => {
        close();
        this.newFriend(slot);
      } }).setDepth(502),
      button(this, W / 2 + 80, 660, 130, 52, { label: '다음', fill: PALETTE.coral, labelSize: 16, onTap: () => {
        close();
        this.nameFriend(slot, themeId, pick);
      } }).setDepth(502),
    );
  }

  /** ③ 이름 짓기 → 시작 */
  nameFriend(slot, themeId, difficulty) {
    openNaming(this, {
      title: '새 친구 맞이하기',
      step: '③ 이름을 지어 주세요',
      sub: '알에게 이름을 지어 주세요',
      themeId,
      okLabel: '시작',
      onBack: () => this.pickDifficulty(slot, themeId, difficulty),
      onDone: (name) => {
        const state = createState(themeId, now(), { difficulty, name });
        placePet(slot, state);
        this.scene.start('Game');
      },
    });
  }

  // ------------------------------------------------------------------ 가족 앨범: 가문별 쪽
  openFamily() {
    const fam = loadFamily();
    const lineages = [];
    for (const f of fam) {
      const id = f.lineageId || 'old';
      let l = lineages.find((x) => x.id === id);
      if (!l) lineages.push((l = { id, list: [] }));
      l.list.push(f);
    }
    let page = Math.max(0, lineages.length - 1);
    const items = [];
    let pageItems = [];
    const close = this.overlayItems(items);
    const closeAll = () => {
      pageItems.forEach((o) => o.destroy());
      close();
    };
    items.push(dim(this, 0.6, closeAll));
    items.push(panel(this, 18, 70, W - 36, 680, PALETTE.cream).setDepth(501));
    const draw = () => {
      pageItems.forEach((o) => o.destroy());
      pageItems = [];
      const l = lineages[page];
      const first = l.list[0];
      const living = this.snaps.find((s) => s && s.lineageId === l.id);
      pageItems.push(text(this, W / 2, 104, `${first.name} 가문`, 19, CSS.plum, { fontStyle: 'bold' }).setDepth(502));
      const dif = first.difficulty || 'normal';
      pageItems.push(
        text(this, W / 2, 132, `${difficultyName(dif)}${dif === 'hard' ? ' ★' : ''} · ${living ? '지금도 함께 지내요' : '지금은 집에 없어요'}`, 12, CSS.plum).setAlpha(0.75).setDepth(502),
      );
      l.list.slice(-6).reverse().forEach((f, i) => {
        const y = 156 + i * 86;
        const g = this.add.graphics().setDepth(502);
        g.fillStyle(PALETTE.white, f.released ? 0.6 : 1).fillRoundedRect(32, y, W - 64, 78, 12);
        g.lineStyle(2, PALETTE.plum, 0.7).strokeRoundedRect(32, y, W - 64, 78, 12);
        pageItems.push(g);
        const theme = THEMES[f.theme];
        const sp = SPECIES[f.speciesId];
        if (sp) {
          const img = this.add.image(76, y + 72, theme.atlas, sp.scaleRef).setOrigin(0.5, 1).setDepth(503);
          fitInto(img, 66, 66);
          if (f.released) img.setAlpha(0.6);
          pageItems.push(img);
        }
        const d0 = new Date(f.from);
        const d1 = new Date(f.to);
        const star = f.difficulty === 'hard' && !f.released ? ' ★' : '';
        pageItems.push(
          text(this, 124, y + 20, `${f.generation}번째 · ${f.name}${star}`, 14, CSS.plum, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0.5).setDepth(503),
          text(this, 124, y + 42, f.released ? `놓아준 친구 · ${theme.name}` : `${GRADES[f.grade] ? GRADES[f.grade].name : ''} · ${theme.name}`, 12, CSS.plum, { align: 'left' }).setOrigin(0, 0.5).setDepth(503),
          text(this, 124, y + 62, `${d0.getMonth() + 1}/${d0.getDate()} ~ ${d1.getMonth() + 1}/${d1.getDate()}`, 11, CSS.plum, { align: 'left' }).setOrigin(0, 0.5).setAlpha(0.6).setDepth(503),
        );
      });
      if (l.list.length > 6) pageItems.push(text(this, W / 2, 680, '최근 6세대만 보여요', 11, CSS.plum).setAlpha(0.6).setDepth(503));
      if (lineages.length > 1) pageItems.push(text(this, W / 2, 706, `가문 ${page + 1} / ${lineages.length}`, 12, CSS.plum).setAlpha(0.7).setDepth(503));
    };
    draw();
    const flip = (d) => {
      page = (page + d + lineages.length) % lineages.length;
      draw();
    };
    if (lineages.length > 1) {
      items.push(
        button(this, 70, 790, 90, 48, { label: '◀', labelSize: 16, onTap: () => flip(-1) }).setDepth(503),
        button(this, W - 70, 790, 90, 48, { label: '▶', labelSize: 16, onTap: () => flip(1) }).setDepth(503),
      );
    }
    items.push(button(this, W / 2, 790, 140, 48, { label: '닫기', fill: PALETTE.cream, labelSize: 15, onTap: closeAll }).setDepth(503));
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
      if (!this.overlay) this.scene.start('Help', { returnTo: 'Home' });
    });
  }
}
