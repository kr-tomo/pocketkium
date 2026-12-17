// 우리 집 카드의 간단한 상태 힌트: 숫자 대신 색(3단계)과 가장 급한 것 하나.
import { CONFIG } from './config.js';

export const HINT_STATS = ['hunger', 'happiness', 'energy', 'health'];

/** 스탯 단계: good 60 이상 · mid 30~59 · low 30 미만 */
export function statLevel(v) {
  return v >= 60 ? 'good' : v >= 30 ? 'mid' : 'low';
}

/**
 * 가장 급한 것 하나 (없으면 null). 순서: 엔딩 > 아파요 > 배고파요 > 치워 주세요 > 놀고 싶어요 > 졸려요 > 쿨쿨
 */
export function urgentNeed(s) {
  if (s.ending && !s.ending.seen && !s.endingDone) return '엔딩!';
  if (s.stage === 'egg') return null;
  if (s.isSick) return '아파요';
  if (s.hunger < CONFIG.LOW_STAT) return '배고파요';
  if (s.poopCount >= 3) return '치워 주세요';
  if (s.happiness < CONFIG.LOW_STAT) return '놀고 싶어요';
  if (s.isLightOn && s.energy < CONFIG.SLEEPY_ENERGY) return '졸려요';
  if (!s.isLightOn && s.phase === 'night') return '쿨쿨';
  return null;
}
