import { CONFIG } from './config.js';
import { applyEvolution } from './evolution.js';
import { phaseAt, defaultSchedule } from './daycycle.js';
import { withDecor, wearDecor, decorAt } from './decor.js';
import { rateModifiers } from './rates.js';
import { addBond } from './bond.js';
import { newDay, track } from './daily.js';
import { planDay, tickEvents } from './events.js';
import { adultComplete } from './evolution.js';
import { difficultyOf } from './difficulty.js';

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/**
 * lastUpdatedAt 부터 nowMs 까지를 1분 단위로 시뮬레이션한다.
 * state 는 제자리에서 수정되며, 발생한 이벤트 목록을 반환한다.
 * 남는 1분 미만의 시간은 lastUpdatedAt 에 남겨 다음 호출로 이월한다.
 * 1분마다 그 순간의 로컬 시각으로 하루 구간(daycycle)을 다시 계산하므로 여러 날에 걸친 공백도 정확하다.
 *
 * 이벤트: { type: 'poop' | 'sick' | 'mistake' | 'hatched' | 'evolved' | 'skipped'
 *              | 'sleep' | 'wake' | 'resleep' | 'clockBack'
 *              | 'missionDone' | 'stamp' | 'bondUp' | 'eventStart' | 'eventMissed' | 'anniversary'
 *              | 'firstGift' | 'ending' | 'decorHalf' | 'decorWorn', ... }
 */
