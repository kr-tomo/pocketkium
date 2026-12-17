// 세대 흔적: 지난 세대 기록(state.legacy)을 방(들판)에 그릴 모양으로 바꾼다. 그리기는 GameScene.
//   A 키 재기 자국 · B 가족 액자(방) / 돌탑(들판) · C 밤하늘 별자리 · D 알 무늬
// 숫자로 세대를 말하지 않고, 흔적이 쌓이는 모습으로 느끼게 한다.
import { seededRandom } from './random.js';

export const MARK_LIMITS = {
  heights: 8, // 이보다 오래된 눈금은 옅어진다
  frames: 3, // 넘으면 큰 가족 사진 한 장으로 합친다
  photo: 10, // 가족 사진에 서는 실루엣 수
  stonesPerTower: 5,
  towers: 3,
  starsPerHeart: 7,
  hearts: 2,
  eggDots: 6,
  eggBands: 3,
};

/** 갈래 색 (팔레트 이름): 보살핌 민트 · 장난꾸러기 코랄 · 희귀 레몬 */
export const BRANCH_COLOR = { care: 'mint', wild: 'coral', rare: 'lemon' };

export function branchColor(branch) {
  return BRANCH_COLOR[branch] || 'peach';
}

/** 키 재기 자국: 모든 세대. 최근 8개는 진하고 그보다 오래된 것은 옅다 */
export function heightMarks(legacy = []) {
  const n = legacy.length;
  return legacy.map((r, i) => ({ speciesId: r.speciesId, color: branchColor(r.branch), faded: i < n - MARK_LIMITS.heights }));
}

/** 가족 액자: 3세대까지는 액자 하나씩, 넘으면 가족 사진 한 장 (최근 10세대 실루엣) */
export function familyFrames(legacy = []) {
  if (legacy.length <= MARK_LIMITS.frames) return { mode: 'frames', items: legacy.slice() };
  return { mode: 'photo', items: legacy.slice(-MARK_LIMITS.photo) };
}

/** 돌탑: 세대마다 돌 하나. 5개를 넘으면 옆에 새 탑 (최대 3탑) */
export function cairns(legacy = []) {
  const towers = [];
  legacy.forEach((r, i) => {
    const t = Math.floor(i / MARK_LIMITS.stonesPerTower);
    if (t >= MARK_LIMITS.towers) return;
    (towers[t] = towers[t] || []).push(branchColor(r.branch));
  });
  return towers;
}

/** 밤하늘 별자리: 하트 하나에 별 7개. 다 차면 완성되고 다음 하트를 채운다 (최대 2개) */
export function constellations(legacy = []) {
  const per = MARK_LIMITS.starsPerHeart;
  const out = [];
  for (let h = 0; h < MARK_LIMITS.hearts; h++) {
    const lit = Math.max(0, Math.min(per, legacy.length - h * per));
    out.push({ lit, complete: lit === per });
  }
  return out;
}

/** 알 무늬: 지난 세대마다 그 갈래 색 점 하나 (6개까지), 그 뒤로 금빛 띠 1~3겹 */
export function eggPattern(legacy = [], lineageId = '') {
  const rng = seededRandom(`egg|${lineageId}`);
  const spots = [];
  // 알 안쪽 좌표 (-1~1): 가문마다 같은 자리. 서로 너무 붙지 않게 몇 번 다시 뽑는다
  while (spots.length < MARK_LIMITS.eggDots) {
    let p;
    for (let k = 0; k < 8; k++) {
      p = { x: rng() * 1.2 - 0.6, y: rng() * 1.3 - 0.75 };
      if (spots.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 0.42)) break;
    }
    spots.push(p);
  }
  const dots = legacy.slice(0, MARK_LIMITS.eggDots).map((r, i) => ({ ...spots[i], color: branchColor(r.branch) }));
  const bands = Math.max(0, Math.min(MARK_LIMITS.eggBands, legacy.length - MARK_LIMITS.eggDots));
  return { dots, bands };
}
