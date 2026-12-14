import { CONFIG } from './config.js';
import { discover } from './evolution.js';

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/** 각 액션은 { ok: boolean, message: string } 를 반환하고 state 를 제자리 수정한다. */

export function feedMeal(state) {
  if (state.stage === 'egg') return { ok: false, message: '알은 아직 먹지 못해요' };
  if (state.hunger >= 100) return { ok: false, message: '배가 너무 불러요' };
  state.hunger = clamp(state.hunger + CONFIG.MEAL_HUNGER);
  state.energy = clamp(state.energy + CONFIG.MEAL_ENERGY);
  state.stats.meals += 1;
  return { ok: true, message: '냠냠! 주먹밥을 먹었어요' };
}

export function feedSnack(state) {
  if (state.stage === 'egg') return { ok: false, message: '알은 아직 먹지 못해요' };
  if (state.coins < CONFIG.SNACK_COST) return { ok: false, message: `코인이 부족해요 (${CONFIG.SNACK_COST} 필요)` };
  state.coins -= CONFIG.SNACK_COST;
  const overfed = state.hunger >= 90;
  state.happiness = clamp(state.happiness + CONFIG.SNACK_HAPPINESS);
  state.hunger = clamp(state.hunger + CONFIG.SNACK_HUNGER);
  state.stats.snacks += 1;
  if (overfed) {
    state.health = clamp(state.health - CONFIG.SNACK_OVERFEED_HEALTH);
    return { ok: true, message: '너무 많이 먹었어요... 배가 아파요' };
  }
  return { ok: true, message: '컵케이크! 기분이 좋아졌어요' };
}

export function toggleLight(state) {
  state.isLightOn = !state.isLightOn;
  return { ok: true, message: state.isLightOn ? '불을 켰어요' : '불을 껐어요. 잘 자요' };
}

export function clean(state, count = Infinity) {
  if (state.poopCount <= 0) return { ok: false, message: '이미 깨끗해요' };
  const removed = Math.min(state.poopCount, count);
  state.poopCount -= removed;
  state.health = clamp(state.health + CONFIG.CLEAN_HEALTH * removed);
  state.stats.cleans += removed;
  state.timers.mistake.dirty = 0;
  return { ok: true, message: removed > 1 ? '깨끗하게 치웠어요' : '치웠어요' };
}

export function giveMedicine(state) {
  if (!state.isSick && state.health >= 70) return { ok: false, message: '지금은 건강해요' };
  if (state.coins < CONFIG.MEDICINE_COST) return { ok: false, message: `코인이 부족해요 (${CONFIG.MEDICINE_COST} 필요)` };
  state.coins -= CONFIG.MEDICINE_COST;
  state.isSick = false;
  state.timers.sick = 0;
  state.timers.mistake.sick = 0;
  state.health = clamp(state.health + CONFIG.MEDICINE_HEALTH);
  state.stats.medicines += 1;
  return { ok: true, message: '약을 먹고 나았어요' };
}

export function canPlay(state) {
  if (state.stage === 'egg') return { ok: false, message: '알은 아직 놀 수 없어요' };
  if (!state.isLightOn) return { ok: false, message: '자고 있어요. 불을 켜 주세요' };
  if (state.energy < CONFIG.PLAY_MIN_ENERGY) return { ok: false, message: '너무 피곤해요. 좀 재워 주세요' };
  return { ok: true, message: '' };
}

export function applyMinigameResult(state, score) {
  const coins = Math.max(0, Math.floor(score));
  const happiness = Math.min(CONFIG.MINIGAME_HAPPINESS_MAX, coins * CONFIG.MINIGAME_HAPPINESS_PER_POINT);
  state.coins += coins;
  state.happiness = clamp(state.happiness + happiness);
  state.energy = clamp(state.energy - CONFIG.MINIGAME_ENERGY_COST);
  state.stats.minigamePlays += 1;
  return { ok: true, coins, happiness, message: `+${coins} 코인, 행복 +${happiness}` };
}

export { discover };
