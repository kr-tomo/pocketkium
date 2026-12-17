import { CONFIG } from './rules/config.js';
import { enterStage, emptyPeriod } from './rules/evolution.js';
import { newDay } from './rules/daily.js';
import { planDay } from './rules/events.js';
import { defaultSchedule, phaseAt, currentTimeZone } from './rules/daycycle.js';

// 저장 구조 (v3 앱, docs/REPORT-2026-12-17-여러-마리-난이도-세대.md)
//   poketkium.home.v1      자리 5칸 · 지금 보는 자리 · 공통 하루 일과
//   poketkium.pet.<가문id>  펫 하나의 세이브. 다음 세대도 같은 키를 이어 쓴다
//   poketkium.save.v1      예전 단일 세이브. 처음 열 때 1번 자리로 옮긴다
// 세이브 형식이 바뀌면 SAVE_VERSION 을 올려 migrate() 로 변환한다.
export const SAVE_KEY = 'poketkium.save.v1';
export const HOME_KEY = 'poketkium.home.v1';
export const PET_PREFIX = 'poketkium.pet.';
export const SAVE_VERSION = 5;

/** 가문 id: 새 친구를 시작할 때 한 번 정한다 */
export function newLineageId(nowMs = Date.now()) {
  return `L${Math.floor(nowMs).toString(36)}${Math.floor(Math.random() * 36 ** 4).toString(36)}`;
}

/**
 * 새 세이브 데이터를 만든다. theme: 'room' | 'field'
 * opts.difficulty: 'easy' | 'normal' | 'hard', opts.lineageId: 이어 갈 가문 (없으면 새로), opts.name: 펫 이름
 */
