import Phaser from '../../vendor/phaser-4.2.1.esm.min.js';
import { PALETTE, CSS } from '../data/palette.js';
import { buildHelp } from '../data/help.js';
import { loadState, loadDex } from '../state.js';
import { W, H, ZOOM } from '../layout.js';
import { setupCamera, text, button, fitInto } from '../ui/widgets.js';

const INDEX_TAB = { id: 'index', name: '찾아보기' };
const TAB_TOP = 70;
const TAB_H = 44;
const TAB_GAP = 8;
const BODY_Y = TAB_TOP + TAB_H * 2 + TAB_GAP + 14; // 본문 스크롤 영역 시작 (논리 y)
const BODY_H = H - BODY_Y;
// 본문 오브젝트는 메인 카메라 밖(x = BX) 에 두고, 본문 전용 카메라로만 본다.
const BX = 4000;
const PAD = 14;
const CARD_W = W - PAD * 2;
const TAP_SLOP = 8;

/**
 * 도움말 사전. 위쪽 탭으로 분류를 고르고, 아래 본문을 끌어서 스크롤한다.
 * "찾아보기" 탭은 모든 용어를 가나다순으로 보여 주고, 누르면 해당 항목으로 이동한다.
 */
export class HelpScene extends Phaser.Scene {
  constructor() {
    super('Help');
  }

  init(data) {
    this.returnTo = (data && data.returnTo) || 'ThemeSelect';
    this.startTab = (data && data.tab) || 'basics';
  }

  create() {
    setupCamera(this);
    const discovered = new Set(loadDex());
    const save = loadState();
    if (save) save.discoveredIds.forEach((id) => discovered.add(id));
    this.help = buildHelp({ discovered, schedule: save ? save.schedule : undefined });
    this.tabs = [...this.help.categories, INDEX_TAB];

    this.add.rectangle(0, 0, W, H, PALETTE.cream).setOrigin(0);
    button(this, 36, 32, 56, 44, { label: '◀ 뒤로', fill: PALETTE.cream, labelSize: 12, onTap: () => this.scene.start(this.returnTo) });
    text(this, W / 2, 32, '도움말 사전', 20, CSS.plum, { fontStyle: 'bold' });
    this.buildTabs();

    const g = this.add.graphics();
    g.lineStyle(2, PALETTE.plum, 0.35);
    g.lineBetween(0, BODY_Y - 1, W, BODY_Y - 1);

    // 본문 카메라: 화면 아래쪽 영역에 원점(0,0) 기준으로 붙인다
    this.bodyCam = this.cameras.add(0, 0, 1, 1);
    this.bodyCam.setOrigin(0, 0);
    this.bodyCam.setBackgroundColor(CSS.cream);
    this.onRelayout();
    this.body = [];
    this.contentH = 0;

    this.setupScroll();
    this.showTab(this.startTab);
  }

  /** 화면 크기가 바뀌면 본문 카메라 영역을 다시 맞춘다 */
  onRelayout() {
    if (!this.bodyCam) return;
    this.bodyCam.setViewport(0, Math.round(BODY_Y * ZOOM), Math.round(W * ZOOM), Math.round(BODY_H * ZOOM));
    this.bodyCam.setZoom(ZOOM);
    this.bodyCam.setScroll(BX, this.scrollY || 0);
  }

