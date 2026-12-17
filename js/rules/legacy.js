// 엔딩과 다음 세대.
// 엔딩: 성체로 지낸 기간이 다 찬 뒤 첫 아침에 연다 (timeSimulation 이 state.ending 을 만든다).
// 다음 세대: 지금 친구는 가족 앨범으로 가고, 코인을 모두 물려받은 새 알로 시작한다.
import { CONFIG } from './config.js';
import { bondLevel } from './bond.js';
import { PERSONALITY_NAME, STAGE_NAME } from './evolution.js';
import { sleepMinutes } from './daycycle.js';
import { difficultyName } from './difficulty.js';

export const GRADES = {
  gold: { name: '골드 하트', minBond: 80, minStamps: 6 },
  silver: { name: '실버 하트', minBond: 50, minStamps: 3 },
  bronze: { name: '브론즈 하트', minBond: 0, minStamps: 0 },
};

export function endingGrade(state) {
  for (const id of ['gold', 'silver']) {
    const g = GRADES[id];
    if ((state.bond || 0) >= g.minBond && (state.stamps || 0) >= g.minStamps) return id;
  }
  return 'bronze';
}

/** 이름 앞에 성격을 붙인다 (청소년부터) */
export function displayName(state, speciesName) {
  return state.personality ? `${PERSONALITY_NAME[state.personality]} ${speciesName}` : speciesName;
}

/** 펫 이름. 이름이 없는 예전 세이브는 성격 + 종 이름 */
export function petName(state, speciesName) {
  return state.name || displayName(state, speciesName);
}

/** 엔딩에 보여 줄 기록 */
export function endingSummary(state, speciesName, nowMs) {
  const grade = endingGrade(state);
  const hard = state.difficulty === 'hard';
  return {
    name: petName(state, speciesName),
    speciesName: displayName(state, speciesName),
    title: `${petName(state, speciesName)} · ${GRADES[grade].name}${hard ? ` ★${difficultyName('hard')}` : ''}`,
    difficulty: state.difficulty || 'normal',
    generation: state.generation || 1,
    grade,
    days: Math.max(1, Math.round((nowMs - state.createdAt) / 86400000)),
    bond: Math.round(state.bond || 0),
    bondLevel: bondLevel(state),
    stamps: state.stamps || 0,
    meals: state.stats.meals || 0,
    snacks: state.stats.snacks || 0,
    plays: state.stats.minigamePlays || 0,
    careMistakes: state.careMistakes || 0,
    cleans: state.stats.cleans || 0,
    album: (state.album || []).map((a) => ({ ...a, stageName: STAGE_NAME[a.stage] })),
  };
}

/** 엔딩을 봤다고 적는다 (계속 함께 지내기) */
export function markEndingSeen(state, summary, nowMs) {
  if (state.ending) state.ending.seen = true;
  state.endingDone = { title: summary.title, grade: summary.grade, at: nowMs };
}

/** 가족 앨범 한 줄 */
export function familyEntry(state, summary, nowMs) {
  return {
    generation: state.generation || 1,
    theme: state.theme,
    speciesId: state.speciesId,
    branch: state.branch,
    personality: state.personality,
    name: summary.name,
    title: summary.title,
    grade: summary.grade,
    from: state.createdAt,
    to: nowMs,
    lineageId: state.lineageId,
    difficulty: state.difficulty || 'normal',
  };
}

/** 놓아준 친구도 가족 앨범에 남긴다 (흔적 · 코인 · 아이템은 사라진다) */
export function releasedEntry(state, name, nowMs) {
  return {
    generation: state.generation || 1,
    theme: state.theme,
    speciesId: state.speciesId,
    branch: state.branch,
    personality: state.personality,
    name,
    title: `${name} · 놓아준 친구`,
    grade: null,
    released: true,
    from: state.createdAt,
    to: nowMs,
    lineageId: state.lineageId,
    difficulty: state.difficulty || 'normal',
  };
}

/** 가문 기록 한 줄: 다음 세대가 들고 가서 방에 흔적으로 그린다 */
export function legacyRecord(state, summary) {
  return { generation: state.generation || 1, theme: state.theme, speciesId: state.speciesId, branch: state.branch, grade: summary.grade, name: state.name || null };
}

/** 첫날 방문: 새 세대가 시작하고 곧 부모가 알을 보러 온다 (밤이면 아침에) */
export const PARENT_VISIT_DELAY_MIN = 2;

/**
 * 다음 세대 상태를 만든다. createState 는 순환 참조를 피하려고 인자로 받는다.
 * 물려받는 것: 코인 전부, 부모 성체 갈래의 작은 성향 하나(1대만), 하루 일과 설정,
 * 난이도 · 가문 id · 지난 세대 기록(세대 흔적).
 */
export function nextGeneration(parent, theme, nowMs, createState, summary = null, name = null) {
  const child = createState(theme, nowMs, { difficulty: parent.difficulty || 'normal', lineageId: parent.lineageId, name });
  const record = legacyRecord(parent, summary || { grade: endingGrade(parent) });
  child.legacy = [...(parent.legacy || []), record];
  child.events = [
    ...(child.events || []),
    {
      id: `parent-${(parent.generation || 1) + 1}`,
      kind: 'visitor',
      at: nowMs + PARENT_VISIT_DELAY_MIN * 60000,
      status: 'planned',
      data: { parent: true, speciesId: parent.speciesId, theme: parent.theme, name: parent.name || null, seed: 0 },
    },
  ];
  child.coins = parent.coins;
  child.generation = (parent.generation || 1) + 1;
  child.inherit = parent.branch ? { from: parent.branch, ...CONFIG.INHERIT[parent.branch] } : null;
  child.schedule = { ...parent.schedule };
  child.lastScheduleChangeAt = parent.lastScheduleChangeAt;
  child.stats.firstGift = true; // 첫 아이템 선물은 1세대만
  return child;
}

/**
 * 저축 목표: 물려받은 코인만으로 다음 세대 7일 동안 아이템 1·2·3자리를 내내 채울 수 있는 금액.
 * (docs/REPORT-2026-12-16-코인-경제-물가-세대상속.md 의 여유 · 넉넉 · 부유)
 */
export function wealthTiers(schedule) {
  const awakeHours = (24 * 60 - sleepMinutes(schedule)) / 60;
  const items = Object.values(CONFIG.DECOR);
  const perSlotDay = items.reduce((a, d) => a + d.price / (d.lifeHours / awakeHours), 0) / items.length;
  const days = Object.values(CONFIG.STAGE_MIN).reduce((a, m) => a + m, 0) / (24 * 60);
  const perSlotGen = Math.round(perSlotDay * Math.round(days));
  return [
    { id: 'comfy', name: '여유', slots: 1, coins: perSlotGen },
    { id: 'plenty', name: '넉넉', slots: 2, coins: perSlotGen * 2 },
    { id: 'rich', name: '부유', slots: 3, coins: perSlotGen * 3 },
  ];
}

/** 지금 코인이 어느 단계인지와 다음 목표 */
export function wealthStatus(coins, schedule) {
  const tiers = wealthTiers(schedule);
  const reached = tiers.filter((t) => coins >= t.coins).pop() || null;
  const next = tiers.find((t) => coins < t.coins) || null;
  return { reached, next, tiers };
}
