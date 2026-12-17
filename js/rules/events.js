// 깜짝 이벤트. 기상 때 그날 낮의 이벤트 시각을 미리 정해 두고, 시뮬레이션 1분마다 상태를 바꾼다.
//   planned → active → done | missed
// 손님·선물은 누르면 끝나고, 3시간 안에 안 누르면 놓친다.
// 놀이 조르기는 2시간 동안 그 놀이 코인이 1.5배. 날씨는 3시간 동안 작은 효과.
import { CONFIG } from './config.js';
import { seededRandom, localDateKey } from './random.js';
import { sleepMinutes, minuteOfDay } from './daycycle.js';
import { addBond } from './bond.js';

export const EVENT_KINDS = {
  visitor: { name: '손님 방문' },
  gift: { name: '선물 상자' },
  request: { name: '놀이 조르기' },
  weather: { name: '날씨' },
  anniversary: { name: '기념일' },
};
export const WEATHER_NAME = { sunny: '맑은 날', rain: '비 오는 날' };

/** ms 가 속한 "하루" 의 기상 시각 (기상 전이면 전날 기상) */
export function dayStartOf(ms, schedule) {
  const m = minuteOfDay(ms);
  const back = (m - schedule.wake + 1440) % 1440;
  return ms - back * 60000 - (new Date(ms).getSeconds() * 1000 + new Date(ms).getMilliseconds());
}

/**
 * 그날의 이벤트를 정한다. 기상 1시간 뒤부터 취침 2시간 전 사이에 놓고, 이미 지난 시각에는 놓지 않는다.
 * fromMs 는 그날 안의 아무 시각 (보통 기상 시각, 새 세대는 시작 시각)
 */
export function planDay(state, fromMs, nowMs = fromMs) {
  const wakeMs = dayStartOf(fromMs, state.schedule);
  const key = localDateKey(wakeMs);
  const rng = seededRandom(`ev|${key}|${state.generation || 1}|${state.theme}`);
  const awake = 24 * 60 - sleepMinutes(state.schedule);
  const winStart = Math.max(nowMs, wakeMs + 60 * 60000);
  const winEnd = wakeMs + (awake - 120) * 60000;
  // 새 세대의 첫 방문(부모)은 아직 끝나지 않았으면 다음 날로 넘어가도 남긴다
  const keep = (state.events || []).filter((e) => e.data && e.data.parent && (e.status === 'planned' || e.status === 'active'));
  if (winEnd <= winStart) {
    state.events = keep;
    return;
  }
  const count = CONFIG.EVENTS_FIXED + (rng() < CONFIG.EVENTS_EXTRA_CHANCE ? 1 : 0);
  const kinds = ['visitor', 'gift', 'request', 'weather'];
  const stage = state.stage === 'egg' ? 'baby' : state.stage;
  const games = CONFIG.STAGE_GAMES[stage];
  const list = [];
  for (let i = 0; i < count; i++) {
    const kind = kinds.splice(Math.floor(rng() * kinds.length), 1)[0];
    const at = Math.floor(winStart + rng() * (winEnd - winStart));
    const data = {};
    if (kind === 'gift') data.coins = Math.round(CONFIG.EVENT_GIFT_COINS[0] + rng() * (CONFIG.EVENT_GIFT_COINS[1] - CONFIG.EVENT_GIFT_COINS[0]));
    if (kind === 'request') data.game = games[Math.floor(rng() * games.length)];
    if (kind === 'weather') data.weather = rng() < 0.5 ? 'sunny' : 'rain';
    if (kind === 'visitor') data.seed = Math.floor(rng() * 1e9);
    list.push({ id: `${key}-${i}`, kind, at, status: 'planned', data });
  }
  state.events = [...keep, ...list].sort((a, b) => a.at - b.at);
}

/** 1분마다: 시작·만료 처리. 밤에는 새로 시작하지 않는다 */
export function tickEvents(state, tickAt, events, phase) {
  for (const ev of state.events || []) {
    if (ev.status === 'planned' && tickAt >= ev.at && phase !== 'night') {
      ev.status = 'active';
      ev.startedAt = tickAt;
      events.push({ type: 'eventStart', id: ev.id, kind: ev.kind, data: ev.data });
    } else if (ev.status === 'active') {
      const age = (tickAt - ev.startedAt) / 60000;
      if (ev.kind === 'weather' && age >= CONFIG.EVENT_WEATHER_MIN) ev.status = 'done';
      else if (ev.kind === 'request' && age >= CONFIG.EVENT_REQUEST_MIN) ev.status = 'done';
      else if ((ev.kind === 'visitor' || ev.kind === 'gift') && age >= CONFIG.EVENT_WAIT_MIN) {
        ev.status = 'missed';
        events.push({ type: 'eventMissed', id: ev.id, kind: ev.kind });
      }
    }
  }
}

export function activeEvents(state) {
  return (state.events || []).filter((e) => e.status === 'active');
}

/** 날씨 효과 (스탯 변화 배율) */
export function eventModifiers(state) {
  const mods = {};
  for (const ev of activeEvents(state)) {
    if (ev.kind !== 'weather') continue;
    for (const [k, v] of Object.entries(CONFIG.WEATHER[ev.data.weather] || {})) mods[k] = (mods[k] || 0) + v;
  }
  return mods;
}

/** 손님 인사하기 · 선물 열기 */
export function handleEvent(state, id) {
  const ev = (state.events || []).find((e) => e.id === id);
  if (!ev || ev.status !== 'active') return { ok: false, message: '' };
  const out = [];
  ev.status = 'done';
  if (ev.kind === 'visitor') {
    state.happiness = Math.min(100, state.happiness + CONFIG.EVENT_VISIT_HAPPINESS);
    addBond(state, CONFIG.EVENT_VISIT_BOND, out);
    return { ok: true, events: out, message: `반갑게 인사했어요 (행복 +${CONFIG.EVENT_VISIT_HAPPINESS})` };
  }
  if (ev.kind === 'gift') {
    state.coins += ev.data.coins;
    return { ok: true, events: out, message: `선물 상자에서 코인 ${ev.data.coins}개!` };
  }
  return { ok: false, message: '' };
}

/** 놀이 조르기가 그 놀이에 걸려 있으면 보너스 배율을 돌려주고 끝낸다 */
export function useRequest(state, gameId, nowMs) {
  const ev = activeEvents(state).find((e) => e.kind === 'request' && e.data.game === gameId);
  if (!ev || (nowMs - ev.startedAt) / 60000 > CONFIG.EVENT_REQUEST_MIN) return 0;
  ev.status = 'done';
  return CONFIG.EVENT_REQUEST_BONUS;
}
