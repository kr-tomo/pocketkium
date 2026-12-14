import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../data/palette.js';
import { SPECIES, THEMES, DEX_ORDER, ICONS, BRANCH_HINT } from '../data/species.js';
import { CONFIG } from '../rules/config.js';
import { simulate } from '../rules/timeSimulation.js';
import * as care from '../rules/careActions.js';
import { loadState, saveState, loadDex, mergeDex } from '../state.js';
import { now } from '../clock.js';
import { W, H, SCENE_H } from '../layout.js';
import { setupCamera, text, panel, button, bar, toast, dim, fitInto, formatAge } from '../ui/widgets.js';

const PANEL_Y = SCENE_H; // 522
const PANEL_H = 90;
const DOCK_Y = PANEL_Y + PANEL_H; // 612

export class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  init(data) {
    this.pendingMinigame = data && typeof data.minigameScore === 'number' ? data.minigameScore : null;
  }

  create() {
    setupCamera(this);
    this.state = loadState();
    if (!this.state) {
      this.scene.start('ThemeSelect');
      return;
    }
    this.theme = THEMES[this.state.theme];
    this.busy = false; // 액션 애니메이션 중
    this.overlayOpen = false;

    // 자리 비운 동안의 경과 반영
    const events = simulate(this.state, now());

    this.buildScene();
    this.buildStatPanel();
    this.buildDock();
    this.poopSprites = [];
    this.syncPoops();
    this.refreshPet();
    this.refreshHud();

    if (this.pendingMinigame !== null) {
      const r = care.applyMinigameResult(this.state, this.pendingMinigame);
      this.state.stats.bestScore = Math.max(this.state.stats.bestScore || 0, this.pendingMinigame);
      this.time.delayedCall(200, () => toast(this, `놀이 끝! ${r.message}`));
      this.pendingMinigame = null;
      this.refreshHud();
    } else if (events.elapsedMin >= 2) {
      this.time.delayedCall(300, () => this.reportAbsence(events));
    }
    this.handleEvents(events, true);
    this.save();

    // 주기 작업
    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.tickRealtime() });
    this.time.addEvent({ delay: 10000, loop: true, callback: () => this.save() });

    this.onVisibility = () => {
      if (document.visibilityState === 'visible') this.tickRealtime();
      else this.save();
    };
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pagehide', this.onVisibility);
    this.events.once('shutdown', () => {
      document.removeEventListener('visibilitychange', this.onVisibility);
      window.removeEventListener('pagehide', this.onVisibility);
      this.save();
    });
  }

  // ------------------------------------------------------------------ 구성
  buildScene() {
    this.bg = this.add.image(0, 0, this.theme.bg).setOrigin(0).setDisplaySize(W, SCENE_H);
    this.bg.setInteractive();

    const p = this.theme.petPos;
    this.petShadow = this.add.ellipse(p.x, p.y + 4, 90, 18, PALETTE.plum, 0.18);
    this.pet = this.add.sprite(p.x, p.y, this.theme.atlas, SPECIES[this.state.speciesId].scaleRef).setOrigin(0.5, 1);
    this.pet.setInteractive({ useHandCursor: true });
    this.pet.on('pointerup', () => this.pokePet());
    this.petZzz = text(this, p.x + 50, p.y - 150, 'z z Z', 20, CSS.cream, { fontStyle: 'bold' }).setVisible(false).setDepth(20);
    this.petSick = this.add.image(p.x + 46, p.y - 120, 'items_ui', ICONS.medicine).setVisible(false).setDepth(20);
    fitInto(this.petSick, 26, 26);

    // 야간 오버레이 (장면 영역만)
    this.night = this.add.rectangle(0, 0, W, SCENE_H, PALETTE.indigo, 0.55).setOrigin(0).setDepth(10).setVisible(false);

    // 상단 정보
    this.nameText = text(this, 14, 16, '', 15, CSS.plum, { fontStyle: 'bold', backgroundColor: 'rgba(253,246,233,0.85)', padding: { x: 8, y: 4 } })
      .setOrigin(0, 0.5)
      .setDepth(30);
    this.ageText = text(this, 14, 42, '', 12, CSS.plum, { backgroundColor: 'rgba(253,246,233,0.85)', padding: { x: 8, y: 3 } })
      .setOrigin(0, 0.5)
      .setDepth(30);
    this.homeBtn = button(this, W - 34, 26, 48, 36, { label: '홈', fill: PALETTE.cream, labelSize: 13, onTap: () => this.goHome() }).setDepth(30);
  }

  buildStatPanel() {
    const g = this.add.graphics().setDepth(40);
    g.fillStyle(PALETTE.peach, 1);
    g.fillRect(0, PANEL_Y, W, H - PANEL_Y);
    g.lineStyle(3, PALETTE.plum, 1);
    g.lineBetween(0, PANEL_Y + 1, W, PANEL_Y + 1);
    g.fillStyle(PALETTE.cream, 1);
    g.fillRoundedRect(8, PANEL_Y + 8, W - 16, PANEL_H - 14, 12);
    g.lineStyle(2, PALETTE.plum, 0.5);
    g.strokeRoundedRect(8, PANEL_Y + 8, W - 16, PANEL_H - 14, 12);

    const mk = (col, row, icon, color) => {
      const x = 18 + col * 128;
      const y = PANEL_Y + 24 + row * 36;
      const img = this.add.image(x + 12, y + 6, 'items_ui', icon).setDepth(41);
      fitInto(img, 24, 24);
      return bar(this, x + 30, y, 86, 12, color);
    };
    this.bars = {
      hunger: mk(0, 0, ICONS.meal, PALETTE.coral),
      energy: mk(0, 1, ICONS.bolt, PALETTE.lemon),
      happiness: mk(1, 0, ICONS.heart, PALETTE.coral),
      health: mk(1, 1, ICONS.medicine, PALETTE.mint),
    };
    Object.values(this.bars).forEach((b) => b.set(0));
    this.add.image(286, PANEL_Y + 30, 'coin').setDepth(41).setScale(0.75);
    this.coinText = text(this, 302, PANEL_Y + 30, '0', 15, CSS.plum, { fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(41);
    this.poopText = text(this, 286, PANEL_Y + 64, '', 12, CSS.plum).setOrigin(0, 0.5).setDepth(41);
    this.poopIcon = this.add.image(276, PANEL_Y + 64, 'items_ui', ICONS.poop).setDepth(41);
    fitInto(this.poopIcon, 20, 20);
  }

  buildDock() {
    const bw = 114;
    const bh = 96;
    const xs = [12 + bw / 2, 138 + bw / 2, 264 + bw / 2];
    const ys = [DOCK_Y + 12 + bh / 2, DOCK_Y + 120 + bh / 2];
    const defs = [
      { key: 'feed', icon: ICONS.meal, label: '식사', fill: PALETTE.cream, onTap: () => this.openFeedMenu() },
      { key: 'play', icon: ICONS.play, label: '놀기', fill: PALETTE.cream, onTap: () => this.startMinigame() },
      { key: 'light', icon: ICONS.light, label: '조명', fill: PALETTE.lemon, onTap: () => this.doAction(care.toggleLight) },
      { key: 'clean', icon: ICONS.clean, label: '청소', fill: PALETTE.mint, onTap: () => this.doClean() },
      { key: 'medicine', icon: ICONS.medicine, label: '치료', fill: PALETTE.cream, onTap: () => this.doMedicine() },
      { key: 'dex', icon: ICONS.heart, label: '도감', fill: PALETTE.coral, onTap: () => this.openDex() },
    ];
    this.dock = {};
    defs.forEach((d, i) => {
      this.dock[d.key] = button(this, xs[i % 3], ys[Math.floor(i / 3)], bw, bh, { ...d, iconSize: 44, labelSize: 14 }).setDepth(45);
    });
  }

  // ------------------------------------------------------------------ 갱신
  tickRealtime() {
    if (!this.state) return;
    const events = simulate(this.state, now());
    if (events.length) this.handleEvents(events, false);
    this.refreshHud();
    this.refreshPet();
  }

  refreshHud() {
    const s = this.state;
    this.bars.hunger.set(s.hunger);
    this.bars.happiness.set(s.happiness);
    this.bars.energy.set(s.energy);
    this.bars.health.set(s.health);
    this.coinText.setText(String(s.coins));
    this.poopText.setText(`${s.poopCount} / ${CONFIG.POOP_MAX}`);
    const sp = SPECIES[s.speciesId];
    this.nameText.setText(`${sp.name}${s.isSick ? ' · 아픔' : ''}`);
    const stageName = { egg: '알', baby: '아기', adult: '성체' }[s.stage];
    this.ageText.setText(`${stageName} · ${formatAge(now() - s.createdAt)}째 · 케어미스 ${s.careMistakes}`);
    this.night.setVisible(!s.isLightOn);
    this.petZzz.setVisible(!s.isLightOn && s.stage !== 'egg');
    this.petSick.setVisible(s.isSick && s.isLightOn);
    this.dock.light.setLabel(s.isLightOn ? '조명 끄기' : '조명 켜기');
    this.dock.medicine.setEnabled(s.isSick || s.health < 70);
    this.dock.clean.setEnabled(s.poopCount > 0);
    const canPlay = care.canPlay(s).ok;
    this.dock.play.setEnabled(canPlay);
    this.dock.feed.setEnabled(s.stage !== 'egg');
    if (this.state.poopCount !== this.poopSprites.length) this.syncPoops();
  }

  /** 상태에 맞는 기본 애니메이션으로 되돌린다 (액션 중이면 건너뜀) */
  refreshPet(force = false) {
    if (this.busy && !force) return;
    const s = this.state;
    const sp = SPECIES[s.speciesId];
    const ref = this.textures.getFrame(this.theme.atlas, sp.scaleRef);
    this.pet.setScale(sp.height / ref.height);
    let anim = 'idle';
    if (!s.isLightOn && s.stage !== 'egg') anim = 'sleep';
    else if (s.isSick) anim = 'sick';
    this.playAnim(anim, true);
    this.eggWobble(s.stage === 'egg');
    this.petShadow.setSize(Math.min(120, sp.height * 0.7), 18);
    this.petShadow.setVisible(anim !== 'sleep');
  }

  eggWobble(on) {
    if (on && !this.wobble) {
      this.wobble = this.tweens.add({ targets: this.pet, angle: { from: -5, to: 5 }, duration: 700, yoyo: true, repeat: -1, hold: 1200, repeatDelay: 1200, ease: 'Sine.easeInOut' });
    } else if (!on && this.wobble) {
      this.wobble.stop();
      this.wobble = null;
      this.pet.setAngle(0);
    }
  }

  playAnim(anim, loopFallback) {
    const key = `${this.state.speciesId}:${anim}`;
    const fallback = `${this.state.speciesId}:idle`;
    const k = this.anims.exists(key) ? key : fallback;
    if (this.pet.anims.currentAnim?.key === k && this.pet.anims.isPlaying) return k;
    this.pet.play(k, true);
    return k;
  }

  /** 일회성 애니메이션 후 기본 상태로 복귀 */
  oneShot(anim, ms) {
    this.busy = true;
    this.playAnim(anim);
    this.time.delayedCall(ms, () => {
      this.busy = false;
      this.refreshPet();
    });
  }

  syncPoops() {
    const s = this.state;
    while (this.poopSprites.length > s.poopCount) this.poopSprites.pop().destroy();
    while (this.poopSprites.length < s.poopCount) {
      const i = this.poopSprites.length;
      const [x0, x1] = this.theme.floorX;
      const [y0, y1] = this.theme.floorY;
      // 펫 주변을 피해 결정적으로 배치
      const x = x0 + ((i * 97 + 31) % (x1 - x0));
      const y = y0 + ((i * 61 + 17) % (y1 - y0));
      const p = this.add.image(x, y, 'items_ui', ICONS.poop).setOrigin(0.5, 1).setDepth(5);
      fitInto(p, 40, 40);
      p.setInteractive({ useHandCursor: true });
      p.on('pointerup', () => {
        const r = care.clean(this.state, 1);
        if (r.ok) {
          this.puff(p.x, p.y - 20);
          this.syncPoops();
          this.refreshHud();
          this.save();
        }
      });
      this.poopSprites.push(p);
    }
  }

  puff(x, y) {
    const t = text(this, x, y, '✦', 22, CSS.plum).setDepth(25);
    this.tweens.add({ targets: t, y: y - 30, alpha: 0, scale: 1.6, duration: 450, onComplete: () => t.destroy() });
  }

  // ------------------------------------------------------------------ 액션
  doAction(fn, anim = null, ms = 0) {
    if (this.overlayOpen) return;
    const r = fn(this.state);
    toast(this, r.message);
    if (r.ok && anim) this.oneShot(anim, ms);
    this.refreshHud();
    this.refreshPet();
    this.save();
    return r;
  }

  openFeedMenu() {
    if (this.overlayOpen || this.state.stage === 'egg') return;
    this.overlayOpen = true;
    const items = [];
    const close = () => {
      items.forEach((i) => i.destroy());
      this.overlayOpen = false;
    };
    items.push(dim(this, 0.35, close));
    items.push(panel(this, 30, 330, W - 60, 170, PALETTE.cream).setDepth(501));
    items.push(text(this, W / 2, 356, '무엇을 줄까요?', 17, CSS.plum, { fontStyle: 'bold' }).setDepth(502));
    const pick = (fn) => {
      close();
      this.doAction(fn, 'eat', 1600);
    };
    items.push(
      button(this, W / 2 - 75, 430, 130, 100, { icon: ICONS.meal, iconSize: 48, label: '주먹밥 (무료)', onTap: () => pick(care.feedMeal) }).setDepth(502),
      button(this, W / 2 + 75, 430, 130, 100, {
        icon: ICONS.snack,
        iconSize: 48,
        label: `컵케이크 (${CONFIG.SNACK_COST}코인)`,
        fill: PALETTE.lemon,
        onTap: () => pick(care.feedSnack),
      }).setDepth(502),
    );
  }

  doClean() {
    const r = this.doAction((s) => care.clean(s));
    if (r.ok) {
      this.poopSprites.forEach((p) => this.puff(p.x, p.y - 20));
      this.syncPoops();
    }
  }

  doMedicine() {
    this.doAction(care.giveMedicine, 'jump', 900);
  }

  pokePet() {
    if (this.overlayOpen || this.busy) return;
    if (this.state.stage === 'egg') {
      this.tweens.add({ targets: this.pet, angle: { from: -6, to: 6 }, duration: 90, yoyo: true, repeat: 3, onComplete: () => this.pet.setAngle(0) });
      return;
    }
    if (!this.state.isLightOn) return;
    this.oneShot('jump', 800);
    this.tweens.add({ targets: this.pet, y: this.pet.y - 24, duration: 200, yoyo: true, ease: 'Quad.easeOut' });
  }

  startMinigame() {
    if (this.overlayOpen) return;
    const r = care.canPlay(this.state);
    if (!r.ok) {
      toast(this, r.message);
      return;
    }
    this.save();
    this.scene.start('MiniGame', { theme: this.state.theme });
  }

  goHome() {
    if (this.overlayOpen) return;
    this.save();
    this.scene.start('ThemeSelect');
  }

  // ------------------------------------------------------------------ 이벤트
  handleEvents(events, silent) {
    for (const e of events) {
      if (e.type === 'hatched') this.celebrate('알이 부화했어요! 🎉', `${this.state.theme}_egg:hatch`);
      else if (e.type === 'evolved') this.celebrate(`${SPECIES[e.speciesId].name}(으)로 진화했어요!`, null);
      else if (!silent && e.type === 'sick') toast(this, '아파요... 약이 필요해요');
      else if (!silent && e.type === 'mistake') toast(this, '케어 미스! 더 신경 써 주세요');
      else if (!silent && e.type === 'poop') toast(this, '응가를 했어요');
    }
  }

  celebrate(msg, animKey) {
    if (animKey && this.anims.exists(animKey)) {
      // 부화: 알 프레임으로 깨지는 연출을 먼저 보여 주고 새 모습으로 바꾼다
      this.busy = true;
      this.eggWobble(false);
      this.pet.play(animKey);
      this.time.delayedCall(1200, () => {
        this.busy = false;
        this.refreshPet(true);
      });
    } else {
      this.refreshPet(true);
    }
    this.cameras.main.flash(400, 255, 243, 176);
    for (let i = 0; i < 8; i++) {
      const s = this.add.image(this.pet.x + (i - 4) * 28, this.pet.y - 60, 'star').setScale(0.35).setDepth(26);
      this.tweens.add({ targets: s, y: s.y - 80 - (i % 3) * 20, alpha: 0, duration: 900 + i * 60, onComplete: () => s.destroy() });
    }
    this.time.delayedCall(300, () => toast(this, msg, 470, 2600));
  }

  reportAbsence(events) {
    const parts = [`${formatAge(events.elapsedMin * 60000)} 동안 자리를 비웠어요.`];
    const n = (t) => events.filter((e) => e.type === t).length;
    if (n('poop')) parts.push(`응가 ${n('poop')}번`);
    if (n('mistake')) parts.push(`케어 미스 ${n('mistake')}번`);
    if (n('sick')) parts.push('병에 걸렸어요');
    if (events.some((e) => e.type === 'skipped')) parts.push('(7일 이후는 멈춰 있었어요)');
    toast(this, parts.join(' '), 470, 3200);
  }

  save() {
    if (this.state) saveState(this.state);
  }

  // ------------------------------------------------------------------ 도감
  openDex() {
    if (this.overlayOpen) return;
    this.overlayOpen = true;
    mergeDex(this.state.discoveredIds);
    const discovered = new Set(loadDex());
    const items = [];
    let page = this.state.theme;
    const close = () => {
      items.forEach((i) => i.destroy());
      this.overlayOpen = false;
    };
    items.push(dim(this, 0.6));

    const frameW = 340;
    const scale = frameW / 896;
    const fx = W / 2;
    const fy = 20 + (1200 * scale) / 2;
    const frame = this.add.image(fx, fy, 'pokedex_frame').setScale(scale).setDepth(501);
    items.push(frame);
    const slots = this.cache.json.get('pokedex_slots').slots;
    const title = text(this, fx, fy - (1200 * scale) / 2 + 118 * scale, '', 15, CSS.cream, { fontStyle: 'bold' }).setDepth(503);
    items.push(title);
    let pageItems = [];

    const render = () => {
      pageItems.forEach((i) => i.destroy());
      pageItems = [];
      const theme = THEMES[page];
      title.setText(`도감 · ${theme.name}`);
      const order = DEX_ORDER[page];
      slots.forEach((slot, i) => {
        const cx = fx + (slot.x - 448) * scale;
        const cy = fy + (slot.y - 600) * scale;
        const sw = slot.w * scale;
        const sh = slot.h * scale;
        if (i < order.length) {
          const id = order[i];
          const sp = SPECIES[id];
          const known = discovered.has(id);
          const img = this.add.image(cx, cy - 8, theme.atlas, known ? sp.scaleRef : `${sp.scaleRef}_sil`).setDepth(502);
          fitInto(img, sw - 20, sh - 36);
          if (!known) img.setAlpha(0.8);
          const label = known ? sp.name : '???';
          pageItems.push(img, text(this, cx, cy + sh / 2 - 12, label, 11, CSS.plum, { fontStyle: 'bold' }).setDepth(502));
          if (!known && id.includes('adult')) {
            const branch = id.split('_').pop();
            pageItems.push(text(this, cx, cy + sh / 2 - 26, BRANCH_HINT[branch], 8, CSS.plum, { wordWrap: { width: sw - 12 } }).setDepth(502).setAlpha(0.7));
          }
        } else {
          // 현재 상태 슬롯
          const sp = SPECIES[this.state.speciesId];
          const img = this.add.image(cx, cy - 8, this.theme.atlas, sp.scaleRef).setDepth(502);
          fitInto(img, sw - 20, sh - 36);
          const own = page === this.state.theme;
          img.setVisible(own);
          pageItems.push(
            img,
            text(this, cx, cy - 8, own ? '' : '다른 테마', 11, CSS.plum).setDepth(502).setAlpha(0.6),
            text(this, cx, cy + sh / 2 - 12, own ? `지금 · ${formatAge(now() - this.state.createdAt)}` : '', 10, CSS.plum, { fontStyle: 'bold' }).setDepth(502),
          );
        }
      });
      const count = order.filter((id) => discovered.has(id)).length;
      pageItems.push(text(this, fx, fy + (1200 * scale) / 2 - 36, `${count} / ${order.length} 발견`, 12, CSS.plum).setDepth(502));
    };
    render();

    const flip = () => {
      page = page === 'room' ? 'field' : 'room';
      render();
    };
    // 프레임 양옆 화살표 영역
    const arrowY = fy + (600 - 600) * scale;
    const left = this.add.rectangle(fx - frameW / 2 + 22, arrowY, 44, 120, PALETTE.plum, 0.001).setDepth(503).setInteractive();
    const right = this.add.rectangle(fx + frameW / 2 - 22, arrowY, 44, 120, PALETTE.plum, 0.001).setDepth(503).setInteractive();
    left.on('pointerup', flip);
    right.on('pointerup', flip);
    items.push(left, right);
    items.push(button(this, W / 2, H - 110, 200, 52, { label: '닫기', fill: PALETTE.cream, labelSize: 16, onTap: () => { pageItems.forEach((i) => i.destroy()); close(); } }).setDepth(503));
    items.push(button(this, W / 2, H - 50, 200, 44, { label: '다른 테마 보기 ◀ ▶', fill: PALETTE.mint, labelSize: 13, onTap: flip }).setDepth(503));
  }
}
