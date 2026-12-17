// 세대 흔적 그리기 (규칙은 rules/marks.js). 육성 화면과 "우리 집" 카드가 함께 쓴다.
import { PALETTE } from '../data/palette.js';

/** 팔레트 이름 → 색. 흔적은 파스텔 위에 놓이므로 조금 진한 색을 쓴다 */
export const MARK_COLOR = { mint: 0x7fcfb2, coral: 0xff8a94, lemon: 0xf2cf5b, peach: 0xe2b98f };
export const GOLD = 0xf2c14e;

/**
 * 알 무늬. g 는 알의 발(아래 가운데)에 놓인 Graphics, w·h 는 알의 표시 크기.
 * 점 위치는 알 안쪽 -1~1 좌표 (rules/marks.js eggPattern)
 */
export function drawEggPattern(g, pattern, w, h) {
  g.clear();
  if (!pattern) return;
  const cy = -h * 0.5;
  // 금빛 띠: 아래쪽부터 1 · 2 · 3겹
  const bandYs = [0.3, 0.55, 0.78];
  for (let i = 0; i < pattern.bands; i++) {
    const t = bandYs[i]; // 발에서부터의 높이 비율
    const half = (w / 2) * Math.sqrt(Math.max(0, 1 - ((t - 0.45) / 0.55) ** 2)) * 0.82;
    const y = -h * t;
    g.fillStyle(PALETTE.plum, 1).fillRoundedRect(-half - 1, y - 3.5, half * 2 + 2, 7, 3);
    g.fillStyle(GOLD, 1).fillRoundedRect(-half, y - 2.5, half * 2, 5, 2);
  }
  const r = Math.max(3, w * 0.07);
  for (const d of pattern.dots) {
    const x = d.x * w * 0.36;
    const y = cy + d.y * h * 0.34;
    g.fillStyle(PALETTE.plum, 1).fillCircle(x, y, r + 1.4);
    g.fillStyle(MARK_COLOR[d.color] || MARK_COLOR.peach, 1).fillCircle(x, y, r);
  }
}
