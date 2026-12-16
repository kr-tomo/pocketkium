import { CONFIG } from './config.js';
import { discover } from './evolution.js';
import { GAME_BY_ID, isUnlocked, finalReward, rewardText, unlockText, energyCost } from './minigames.js';
import { phaseAt, scheduleProblem } from './daycycle.js';
import { addBond } from './bond.js';
import { track } from './daily.js';
import { useRequest } from './events.js';

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/**
 * 각 액션은 { ok, message, events? } 를 반환하고 state 를 제자리 수정한다.
 * events 에는 과제 완료·도장·친밀도 레벨업 같은 알림이 담긴다.
 */

function period(state) {
  if (!state.period) state.period = { mistakes: 0, meals: 0, snacks: 0, plays: 0, kinds: {} };
  return state.period;
}

const isNight = (state) => state.phase === 'night';
const isAsleepAtNight = (state) => isNight(state) && !state.isLightOn && state.stage !== 'egg';

/** 밤에 무언가 해 주면 "다시 잠들기" 카운트를 처음부터 센다 */
function markActive(state) {
  if (isNight(state)) state.nightIdleMin = 0;
}

/** 밤에 자는 펫을 깨운다. 깨웠으면 true */
function wakeAtNight(state, events = []) {
  if (!isAsleepAtNight(state)) return false;
  state.isLightOn = true;
  state.happiness = clamp(state.happiness - CONFIG.NIGHT_WAKE_HAPPINESS);
  addBond(state, CONFIG.BOND.nightWake, events);
  state.nightIdleMin = 0;
  state.stats.nightWakes = (state.stats.nightWakes || 0) + 1;
  return true;
}
const WOKE = `자다 깼어요 (행복 -${CONFIG.NIGHT_WAKE_HAPPINESS}) `;

export function feedMeal(state) {
  if (state.stage === 'egg') return { ok: false, message: '알은 아직 먹지 못해요' };
  if (state.hunger >= 100) return { ok: false, message: '배가 너무 불러요' };
  const events = [];
  const woke = wakeAtNight(state, events);
  markActive(state);
  state.hunger = clamp(state.hunger + CONFIG.MEAL_HUNGER);
  state.energy = clamp(state.energy + CONFIG.MEAL_ENERGY);
  state.stats.meals += 1;
  period(state).meals += 1;
  addBond(state, CONFIG.BOND.meal, events);
  events.push(...track(state, 'meal'));
  return { ok: true, events, message: `${woke ? WOKE : ''}냠냠! 주먹밥을 먹었어요` };
}

export function feedSnack(state) {
  if (state.stage === 'egg') return { ok: false, message: '알은 아직 먹지 못해요' };
  if (state.coins < CONFIG.SNACK_COST) return { ok: false, message: `코인이 부족해요 (${CONFIG.SNACK_COST} 필요)` };
  const events = [];
  const woke = wakeAtNight(state, events);
  markActive(state);
  state.coins -= CONFIG.SNACK_COST;
  const overfed = state.hunger >= 90;
  state.happiness = clamp(state.happiness + CONFIG.SNACK_HAPPINESS);
  state.hunger = clamp(state.hunger + CONFIG.SNACK_HUNGER);
  state.stats.snacks += 1;
  period(state).snacks += 1;
  events.push(...track(state, 'snack'));
  if (overfed) {
    state.health = clamp(state.health - CONFIG.SNACK_OVERFEED_HEALTH);
    return { ok: true, events, message: `${woke ? WOKE : ''}너무 많이 먹었어요... 배가 아파요` };
  }
  return { ok: true, events, message: `${woke ? WOKE : ''}컵케이크! 기분이 좋아졌어요` };
}

export function toggleLight(state) {
  if (isNight(state)) {
    const events = [];
    if (wakeAtNight(state, events)) return { ok: true, events, message: `잠을 깨웠어요 (행복 -${CONFIG.NIGHT_WAKE_HAPPINESS})` };
    state.isLightOn = !state.isLightOn;
    state.nightIdleMin = 0;
    return { ok: true, message: state.isLightOn ? '불을 켰어요' : '다시 재웠어요. 잘 자요' };
  }
  state.isLightOn = !state.isLightOn;
  return { ok: true, message: state.isLightOn ? '불을 켰어요' : '불을 껐어요. 잘 자요' };
}

export function clean(state, count = Infinity) {
  if (state.poopCount <= 0) return { ok: false, message: '이미 깨끗해요' };
  markActive(state);
  const removed = Math.min(state.poopCount, count);
  state.poopCount -= removed;
  state.health = clamp(state.health + CONFIG.CLEAN_HEALTH * removed);
  state.stats.cleans += removed;
  state.timers.mistake.dirty = 0;
  const events = [];
  addBond(state, CONFIG.BOND.clean * removed, events);
  events.push(...track(state, 'clean', removed));
  return { ok: true, events, message: removed > 1 ? '깨끗하게 치웠어요' : '치웠어요' };
}

