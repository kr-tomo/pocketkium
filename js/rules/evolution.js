// 성장 5단계: 알 → 아기 → 어린이 → 청소년 → 성체.
// 단계마다 최소 기간(CONFIG.STAGE_MIN)이 지나면 다음 단계로 간다 (밤이면 timeSimulation 이 기상까지 미룬다).
//   어린이 → 청소년: 성격(다정한 / 개구쟁이) — 어린이 기간 기록
//   청소년 → 성체 : 성체 갈래(보살핌 / 장난꾸러기 / 희귀) — 어린이 + 청소년 기간 기록
import { CONFIG } from './config.js';
import { bondLevel } from './bond.js';
import { difficultyOf } from './difficulty.js';

export const STAGES = ['egg', 'baby', 'child', 'teen', 'adult'];
export const NEXT_STAGE = { egg: 'baby', baby: 'child', child: 'teen', teen: 'adult' };
export const STAGE_NAME = { egg: '알', baby: '아기', child: '어린이', teen: '청소년', adult: '성체' };
export const ADULT_BRANCHES = ['care', 'wild', 'rare'];
export const BRANCH_NAME = { care: '보살핌', wild: '장난꾸러기', rare: '희귀' };
export const PERSONALITY_NAME = { gentle: '다정한', playful: '개구쟁이' };

export function speciesId(theme, stage, branch) {
  if (stage === 'adult') return `${theme}_adult_${branch}`;
  return `${theme}_${stage}`;
}

/** 판정에 쓰는 기간 기록 (어린이가 될 때 비운다) */
export function emptyPeriod() {
  return { mistakes: 0, meals: 0, snacks: 0, plays: 0, kinds: {} };
}

function snackRatio(p) {
  return p.meals + p.snacks === 0 ? 0 : p.snacks / (p.meals + p.snacks);
}

/** 성격: 어린이 기간을 잘 돌봤으면 다정한, 아니면 개구쟁이 */
export function pickPersonality(state) {
  const p = state.period || emptyPeriod();
  return p.mistakes <= difficultyOf(state).gentleMax && snackRatio(p) <= CONFIG.GENTLE_MAX_SNACK_RATIO ? 'gentle' : 'playful';
}

/** 성체 갈래. 케어 품질이 좋을수록 rare > care > wild 순 */
export function pickAdultBranch(state) {
  const p = state.period || emptyPeriod();
  const kinds = Object.keys(p.kinds || {}).length;
  const dif = difficultyOf(state);
  if (
    p.mistakes <= dif.rareMax &&
    p.plays >= CONFIG.RARE_MIN_PLAYS &&
    kinds >= CONFIG.RARE_MIN_KINDS &&
    bondLevel(state) >= dif.rareBond
  ) {
    return 'rare';
  }
  if (p.mistakes <= dif.careMax && snackRatio(p) <= CONFIG.CARE_MAX_SNACK_RATIO) return 'care';
  return 'wild';
}

/** 지금 단계에 머문 시간(분)과 다음 단계까지 남은 시간(분, 성체는 엔딩까지) */
export function stageProgress(state, nowMs) {
  const age = (nowMs - state.stageEnteredAt) / 60000;
  const need = CONFIG.STAGE_MIN[state.stage];
  return { age, need, left: Math.max(0, need - age) };
}

/** 성체로 지낸 기간이 다 찼는지 (엔딩은 그다음 기상 때) */
export function adultComplete(state, nowMs) {
  return state.stage === 'adult' && (nowMs - state.stageEnteredAt) / 60000 >= CONFIG.STAGE_MIN.adult;
}

/**
 * 진화 조건을 평가한다. 조건을 만족하면 state 를 제자리 수정하고 이벤트를 반환한다.
 * @returns {null | {type: 'hatched' | 'evolved', from, to, speciesId}}
 */
export function applyEvolution(state, nowMs) {
  const next = NEXT_STAGE[state.stage];
  if (!next) return null;
  const ageMin = (nowMs - state.stageEnteredAt) / 60000;
  if (ageMin < CONFIG.STAGE_MIN[state.stage]) return null;
  const from = state.stage;
  if (next === 'teen') state.personality = pickPersonality(state);
  enterStage(state, next, next === 'adult' ? pickAdultBranch(state) : null, nowMs);
  return { type: from === 'egg' ? 'hatched' : 'evolved', from, to: next, speciesId: state.speciesId };
}

export function enterStage(state, stage, branch, nowMs) {
  state.stage = stage;
  state.branch = branch;
  state.speciesId = speciesId(state.theme, stage, branch);
  state.stageEnteredAt = nowMs;
  if (stage === 'child') state.period = emptyPeriod();
  discover(state, state.speciesId);
  if (!state.album) state.album = [];
  if (!state.album.some((a) => a.stage === stage)) state.album.push({ stage, speciesId: state.speciesId, at: nowMs });
}

export function discover(state, id) {
  if (!state.discoveredIds.includes(id)) state.discoveredIds.push(id);
}
