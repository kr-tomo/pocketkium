import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../data/palette.js';
import { SPECIES, THEMES, DEX_ORDER, ICONS, BRANCH_HINT } from '../data/species.js';
import { CONFIG } from '../rules/config.js';
import { simulate } from '../rules/timeSimulation.js';
import * as care from '../rules/careActions.js';
import { MINIGAMES, GAME_BY_ID, isUnlocked, unlockText, energyCost } from '../rules/minigames.js';
import { DECOR_BY_ID, decorAt, decorFactor, buyDecor, removeDecor, effectLines } from '../rules/decor.js';
import { openShop } from '../ui/shop.js';
import { josa, josaRo } from '../rules/josa.js';
import { PHASE_NAME, formatMinute, sleepMinutes, scheduleProblem, phaseAt, currentTimeZone } from '../rules/daycycle.js';
import { loadState, saveState, loadDex, mergeDex, loadFamily, loadHome, loadPet, loadDexHard } from '../state.js';
import { difficultyName, DIFFICULTY_COLOR } from '../rules/difficulty.js';
import { heightMarks, familyFrames, cairns, constellations, eggPattern } from '../rules/marks.js';
import { drawEggPattern, MARK_COLOR } from '../ui/legacyDraw.js';
import { STAGE_NAME, PERSONALITY_NAME, stageProgress } from '../rules/evolution.js';
import { bondLevel } from '../rules/bond.js';
import { ensureDay, MISSION_BY_ID } from '../rules/daily.js';
import { activeEvents, handleEvent, WEATHER_NAME } from '../rules/events.js';
import { displayName, petName } from '../rules/legacy.js';
import { nameplate } from '../ui/nameplate.js';
import { slotsOpen } from '../rules/decor.js';
import { now } from '../clock.js';
import { W, H, SCENE_H } from '../layout.js';
import { setupCamera, text, panel, button, bar, toast, dim, fitInto, formatAge, notify } from '../ui/widgets.js';

// 세대 흔적 자리 (논리 좌표, docs/REPORT-2026-12-17-여러-마리-난이도-세대.md ④)
const LEGACY_POS = {
  room: {
    height: { x: 52, base: 380, k: 1.2 }, // 왼쪽 벽 모서리
    frames: [{ x: 302, y: 146 }, { x: 327, y: 134 }, { x: 315, y: 184 }], // 창문 오른쪽 벽
    photo: { x: 314, y: 156 },
  },
  field: {
    height: { x: 351, base: 390, k: 0.3 }, // 오른쪽 울타리 앞 기둥
    cairns: [{ x: 112, y: 305 }, { x: 134, y: 307 }, { x: 156, y: 305 }], // 왼쪽 덤불 옆
  },
  dino: {
    height: { x: 336, base: 300, k: 0.6 }, // 오른쪽 야자수 줄기
    cairns: [{ x: 96, y: 398 }, { x: 118, y: 400 }, { x: 140, y: 398 }], // 왼쪽 흙바닥
  },
  robot: {
    height: { x: 346, base: 342, k: 0.3 }, // 기지 돔 벽
    cairns: [{ x: 152, y: 368 }, { x: 174, y: 370 }, { x: 196, y: 368 }], // 크레이터 앞
  },
  bird: {
    height: { x: 362, base: 360, k: 0.4 }, // 오른쪽 나무 줄기
    cairns: [{ x: 352, y: 470 }, { x: 368, y: 472 }, { x: 384, y: 470 }], // 아래 바위 턱
  },
};
// 밤하늘 하트 별자리: 별 7개 (왼쪽 위부터 시계 반대로), 완성되면 가운데 오목한 점까지 잇는다
const HEART = [[-20, -14], [-36, 4], [-20, 24], [0, 42], [20, 24], [36, 4], [20, -14]];
const HEART_DIP = [0, -2];
const HEART_AT = [{ x: 225, y: 84, s: 1 }, { x: 110, y: 168, s: 0.8 }];

const PANEL_Y = SCENE_H; // 522
const PANEL_H = 90;
const DOCK_Y = PANEL_Y + PANEL_H; // 612

