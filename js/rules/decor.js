// 꾸미기 아이템: 배경의 자리에 놓으면 스탯 변화 속도가 조금 바뀐다.
// 수치는 CONFIG.DECOR, 이 파일은 효과 합산·상한·반감·수명·구매/치우기 규칙.
import { CONFIG } from './config.js';
import { josa } from './josa.js';

/** 효과 종류: 이름, 좋은 방향(+1 = 늘수록 좋음, -1 = 줄수록 좋음), 짧은 표기 */
export const EFFECT_KINDS = {
  happinessDecay: { name: '행복 감소', good: -1, short: '행복' },
  energyDecay: { name: '에너지 감소', good: -1, short: '에너지' },
  hungerDecay: { name: '배고픔 감소', good: -1, short: '배고픔' },
  poopInterval: { name: '응가 간격', good: 1, short: '응가 간격' },
  sickDelay: { name: '병 걸리기까지 시간', good: 1, short: '병치레 늦음' },
  healthRecover: { name: '저절로 회복', good: 1, short: '회복' },
  playEnergy: { name: '놀이 에너지 소모', good: -1, short: '놀이 에너지' },
};

/** 상점에 나오는 순서 = 시트 순서 */
export const DECOR_ITEMS = [
  { id: 'slide', name: '미끄럼틀', frame: 'deco_0', desc: '신나게 놀아서 기분이 좋아요. 대신 조금 더 지쳐요' },
  { id: 'garden', name: '텃밭', frame: 'deco_1', desc: '초록 새싹을 보면 마음이 편해요. 대신 응가를 더 자주 해요' },
  { id: 'hammock', name: '행잉베드', frame: 'deco_2', desc: '흔들흔들 쉬어서 덜 지쳐요' },
  { id: 'feeder', name: '자동 급식기', frame: 'deco_3', desc: '조금씩 꺼내 먹어서 배가 덜 고파요. 대신 응가를 조금 더 자주 해요' },
  { id: 'herb', name: '약초 화분', frame: 'deco_4', desc: '좋은 향 덕분에 잘 안 아프고 회복이 빨라요. 대신 입맛이 돌아요' },
  { id: 'playmat', name: '놀이 매트', frame: 'deco_5', desc: '놀 때 덜 힘들어요. 대신 많이 움직여서 배가 고파요' },
].map((d) => ({ ...d, ...CONFIG.DECOR[d.id] }));

export const DECOR_BY_ID = Object.fromEntries(DECOR_ITEMS.map((d) => [d.id, d]));

const pct = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`;

/** 효과 하나를 사람이 읽는 글로. { text, good } */
export function effectLine(key, value) {
  const k = EFFECT_KINDS[key];
  const good = Math.sign(value) === k.good;
  if (key === 'poopInterval') return { text: value < 0 ? '응가 잦음' : '응가 뜸함', good, detail: `${k.name} ${pct(value)}` };
  if (key === 'sickDelay') return { text: '병치레 늦음', good, detail: `${k.name} ${pct(value)}` };
  return { text: `${k.short} ${pct(value)}`, good, detail: `${k.name} ${pct(value)}` };
}

/** 아이템의 효과 줄 (좋은 효과 먼저) */
export function effectLines(item) {
  const lines = Object.entries(item.effects).map(([k, v]) => effectLine(k, v));
  return lines.sort((a, b) => Number(b.good) - Number(a.good));
}

/** 놓인 아이템의 효과 배율: 수명이 절반 이하면 절반 */
export function decorFactor(placed) {
  return placed.leftMin / placed.lifeMin > CONFIG.DECOR_HALF_AT ? 1 : CONFIG.DECOR_HALF_FACTOR;
}

/** 놓인 아이템 효과의 합. 스탯마다 ±CAP 으로 자른다. 결과는 { key: 비율 } */
export function decorModifiers(state) {
  const sum = {};
  for (const p of state.decor || []) {
    const item = DECOR_BY_ID[p.kind];
    if (!item) continue;
    const f = decorFactor(p);
    for (const [k, v] of Object.entries(item.effects)) sum[k] = (sum[k] || 0) + v * f;
  }
  const cap = CONFIG.DECOR_EFFECT_CAP;
  for (const k of Object.keys(sum)) sum[k] = Math.max(-cap, Math.min(cap, Math.round(sum[k] * 1e6) / 1e6));
  return sum;
}

/** 기본 값에 효과를 곱한 값 */
export function withDecor(mods, key, base) {
  return base * (1 + (mods[key] || 0));
}

/**
 * 1분 동안 아이템을 닳게 한다. 밤·알 단계에서는 부르지 않는다 (timeSimulation).
 * 절반에 닿으면 'decorHalf', 다 닳으면 치우고 'decorWorn' 이벤트.
 */
export function wearDecor(state, events) {
  if (!state.decor || !state.decor.length) return;
  const keep = [];
  for (const p of state.decor) {
    const wasFull = decorFactor(p) === 1;
    p.leftMin -= 1;
    if (p.leftMin <= 0) {
      events.push({ type: 'decorWorn', kind: p.kind, slot: p.slot });
      continue;
    }
    if (wasFull && decorFactor(p) < 1) events.push({ type: 'decorHalf', kind: p.kind, slot: p.slot });
    keep.push(p);
  }
  state.decor = keep;
}

/** 지금 단계에서 열린 자리 수 */
export function slotsOpen(state) {
  return CONFIG.STAGE_SLOTS[state.stage] || 1;
}

export function decorAt(state, slot) {
  return (state.decor || []).find((p) => p.slot === slot) || null;
}

/**
 * 아이템을 사서 자리에 놓는다. 자리가 차 있으면 replace 가 true 일 때만 바꾼다 (환불 없음).
 */
export function buyDecor(state, kind, slot, { replace = false } = {}) {
  const item = DECOR_BY_ID[kind];
  if (!item) return { ok: false, message: '없는 아이템이에요' };
  if (!(slot >= 0 && slot < CONFIG.DECOR_SLOTS)) return { ok: false, message: '놓을 수 없는 자리예요' };
  if (slot >= slotsOpen(state)) return { ok: false, message: '아직 열리지 않은 자리예요' };
  if (state.coins < item.price) return { ok: false, message: `코인이 부족해요 (${item.price} 필요)` };
  const old = decorAt(state, slot);
  if (old && !replace) return { ok: false, needReplace: true, message: '이미 다른 아이템이 있어요' };
  state.decor = (state.decor || []).filter((p) => p.slot !== slot);
  state.coins -= item.price;
  const lifeMin = item.lifeHours * 60;
  state.decor.push({ kind, slot, lifeMin, leftMin: lifeMin });
  state.stats.decorBought = (state.stats.decorBought || 0) + 1;
  return { ok: true, message: `${josa(item.name, '을', '를')} 놓았어요` };
}

export function removeDecor(state, slot) {
  const old = decorAt(state, slot);
  if (!old) return { ok: false, message: '빈 자리예요' };
  state.decor = state.decor.filter((p) => p.slot !== slot);
  return { ok: true, message: `${josa(DECOR_BY_ID[old.kind].name, '을', '를')} 치웠어요` };
}
