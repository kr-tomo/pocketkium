import { CONFIG } from './config.js';

export const STAGES = ['egg', 'baby', 'adult'];
export const ADULT_BRANCHES = ['care', 'wild', 'rare'];

export function speciesId(theme, stage, branch) {
  if (stage === 'adult') return `${theme}_adult_${branch}`;
  return `${theme}_${stage}`;
}

/** 성체 분기 판정. 케어 품질이 좋을수록 rare > care > wild 순. */
export function pickAdultBranch(state) {
  const meals = state.stats.meals || 0;
  const snacks = state.stats.snacks || 0;
  const snackRatio = meals + snacks === 0 ? 0 : snacks / (meals + snacks);
  if (state.careMistakes <= CONFIG.RARE_MAX_MISTAKES && (state.stats.minigamePlays || 0) >= CONFIG.RARE_MIN_PLAYS) {
    return 'rare';
  }
  if (state.careMistakes <= CONFIG.CARE_MAX_MISTAKES && snackRatio <= CONFIG.CARE_MAX_SNACK_RATIO) {
    return 'care';
  }
  return 'wild';
}

/**
 * 진화 조건을 평가한다. 조건을 만족하면 state 를 제자리 수정하고 이벤트를 반환한다.
 * @returns {null | {type: 'hatched' | 'evolved', speciesId: string}}
 */
export function applyEvolution(state, nowMs) {
  const ageMin = (nowMs - state.stageEnteredAt) / 60000;
  if (state.stage === 'egg' && ageMin >= CONFIG.EGG_HATCH_MIN) {
    enterStage(state, 'baby', null, nowMs);
    return { type: 'hatched', speciesId: state.speciesId };
  }
  if (state.stage === 'baby' && ageMin >= CONFIG.BABY_TO_ADULT_MIN) {
    enterStage(state, 'adult', pickAdultBranch(state), nowMs);
    return { type: 'evolved', speciesId: state.speciesId };
  }
  return null;
}

export function enterStage(state, stage, branch, nowMs) {
  state.stage = stage;
  state.branch = branch;
  state.speciesId = speciesId(state.theme, stage, branch);
  state.stageEnteredAt = nowMs;
  discover(state, state.speciesId);
}

export function discover(state, id) {
  if (!state.discoveredIds.includes(id)) state.discoveredIds.push(id);
}
