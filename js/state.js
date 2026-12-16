import { CONFIG } from './rules/config.js';
import { enterStage, emptyPeriod } from './rules/evolution.js';
import { newDay } from './rules/daily.js';
import { planDay } from './rules/events.js';
import { defaultSchedule, phaseAt, currentTimeZone } from './rules/daycycle.js';

// 저장 키는 그대로 두고, 저장 형식이 바뀌면 SAVE_VERSION 을 올려 migrate() 로 변환한다.
export const SAVE_KEY = 'poketkium.save.v1';
export const SAVE_VERSION = 4;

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
    stats: { meals: 0, snacks: 0, cleans: 0, medicines: 0, minigamePlays: 0, bestScore: 0, nightWakes: 0, minigames: {}, firstGift: false },
    timers: { poop: 0, sick: 0, mistake: { hunger: 0, happiness: 0, dirty: 0, sick: 0, sleepy: 0 } },
    // 하루 일과 (v2)
    schedule: defaultSchedule(),
    phase: null,
    timeZone: currentTimeZone(),
    nightIdleMin: 0,
    lastScheduleChangeAt: null,
    // 꾸미기 아이템 (v3): [{ kind, slot, lifeMin, leftMin }]
    decor: [],
    // 일주일 볼륨 (v4)
    generation: 1,
    inherit: null, // 부모에게 물려받은 성향 { from, ...효과 }
    personality: null, // 'gentle' | 'playful' (청소년이 될 때)
    bond: CONFIG.BOND_START,
    period: emptyPeriod(), // 갈래 판정용 기록 (어린이부터)
    today: { mistakes: 0, played: {} },
    daily: null, // 하루 과제
    stamps: 0,
    dayIndex: 0, // 세대 시작 뒤 맞은 아침 수
    events: [], // 오늘의 깜짝 이벤트
    album: [], // 단계마다 남기는 성장 기록
    ending: null, // { at, seen }
    endingDone: null, // 엔딩을 본 뒤 { title, grade, at }
  };
  state.phase = phaseAt(nowMs, state.schedule);
  // 밤에 알을 받으면 불이 꺼진 채로 시작한다
  if (state.phase === 'night') state.isLightOn = false;
  enterStage(state, 'egg', null, nowMs);
  newDay(state, nowMs);
  planDay(state, nowMs, nowMs);
  return state;
}

/**
 * 예전 형식의 세이브를 지금 형식으로 바꾼다. 바꿀 수 없으면 null.
 * v1 → v2: 하루 일과(schedule, phase, timeZone ...)와 미니게임별 기록을 더한다.
 * v2 → v3: 꾸미기 아이템(decor)을 더한다.
 * v3 → v4: 성장 5단계 · 친밀도 · 하루 과제 · 이벤트 · 엔딩 · 세대 정보를 더한다.
 */
export function migrate(data) {
  if (!data || !data.theme) return null;
  if (data.version === SAVE_VERSION) return data;
  // 버전을 하나씩 올려 가며 변환한다
  if (data.version === 1) {
    data.schedule = defaultSchedule();
    // 마지막 저장 시점의 구간으로 시작해야, 다음 시뮬레이션에서 지난 취침/기상을 제대로 처리한다
    data.phase = phaseAt(data.lastUpdatedAt, data.schedule);
    data.timeZone = currentTimeZone();
    data.nightIdleMin = 0;
    data.lastScheduleChangeAt = null;
    data.stats = { nightWakes: 0, minigames: {}, ...data.stats };
    if ((data.stats.minigamePlays || 0) > 0 && !data.stats.minigames.star) {
      // v1 의 놀이는 모두 별 따기였다
      data.stats.minigames.star = { plays: data.stats.minigamePlays, best: data.stats.bestScore || 0, lastPlayedAt: null };
    }
    data.version = 2;
  }
  if (data.version === 2) {
    data.decor = [];
    data.version = 3;
  }
  if (data.version === 3) {
    data.generation = 1;
    data.inherit = null;
    data.personality = null;
    data.bond = CONFIG.BOND_START;
    data.period = emptyPeriod();
    data.today = { mistakes: 0, played: {} };
    data.daily = null; // 불러온 뒤 ensureDay 가 만든다
    data.stamps = 0;
    data.dayIndex = 0;
    data.events = [];
    data.album = [{ stage: data.stage, speciesId: data.speciesId, at: data.stageEnteredAt }];
    data.ending = null;
    data.endingDone = null;
    // 이미 아기 단계를 지났으면 첫 선물은 건너뛴다
    data.stats = { ...data.stats, firstGift: Boolean(data.stats && data.stats.firstGift) || !['egg', 'baby'].includes(data.stage) };
    // 예전 성체는 지금부터 성체 기간을 다시 센다 (엔딩은 그 뒤 첫 아침)
    if (data.stage === 'adult') data.stageEnteredAt = data.lastUpdatedAt;
    data.version = 4;
    return data;
  }
  return null;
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
    return migrate(JSON.parse(raw));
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

/** 가족 앨범: 다음 세대로 넘어간 친구들의 기록 (세이브를 초기화해도 남는다) */
export const FAMILY_KEY = 'poketkium.family.v1';

export function loadFamily() {
  const ls = storage();
  if (!ls) return [];
  try {
    return JSON.parse(ls.getItem(FAMILY_KEY) || '[]');
  } catch {
    return [];
  }
}

export function addFamily(entry) {
  const ls = storage();
  const list = [...loadFamily(), entry];
  if (ls) ls.setItem(FAMILY_KEY, JSON.stringify(list));
  return list;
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
