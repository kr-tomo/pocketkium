// 펫 이름: 새 친구를 맞이하거나 다음 세대를 맞이할 때 한 번 정하고, 바꿀 수 없다.
// 한글 · 영문 · 숫자 · 띄어쓰기, 공백 포함 CONFIG.NAME_MAX 글자까지.
import { CONFIG } from './config.js';
import { seededRandom } from './random.js';

const ALLOWED = /^[가-힣A-Za-z0-9 ]*$/;
const JAMO = /[ㄱ-ㅎㅏ-ㅣ]/;

export const NAME_POOL = ['콩떡', '보리', '말랑', '별이', '두부', '구름이', '몽실이', '단추', '호두', '모찌', '쿠키', '다솜', '라온', '봄이', '솜솜', '꼬미', '방울', '누리'];

/** 글자 수 (조합형 한글도 한 글자) */
export function nameLength(name) {
  return [...(name || '')].length;
}

/** 앞뒤 공백을 지우고 가운데 공백은 하나로 */
export function normalizeName(raw) {
  return String(raw || '').replace(/\s+/g, ' ').trim();
}

/** 쓸 수 없는 이름이면 이유를, 괜찮으면 null */
export function nameProblem(raw) {
  const name = normalizeName(raw);
  if (!name) return '이름을 지어 주세요';
  if (JAMO.test(name)) return '글자를 끝까지 써 주세요';
  if (!ALLOWED.test(name)) return '한글 · 영문 · 숫자만 쓸 수 있어요';
  if (nameLength(name) > CONFIG.NAME_MAX) return `${CONFIG.NAME_MAX}글자까지 쓸 수 있어요`;
  return null;
}

/** 입력 중인 글자를 최대 길이로 자른다 (조합 중인 글자는 그대로 둔다) */
export function clampName(raw) {
  return [...String(raw || '')].slice(0, CONFIG.NAME_MAX).join('');
}

/** 부모 이름에서 이어지는 이름: "몽실이" → "몽실이 2세", "몽실이 2세" → "몽실이 3세" */
export function heirName(parentName, generation) {
  const base = normalizeName(parentName).replace(/\s*\d+세$/, '');
  if (!base) return null;
  const name = `${base} ${generation}세`;
  return nameLength(name) <= CONFIG.NAME_MAX ? name : null;
}

/**
 * 추천 이름 count 개. seed 로 정해져 같은 화면에서는 늘 같다.
 * parent: { name, generation } 이면 이어지는 이름을 먼저 넣는다.
 */
export function suggestNames(seed, count = 4, parent = null) {
  const out = [];
  if (parent && parent.name) {
    const heir = heirName(parent.name, (parent.generation || 1) + 1);
    if (heir) out.push(heir);
    const small = `작은 ${normalizeName(parent.name).replace(/\s*\d+세$/, '')}`;
    if (nameLength(small) <= CONFIG.NAME_MAX && !out.includes(small)) out.push(small);
  }
  const rng = seededRandom(`name|${seed}`);
  const pool = NAME_POOL.filter((n) => !out.includes(n) && (!parent || n !== parent.name));
  while (out.length < count && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}
