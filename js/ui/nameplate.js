// 이름 팻말: 테마별 빈 팻말(nameplate 아틀라스) 위에 펫 이름을 쓴다.
// 팻말 그림과 이름 영역은 tools/nameplates.py, 글자색은 THEMES[*].plate.
import { THEMES } from '../data/species.js';
import { text } from './widgets.js';

/**
 * (x, y) 를 왼쪽 위로, 폭 width 인 팻말. 반환한 컨테이너의 setLabel(name) 으로 이름을 바꾼다.
 * container.plateHeight: 그려진 높이 (논리 px)
 */
export function nameplate(scene, x, y, width, themeId, name = '') {
  const theme = THEMES[themeId];
  const spec = theme.plate;
  const c = scene.add.container(x, y);
  const img = scene.add.image(0, 0, 'nameplate', themeId).setOrigin(0);
  const k = width / img.width;
  img.setScale(k);
  const [bx0, by0, bx1, by1] = spec.box;
  const bw = (bx1 - bx0) * img.width * k;
  const bh = (by1 - by0) * img.height * k;
  const cx = ((bx0 + bx1) / 2) * img.width * k;
  const cy = ((by0 + by1) / 2) * img.height * k;
  const size = Math.max(8, Math.round(bh * 0.72));
  const label = text(scene, cx, cy + 1, '', size, spec.color, {
    fontStyle: 'bold',
    ...(spec.stroke ? { stroke: spec.stroke, strokeThickness: Math.max(2, Math.round(size * 0.16)) } : {}),
  });
  if (spec.glow) label.setShadow(0, 0, spec.glow, Math.round(size * 0.5), true, true);
  c.add([img, label]);
  c.plateHeight = img.height * k;
  c.plateWidth = width;
  c.setLabel = (s) => {
    label.setText(s || '');
    label.setScale(1);
    if (label.width > bw * 0.92) label.setScale((bw * 0.92) / label.width);
    return c;
  };
  c.setLabel(name);
  return c;
}
