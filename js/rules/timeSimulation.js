import { CONFIG } from './config.js';
import { applyEvolution } from './evolution.js';

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/**
 * lastUpdatedAt 부터 nowMs 까지를 1분 단위로 시뮬레이션한다.
 * state 는 제자리에서 수정되며, 발생한 이벤트 목록을 반환한다.
 * 남는 1분 미만의 시간은 lastUpdatedAt 에 남겨 다음 호출로 이월한다.
 *
 * 이벤트: { type: 'poop' | 'sick' | 'mistake' | 'hatched' | 'evolved' | 'skipped', ... }
 */
export function simulate(state, nowMs) {
  const events = [];
  let elapsedMin = Math.floor((nowMs - state.lastUpdatedAt) / 60000);
  if (elapsedMin <= 0) return events;

  if (elapsedMin > CONFIG.MAX_OFFLINE_MIN) {
    events.push({ type: 'skipped', minutes: elapsedMin - CONFIG.MAX_OFFLINE_MIN });
    state.lastUpdatedAt = nowMs - CONFIG.MAX_OFFLINE_MIN * 60000;
    elapsedMin = CONFIG.MAX_OFFLINE_MIN;
  }

  for (let i = 0; i < elapsedMin; i++) {
    const tickAt = state.lastUpdatedAt + 60000;
    tick(state, tickAt, events);
    state.lastUpdatedAt = tickAt;
  }
  events.elapsedMin = elapsedMin;
  return events;
}

function tick(state, tickAt, events) {
  const t = state.timers;
  const isEgg = state.stage === 'egg';

  if (!isEgg) {
    state.hunger = clamp(state.hunger - CONFIG.HUNGER_DECAY);

    let hd = CONFIG.HAPPINESS_DECAY;
    if (state.poopCount >= 3) hd += CONFIG.HAPPINESS_DECAY_DIRTY;
    if (state.isSick) hd += CONFIG.HAPPINESS_DECAY_SICK;
    state.happiness = clamp(state.happiness - hd);

    state.energy = clamp(
      state.isLightOn ? state.energy - CONFIG.ENERGY_DECAY_LIGHT_ON : state.energy + CONFIG.ENERGY_RECOVER_LIGHT_OFF,
    );

    let healthDelta = 0;
    if (state.hunger <= 0) healthDelta -= CONFIG.HEALTH_DECAY_STARVING;
    if (state.poopCount >= 3) healthDelta -= CONFIG.HEALTH_DECAY_PER_POOP * (state.poopCount - 2);
    if (state.isSick) healthDelta -= CONFIG.HEALTH_DECAY_SICK;
    if (healthDelta === 0 && state.hunger > 40 && state.poopCount <= 1) healthDelta = CONFIG.HEALTH_RECOVER_WELL;
    state.health = clamp(state.health + healthDelta);

    // 배설물: 어느 정도 먹은 상태에서만 쌓인다
    if (state.hunger > 10 && state.poopCount < CONFIG.POOP_MAX) {
      t.poop += 1;
      if (t.poop >= CONFIG.POOP_INTERVAL_MIN) {
        t.poop = 0;
        state.poopCount += 1;
        events.push({ type: 'poop', count: state.poopCount });
      }
    }

    // 질병
    if (!state.isSick) {
      const risky = state.health < CONFIG.SICK_HEALTH_THRESHOLD || state.poopCount >= CONFIG.POOP_MAX;
      t.sick = risky ? t.sick + 1 : 0;
      if (t.sick >= CONFIG.SICK_AFTER_MIN) {
        t.sick = 0;
        state.isSick = true;
        events.push({ type: 'sick' });
      }
    }

    // 케어 미스
    const mistakeConds = {
      hunger: state.hunger < CONFIG.LOW_STAT,
      happiness: state.happiness < CONFIG.LOW_STAT,
      dirty: state.poopCount >= 3,
      sick: state.isSick,
      sleepy: state.isLightOn && state.energy < CONFIG.SLEEPY_ENERGY,
    };
    for (const key of Object.keys(mistakeConds)) {
      if (!mistakeConds[key]) {
        t.mistake[key] = 0;
        continue;
      }
      t.mistake[key] += 1;
      if (t.mistake[key] >= CONFIG.MISTAKE_AFTER_MIN) {
        t.mistake[key] = 0;
        state.careMistakes += 1;
        events.push({ type: 'mistake', reason: key, total: state.careMistakes });
      }
    }
  }

  const evo = applyEvolution(state, tickAt);
  if (evo) events.push(evo);
}
