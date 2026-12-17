// 이름 짓기 창: 새 친구(테마 → 난이도 → 이름) · 다음 세대(테마 → 이름).
// Phaser 에는 글자 입력이 없어서, 캔버스 위에 HTML <input> 을 같은 자리에 겹쳐 놓는다.
import { PALETTE, CSS, FONT } from '../data/palette.js';
import { SPECIES, THEMES } from '../data/species.js';
import { CONFIG } from '../rules/config.js';
import { nameProblem, normalizeName, clampName, suggestNames, nameLength } from '../rules/naming.js';
import { W, H } from '../layout.js';
import { text, panel, button, dim, fitInto } from './widgets.js';
import { nameplate } from './nameplate.js';

/**
 * opts: { title, step, sub, themeId, parent (부모 세이브, 다음 세대일 때), okLabel, onBack, onDone(name) }
 * 반환: close()
 */
export function openNaming(scene, opts) {
  const depth = 900;
  const items = [];
  const theme = THEMES[opts.themeId];
  const parent = opts.parent || null;
  let input = null;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    items.forEach((o) => o.destroy());
    if (input) input.remove();
    input = null;
    window.removeEventListener('resize', place);
    scene.game.events.off('kium-relayout', place);
  };
  items.push(dim(scene, 0.6).setDepth(depth));
  items.push(panel(scene, 16, 70, W - 32, 740, PALETTE.cream).setDepth(depth + 1));
  items.push(text(scene, W / 2, 104, opts.title, 20, CSS.plum, { fontStyle: 'bold' }).setDepth(depth + 2));
  items.push(text(scene, W / 2, 132, opts.step, 13, CSS.plum).setAlpha(0.75).setDepth(depth + 2));

  // 새 알이 놓일 곳 (부모가 곁에 있다)
  const bg = scene.add.image(W / 2, 0, theme.bg).setDepth(depth + 2);
  const fh = bg.frame.height;
  bg.setCrop(0, Math.round(fh * 0.45), bg.frame.width, Math.round(fh * 0.35));
  bg.setScale((W - 64) / bg.frame.width, 160 / (fh * 0.35));
  bg.setY(156 + 80 - (0.625 - 0.5) * fh * bg.scaleY);
  items.push(bg);
  const frame = scene.add.graphics().setDepth(depth + 2);
  frame.lineStyle(2, PALETTE.plum, 1).strokeRoundedRect(32, 156, W - 64, 160, 12);
  items.push(frame);
  const egg = scene.add.sprite(parent ? W / 2 - 40 : W / 2, 306, theme.atlas, SPECIES[`${theme.id}_egg`].scaleRef).setOrigin(0.5, 1).setDepth(depth + 3);
  fitInto(egg, 110, 120);
  items.push(egg);
  scene.tweens.add({ targets: egg, angle: { from: -4, to: 4 }, duration: 700, yoyo: true, repeat: -1, repeatDelay: 900 });
  if (parent) {
    const pt = THEMES[parent.theme];
    const p = scene.add.sprite(W / 2 + 80, 306, pt.atlas, SPECIES[parent.speciesId].scaleRef).setOrigin(0.5, 1).setDepth(depth + 3);
    fitInto(p, 100, 120);
    if (scene.anims.exists(`${parent.speciesId}:idle`)) p.play(`${parent.speciesId}:idle`);
    items.push(p);
    items.push(
      text(scene, W / 2 + 80, 176, `${opts.parentName}: 잘 부탁해!`, 10, CSS.plum, { fontStyle: 'bold', backgroundColor: '#ffffff', padding: { x: 6, y: 3 } }).setDepth(depth + 4),
    );
  }
  items.push(text(scene, W / 2, 342, opts.sub, 13, CSS.plum, { wordWrap: { width: W - 80 } }).setDepth(depth + 2));

  // 팻말 미리 보기
  const plateW = 150;
  const plate = nameplate(scene, W / 2 - plateW / 2, 362, plateW, theme.id, '').setDepth(depth + 2);
  items.push(plate);
  const inputY = 362 + plate.plateHeight + 14;

  // 입력 칸 (HTML)
  // 입력 칸 아래 한 줄: 왼쪽 문제 안내 · 오른쪽 글자 수
  const counter = text(scene, W - 42, inputY + 64, '', 11, CSS.plum).setOrigin(1, 0.5).setAlpha(0.6).setDepth(depth + 3);
  const problem = text(scene, 42, inputY + 64, '', 12, CSS.coralDark, { fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(depth + 2);
  items.push(counter, problem);
  const seed = `${parent ? parent.lineageId : 'new'}|${theme.id}|${Date.now() >> 16}`;
  const suggestions = suggestNames(seed, 4, parent ? { name: parent.name, generation: parent.generation } : null);
  const startValue = suggestions[0] || '';

  input = document.createElement('input');
  input.type = 'text';
  input.value = startValue;
  input.setAttribute('aria-label', '펫 이름');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('enterkeyhint', 'done');
  input.spellcheck = false;
  Object.assign(input.style, {
    position: 'fixed',
    zIndex: 20,
    boxSizing: 'border-box',
    border: `3px solid ${CSS.plum}`,
    borderRadius: '12px',
    background: '#ffffff',
    color: CSS.plum,
    fontFamily: FONT,
    fontWeight: '700',
    outline: 'none',
    margin: 0,
  });
  document.body.appendChild(input);

  // 논리 좌표 → 화면(CSS) 좌표
  function place() {
    if (!input) return;
    const cam = scene.cameras.main;
    const canvas = scene.game.canvas;
    const rect = canvas.getBoundingClientRect();
    const k = (cam.zoom * rect.width) / canvas.width;
    const x = rect.left + (40 - cam.worldView.x) * k;
    const y = rect.top + (inputY - cam.worldView.y) * k;
    Object.assign(input.style, {
      left: `${x}px`,
      top: `${y}px`,
      width: `${(W - 80) * k}px`,
      height: `${48 * k}px`,
      fontSize: `${18 * k}px`,
      padding: `0 ${14 * k}px`,
    });
  }
  place();
  window.addEventListener('resize', place);
  scene.game.events.on('kium-relayout', place);

  const update = () => {
    // 조합 중인 한글은 자르지 않고, 조합이 끝난 뒤 길이를 맞춘다
    if (!composing && nameLength(input.value) > CONFIG.NAME_MAX) input.value = clampName(input.value);
    const name = normalizeName(input.value);
    plate.setLabel(name);
    counter.setText(`${nameLength(name)}/${CONFIG.NAME_MAX}`);
    problem.setText('');
  };
  let composing = false;
  input.addEventListener('compositionstart', () => (composing = true));
  input.addEventListener('compositionend', () => {
    composing = false;
    update();
  });
  input.addEventListener('input', update);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !composing) submit();
  });
  update();

  // 추천 이름
  items.push(text(scene, 40, inputY + 102, '추천', 12, CSS.plum, { fontStyle: 'bold' }).setOrigin(0, 0.5).setAlpha(0.7).setDepth(depth + 2));
  let cx = 80;
  suggestions.forEach((s) => {
    const w = Math.max(48, s.length * 13 + 24);
    if (cx + w > W - 30) return;
    const b = button(scene, cx + w / 2, inputY + 102, w, 30, {
      label: s,
      fill: PALETTE.lemon,
      labelSize: 12,
      onTap: () => {
        input.value = s;
        update();
      },
    }).setDepth(depth + 2);
    items.push(b);
    cx += w + 8;
  });
  items.push(
    text(scene, W / 2, inputY + 146, `한글 · 영문 · 숫자 ${CONFIG.NAME_MAX}글자까지 · 나중에 바꿀 수 없어요`, 11, CSS.plum).setAlpha(0.6).setDepth(depth + 2),
  );

  function submit() {
    const name = normalizeName(input.value);
    const p = nameProblem(name);
    if (p) {
      problem.setText(p);
      return;
    }
    close();
    opts.onDone(name);
  }
  items.push(
    button(scene, W / 2 - 80, 760, 130, 52, { label: '뒤로', fill: PALETTE.creamDark, labelSize: 15, onTap: () => {
      close();
      if (opts.onBack) opts.onBack();
    } }).setDepth(depth + 2),
    button(scene, W / 2 + 80, 760, 130, 52, { label: opts.okLabel || '시작', fill: PALETTE.coral, labelSize: 16, onTap: submit }).setDepth(depth + 2),
  );
  scene.events.once('shutdown', close);
  return close;
}