  // ------------------------------------------------------------------ 탭
  buildTabs() {
    const cols = 5;
    const w = (W - PAD * 2 - TAB_GAP * (cols - 1)) / cols;
    this.tabButtons = {};
    this.tabs.forEach((tab, i) => {
      const x = PAD + w / 2 + (i % cols) * (w + TAB_GAP);
      const y = TAB_TOP + TAB_H / 2 + Math.floor(i / cols) * (TAB_H + TAB_GAP);
      const c = this.add.container(x, y);
      const bg = this.add.graphics();
      const label = text(this, 0, 0, tab.name, 14, CSS.plum, { fontStyle: 'bold' });
      c.add([bg, label]);
      c.setSize(w, TAB_H);
      c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, TAB_H), Phaser.Geom.Rectangle.Contains);
      c.on('pointerup', () => this.showTab(tab.id));
      c.draw = (active) => {
        bg.clear();
        bg.fillStyle(active ? PALETTE.coral : PALETTE.white, 1);
        bg.fillRoundedRect(-w / 2, -TAB_H / 2, w, TAB_H, 12);
        bg.lineStyle(active ? 3 : 2, PALETTE.plum, active ? 1 : 0.5);
        bg.strokeRoundedRect(-w / 2, -TAB_H / 2, w, TAB_H, 12);
      };
      c.draw(false);
      this.tabButtons[tab.id] = c;
    });
  }

  showTab(id, focusEntryId = null) {
    if (!this.tabs.some((t) => t.id === id)) id = this.tabs[0].id;
    this.activeTab = id;
    Object.entries(this.tabButtons).forEach(([k, c]) => c.draw(k === id));
    this.body.forEach((o) => o.destroy());
    this.body = [];
    const cards = id === INDEX_TAB.id ? this.renderIndex() : this.renderCategory(id);
    this.setScrollY(0);
    if (focusEntryId && cards[focusEntryId]) this.focusCard(cards[focusEntryId]);
  }

  // ------------------------------------------------------------------ 본문
  renderCategory(id) {
    const cat = this.help.categories.find((c) => c.id === id);
    const cards = {};
    let y = PAD;
    for (const entry of cat.entries) {
      const card = this.renderCard(entry, y);
      cards[entry.id] = card;
      y += card.h + 12;
    }
    this.contentH = y + PAD;
    return cards;
  }

  renderCard(entry, y) {
    const x = BX + PAD;
    const g = this.add.graphics();
    const iconBox = 48;
    const textX = x + 16 + iconBox + 12;
    const term = text(this, textX, y + 16, entry.term, 17, CSS.plum, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0);
    const summary = text(this, textX, y + 16 + term.height + 2, entry.summary, 13, CSS.plum, {
      align: 'left',
      wordWrap: { width: CARD_W - (textX - x) - 14 },
    })
      .setOrigin(0, 0)
      .setAlpha(0.75);
    const headH = Math.max(iconBox, term.height + 2 + summary.height);
    // 글머리표마다 따로 그려서 줄이 넘어가도 글머리표 오른쪽에 맞춰지게 한다
    const bulletX = x + 16;
    const lineX = bulletX + 14;
    let by = y + 16 + headH + 12;
    const lines = [];
    entry.body.forEach((line, i) => {
      if (i > 0) by += 6;
      const dot = text(this, bulletX, by, '•', 14, CSS.plum, { align: 'left' }).setOrigin(0, 0);
      const t = text(this, lineX, by, line, 14, CSS.plum, { align: 'left', wordWrap: { width: CARD_W - (lineX - x) - 16 }, lineSpacing: 4 }).setOrigin(0, 0);
      lines.push(dot, t);
      by += t.height;
    });
    const bodyH = by - (y + 16 + headH + 12);
    const h = 16 + headH + 12 + bodyH + 16;

    g.fillStyle(PALETTE.plum, 0.12);
    g.fillRoundedRect(x, y + 4, CARD_W, h, 14);
    g.fillStyle(PALETTE.white, 1);
    g.fillRoundedRect(x, y, CARD_W, h, 14);
    g.lineStyle(2, PALETTE.plum, 0.8);
    g.strokeRoundedRect(x, y, CARD_W, h, 14);
    g.lineStyle(1, PALETTE.plum, 0.15);
    g.lineBetween(x + 14, y + 16 + headH + 6, x + CARD_W - 14, y + 16 + headH + 6);
    g.fillStyle(PALETTE.cream, 1);
    g.fillRoundedRect(x + 16, y + 16, iconBox, iconBox, 10);

    this.body.push(g, term, summary, ...lines);
    const img = this.makeIcon(entry.icon, x + 16 + iconBox / 2, y + 16 + iconBox / 2, iconBox - 8);
    if (img) this.body.push(img);
    return { y, h };
  }

  makeIcon(icon, x, y, size) {
    if (!icon || !this.textures.exists(icon.atlas)) return null;
    const img = icon.frame ? this.add.image(x, y, icon.atlas, icon.frame) : this.add.image(x, y, icon.atlas);
    return fitInto(img, size, size);
  }

  renderIndex() {
    const x = BX + PAD;
    let y = PAD;
    const note = text(this, x + 4, y, '용어를 누르면 설명으로 이동해요', 13, CSS.plum, { align: 'left' }).setOrigin(0, 0).setAlpha(0.7);
    this.body.push(note);
    y += note.height + 12;

    let lastInitial = null;
    const rowH = 52;
    for (const item of this.help.index) {
      const initial = item.initial;
      if (initial !== lastInitial) {
        lastInitial = initial;
        const head = text(this, x + 4, y + 4, initial, 15, CSS.coralDark, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0);
        this.body.push(head);
        y += head.height + 10;
      }
      const row = this.add.container(x + CARD_W / 2, y + rowH / 2);
      const g = this.add.graphics();
      g.fillStyle(PALETTE.white, 1);
      g.fillRoundedRect(-CARD_W / 2, -rowH / 2, CARD_W, rowH - 6, 10);
      g.lineStyle(1.5, PALETTE.plum, 0.4);
      g.strokeRoundedRect(-CARD_W / 2, -rowH / 2, CARD_W, rowH - 6, 10);
      const term = text(this, -CARD_W / 2 + 16, -3, item.term, 15, CSS.plum, { fontStyle: 'bold', align: 'left' }).setOrigin(0, 0.5);
      const cat = text(this, CARD_W / 2 - 16, -3, `${item.categoryName} ›`, 12, CSS.plum, { align: 'right' }).setOrigin(1, 0.5).setAlpha(0.6);
      row.add([g, term, cat]);
      row.setSize(CARD_W, rowH);
      row.setInteractive(new Phaser.Geom.Rectangle(0, 0, CARD_W, rowH - 6), Phaser.Geom.Rectangle.Contains);
      row.on('pointerup', () => {
        if (this.dragMoved) return;
        this.showTab(item.categoryId, item.entryId);
      });
      this.body.push(row);
      y += rowH;
    }
    this.contentH = y + PAD;
    return {};
  }

  focusCard(card) {
    this.setScrollY(card.y - PAD);
    // 찾아간 카드를 굵은 테두리로 잠시 표시한다
    const ring = this.add.graphics();
    ring.lineStyle(4, PALETTE.coralDark, 1);
    ring.strokeRoundedRect(BX + PAD - 2, card.y - 2, CARD_W + 4, card.h + 4, 15);
    this.body.push(ring);
    this.tweens.add({ targets: ring, alpha: 0, duration: 700, delay: 1100, ease: 'Quad.easeIn' });
  }

  // ------------------------------------------------------------------ 스크롤
  maxScroll() {
    return Math.max(0, this.contentH - BODY_H);
  }

  setScrollY(v) {
    this.scrollY = Phaser.Math.Clamp(v, 0, this.maxScroll());
    this.bodyCam.setScroll(BX, this.scrollY);
  }

  setupScroll() {
    this.scrollY = 0;
    this.velocity = 0;
    this.drag = null;
    this.dragMoved = false;
    const inBody = (p) => p.y / ZOOM >= BODY_Y;

    this.input.on('pointerdown', (p) => {
      this.dragMoved = false;
      if (!inBody(p)) return;
      this.drag = { y: p.y / ZOOM, scroll: this.scrollY, lastY: p.y / ZOOM, lastT: performance.now() };
      this.velocity = 0;
    });
    this.input.on('pointermove', (p) => {
      if (!this.drag || !p.isDown) return;
      const y = p.y / ZOOM;
      const dy = y - this.drag.y;
      if (Math.abs(dy) > TAP_SLOP) this.dragMoved = true;
      if (!this.dragMoved) return;
      this.setScrollY(this.drag.scroll - dy);
      const t = performance.now();
      const dt = Math.max(1, t - this.drag.lastT);
      this.velocity = (-(y - this.drag.lastY) / dt) * 16; // 프레임당 px
      this.drag.lastY = y;
      this.drag.lastT = t;
    });
    const end = () => {
      this.drag = null;
    };
    this.input.on('pointerup', end);
    this.input.on('pointerupoutside', end);
    this.input.on('wheel', (_p, _o, _dx, dy) => {
      this.velocity = 0;
      this.setScrollY(this.scrollY + dy * 0.6);
    });
  }

  update() {
    if (this.drag || Math.abs(this.velocity) < 0.2) return;
    this.setScrollY(this.scrollY + this.velocity);
    this.velocity *= 0.92;
    if (this.scrollY <= 0 || this.scrollY >= this.maxScroll()) this.velocity = 0;
  }
}