export function createState(theme, nowMs = Date.now(), opts = {}) {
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
    // 여러 마리 · 난이도 · 세대 흔적 (v5)
    name: opts.name || null, // 펫 이름 (맞이할 때 정한다. 예전 세이브는 없음 → 종 이름으로 보인다)
    difficulty: opts.difficulty || 'normal',
    lineageId: opts.lineageId || newLineageId(nowMs),
    legacy: [], // 지난 세대 기록 [{ generation, theme, speciesId, branch, grade }] (rules/legacy.js)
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
 * v4 → v5: 난이도(보통) · 가문 id · 지난 세대 기록을 더한다.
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
  }
  if (data.version === 4) {
    data.difficulty = 'normal';
    data.lineageId = data.lineageId || newLineageId(data.createdAt || Date.now());
    data.legacy = [];
    data.version = 5;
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

function readJson(ls, key) {
  try {
    const raw = ls.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(ls, key, value) {
  try {
    ls.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function emptyHome() {
  return { version: 1, slots: Array(CONFIG.SLOTS).fill(null), active: 0, schedule: defaultSchedule(), lastScheduleChangeAt: null };
}

/**
 * 자리 5칸. 처음 열 때 예전 단일 세이브가 있으면 1번 자리로 옮긴다:
 * 하루 일과는 공통 설정으로 올리고, 가족 앨범 전체를 그 가문의 지난 세대 기록으로 삼는다.
 */
export function loadHome() {
  const ls = storage();
  if (!ls) return emptyHome();
  const home = readJson(ls, HOME_KEY);
  if (home && Array.isArray(home.slots)) {
    while (home.slots.length < CONFIG.SLOTS) home.slots.push(null);
    return home;
  }
  const fresh = emptyHome();
  const old = migrate(readJson(ls, SAVE_KEY));
  if (old) {
    const fam = readFamily(ls);
    old.legacy = fam.map((f) => ({ generation: f.generation, theme: f.theme, speciesId: f.speciesId, branch: f.branch, grade: f.grade }));
    writeJson(ls, FAMILY_KEY, fam.map((f) => ({ ...f, lineageId: f.lineageId || old.lineageId, difficulty: f.difficulty || 'normal' })));
    fresh.slots[0] = old.lineageId;
    fresh.schedule = { ...old.schedule };
    fresh.lastScheduleChangeAt = old.lastScheduleChangeAt || null;
    writeJson(ls, PET_PREFIX + old.lineageId, old);
  }
  writeJson(ls, HOME_KEY, fresh);
  return fresh;
}

export function saveHome(home) {
  const ls = storage();
  return ls ? writeJson(ls, HOME_KEY, home) : false;
}

/** 가문 id 의 펫을 불러온다. 하루 일과는 공통 설정을 따른다 */
export function loadPet(lineageId, home = loadHome()) {
  const ls = storage();
  if (!ls || !lineageId) return null;
  const pet = migrate(readJson(ls, PET_PREFIX + lineageId));
  if (!pet) return null;
  pet.schedule = { ...home.schedule };
  pet.lastScheduleChangeAt = home.lastScheduleChangeAt || null;
  return pet;
}

/** 펫을 저장한다. 펫에서 새로 바꾼 하루 일과는 공통 설정에도 적는다 */
export function savePet(state) {
  const ls = storage();
  if (!ls || !state) return false;
  const home = loadHome();
  // 이 펫에서 일과를 더 최근에 바꿨을 때만 공통 설정에 올린다 (예전 상태로 저장되는 다른 화면이 덮어쓰지 않게)
  if ((state.lastScheduleChangeAt || 0) > (home.lastScheduleChangeAt || 0)) {
    home.schedule = { ...state.schedule };
    home.lastScheduleChangeAt = state.lastScheduleChangeAt || null;
    writeJson(ls, HOME_KEY, home);
  }
  return writeJson(ls, PET_PREFIX + state.lineageId, state);
}

/** 지금 보고 있는 자리의 펫 (육성 · 놀이 · 엔딩 화면이 쓴다) */
export function loadState() {
  const home = loadHome();
  return loadPet(home.slots[home.active], home);
}

export function saveState(state) {
  return savePet(state);
}

/** 육성 화면에서 볼 자리를 정한다 */
export function setActiveSlot(slot) {
  const home = loadHome();
  home.active = slot;
  saveHome(home);
}

/** 빈 자리에 새 펫을 놓고 그 자리를 본다 */
export function placePet(slot, state) {
  const home = loadHome();
  state.schedule = { ...home.schedule };
  state.lastScheduleChangeAt = home.lastScheduleChangeAt || null;
  home.slots[slot] = state.lineageId;
  home.active = slot;
  saveHome(home);
  savePet(state);
}

/** 놓아주기: 자리를 비우고 그 가문의 세이브를 지운다. 지운 펫을 돌려준다 */
export function releaseSlot(slot) {
  const ls = storage();
  const home = loadHome();
  const id = home.slots[slot];
  const pet = id ? loadPet(id, home) : null;
  if (ls && id) ls.removeItem(PET_PREFIX + id);
  home.slots[slot] = null;
  saveHome(home);
  return pet;
}

/** 자리 옮기기: 두 자리의 펫을 맞바꾼다 */
export function swapSlots(a, b) {
  const home = loadHome();
  [home.slots[a], home.slots[b]] = [home.slots[b], home.slots[a]];
  if (home.active === a) home.active = b;
  else if (home.active === b) home.active = a;
  saveHome(home);
}

function readFamily(ls) {
  const list = readJson(ls, FAMILY_KEY);
  return Array.isArray(list) ? list : [];
}

/** 가족 앨범: 다음 세대로 넘어간 친구들의 기록 (세이브를 초기화해도 남는다) */
export const FAMILY_KEY = 'poketkium.family.v1';

export function loadFamily() {
  const ls = storage();
  return ls ? readFamily(ls) : [];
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

/** 어려움으로 엔딩을 본 종 (도감에 별) */
export const DEX_HARD_KEY = 'poketkium.dexhard.v1';

export function loadDexHard() {
  const ls = storage();
  if (!ls) return [];
  const list = readJson(ls, DEX_HARD_KEY);
  return Array.isArray(list) ? list : [];
}

export function mergeDexHard(ids) {
  const ls = storage();
  const list = [...new Set([...loadDexHard(), ...ids])];
  if (ls) writeJson(ls, DEX_HARD_KEY, list);
  return list;
}
