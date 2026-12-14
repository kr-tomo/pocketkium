import { CONFIG } from './rules/config.js';
import { enterStage } from './rules/evolution.js';

export const SAVE_KEY = 'poketkium.save.v1';
export const SAVE_VERSION = 1;

/** 새 세이브 데이터를 만든다. theme: 'room' | 'field' */
export function createState(theme, nowMs = Date.now()) {
  const d = CONFIG.DEFAULTS;
  const state = {
    version: SAVE_VERSION,
    theme,
    createdAt: nowMs,
    lastUpdatedAt: nowMs,
    stageEnteredAt: nowMs,
    stage: 'egg',
    branch: null,
    speciesId: `${theme}_egg`,
    hunger: d.hunger,
    happiness: d.happiness,
    energy: d.energy,
    health: d.health,
    coins: d.coins,
    poopCount: 0,
    isLightOn: true,
    isSick: false,
    careMistakes: 0,
    discoveredIds: [],
    stats: { meals: 0, snacks: 0, cleans: 0, medicines: 0, minigamePlays: 0, bestScore: 0 },
    timers: { poop: 0, sick: 0, mistake: { hunger: 0, happiness: 0, dirty: 0, sick: 0, sleepy: 0 } },
  };
  enterStage(state, 'egg', null, nowMs);
  return state;
}

function storage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

export function loadState() {
  const ls = storage();
  if (!ls) return null;
  try {
    const raw = ls.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== SAVE_VERSION || !data.theme) return null;
    return data;
  } catch {
    return null;
  }
}

export function saveState(state) {
  const ls = storage();
  if (!ls) return false;
  try {
    ls.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearState() {
  const ls = storage();
  if (ls) ls.removeItem(SAVE_KEY);
}

/** 도감 등 전체 테마에 걸쳐 유지되는 기록 (세이브를 초기화해도 남는다) */
export const DEX_KEY = 'poketkium.dex.v1';

export function loadDex() {
  const ls = storage();
  if (!ls) return [];
  try {
    return JSON.parse(ls.getItem(DEX_KEY) || '[]');
  } catch {
    return [];
  }
}

export function mergeDex(ids) {
  const ls = storage();
  const all = new Set(loadDex());
  ids.forEach((id) => all.add(id));
  const list = [...all];
  if (ls) ls.setItem(DEX_KEY, JSON.stringify(list));
  return list;
}
