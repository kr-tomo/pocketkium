// 난이도: 가문마다 하나. 새 친구를 시작할 때 고르고, 세대를 이어 가도 그대로다.
// "보통" 은 v2 까지의 기본 수치와 같다 (CONFIG 의 POOP_INTERVAL_MIN 등).
import { CONFIG } from './config.js';

export const DIFFICULTY_IDS = ['easy', 'normal', 'hard'];
export const DIFFICULTY_COLOR = { easy: 'mint', normal: 'lemon', hard: 'coral' };

/** 상태의 난이도 수치 (없거나 모르는 값이면 보통) */
export function difficultyOf(state) {
  const id = state && CONFIG.DIFFICULTY[state.difficulty] ? state.difficulty : 'normal';
  return { id, ...CONFIG.DIFFICULTY[id] };
}

export function difficultyName(id) {
  return (CONFIG.DIFFICULTY[id] || CONFIG.DIFFICULTY.normal).name;
}

/** 난이도 고르기 화면에 쓰는 설명 */
export function difficultyLines(id) {
  const d = CONFIG.DIFFICULTY[id];
  const n = CONFIG.DIFFICULTY.normal;
  const speed = d.decay === 1 ? '스탯이 지금 속도로 줄어요' : `스탯이 ${d.decay < 1 ? '천천히' : '빨리'} 줄어요 (×${d.decay})`;
  const judge = d.mistakeMin === n.mistakeMin ? `케어 미스는 ${d.mistakeMin}분` : `케어 미스는 ${d.mistakeMin}분 (보통 ${n.mistakeMin}분)`;
  const extra = id === 'hard' ? '엔딩 칭호와 가족 앨범에 별이 붙어요' : id === 'easy' ? '희귀 성체가 조금 쉬워요' : '처음이라면 보통을 권해요';
  return [speed, `${judge} · 응가 ${d.poopMin}분 · 병 ${d.sickMin}분`, extra];
}