export function simulate(state, nowMs) {
  const events = [];
  // 시스템 시계가 과거로 돌아갔으면 계산하지 않고 기준 시각만 맞춘다
  if (nowMs < state.lastUpdatedAt - 60000) {
    state.lastUpdatedAt = nowMs;
    events.push({ type: 'clockBack' });
    events.elapsedMin = 0;
    return events;
  }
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

/** 구간이 바뀔 때의 처리: 취침(sleep) · 기상(wake) */
function changePhase(state, from, to, tickAt, events) {
  const isEgg = state.stage === 'egg';
  if (to === 'night') {
    // 취침 시각이 되면 조명이 저절로 꺼지고 잠든다. 미리 불을 꺼서 재워 줬으면 보너스.
    const tucked = !state.isLightOn;
    if (tucked && !isEgg) {
      state.happiness = clamp(state.happiness + CONFIG.TUCK_IN_HAPPINESS);
      addBond(state, CONFIG.BOND.tuck, events);
      events.push(...track(state, 'tuck'));
    }
    // 하루 마무리: 케어 미스 없이 보냈는지
    if (!isEgg && state.today && state.today.mistakes === 0) events.push(...track(state, 'noMistakeDay'));
    state.isLightOn = false;
    state.nightIdleMin = 0;
    events.push({ type: 'sleep', tucked: tucked && !isEgg, at: tickAt });
  } else if (from === 'night') {
    state.isLightOn = true;
    if (!isEgg) {
      state.hunger = clamp(state.hunger - CONFIG.MORNING_HUNGER);
      state.poopCount = Math.min(CONFIG.POOP_MAX, state.poopCount + CONFIG.MORNING_POOP);
    }
    events.push({ type: 'wake', at: tickAt });
    // 엔딩: 성체로 지낸 기간이 다 찬 뒤의 첫 아침
    if (!state.ending && !state.endingDone && adultComplete(state, tickAt)) {
      state.ending = { at: tickAt, seen: false };
      events.push({ type: 'ending', at: tickAt });
    }
    // 새 하루: 과제 · 깜짝 이벤트 · 기념일
    state.dayIndex = (state.dayIndex || 0) + 1;
    newDay(state, tickAt);
    planDay(state, tickAt);
    if (CONFIG.ANNIVERSARY_DAYS.includes(state.dayIndex)) {
      state.coins += CONFIG.ANNIVERSARY_COINS;
      events.push({ type: 'anniversary', day: state.dayIndex, coins: CONFIG.ANNIVERSARY_COINS });
    }
  }
}

/** 1세대가 처음 어린이가 되는 날 꾸미기 아이템 하나를 선물로 놓아 준다 */
function firstGift(state, events) {
  if ((state.generation || 1) !== 1 || state.stats.firstGift) return;
  state.stats.firstGift = true;
  const kind = CONFIG.FIRST_GIFT_DECOR;
  const slot = [0, 1, 2].find((i) => !decorAt(state, i));
  if (slot === undefined) return;
  const lifeMin = CONFIG.DECOR[kind].lifeHours * 60;
  state.decor = [...(state.decor || []), { kind, slot, lifeMin, leftMin: lifeMin }];
  events.push({ type: 'firstGift', kind });
}

function tick(state, tickAt, events) {
  const phase = phaseAt(tickAt, state.schedule || defaultSchedule());
  if (phase !== state.phase) {
    if (state.phase) changePhase(state, state.phase, phase, tickAt, events);
    state.phase = phase;
  }
  const t = state.timers;
  const isEgg = state.stage === 'egg';
  const night = phase === 'night';
  const judged = phase === 'day' || phase === 'evening'; // 밤·아침에는 케어 미스를 세지 않는다
  const mods = rateModifiers(state); // 꾸미기 아이템 · 날씨 · 물려받은 성향
  const dif = difficultyOf(state); // 난이도 배율은 ±20% 상한과 따로 곱한다

  if (!isEgg) {
    state.hunger = clamp(state.hunger - withDecor(mods, 'hungerDecay', CONFIG.HUNGER_DECAY) * dif.decay * (night ? CONFIG.NIGHT_HUNGER_RATE : 1));

    if (!night) {
      let hd = CONFIG.HAPPINESS_DECAY;
      if (state.poopCount >= 3) hd += CONFIG.HAPPINESS_DECAY_DIRTY;
      if (state.isSick) hd += CONFIG.HAPPINESS_DECAY_SICK;
      state.happiness = clamp(state.happiness - withDecor(mods, 'happinessDecay', hd) * dif.decay);
    }

    if (night) {
      // 밤: 자고 있으면(불 꺼짐) 회복, 깨워 둔 동안에는 회복이 멈춘다
      if (!state.isLightOn) state.energy = clamp(state.energy + CONFIG.ENERGY_RECOVER_LIGHT_OFF);
    } else if (state.isLightOn) {
      const rate = phase === 'evening' ? CONFIG.EVENING_ENERGY_RATE : 1;
      state.energy = clamp(state.energy - withDecor(mods, 'energyDecay', CONFIG.ENERGY_DECAY_LIGHT_ON) * rate * dif.decay);
    } else {
      state.energy = clamp(state.energy + CONFIG.ENERGY_RECOVER_LIGHT_OFF); // 낮잠
    }

    let healthDelta = 0;
    if (state.hunger <= 0) healthDelta -= CONFIG.HEALTH_DECAY_STARVING;
    if (!night && state.poopCount >= 3) healthDelta -= CONFIG.HEALTH_DECAY_PER_POOP * (state.poopCount - 2);
    if (!night && state.isSick) healthDelta -= CONFIG.HEALTH_DECAY_SICK;
    if (healthDelta === 0 && state.hunger > 40 && state.poopCount <= 1) healthDelta = withDecor(mods, 'healthRecover', CONFIG.HEALTH_RECOVER_WELL);
    state.health = clamp(state.health + healthDelta);

    // 배설물: 어느 정도 먹은 상태에서만 쌓인다. 밤에는 멈춘다.
    if (!night && state.hunger > 10 && state.poopCount < CONFIG.POOP_MAX) {
      t.poop += 1;
      if (t.poop >= Math.round(withDecor(mods, 'poopInterval', dif.poopMin))) {
        t.poop = 0;
        state.poopCount += 1;
        events.push({ type: 'poop', count: state.poopCount });
      }
    }

    // 질병: 밤에는 타이머가 멈춘다 (초기화하지 않음)
    if (!night && !state.isSick) {
      const risky = state.health < CONFIG.SICK_HEALTH_THRESHOLD || state.poopCount >= CONFIG.POOP_MAX;
      t.sick = risky ? t.sick + 1 : 0;
      if (t.sick >= Math.round(withDecor(mods, 'sickDelay', dif.sickMin))) {
        t.sick = 0;
        state.isSick = true;
        events.push({ type: 'sick' });
      }
    }

    // 케어 미스: 낮·저녁에만 센다. 밤·아침에는 타이머가 멈춘다 (초기화하지 않음)
    if (judged) {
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
        if (t.mistake[key] >= dif.mistakeMin) {
          t.mistake[key] = 0;
          state.careMistakes += 1;
          if (state.period) state.period.mistakes += 1;
          if (state.today) state.today.mistakes += 1;
          addBond(state, CONFIG.BOND.mistake, events);
          events.push({ type: 'mistake', reason: key, total: state.careMistakes });
        }
      }
    }

    // 꾸미기 아이템은 깨어 있는 시간에만 닳는다 (밤·알 단계에는 멈춤)
    if (!night) wearDecor(state, events);

    // 밤에 깨워 둔 채로 가만히 두면 다시 잠든다
    if (night && state.isLightOn) {
      state.nightIdleMin = (state.nightIdleMin || 0) + 1;
      if (state.nightIdleMin >= CONFIG.NIGHT_REDOZE_MIN) {
        state.isLightOn = false;
        state.nightIdleMin = 0;
        events.push({ type: 'resleep' });
      }
    }
  }

  tickEvents(state, tickAt, events, phase);

  // 부화·진화는 밤에 미뤄 두었다가 기상 후에 일어난다
  if (!night) {
    const evo = applyEvolution(state, tickAt);
    if (evo) {
      events.push(evo);
      if (evo.to === 'child') firstGift(state, events);
    }
  }
}