export function giveMedicine(state) {
  if (!state.isSick && state.health >= 70) return { ok: false, message: '지금은 건강해요' };
  if (state.coins < CONFIG.MEDICINE_COST) return { ok: false, message: `코인이 부족해요 (${CONFIG.MEDICINE_COST} 필요)` };
  markActive(state);
  state.coins -= CONFIG.MEDICINE_COST;
  state.isSick = false;
  state.timers.sick = 0;
  state.timers.mistake.sick = 0;
  state.health = clamp(state.health + CONFIG.MEDICINE_HEALTH);
  state.stats.medicines += 1;
  return { ok: true, message: '약을 먹고 나았어요' };
}

/** 친구를 쓰다듬는다 (스탯 변화 없음, 친밀도 조금) */
export function pokePet(state) {
  if (state.stage === 'egg' || !state.isLightOn) return { ok: false, events: [], message: '' };
  const events = [];
  addBond(state, CONFIG.BOND.poke, events);
  events.push(...track(state, 'poke'));
  return { ok: true, events, message: '' };
}

/** 놀이(어떤 게임이든) 를 할 수 있는 상태인지 */
export function canPlay(state) {
  if (state.stage === 'egg') return { ok: false, message: '알은 아직 놀 수 없어요' };
  if (isNight(state)) return { ok: false, message: '밤에는 놀 수 없어요. 아침에 놀아요' };
  if (!state.isLightOn) return { ok: false, message: '자고 있어요. 불을 켜 주세요' };
  if (state.energy < CONFIG.PLAY_MIN_ENERGY) return { ok: false, message: '너무 피곤해요. 좀 재워 주세요' };
  return { ok: true, message: '' };
}

/** 특정 게임을 할 수 있는지 */
export function canPlayGame(state, gameId) {
  const base = canPlay(state);
  if (!base.ok) return base;
  const game = GAME_BY_ID[gameId];
  if (!game) return { ok: false, message: '없는 놀이예요' };
  if (!isUnlocked(state, game)) return { ok: false, message: `아직 잠겨 있어요 (${unlockText(game)})` };
  const cost = energyCost(state, gameId);
  if (state.energy < cost) return { ok: false, message: `에너지가 부족해요 (${cost} 필요)` };
  return { ok: true, message: '' };
}

export function applyMinigameResult(state, gameId, result, nowMs) {
  const events = [];
  const rw = finalReward(state, gameId, result, nowMs);
  // 놀이 조르기 이벤트: 조른 놀이를 하면 코인 보너스
  const req = useRequest(state, gameId, nowMs);
  if (req) {
    rw.coins = Math.floor(rw.coins * (1 + req));
    rw.requested = true;
  }
  state.coins += rw.coins;
  state.happiness = clamp(state.happiness + rw.happiness);
  state.hunger = clamp(state.hunger + rw.hunger);
  state.health = clamp(state.health + rw.health);
  state.energy = clamp(state.energy - rw.energy);
  state.stats.minigamePlays = (state.stats.minigamePlays || 0) + 1;
  if (!state.stats.minigames) state.stats.minigames = {};
  const rec = state.stats.minigames[gameId] || { plays: 0, best: 0, lastPlayedAt: null };
  rec.plays += 1;
  rec.best = Math.max(rec.best, result.score || 0);
  rec.lastPlayedAt = nowMs;
  state.stats.minigames[gameId] = rec;
  state.stats.bestScore = Math.max(state.stats.bestScore || 0, result.score || 0);
  const p = period(state);
  p.plays += 1;
  p.kinds[gameId] = (p.kinds[gameId] || 0) + 1;
  // 오늘 그 놀이를 처음 하면 친밀도
  if (!state.today) state.today = { mistakes: 0, played: {} };
  if (!state.today.played) state.today.played = {};
  if (!state.today.played[gameId]) addBond(state, CONFIG.BOND.playFirst, events);
  state.today.played[gameId] = true;
  events.push(...track(state, 'play'), ...track(state, `play:${gameId}`));
  const notes = [rw.repeated ? '연속 놀이로 절반' : '', rw.requested ? '조른 놀이라 코인 1.5배' : ''].filter(Boolean);
  return { ok: true, reward: rw, events, message: `${rewardText(rw)}${notes.length ? ` (${notes.join(', ')})` : ''}` };
}

/**
 * 취침·기상 시각을 바꾼다. 낮에만, 하루 한 번만 바꿀 수 있다.
 * 바꾼 뒤에도 지금이 '낮' 이어야 한다 (일정을 바꿔 밤을 앞당기는 것을 막는다).
 */
export function setSchedule(state, schedule, nowMs) {
  const problem = scheduleProblem(schedule);
  if (problem) return { ok: false, message: problem };
  if (state.phase !== 'day') return { ok: false, message: '일정은 낮에만 바꿀 수 있어요' };
  if (state.lastScheduleChangeAt != null && nowMs - state.lastScheduleChangeAt < CONFIG.SCHEDULE_CHANGE_COOLDOWN_MIN * 60000) {
    return { ok: false, message: '일정은 하루에 한 번만 바꿀 수 있어요' };
  }
  if (phaseAt(nowMs, schedule) !== 'day') return { ok: false, message: '바꾼 일정에서도 지금이 낮이어야 해요' };
  state.schedule = { bed: schedule.bed, wake: schedule.wake };
  state.lastScheduleChangeAt = nowMs;
  return { ok: true, message: '일정을 바꿨어요' };
}

export { discover };