export class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  init(data) {
    this.pendingMinigame = data && data.minigame ? data.minigame : null;
    // scene.restart() 는 마지막 data 를 다시 넘기므로, 놀이 결과가 두 번 반영되지 않게 비운다
    if (this.sys.settings.data) this.sys.settings.data = {};
  }

  create() {
    setupCamera(this);
    this.state = loadState();
    if (!this.state) {
      this.scene.start('Home');
      return;
    }
    this.theme = THEMES[this.state.theme];
    this.busy = false; // 액션 애니메이션 중
    this.overlayOpen = false;

    // 자리 비운 동안의 경과 반영
    ensureDay(this.state, now());
    const events = simulate(this.state, now());
    // 기기 시간대가 바뀌었으면 알려 준다 (계산은 항상 지금 기기의 로컬 시각 기준)
    const tz = currentTimeZone();
    const tzChanged = tz && this.state.timeZone && tz !== this.state.timeZone;
    if (tz) this.state.timeZone = tz;

    this.buildScene();
    this.buildStatPanel();
    this.buildDock();
    this.poopSprites = [];
    this.syncPoops();
    this.refreshPet();
    this.refreshHud();

    if (this.pendingMinigame) {
      const { id, result } = this.pendingMinigame;
      const r = care.applyMinigameResult(this.state, id, result, now());
      this.time.delayedCall(200, () => {
        notify(this, `${GAME_BY_ID[id].name} 끝! ${r.message}`, 2400);
        this.handleEvents(r.events || [], false);
      });
      this.pendingMinigame = null;
      this.refreshHud();
    } else if (tzChanged) {
      this.time.delayedCall(300, () => toast(this, `시간대가 ${tz}(으)로 바뀌었어요. 하루 일과도 이 시간대를 따라요`, 470, 3200));
    } else if (events.elapsedMin >= 2 || events.some((e) => e.type === 'clockBack')) {
      this.time.delayedCall(300, () => this.reportAbsence(events));
    }
    this.handleEvents(events, true);
    this.save();
    // 엔딩이 열렸으면 엔딩 화면으로
    if (this.state.ending && !this.state.ending.seen && !this.state.endingDone) {
      this.time.delayedCall(events.some((e) => e.type === 'ending') ? 1500 : 400, () => {
        this.save();
        this.scene.start('Ending');
      });
    }
    // 함께 키우는 다른 친구: 손님으로 오고, 돌봄이 필요하면 위쪽에 알린다
    this.otherPets = [];
    this.time.delayedCall(600, () => this.checkOtherPets());
    // 친밀도가 높으면 가끔 특별 동작
    this.time.addEvent({ delay: 22000, loop: true, callback: () => this.maybePose() });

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
    // 꾸미기 아이템은 펫보다 뒤(위쪽 자리) 또는 앞(아래쪽 자리)에 놓인다
    this.decorSprites = [];
    this.decorKey = '';
    this.petShadow = this.add.ellipse(p.x, p.y + 4, 90, 18, PALETTE.plum, 0.18).setDepth(2);
    this.pet = this.add.sprite(p.x, p.y, this.theme.atlas, SPECIES[this.state.speciesId].scaleRef).setOrigin(0.5, 1).setDepth(3);
    this.pet.setInteractive({ useHandCursor: true });
    this.pet.on('pointerup', () => this.pokePet());
    this.petZzz = text(this, p.x + 50, p.y - 150, 'z z Z', 20, CSS.cream, { fontStyle: 'bold' }).setVisible(false).setDepth(20);
    this.petSick = this.add.image(p.x + 46, p.y - 120, 'items_ui', ICONS.medicine).setVisible(false).setDepth(20);
    fitInto(this.petSick, 26, 26);

    // 야간 오버레이 (장면 영역만) + 밤하늘 장식
    this.night = this.add.rectangle(0, 0, W, SCENE_H, PALETTE.indigo, 0.55).setOrigin(0).setDepth(10).setVisible(false);
    this.nightDecor = this.add.container(0, 0).setDepth(11).setVisible(false);
    // 초승달: 큰 원에서 작은 원을 뺀 모양을 다각형으로 그린다
    const moon = this.add.graphics();
    // Graphics 는 오목한 다각형을 부채꼴로 채우므로 earcut 으로 삼각형을 나눠 그린다
    const pts = crescentPoints(W - 70, 110, 22, W - 58, 101, 20);
    const tri = Phaser.Geom.Polygon.Earcut(pts.flatMap((p) => [p.x, p.y]));
    moon.fillStyle(PALETTE.lemon, 1);
    for (let k = 0; k < tri.length; k += 3) {
      const [a, b, c] = [pts[tri[k]], pts[tri[k + 1]], pts[tri[k + 2]]];
      moon.fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
    }
    this.nightDecor.add(moon);
    const heartPts = (this.theme.heartAt || HEART_AT).flatMap((h) => HEART.map(([dx, dy]) => [h.x + dx * h.s, h.y + dy * h.s]));
    [[60, 120], [120, 90], [200, 140], [260, 80], [90, 200], [300, 190]].forEach(([x, y], i) => {
      if (heartPts.some(([hx, hy]) => Math.hypot(hx - x, hy - y) < 24)) return; // 별자리 자리는 비운다
      const st = this.add.image(x, y, 'star').setDisplaySize(14, 14).setAlpha(0.8);
      this.tweens.add({ targets: st, alpha: 0.25, duration: 900 + i * 170, yoyo: true, repeat: -1 });
      this.nightDecor.add(st);
    });

    this.buildLegacy();

    // 상단 정보: 테마별 이름 팻말 + 그 아래 작은 정보 줄 (난이도 · 종 · 단계 · 나이 / 하루 일과 / 친밀도)
    const PLATE_W = 112;
    this.plate = nameplate(this, 6, 4, PLATE_W, this.theme.id, '').setDepth(30);
    const top = Math.round(4 + this.plate.plateHeight + 12);
    const chip = { backgroundColor: 'rgba(253,246,233,0.85)', padding: { x: 8, y: 3 } };
    this.diffBadge = text(this, 12, top, '', 10, CSS.plum, { fontStyle: 'bold', padding: { x: 5, y: 2 } }).setOrigin(0, 0.5).setDepth(31);
    this.ageText = text(this, 50, top, '', 11, CSS.plum, chip).setOrigin(0, 0.5).setDepth(30);
    this.phaseText = text(this, 12, top + 24, '', 11, CSS.plum, chip).setOrigin(0, 0.5).setDepth(30);
    // 친밀도 하트 5칸
    this.hearts = [];
    for (let i = 0; i < 5; i++) {
      const h = this.add.image(20 + i * 17, top + 48, 'growth_ui', 'heart_empty').setDepth(30);
      fitInto(h, 15, 15);
      this.hearts.push(h);
    }
    this.bondText = text(this, 106, top + 48, '', 11, CSS.plum, { fontStyle: 'bold', backgroundColor: 'rgba(253,246,233,0.85)', padding: { x: 4, y: 1 } })
      .setOrigin(0, 0.5)
      .setDepth(30);
    // 엔딩 배지: 팻말 오른쪽
    this.badge = this.add.image(6 + PLATE_W + 14, 4 + this.plate.plateHeight * 0.6, 'growth_ui', 'badge').setDepth(31).setVisible(false);
    fitInto(this.badge, 22, 22);
    this.homeBtn = button(this, W - 34, 26, 48, 36, { label: '홈', fill: PALETTE.cream, labelSize: 13, onTap: () => this.goHome() }).setDepth(30);
    this.dailyBtn = button(this, W - 206, 26, 52, 36, { label: '과제', fill: PALETTE.mint, labelSize: 13, onTap: () => this.openDaily() }).setDepth(30);
    // 깜짝 이벤트 표시물
    this.eventSprites = [];
    this.eventKey = '';
    this.settingsBtn = button(this, W - 90, 26, 52, 36, { label: '설정', fill: PALETTE.cream, labelSize: 13, onTap: () => this.openSettings() }).setDepth(30);
    this.shopBtn = button(this, W - 148, 26, 52, 36, { label: '상점', fill: PALETTE.lemon, labelSize: 13, onTap: () => this.openShop() }).setDepth(30);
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
    this.add.image(286, PANEL_Y + 30, 'coin').setDepth(41).setDisplaySize(24, 24);
    this.coinText = text(this, 302, PANEL_Y + 30, '0', 15, CSS.plum, { fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(41);
    // 코인 숫자를 눌러도 상점이 열린다
    this.add
      .rectangle(268, PANEL_Y + 12, 104, 36, PALETTE.white, 0.001)
      .setOrigin(0)
      .setDepth(42)
      .setInteractive({ useHandCursor: true })
      .on('pointerup', () => this.openShop());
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
      { key: 'play', icon: ICONS.play, label: '놀기', fill: PALETTE.cream, onTap: () => this.openPlayMenu() },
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
    this.plate.setLabel(petName(s, sp.name));
    const dif = s.difficulty || 'normal';
    this.diffBadge.setText(difficultyName(dif)).setBackgroundColor(CSS[DIFFICULTY_COLOR[dif]]);
    this.ageText.setX(this.diffBadge.x + this.diffBadge.width + 4);
    this.badge.setVisible(Boolean(s.endingDone));
    // 세대 수는 글자로 쓰지 않는다 (방에 쌓인 흔적으로 느끼게)
    const who = s.name ? `${displayName(s, sp.name)} · ` : '';
    this.ageText.setText(`${who}${STAGE_NAME[s.stage]} · ${formatAge(now() - s.createdAt)}째 · 케어미스 ${s.careMistakes}${s.isSick ? ' · 아픔' : ''}`);
    this.ageText.setScale(Math.min(1, (W - 20 - this.ageText.x) / Math.max(1, this.ageText.width)));
    const lv = bondLevel(s);
    this.hearts.forEach((h, i) => h.setFrame(i < lv ? 'heart_full' : 'heart_empty') && fitInto(h, 15, 15));
    this.bondText.setText(`Lv${lv}`);
    this.renderEvents();
    const isNight = s.phase === 'night';
    this.night.setVisible(!s.isLightOn);
    this.night.setAlpha(isNight ? 1 : 0.75);
    this.nightDecor.setVisible(isNight);
    this.petZzz.setVisible(!s.isLightOn && s.stage !== 'egg');
    this.petSick.setVisible(s.isSick && s.isLightOn);
    if (isNight) this.dock.light.setLabel(s.isLightOn ? '재우기' : '깨우기');
    else this.dock.light.setLabel(s.isLightOn ? '조명 끄기' : '조명 켜기');
    const sch = s.schedule;
    const phaseIcon = { day: '☀', evening: '☁', night: '☾', morning: '☼' }[s.phase] || '';
    this.phaseText.setText(`${phaseIcon} ${PHASE_NAME[s.phase] || ''} · 취침 ${formatMinute(sch.bed)} · 기상 ${formatMinute(sch.wake)}`);
    this.dock.medicine.setEnabled(s.isSick || s.health < 70);
    this.dock.clean.setEnabled(s.poopCount > 0);
    const canPlay = care.canPlay(s).ok;
    this.dock.play.setEnabled(canPlay);
    this.dock.feed.setEnabled(s.stage !== 'egg');
    if (this.state.poopCount !== this.poopSprites.length) this.syncPoops();
    this.renderDecor();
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
    this.refreshEggPattern();
    this.petShadow.setSize(Math.min(120, sp.height * 0.7), 18);
    this.petShadow.setVisible(anim !== 'sleep');
  }

  /**
   * 먹는 모습: 고른 음식(주먹밥 · 컵케이크)을 입 앞에 놓고 한 입씩 베어 문다 (4단계 그림, BootScene).
   * 모든 펫이 같은 방식이라, 펫 그림에는 음식을 그리지 않는다.
   */
  feedFx(kind, ms) {
    const h = this.pet.displayHeight;
    const w = Math.abs(this.pet.displayWidth);
    const size = Phaser.Math.Clamp(h * 0.3, 26, 44);
    const x = this.pet.x + w * 0.2;
    const y = this.theme.petPos.y - h * 0.42;
    const food = this.add.image(x, y, `food_${kind}_0`).setDepth(4);
    const scale = size / food.height;
    food.setScale(0.01);
    this.tweens.add({ targets: food, scale, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: food, y: y - 3, duration: 260, yoyo: true, repeat: -1, delay: 200 });
    const crumbColor = kind === 'snack' ? [0xf6b3c3, 0xb98563] : [0xffffff, 0x4b5b45];
    const crumbs = (n) => {
      for (let i = 0; i < n; i++) {
        const c = this.add.rectangle(food.x + (Math.random() - 0.3) * size * 0.6, food.y, 4, 4, crumbColor[i % 2]).setDepth(5);
        c.setStrokeStyle(1, PALETTE.plum);
        this.tweens.add({ targets: c, y: this.theme.petPos.y - 2, x: c.x + (Math.random() - 0.5) * 24, duration: 420 + Math.random() * 200, ease: 'Quad.easeIn', onComplete: () => this.tweens.add({ targets: c, alpha: 0, duration: 250, onComplete: () => c.destroy() }) });
      }
    };
    [1, 2, 3].forEach((k) => {
      this.time.delayedCall(ms * (0.12 + k * 0.22), () => {
        if (!food.active) return;
        food.setTexture(`food_${kind}_${k}`);
        crumbs(2 + k);
      });
    });
    this.time.delayedCall(ms * 0.9, () => {
      crumbs(3);
      this.tweens.add({ targets: food, scale: 0, alpha: 0, duration: 160, onComplete: () => food.destroy() });
    });
  }

  /** 친밀도가 높으면 가끔 특별 동작 (책 읽기·신나는 춤) */
  maybePose() {
    const s = this.state;
    if (!s || this.busy || this.overlayOpen || !s.isLightOn || s.isSick || s.stage === 'egg') return;
    if (bondLevel(s) < CONFIG.BOND_POSE_LEVEL || !this.anims.exists(`${s.speciesId}:pose`)) return;
    this.busy = true;
    this.pet.play(`${s.speciesId}:pose`);
    this.time.delayedCall(4500, () => {
      this.busy = false;
      this.refreshPet();
    });
  }

  // ------------------------------------------------------------------ 세대 흔적 (A 키 · B 액자/돌탑 · C 별자리 · D 알 무늬)
  buildLegacy() {
    const legacy = this.state.legacy || [];
    const pos = LEGACY_POS[this.state.theme];
    this.legacyItems = [];
    // D 알 무늬: 알 위에 겹쳐 그리고 update() 에서 알의 흔들림을 따라간다
    this.eggMarks = this.add.graphics().setDepth(3.1).setVisible(false);
    this.eggMarksKey = '';
    if (!legacy.length || !pos) return;
    // A 키 재기 자국: 그 세대 성체 키에 비례한 높이에 갈래 색 눈금
    const g = this.add.graphics().setDepth(1);
    heightMarks(legacy).forEach((m, i) => {
      const sp = SPECIES[m.speciesId];
      const y = Math.round(pos.height.base - (sp ? sp.height : 140) * pos.height.k);
      const x = pos.height.x + (i % 2 ? 2 : -2);
      g.fillStyle(PALETTE.plum, m.faded ? 0.18 : 0.55).fillRect(x - 8, y - 1, 16, 4);
      g.fillStyle(MARK_COLOR[m.color], m.faded ? 0.35 : 1).fillRect(x - 7, y - 1, 14, 2);
    });
    this.legacyItems.push(g);
    if (this.state.theme === 'room') this.drawFrames(legacy, pos);
    else this.drawCairns(legacy, pos);
    this.drawConstellations(legacy);
  }

  /** B 가족 액자: 3개까지 액자, 넘으면 큰 가족 사진 한 장 (실루엣이 줄지어 선다). 누르면 살짝 흔들린다 */
  drawFrames(legacy, pos) {
    const ff = familyFrames(legacy);
    const make = (x, y, w, h) => {
      const c = this.add.container(x, y).setDepth(1);
      const g = this.add.graphics();
      g.fillStyle(PALETTE.plum, 0.18).fillRect(-w / 2 + 1, -h / 2 + 2, w, h);
      g.fillStyle(0xc89b6d, 1).fillRect(-w / 2, -h / 2, w, h);
      g.lineStyle(1.5, PALETTE.plum, 1).strokeRect(-w / 2, -h / 2, w, h);
      g.fillStyle(PALETTE.cream, 1).fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
      c.add(g);
      c.setSize(w + 8, h + 8);
      c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w + 8, h + 8), Phaser.Geom.Rectangle.Contains);
      c.on('pointerup', () => this.tweens.add({ targets: c, angle: { from: -6, to: 6 }, duration: 90, yoyo: true, repeat: 2, onComplete: () => c.setAngle(0) }));
      this.legacyItems.push(c);
      return c;
    };
    if (ff.mode === 'frames') {
      ff.items.forEach((r, i) => {
        const f = pos.frames[i];
        const c = make(f.x, f.y, 22, 26);
        const sp = SPECIES[r.speciesId];
        if (!sp) return;
        const img = this.add.image(0, 10, THEMES[r.theme].atlas, sp.scaleRef).setOrigin(0.5, 1);
        fitInto(img, 15, 19);
        c.add(img);
      });
      return;
    }
    const n = ff.items.length;
    const w = Math.max(48, n * 8 + 10);
    const c = make(pos.photo.x, pos.photo.y, w, 34);
    ff.items.forEach((r, i) => {
      const sp = SPECIES[r.speciesId];
      if (!sp) return;
      const img = this.add.image(-w / 2 + 8 + (i + 0.5) * ((w - 16) / n), 13, THEMES[r.theme].atlas, `${sp.scaleRef}_sil`).setOrigin(0.5, 1);
      fitInto(img, (w - 16) / n + 3, 20 + (i % 2) * 2);
      img.setAlpha(0.85);
      c.add(img);
    });
  }

  /** B 돌탑: 세대마다 갈래 색 돌 하나, 5개를 넘으면 옆에 새 탑 */
  drawCairns(legacy, pos) {
    const g = this.add.graphics().setDepth(1);
    cairns(legacy).forEach((stones, t) => {
      const base = pos.cairns[t];
      let y = base.y;
      stones.forEach((color, i) => {
        const w = 16 - i * 2;
        const h = 7;
        g.fillStyle(PALETTE.plum, 1).fillEllipse(base.x, y - h / 2, w + 3, h + 3);
        g.fillStyle(MARK_COLOR[color], 1).fillEllipse(base.x, y - h / 2, w, h);
        g.fillStyle(PALETTE.white, 0.5).fillEllipse(base.x - w / 5, y - h / 2 - 1, w / 3, 2);
        y -= h - 1;
      });
    });
    this.legacyItems.push(g);
  }

  /** C 밤하늘 별자리: 지난 세대만큼 밝은 별이 이어지고, 7개가 모이면 하트가 완성된다 */
  drawConstellations(legacy) {
    const firstNight = (this.state.dayIndex || 0) === 0;
    constellations(legacy).forEach((c, h) => {
      if (!c.lit) return;
      const at = (this.theme.heartAt || HEART_AT)[h];
      const pts = HEART.map(([dx, dy]) => ({ x: at.x + dx * at.s, y: at.y + dy * at.s }));
      const lines = this.add.graphics();
      lines.lineStyle(1.5, PALETTE.lemon, 0.55);
      for (let i = 1; i < c.lit; i++) lines.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
      if (c.complete) {
        const dip = { x: at.x + HEART_DIP[0] * at.s, y: at.y + HEART_DIP[1] * at.s };
        lines.lineBetween(pts[6].x, pts[6].y, dip.x, dip.y);
        lines.lineBetween(dip.x, dip.y, pts[0].x, pts[0].y);
      }
      this.nightDecor.add(lines);
      const stars = pts.slice(0, c.lit).map((p, i) => {
        const st = this.add.image(p.x, p.y, 'star').setDisplaySize(17, 17).setTint(0xfff3b0);
        this.nightDecor.add(st);
        // 새 세대의 첫날 밤: 가장 새로운 별이 천천히 밝아진다
        const newest = firstNight && h * 7 + i === legacy.length - 1;
        if (newest) {
          st.setAlpha(0);
          this.tweens.add({ targets: st, alpha: 1, duration: 4000, delay: 800 });
        }
        return st;
      });
      if (c.complete) this.tweens.add({ targets: [...stars, lines], alpha: 0.55, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
  }

  /** D 알 무늬: 알일 때만 보인다 */
  refreshEggPattern() {
    const s = this.state;
    const show = s.stage === 'egg' && (s.legacy || []).length > 0;
    this.eggMarks.setVisible(show);
    if (!show) return;
    const key = `${this.pet.displayWidth.toFixed(1)}|${s.legacy.length}`;
    if (key === this.eggMarksKey) return;
    this.eggMarksKey = key;
    drawEggPattern(this.eggMarks, eggPattern(s.legacy, s.lineageId), Math.abs(this.pet.displayWidth), this.pet.displayHeight);
  }

  update() {
    if (this.eggMarks && this.eggMarks.visible) {
      this.eggMarks.setPosition(this.pet.x, this.pet.y).setAngle(this.pet.angle);
      // 부화 연출 중 알 프레임이 아니면 숨긴다
      const egg = SPECIES[`${this.state.theme}_egg`];
      this.eggMarks.setAlpha(this.pet.frame.name === egg.scaleRef ? 1 : 0);
    }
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

  /**
   * 일회성 애니메이션 후 기본 상태로 복귀.
   * 종에 그 동작 프레임이 없으면(테마 1 의 점프·먹기) 움직임으로 대신 보여 준다.
   */
  oneShot(anim, ms, opts = {}) {
    this.busy = true;
    const key = `${this.state.speciesId}:${anim}`;
    const hasFrames = this.anims.exists(key);
    // 먹기는 음식을 다 먹을 때까지 오물오물을 되풀이한다
    if (hasFrames) anim === 'eat' ? this.pet.play({ key, repeat: -1 }) : this.playAnim(anim);
    if (anim === 'eat' && opts.food) this.feedFx(opts.food, ms);
    const baseY = this.theme.petPos.y;
    if (anim === 'jump') {
      this.tweens.add({ targets: this.pet, y: baseY - 24, duration: 200, yoyo: true, ease: 'Quad.easeOut', onComplete: () => this.pet.setY(baseY) });
    } else if (anim === 'eat' && !hasFrames) {
      const sy = this.pet.scaleY;
      const reps = Math.max(1, Math.floor(ms / 260) - 1);
      this.tweens.add({ targets: this.pet, scaleY: sy * 0.88, duration: 120, yoyo: true, repeat: reps, onComplete: () => this.pet.setScale(this.pet.scaleX, sy) });
    }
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
      const { x, y } = this.poopSpot(i);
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

  /**
   * i 번째 응가 자리. 바닥의 후보 칸 중 펫·꾸미기 아이템·앞선 응가와 겹치지 않는 곳을
   * 정해진 순서로 고른다 (다시 그려도 같은 자리에 나온다).
   */
  poopSpot(i) {
    const [x0, x1] = this.theme.floorX;
    const [y0, y1] = this.theme.floorY;
    const pet = this.theme.petPos;
    const blocked = (x, y) => {
      if (Math.abs(x - pet.x) < 70 && y > pet.y - 150 && y < pet.y + 30) return true;
      for (const p of this.state.decor || []) {
        const sl = this.theme.decorSlots[p.slot];
        if (Math.abs(x - sl.x) < sl.size / 2 + 18 && y > sl.y - sl.size - 8 && y < sl.y + 28) return true;
      }
      return this.poopSprites.some((o) => Math.abs(o.x - x) < 44 && Math.abs(o.y - y) < 34);
    };
    const cands = [];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 7; col++) {
        const x = x0 + ((col * 3 + row * 2) % 7) * ((x1 - x0) / 6);
        const y = y0 + row * ((y1 - y0) / 3);
        cands.push({ x, y });
      }
    }
    // 섞인 순서로 훑어서 비어 있는 첫 칸
    for (let k = 0; k < cands.length; k++) {
      const c = cands[(i * 11 + k * 5) % cands.length];
      if (!blocked(c.x, c.y)) return c;
    }
    return cands[i % cands.length];
  }

  puff(x, y) {
    const t = text(this, x, y, '✦', 22, CSS.plum).setDepth(25);
    this.tweens.add({ targets: t, y: y - 30, alpha: 0, scale: 1.6, duration: 450, onComplete: () => t.destroy() });
  }

  // ------------------------------------------------------------------ 액션
  doAction(fn, anim = null, ms = 0, opts = {}) {
    if (this.overlayOpen) return;
    const r = fn(this.state);
    notify(this, r.message);
    this.handleEvents(r.events || [], false);
    if (r.ok && anim) this.oneShot(anim, ms, opts);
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
    const pick = (fn, food) => {
      close();
      this.doAction(fn, 'eat', 1800, { food });
    };
    items.push(
      button(this, W / 2 - 75, 430, 130, 100, { icon: ICONS.meal, iconSize: 48, label: '주먹밥 (무료)', onTap: () => pick(care.feedMeal, 'meal') }).setDepth(502),
      button(this, W / 2 + 75, 430, 130, 100, {
        icon: ICONS.snack,
        iconSize: 48,
        label: `컵케이크 (${CONFIG.SNACK_COST}코인)`,
        fill: PALETTE.lemon,
        onTap: () => pick(care.feedSnack, 'snack'),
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
    const r = care.pokePet(this.state);
    this.handleEvents(r.events || [], false);
  }

  // ------------------------------------------------------------------ 놀이 선택
  openPlayMenu() {
    if (this.overlayOpen) return;
    const base = care.canPlay(this.state);
    if (!base.ok) {
      toast(this, base.message);
      return;
    }
    this.overlayOpen = true;
    const items = [];
    const close = () => {
      items.forEach((i) => i.destroy());
      this.overlayOpen = false;
    };
    items.push(dim(this, 0.55, close));
    const top = 120;
    items.push(panel(this, 16, top, W - 32, 520, PALETTE.cream).setDepth(501));
    items.push(text(this, W / 2, top + 30, '어떤 놀이를 할까요?', 18, CSS.plum, { fontStyle: 'bold' }).setDepth(502));
    items.push(text(this, W / 2, top + 54, `에너지 ${Math.round(this.state.energy)} · 같은 놀이를 1시간 안에 또 하면 보상 절반`, 11, CSS.plum).setDepth(502).setAlpha(0.7));
    const cw = 166;
    const ch = 196;
    MINIGAMES.forEach((g, i) => {
      const x = W / 2 + (i % 2 === 0 ? -1 : 1) * (cw / 2 + 6);
      const y = top + 78 + ch / 2 + Math.floor(i / 2) * (ch + 12);
      items.push(this.gameCard(g, x, y, cw, ch, close).setDepth(502));
    });
    items.push(button(this, W / 2, top + 520 + 40, 160, 48, { label: '닫기', fill: PALETTE.cream, labelSize: 15, onTap: close }).setDepth(502));
  }

  gameCard(g, x, y, w, h, close) {
    const s = this.state;
    const check = care.canPlayGame(s, g.id);
    const unlocked = isUnlocked(s, g);
    const c = this.add.container(x, y);
    const bg = this.add.graphics();
    bg.fillStyle(PALETTE.plum, 0.15).fillRoundedRect(-w / 2, -h / 2 + 4, w, h, 14);
    bg.fillStyle(unlocked ? PALETTE.white : PALETTE.creamDark, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
    bg.lineStyle(3, PALETTE.plum, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
    c.add(bg);
    const icon = g.icon.frame ? this.add.image(0, -h / 2 + 38, g.icon.atlas, g.icon.frame) : this.add.image(0, -h / 2 + 38, g.icon.atlas);
    fitInto(icon, 52, 52);
    c.add(icon);
    const stars = '★'.repeat(g.difficulty) + '☆'.repeat(3 - g.difficulty);
    const diff = { 1: '쉬움', 2: '보통', 3: '어려움' }[g.difficulty];
    const rec = s.stats.minigames?.[g.id];
    const lines = [
      text(this, 0, -h / 2 + 82, g.name, 16, CSS.plum, { fontStyle: 'bold' }),
      text(this, 0, -h / 2 + 104, `${stars} ${diff}`, 13, CSS.coralDark, { fontStyle: 'bold' }),
      text(this, 0, -h / 2 + 126, `주로 ${g.focus}`, 12, CSS.plum),
      text(this, 0, -h / 2 + 146, `에너지 -${energyCost(s, g.id)}${g.seconds ? ` · ${g.seconds}초` : ''}`, 11, CSS.plum).setAlpha(0.7),
      text(this, 0, -h / 2 + 172, unlocked ? (rec?.best ? `최고 ${rec.best}` : '첫 도전!') : `🔒 ${unlockText(g)}`, 11, CSS.plum, { wordWrap: { width: w - 16 } }).setAlpha(0.8),
    ];
    c.add(lines);
    if (!check.ok) c.setAlpha(0.55);
    c.setSize(w, h);
    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
    c.on('pointerdown', () => c.setScale(0.97));
    c.on('pointerout', () => c.setScale(1));
    c.on('pointerup', () => {
      c.setScale(1);
      const r = care.canPlayGame(this.state, g.id);
      if (!r.ok) {
        toast(this, r.message, 700);
        return;
      }
      close();
      this.save();
      this.scene.start(g.scene);
    });
    return c;
  }

  // ------------------------------------------------------------------ 깜짝 이벤트
  /** 손님·선물·조르기·날씨를 그린다. 바뀐 것이 있을 때만 다시 그린다 */
  renderEvents() {
    const act = activeEvents(this.state);
    const key = act.map((e) => e.id).join('|');
    if (key === this.eventKey) return;
    this.eventKey = key;
    this.eventSprites.forEach((o) => o.destroy());
    this.eventSprites = [];
    for (const ev of act) {
      if (ev.kind === 'visitor') this.drawVisitor(ev);
      else if (ev.kind === 'gift') this.drawGift(ev);
      else if (ev.kind === 'request') this.drawRequest(ev);
      else if (ev.kind === 'weather') this.drawWeather(ev);
    }
  }

  /**
   * 손님: 새 세대 첫날에는 부모. 그 밖에는 이 가문의 조상 · 함께 키우는 다른 친구 가운데 하나,
   * 아무도 없으면 다른 테마의 친구
   */
  visitorSpecies(ev) {
    if (ev.data.parent && SPECIES[ev.data.speciesId]) {
      return { speciesId: ev.data.speciesId, theme: ev.data.theme, name: ev.data.name || SPECIES[ev.data.speciesId].name, line: '잘 자라렴!' };
    }
    const others = Object.keys(THEMES).filter((t) => t !== this.state.theme);
    const other = others[(ev.data.seed || 0) % others.length];
    const ancestors = (this.state.legacy || []).map((r) => ({ speciesId: r.speciesId, theme: r.theme, name: r.name || (SPECIES[r.speciesId] ? SPECIES[r.speciesId].name : '') }));
    const friends = (this.otherPets || []).map((o) => ({ speciesId: o.speciesId, theme: o.theme, name: o.name }));
    const pool = [...ancestors, ...friends].filter((v) => SPECIES[v.speciesId]);
    const list = pool.length ? pool : [`${other}_child`, `${other}_baby`].map((id) => ({ speciesId: id, theme: other, name: SPECIES[id].name }));
    return list[(ev.data.seed || 0) % list.length];
  }

  drawVisitor(ev) {
    const v = this.visitorSpecies(ev);
    const theme = THEMES[v.theme];
    const sp = SPECIES[v.speciesId];
    const pos = this.theme.visitorPos;
    const img = this.add.sprite(pos.x, pos.y, theme.atlas, sp.scaleRef).setOrigin(0.5, 1).setDepth(4);
    fitInto(img, 90, 90);
    img.setFlipX(true);
    if (this.anims.exists(`${v.speciesId}:idle`)) img.play(`${v.speciesId}:idle`);
    const bubble = text(this, pos.x, pos.y - img.displayHeight - 14, `${v.name}: ${v.line || '놀러 왔어!'}`, 11, CSS.plum, {
      backgroundColor: 'rgba(255,255,255,0.92)',
      padding: { x: 6, y: 3 },
    }).setDepth(25);
    img.setInteractive({ useHandCursor: true });
    const greet = () => {
      const r = handleEvent(this.state, ev.id);
      if (!r.ok) return;
      notify(this, r.message);
      this.handleEvents(r.events || [], false);
      this.sparkleAt(img.x, img.y - 50);
      this.tweens.add({ targets: [img, bubble], alpha: 0, x: '+=60', duration: 600 });
      this.time.delayedCall(650, () => this.refreshHud());
      this.save();
    };
    img.on('pointerup', greet);
    this.tweens.add({ targets: img, y: pos.y - 6, duration: 500, yoyo: true, repeat: -1 });
    this.eventSprites.push(img, bubble);
  }

  drawGift(ev) {
    const pos = this.theme.giftPos;
    const img = this.add.image(pos.x, pos.y, 'growth_ui', 'gift').setOrigin(0.5, 1).setDepth(5);
    fitInto(img, 46, 46);
    img.setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: img, angle: { from: -6, to: 6 }, duration: 260, yoyo: true, repeat: -1, repeatDelay: 900 });
    img.on('pointerup', () => {
      const r = handleEvent(this.state, ev.id);
      if (!r.ok) return;
      notify(this, r.message);
      this.sparkleAt(img.x, img.y - 30);
      this.refreshHud();
      this.save();
    });
    this.eventSprites.push(img);
  }

  drawRequest(ev) {
    const t = text(this, this.pet.x, this.theme.petPos.y - SPECIES[this.state.speciesId].height - 26, `${GAME_BY_ID[ev.data.game].name} 하고 싶어요!`, 12, CSS.plum, {
      fontStyle: 'bold',
      backgroundColor: 'rgba(255,243,176,0.95)',
      padding: { x: 7, y: 4 },
    }).setDepth(25);
    this.tweens.add({ targets: t, y: t.y - 4, duration: 600, yoyo: true, repeat: -1 });
    this.eventSprites.push(t);
  }

  drawWeather(ev) {
    if (ev.data.weather === 'sunny') {
      const glow = this.add.rectangle(0, 0, W, SCENE_H, PALETTE.lemon, 0.14).setOrigin(0).setDepth(9);
      this.tweens.add({ targets: glow, alpha: 0.06, duration: 1800, yoyo: true, repeat: -1 });
      this.eventSprites.push(glow);
      return;
    }
    const dimmer = this.add.rectangle(0, 0, W, SCENE_H, 0x6f86a8, 0.12).setOrigin(0).setDepth(9);
    this.eventSprites.push(dimmer);
    for (let i = 0; i < 36; i++) {
      const x = (i * 53) % W;
      const drop = this.add.rectangle(x, -20 - ((i * 97) % SCENE_H), 2, 14, 0xbfe3f7, 0.8).setOrigin(0.5, 0).setDepth(9);
      this.tweens.add({ targets: drop, y: SCENE_H, duration: 900 + (i % 5) * 120, repeat: -1, delay: (i * 37) % 900 });
      this.eventSprites.push(drop);
    }
  }

  // ------------------------------------------------------------------ 하루 과제 · 도장 · 친밀도
  openDaily() {
    if (this.overlayOpen) return;
    this.overlayOpen = true;
    const s = this.state;
    ensureDay(s, now());
    const items = [];
    const close = () => {
      items.forEach((o) => o.destroy());
      this.overlayOpen = false;
    };
    const D = 600;
    items.push(dim(this, 0.55, close).setDepth(D));
    const top = 96;
    items.push(panel(this, 18, top, W - 36, 560, PALETTE.cream).setDepth(D + 1));
    items.push(text(this, W / 2, top + 28, '오늘의 과제', 20, CSS.plum, { fontStyle: 'bold' }).setDepth(D + 2));
    s.daily.missions.forEach((m, i) => {
      const def = MISSION_BY_ID[m.id];
      const y = top + 66 + i * 60;
      const g = this.add.graphics().setDepth(D + 2);
      g.fillStyle(m.done ? PALETTE.mint : PALETTE.white, 1).fillRoundedRect(32, y - 24, W - 64, 50, 12);
      g.lineStyle(2, PALETTE.plum, 0.7).strokeRoundedRect(32, y - 24, W - 64, 50, 12);
      items.push(g);
      items.push(text(this, 46, y - 8, `${m.done ? '✔ ' : ''}${def.text}`, 14, CSS.plum, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0.5).setDepth(D + 3));
      items.push(text(this, 46, y + 12, `코인 ${def.coins} · 친밀도 +${def.bond}`, 11, CSS.plum, { align: 'left' }).setOrigin(0, 0.5).setAlpha(0.7).setDepth(D + 3));
      items.push(text(this, W - 46, y, `${m.progress}/${def.target}`, 15, CSS.plum, { fontStyle: 'bold', align: 'right' }).setOrigin(1, 0.5).setDepth(D + 3));
    });
    // 도장 카드
    const sy = top + 270;
    items.push(text(this, W / 2, sy - 22, `도장 카드 ${s.stamps || 0} / ${CONFIG.STAMP_SLOTS}`, 14, CSS.plum, { fontStyle: 'bold' }).setDepth(D + 2));
    const cell = 42;
    const x0 = W / 2 - (CONFIG.STAMP_SLOTS * cell) / 2 + cell / 2;
    for (let i = 0; i < CONFIG.STAMP_SLOTS; i++) {
      const g = this.add.graphics().setDepth(D + 2);
      g.fillStyle(PALETTE.white, 1).fillRoundedRect(x0 + i * cell - 18, sy - 2, 36, 36, 8);
      g.lineStyle(2, PALETTE.plum, 0.7).strokeRoundedRect(x0 + i * cell - 18, sy - 2, 36, 36, 8);
      items.push(g);
      if (i < (s.stamps || 0)) {
        const st = this.add.image(x0 + i * cell, sy + 16, 'growth_ui', 'stamp').setDepth(D + 3);
        fitInto(st, 30, 30);
        items.push(st);
      }
    }
    // 친밀도
    const by = sy + 70;
    const lv = bondLevel(s);
    items.push(text(this, W / 2, by, `친밀도 Lv${lv} · ${Math.floor(s.bond || 0)} / 100`, 14, CSS.plum, { fontStyle: 'bold' }).setDepth(D + 2));
    for (let i = 0; i < 5; i++) {
      const h = this.add.image(W / 2 - 68 + i * 34, by + 30, 'growth_ui', i < lv ? 'heart_full' : 'heart_empty').setDepth(D + 2);
      fitInto(h, 26, 26);
      items.push(h);
    }
    // 성장
    const gy = by + 78;
    const pr = stageProgress(s, now());
    const left = Math.ceil(pr.left / 60);
    let growth;
    if (s.endingDone) growth = `엔딩을 봤어요 · ${s.endingDone.title}`;
    else if (s.stage === 'adult') growth = left > 0 ? `엔딩까지 약 ${left}시간 (그 뒤 첫 아침)` : '다음 아침에 엔딩이 열려요';
    else growth = `지금 ${STAGE_NAME[s.stage]} · ${STAGE_NAME[{ egg: 'baby', baby: 'child', child: 'teen', teen: 'adult' }[s.stage]]}까지 약 ${Math.max(1, left)}시간`;
    items.push(text(this, W / 2, gy, growth, 13, CSS.plum, { wordWrap: { width: W - 80 } }).setDepth(D + 2));
    if (s.endingDone) {
      items.push(
        button(this, W / 2 - 80, top + 520, 140, 48, { label: '엔딩 다시 보기', fill: PALETTE.lemon, labelSize: 13, onTap: () => {
          close();
          this.save();
          this.scene.start('Ending', { replay: true });
        } }).setDepth(D + 2),
        button(this, W / 2 + 80, top + 520, 140, 48, { label: '다음 세대', fill: PALETTE.coral, labelSize: 13, onTap: () => {
          close();
          this.save();
          this.scene.start('Home', { nextGen: true });
        } }).setDepth(D + 2),
      );
    } else {
      items.push(button(this, W / 2, top + 520, 160, 48, { label: '닫기', fill: PALETTE.cream, labelSize: 15, onTap: close }).setDepth(D + 2));
    }
  }

  // ------------------------------------------------------------------ 꾸미기 아이템
  /** 놓인 아이템을 배경에 그린다. 바뀐 것이 있을 때만 다시 그린다. */
  renderDecor() {
    const key = (this.state.decor || []).map((p) => `${p.slot}:${p.kind}:${decorFactor(p)}`).join('|');
    if (key === this.decorKey) return;
    this.decorKey = key;
    this.decorSprites.forEach((o) => o.destroy());
    this.decorSprites = [];
    for (const p of this.state.decor || []) {
      const sl = this.theme.decorSlots[p.slot];
      const d = DECOR_BY_ID[p.kind];
      if (!sl || !d) continue;
      const img = this.add.image(sl.x, sl.y, 'decor', d.frame).setOrigin(0.5, 1);
      fitInto(img, sl.size, sl.size);
      img.setDepth(sl.y > this.theme.petPos.y ? 4 : 1);
      if (decorFactor(p) < 1) img.setAlpha(0.72); // 낡아서 바랜 모습
      img.setInteractive({ useHandCursor: true });
      img.on('pointerup', () => this.showDecorInfo(p.slot));
      this.decorSprites.push(img);
    }
  }

  showDecorInfo(slot) {
    if (this.overlayOpen) return;
    const p = decorAt(this.state, slot);
    if (!p) return;
    const d = DECOR_BY_ID[p.kind];
    const half = decorFactor(p) < 1;
    const pct = Math.round((p.leftMin / p.lifeMin) * 100);
    const eff = effectLines(d)
      .map((l) => `${l.good ? '▼' : '▲'}${l.text}`)
      .join(' ');
    toast(this, `${d.name} · 남은 수명 ${pct}%\n${eff}${half ? ' (낡아서 절반)' : ''}`, 470, 2600);
  }

  flashMessage(msg) {
    toast(this, msg, 700);
  }

  openShop(tab = 'buy') {
    if (this.overlayOpen) return;
    this.overlayOpen = true;
    this.shop = openShop(this, {
      tab,
      onClose: () => {
        this.overlayOpen = false;
        this.shop = null;
      },
      onPick: (kind) => this.time.delayedCall(0, () => this.pickSlot(kind)),
      onRemove: (slot, rerender) => {
        const p = decorAt(this.state, slot);
        if (!p) return;
        this.confirm(`${josa(DECOR_BY_ID[p.kind].name, '을', '를')} 치울까요?\n코인은 돌려받지 못해요`, '치우기', () => {
          const r = removeDecor(this.state, slot);
          toast(this, r.message, 700);
          this.save();
          this.renderDecor();
          rerender();
        });
      },
    });
  }

  /** 산 아이템을 놓을 자리 고르기. 자리를 고른 뒤에 코인을 낸다. */
  pickSlot(kind) {
    const d = DECOR_BY_ID[kind];
    this.overlayOpen = true;
    const items = [];
    const close = () => {
      items.forEach((o) => o.destroy());
      this.overlayOpen = false;
    };
    items.push(this.add.rectangle(0, 0, W, H, PALETTE.indigo, 0.35).setOrigin(0).setDepth(500).setInteractive());
    items.push(
      text(this, W / 2, 100, `${josa(d.name, '을', '를')} 놓을 자리를 골라 주세요\n${d.price}코인`, 15, CSS.cream, {
        fontStyle: 'bold',
        backgroundColor: 'rgba(58,46,63,0.88)',
        padding: { x: 14, y: 8 },
      }).setDepth(502),
    );
    const open = slotsOpen(this.state);
    this.theme.decorSlots.forEach((sl, slot) => {
      if (slot >= open) {
        const lock = text(this, sl.x, sl.y - sl.size / 2, `🔒 ${slot === 1 ? '어린이' : '청소년'}부터`, 11, CSS.cream, {
          backgroundColor: 'rgba(58,46,63,0.7)',
          padding: { x: 5, y: 3 },
        }).setDepth(502);
        items.push(lock);
        return;
      }
      const occupied = decorAt(this.state, slot);
      const g = this.add.graphics().setDepth(501);
      g.fillStyle(occupied ? PALETTE.coral : PALETTE.mint, 0.45).fillRoundedRect(sl.x - sl.size / 2, sl.y - sl.size, sl.size, sl.size, 14);
      g.lineStyle(3, PALETTE.cream, 1).strokeRoundedRect(sl.x - sl.size / 2, sl.y - sl.size, sl.size, sl.size, 14);
      items.push(g);
      items.push(text(this, sl.x, sl.y - sl.size / 2, occupied ? '바꾸기' : '+', occupied ? 14 : 34, CSS.cream, { fontStyle: 'bold' }).setDepth(502));
      const hit = this.add
        .rectangle(sl.x - sl.size / 2, sl.y - sl.size, sl.size, sl.size, PALETTE.white, 0.001)
        .setOrigin(0)
        .setDepth(503)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => {
        const place = (replace) => {
          const r = buyDecor(this.state, kind, slot, { replace });
          toast(this, r.message, 470);
          if (r.ok) {
            close();
            this.save();
            this.refreshHud();
            this.sparkleAt(sl.x, sl.y - sl.size / 2);
          }
        };
        if (occupied) {
          const old = DECOR_BY_ID[occupied.kind];
          this.confirm(`${josa(old.name, '을', '를')} 치우고 ${josa(d.name, '을', '를')} 놓을까요?\n치운 아이템의 코인은 돌려받지 못해요`, '바꾸기', () => place(true), 510);
        } else place(false);
      });
      items.push(hit);
    });
    items.push(button(this, W / 2, H - 70, 160, 52, { label: '취소', fill: PALETTE.cream, labelSize: 16, onTap: close }).setDepth(502));
  }

  /** 예/아니오 확인 창 */
  confirm(msg, okLabel, onOk, depth = 700) {
    const items = [];
    const close = () => items.forEach((o) => o.destroy());
    items.push(this.add.rectangle(0, 0, W, H, PALETTE.indigo, 0.5).setOrigin(0).setDepth(depth).setInteractive());
    items.push(panel(this, 36, 300, W - 72, 180, PALETTE.cream).setDepth(depth + 1));
    items.push(text(this, W / 2, 360, msg, 15, CSS.plum, { wordWrap: { width: W - 110 }, lineSpacing: 4 }).setDepth(depth + 2));
    items.push(
      button(this, W / 2 - 70, 438, 116, 48, { label: '취소', fill: PALETTE.creamDark, labelSize: 14, onTap: close }).setDepth(depth + 2),
      button(this, W / 2 + 70, 438, 116, 48, { label: okLabel, fill: PALETTE.coral, labelSize: 14, onTap: () => {
        close();
        onOk();
      } }).setDepth(depth + 2),
    );
  }

  sparkleAt(x, y) {
    for (let i = 0; i < 6; i++) {
      const s = this.add.image(x + (i - 3) * 16, y, 'star').setDisplaySize(16, 16).setDepth(26);
      this.tweens.add({ targets: s, y: y - 50 - (i % 3) * 12, alpha: 0, duration: 700 + i * 50, onComplete: () => s.destroy() });
    }
  }

  // ------------------------------------------------------------------ 하루 일과 설정
  openSettings() {
    if (this.overlayOpen) return;
    this.overlayOpen = true;
    const items = [];
    const close = () => {
      items.forEach((i) => i.destroy());
      this.overlayOpen = false;
    };
    const draft = { ...this.state.schedule };
    const step = CONFIG.SCHEDULE_STEP_MIN;
    items.push(dim(this, 0.55, close));
    const top = 150;
    items.push(panel(this, 24, top, W - 48, 470, PALETTE.cream).setDepth(501));
    items.push(text(this, W / 2, top + 32, '하루 일과 설정', 19, CSS.plum, { fontStyle: 'bold' }).setDepth(502));
    items.push(text(this, W / 2, top + 60, '모든 친구가 함께 써요. 밤에는 친구도 자요', 12, CSS.plum).setDepth(502).setAlpha(0.75));

    const row = (label, key, y) => {
      items.push(text(this, 52, y, label, 16, CSS.plum, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0.5).setDepth(502));
      const value = text(this, W - 128, y, formatMinute(draft[key]), 20, CSS.plum, { fontStyle: 'bold' }).setDepth(502);
      items.push(value);
      const change = (d) => {
        draft[key] = (draft[key] + d + 1440) % 1440;
        value.setText(formatMinute(draft[key]));
        update();
      };
      items.push(button(this, W - 190, y, 48, 48, { label: '−', labelSize: 20, onTap: () => change(-step) }).setDepth(502));
      items.push(button(this, W - 66, y, 48, 48, { label: '+', labelSize: 20, onTap: () => change(step) }).setDepth(502));
    };
    row('취침 시각', 'bed', top + 112);
    row('기상 시각', 'wake', top + 176);
    const info = text(this, W / 2, top + 236, '', 13, CSS.plum, { wordWrap: { width: W - 90 } }).setDepth(502);
    items.push(info);
    items.push(
      text(this, W / 2, top + 278, `낮에만, 하루 한 번 바꿀 수 있어요 · 잠은 ${CONFIG.SLEEP_MIN_HOURS}~${CONFIG.SLEEP_MAX_HOURS}시간`, 11, CSS.plum).setDepth(502).setAlpha(0.65),
    );
    const update = () => {
      const problem = scheduleProblem(draft);
      const hours = sleepMinutes(draft) / 60;
      const nowPhase = phaseAt(now(), draft);
      info.setText(problem ? `⚠ ${problem}` : `잠 ${hours}시간 · 지금은 바꾼 일정으로 '${PHASE_NAME[nowPhase]}'`);
      info.setColor(problem ? CSS.coralDark : CSS.plum);
    };
    update();
    // 이 친구: 난이도 (시작할 때 고르고 바꿀 수 없다)
    const dif = this.state.difficulty || 'normal';
    const dg = this.add.graphics().setDepth(501);
    dg.lineStyle(1, PALETTE.plum, 0.25).lineBetween(44, top + 304, W - 44, top + 304);
    items.push(dg);
    items.push(
      text(this, 52, top + 330, '이 친구 · 난이도', 15, CSS.plum, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0.5).setDepth(502),
      text(this, W - 52, top + 330, `${difficultyName(dif)} 🔒`, 15, CSS.plum, { fontStyle: 'bold', backgroundColor: CSS[DIFFICULTY_COLOR[dif]], padding: { x: 8, y: 3 } }).setOrigin(1, 0.5).setDepth(502),
      text(this, W / 2, top + 360, '난이도는 바꿀 수 없어요. 다음 세대도 같은 난이도예요', 11, CSS.plum).setDepth(502).setAlpha(0.65),
    );
    items.push(
      button(this, W / 2 - 112, top + 412, 96, 48, { label: '도움말', fill: PALETTE.mint, labelSize: 14, onTap: () => {
        close();
        this.save();
        this.scene.start('Help', { returnTo: 'Game', tab: 'time' });
      } }).setDepth(502),
      button(this, W / 2, top + 412, 96, 48, { label: '취소', fill: PALETTE.creamDark, labelSize: 14, onTap: close }).setDepth(502),
      button(this, W / 2 + 112, top + 412, 96, 48, { label: '저장', fill: PALETTE.coral, labelSize: 14, onTap: () => {
        const r = care.setSchedule(this.state, draft, now());
        toast(this, r.message, 700);
        if (r.ok) {
          close();
          this.refreshHud();
          this.save();
        }
      } }).setDepth(502),
    );
  }

  checkOtherPets() {
    if (!this.state) return;
    const home = loadHome();
    const t = now();
    this.otherPets = [];
    let waiting = 0;
    home.slots.forEach((id) => {
      if (!id || id === this.state.lineageId) return;
      const pet = loadPet(id, home);
      if (!pet) return;
      simulate(pet, t); // 복사본이 아니라 방금 불러온 것이라 저장하지 않으면 그대로다
      this.otherPets.push({ speciesId: pet.speciesId, theme: pet.theme, name: petName(pet, SPECIES[pet.speciesId].name) });
      const needs = pet.isSick || (pet.stage !== 'egg' && pet.hunger < CONFIG.LOW_STAT) || pet.poopCount >= 3 || (pet.ending && !pet.ending.seen && !pet.endingDone);
      if (needs) waiting += 1;
    });
    if (this.waitChip) this.waitChip.destroy();
    this.waitChip = null;
    if (!waiting) return;
    this.waitChip = text(this, W - 14, 60, `다른 친구가 기다려요 ${waiting > 1 ? `(${waiting})` : ''} ▸`, 11, CSS.plum, {
      fontStyle: 'bold',
      backgroundColor: 'rgba(255,243,176,0.95)',
      padding: { x: 7, y: 4 },
    })
      .setOrigin(1, 0.5)
      .setDepth(30)
      .setInteractive({ useHandCursor: true });
    this.waitChip.on('pointerup', () => this.goHome());
    this.tweens.add({ targets: this.waitChip, alpha: 0.6, duration: 900, yoyo: true, repeat: -1 });
  }

  goHome() {
    if (this.overlayOpen) return;
    this.save();
    this.scene.start('Home');
  }

  // ------------------------------------------------------------------ 이벤트
  handleEvents(events, silent) {
    for (const e of events) {
      if (e.type === 'hatched') this.celebrate('알이 부화했어요! 🎉', `${this.state.theme}_egg:hatch`);
      else if (e.type === 'evolved') {
        const nm = displayName(this.state, SPECIES[e.speciesId].name);
        const extra = e.to === 'teen' && this.state.personality ? ` 성격은 '${PERSONALITY_NAME[this.state.personality]}'` : '';
        this.celebrate(`${STAGE_NAME[e.to]}! ${josaRo(nm)} 자랐어요.${extra}`, null);
      } else if (e.type === 'missionDone') notify(this, `과제 완료: ${MISSION_BY_ID[e.id].text} (코인 +${e.coins})`);
      else if (e.type === 'stamp') notify(this, `도장 꾹! 오늘 과제를 다 했어요 (${e.count}/${CONFIG.STAMP_SLOTS})`);
      else if (e.type === 'bondUp') notify(this, `친밀도 Lv${e.level}! 더 친해졌어요`);
      else if (e.type === 'anniversary') notify(this, `${e.day}번째 아침 기념일! 코인 +${e.coins}`);
      else if (e.type === 'firstGift') notify(this, `${josa(DECOR_BY_ID[e.kind].name, '이', '가')} 선물로 도착했어요!`, 2400);
      else if (!silent && e.type === 'eventStart') {
        if (e.kind === 'visitor') notify(this, '손님이 놀러 왔어요! 눌러서 인사해요');
        else if (e.kind === 'gift') notify(this, '선물 상자가 놓여 있어요!');
        else if (e.kind === 'request') notify(this, `${GAME_BY_ID[e.data.game].name} 하고 싶어요! (2시간 동안 코인 1.5배)`);
        else if (e.kind === 'weather') notify(this, `${WEATHER_NAME[e.data.weather]}이에요`);
      } else if (!silent && e.type === 'eventMissed') notify(this, e.kind === 'visitor' ? '손님이 기다리다 돌아갔어요' : '선물 상자가 사라졌어요');
      else if (!silent && e.type === 'sick') toast(this, '아파요... 약이 필요해요');
      else if (!silent && e.type === 'mistake') toast(this, '케어 미스! 더 신경 써 주세요');
      else if (!silent && e.type === 'poop') toast(this, '응가를 했어요');
      else if (!silent && e.type === 'sleep') toast(this, e.tucked ? `재워 줘서 고마워요 (행복 +${CONFIG.TUCK_IN_HAPPINESS}) 잘 자요` : '잘 시간이에요. 불을 끄고 잠들었어요');
      else if (!silent && e.type === 'wake') toast(this, '좋은 아침! 배가 고프고 응가도 했어요');
      else if (!silent && e.type === 'resleep') toast(this, '다시 잠들었어요');
      else if (e.type === 'decorWorn') toast(this, `${josa(DECOR_BY_ID[e.kind].name, '이', '가')} 낡아서 치웠어요`, 470, 2400);
      else if (!silent && e.type === 'decorHalf') toast(this, `${josa(DECOR_BY_ID[e.kind].name, '이', '가')} 낡기 시작했어요 (효과 절반)`, 470, 2400);
    }
  }

  celebrate(msg, animKey) {
    const isHatch = animKey && animKey.endsWith(':hatch');
    if (isHatch && !this.anims.exists(animKey)) {
      // 부화 프레임이 없는 테마: 알을 흔들다가 톡 터지며 새 모습이 나온다
      const egg = SPECIES[`${this.state.theme}_egg`];
      this.busy = true;
      this.eggWobble(false);
      this.pet.anims.stop();
      this.pet.setFrame(egg.scaleRef);
      const ref = this.textures.getFrame(this.theme.atlas, egg.scaleRef);
      this.pet.setScale(egg.height / ref.height);
      this.tweens.add({
        targets: this.pet,
        angle: { from: -10, to: 10 },
        duration: 70,
        yoyo: true,
        repeat: 6,
        onComplete: () => {
          this.pet.setAngle(0);
          this.busy = false;
          this.refreshPet(true);
          const sx = this.pet.scaleX;
          const sy = this.pet.scaleY;
          this.pet.setScale(0.01);
          this.tweens.add({ targets: this.pet, scaleX: sx, scaleY: sy, duration: 380, ease: 'Back.easeOut' });
          this.sparkle();
        },
      });
      this.time.delayedCall(300, () => notify(this, msg, 2600));
      return;
    }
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
    this.sparkle();
    this.time.delayedCall(300, () => notify(this, msg, 2600));
  }

  sparkle() {
    this.cameras.main.flash(400, 255, 243, 176);
    for (let i = 0; i < 8; i++) {
      const s = this.add.image(this.pet.x + (i - 4) * 28, this.pet.y - 60, 'star').setDisplaySize(22, 22).setDepth(26);
      this.tweens.add({ targets: s, y: s.y - 80 - (i % 3) * 20, alpha: 0, duration: 900 + i * 60, onComplete: () => s.destroy() });
    }
  }

  reportAbsence(events) {
    const parts = [`${formatAge(events.elapsedMin * 60000)} 동안 자리를 비웠어요.`];
    const n = (t) => events.filter((e) => e.type === t).length;
    if (n('poop')) parts.push(`응가 ${n('poop')}번`);
    if (n('mistake')) parts.push(`케어 미스 ${n('mistake')}번`);
    if (n('sick')) parts.push('병에 걸렸어요');
    if (n('missionDone')) parts.push(`과제 ${n('missionDone')}개 완료`);
    if (n('eventMissed')) parts.push(`놓친 깜짝 일 ${n('eventMissed')}개`);
    if (n('wake')) parts.push(n('wake') > 1 ? `밤을 ${n('wake')}번 보냈어요` : '밤새 푹 자고 일어났어요');
    else if (n('sleep')) parts.push('지금은 자고 있어요');
    if (events.some((e) => e.type === 'skipped')) parts.push('(7일 이후는 멈춰 있었어요)');
    if (events.some((e) => e.type === 'clockBack')) {
      toast(this, '기기 시계가 과거로 바뀌어서 그 사이는 계산하지 않았어요', 470, 3200);
      return;
    }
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
    const hardDex = new Set(loadDexHard());
    const items = [];
    // 쪽: 테마마다 "자라는 모습" 과 "성체" 두 쪽
    const PAGES = [];
    for (const t of [this.state.theme, ...Object.keys(THEMES).filter((x) => x !== this.state.theme)]) PAGES.push({ theme: t, part: 'grow' }, { theme: t, part: 'adult' });
    let pageIdx = 0;
    const family = loadFamily();
    const close = () => {
      items.forEach((i) => i.destroy());
      this.overlayOpen = false;
    };
    items.push(dim(this, 0.6));

    // 슬롯 좌표는 원본 도감 이미지 픽셀 기준이라, 원본 크기(size)에 대한 비율로 환산한다
    const dexInfo = this.cache.json.get('pokedex_slots');
    const slots = dexInfo.slots;
    const srcW = dexInfo.size.w;
    const srcH = dexInfo.size.h;
    const frameW = 340;
    const scale = frameW / srcW;
    const fx = W / 2;
    const fy = 20 + (srcH * scale) / 2;
    const frame = this.add.image(fx, fy, 'pokedex_frame').setDisplaySize(frameW, srcH * scale).setDepth(501);
    items.push(frame);
    const title = text(this, fx, fy - (srcH * scale) / 2 + 118 * scale, '', 13, CSS.cream, { fontStyle: 'bold' }).setDepth(503);
    items.push(title);
    let pageItems = [];

    const render = () => {
      pageItems.forEach((i) => i.destroy());
      pageItems = [];
      const { theme: page, part } = PAGES[pageIdx];
      const theme = THEMES[page];
      title.setText(`${theme.name} · ${part === 'grow' ? '자라는 모습' : '성체'}`);
      const full = DEX_ORDER[page];
      const order = part === 'grow' ? full.slice(0, 4) : full.slice(4);
      slots.forEach((slot, i) => {
        const cx = fx + (slot.x - srcW / 2) * scale;
        const cy = fy + (slot.y - srcH / 2) * scale;
        const sw = slot.w * scale;
        const sh = slot.h * scale;
        if (i < order.length) {
          const id = order[i];
          const sp = SPECIES[id];
          const known = discovered.has(id);
          const img = this.add.image(cx, cy - 8, theme.atlas, known ? sp.scaleRef : `${sp.scaleRef}_sil`).setDepth(502);
          fitInto(img, sw - 20, sh - 36);
          if (!known) img.setAlpha(0.8);
          const label = known ? `${sp.name}${hardDex.has(id) ? ' ★' : ''}` : '???';
          pageItems.push(img, text(this, cx, cy + sh / 2 - 12, label, 11, CSS.plum, { fontStyle: 'bold' }).setDepth(502));
          if (!known && id.includes('adult')) {
            const branch = id.split('_').pop();
            pageItems.push(text(this, cx, cy + sh / 2 - 26, BRANCH_HINT[branch], 8, CSS.plum, { wordWrap: { width: sw - 12 } }).setDepth(502).setAlpha(0.7));
          }
        } else if (part === 'adult') {
          if (i !== order.length) return;
          // 엔딩 배지: 이 테마에서 본 엔딩 수
          const seen = family.filter((f) => f.theme === page).length + (this.state.endingDone && this.state.theme === page ? 1 : 0);
          const img = this.add.image(cx, cy - 8, 'growth_ui', 'badge').setDepth(502);
          fitInto(img, sw - 40, sh - 50);
          if (!seen) img.setAlpha(0.25);
          pageItems.push(img, text(this, cx, cy + sh / 2 - 12, seen ? `엔딩 ${seen}번` : '엔딩 ???', 11, CSS.plum, { fontStyle: 'bold' }).setDepth(502));
        } else if (i === slots.length - 1) {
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
      const count = full.filter((id) => discovered.has(id)).length;
      pageItems.push(text(this, fx, fy + (srcH * scale) / 2 - 36, `${theme.name} ${count} / ${full.length} 발견 · ${pageIdx + 1}/${PAGES.length}쪽`, 12, CSS.plum).setDepth(502));
    };
    render();

    const flip = (d = 1) => {
      pageIdx = (pageIdx + d + PAGES.length) % PAGES.length;
      render();
    };
    // 프레임 양옆 화살표 영역
    const arrowY = fy;
    const left = this.add.rectangle(fx - frameW / 2 + 22, arrowY, 44, 120, PALETTE.plum, 0.001).setDepth(503).setInteractive();
    const right = this.add.rectangle(fx + frameW / 2 - 22, arrowY, 44, 120, PALETTE.plum, 0.001).setDepth(503).setInteractive();
    left.on('pointerup', () => flip(-1));
    right.on('pointerup', () => flip(1));
    items.push(left, right);
    items.push(button(this, W / 2, H - 110, 200, 52, { label: '닫기', fill: PALETTE.cream, labelSize: 16, onTap: () => { pageItems.forEach((i) => i.destroy()); close(); } }).setDepth(503));
    items.push(button(this, W / 2, H - 50, 200, 44, { label: '다음 쪽 ▶', fill: PALETTE.mint, labelSize: 13, onTap: () => flip(1) }).setDepth(503));
  }
}

/** 원 (ox,oy,R) 에서 원 (ix,iy,r) 을 뺀 초승달 외곽선 */
function crescentPoints(ox, oy, R, ix, iy, r) {
  const pts = [];
  const toward = Math.atan2(iy - oy, ix - ox);
  const N = 48;
  for (let k = 0; k <= N; k++) {
    const a = toward + (2 * Math.PI * k) / N;
    const x = ox + Math.cos(a) * R;
    const y = oy + Math.sin(a) * R;
    if (Math.hypot(x - ix, y - iy) > r) pts.push({ x, y });
  }
  // 바깥 호의 끝점에서 이어지도록 안쪽 호는 반대 방향으로 돈다
  for (let k = 0; k <= N; k++) {
    const a = toward + 2 * Math.PI - (2 * Math.PI * k) / N;
    const x = ix + Math.cos(a) * r;
    const y = iy + Math.sin(a) * r;
    if (Math.hypot(x - ox, y - oy) < R) pts.push({ x, y });
  }
  return pts;
}
