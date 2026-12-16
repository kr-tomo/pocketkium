// 하루 과제와 도장 카드.
// 매일 기상 시각(또는 세대 시작)에 과제 3개를 날짜로 정해지는 순서로 뽑는다.
// 3개를 다 하면 도장 하나 (세대마다 최대 STAMP_SLOTS 칸).
import { CONFIG } from './config.js';
import { seededRandom, localDateKey } from './random.js';
import { addBond } from './bond.js';

/** 과제 풀. metric 은 track() 으로 세는 이름, needs 는 그 놀이가 열려 있어야 나오는 과제 */
export const MISSIONS = [
  { id: 'meal3', text: '주먹밥 3번 먹이기', metric: 'meal', target: 3, coins: 8, bond: 3 },
  { id: 'clean2', text: '응가 2번 치우기', metric: 'clean', target: 2, coins: 8, bond: 3 },
  { id: 'play2', text: '놀이 2판 하기', metric: 'play', target: 2, coins: 8, bond: 3 },
  { id: 'star1', text: '별 따기 한 판', metric: 'play:star', target: 1, coins: 8, bond: 3, needs: 'star' },
  { id: 'food1', text: '냠냠 받아먹기 한 판', metric: 'play:food', target: 1, coins: 8, bond: 3, needs: 'food' },
  { id: 'memory1', text: '짝꿍 카드 한 판', metric: 'play:memory', target: 1, coins: 10, bond: 3, needs: 'memory' },
  { id: 'bounce1', text: '공 튕기기 한 판', metric: 'play:bounce', target: 1, coins: 10, bond: 3, needs: 'bounce' },
  { id: 'snack1', text: '컵케이크 한 번 주기', metric: 'snack', target: 1, coins: 12, bond: 3 },
  { id: 'poke5', text: '친구를 5번 쓰다듬기', metric: 'poke', target: 5, coins: 8, bond: 3 },
  { id: 'tuck', text: '취침 전에 직접 재워 주기', metric: 'tuck', target: 1, coins: 10, bond: 5 },
  { id: 'nomiss', text: '케어 미스 없이 하루 보내기', metric: 'noMistakeDay', target: 1, coins: 15, bond: 5 },
];
export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

function available(state, m) {
  if (!m.needs) return true;
  const stage = state.stage === 'egg' ? 'baby' : state.stage;
  return CONFIG.STAGE_GAMES[stage].includes(m.needs);
}

/** 새 하루: 과제 3개를 뽑고 오늘 기록을 비운다 */
export function newDay(state, ms) {
  const key = localDateKey(ms);
  const rng = seededRandom(`${key}|${state.generation || 1}|${state.theme}`);
  const pool = MISSIONS.filter((m) => available(state, m));
  const picked = [];
  while (picked.length < CONFIG.DAILY_MISSIONS && pool.length) {
    const i = Math.floor(rng() * pool.length);
    picked.push(pool.splice(i, 1)[0]);
  }
  state.daily = { key, missions: picked.map((m) => ({ id: m.id, progress: 0, done: false })), stamped: false };
  state.today = { mistakes: 0, played: {} };
}

/** 오늘 과제가 없으면 만든다 (세대 시작, 예전 세이브) */
export function ensureDay(state, ms) {
  if (!state.daily) newDay(state, ms);
}

/**
 * 과제 진행을 센다. 다 하면 보상(코인·친밀도)을 바로 주고 이벤트를 남긴다.
 * @returns 이벤트 배열 [{type:'missionDone', id, coins, bond}, {type:'stamp', count}]
 */
export function track(state, metric, n = 1) {
  const out = [];
  if (!state.daily || state.stage === 'egg') return out;
  for (const m of state.daily.missions) {
    const def = MISSION_BY_ID[m.id];
    if (m.done || !def || def.metric !== metric) continue;
    m.progress = Math.min(def.target, m.progress + n);
    if (m.progress >= def.target) {
      m.done = true;
      state.coins += def.coins;
      addBond(state, def.bond, out);
      out.push({ type: 'missionDone', id: m.id, coins: def.coins, bond: def.bond });
    }
  }
  if (!state.daily.stamped && state.daily.missions.length && state.daily.missions.every((m) => m.done)) {
    state.daily.stamped = true;
    state.stamps = Math.min(CONFIG.STAMP_SLOTS, (state.stamps || 0) + 1);
    out.push({ type: 'stamp', count: state.stamps });
  }
  return out;
}
