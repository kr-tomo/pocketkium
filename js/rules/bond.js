// 친밀도: 0~100 점, 레벨 1~5. 돌봄으로 오르고 케어 미스·밤에 깨우기로 내린다.
import { CONFIG } from './config.js';

export function bondLevel(state) {
  return Math.max(1, Math.min(5, 1 + Math.floor((state.bond || 0) / CONFIG.BOND_PER_LEVEL)));
}

/** 친밀도를 더한다. 부모가 희귀였으면 오르는 양이 조금 늘어난다. 레벨이 바뀌면 이벤트 */
export function addBond(state, delta, events) {
  if (state.stage === 'egg') return;
  if (delta > 0 && state.inherit && state.inherit.bondBonus) delta *= 1 + state.inherit.bondBonus;
  const before = bondLevel(state);
  state.bond = Math.max(0, Math.min(100, (state.bond || 0) + delta));
  const after = bondLevel(state);
  if (after > before && events) events.push({ type: 'bondUp', level: after });
}
