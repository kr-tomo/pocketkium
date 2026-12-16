// 논리 해상도 (세로). 모든 씬 좌표는 이 기준이다.
export const W = 390;
export const H = 844;
// 배경 장면 영역 높이 (배경 이미지 3:4 를 폭 390 에 맞춘 값)
export const SCENE_H = 522;
// 기기 픽셀 비율
export const DPR = Math.min(Math.max(1, globalThis.devicePixelRatio || 1), 3);

/**
 * 논리 1px 이 캔버스 몇 px 인지. 화면 맞춤 배율(fit) x DPR.
 * 캔버스를 실제 표시 크기와 같은 해상도로 만들어서, 브라우저가 캔버스를 다시 늘리거나 줄이지 않게 한다.
 * ES 모듈의 live binding 이라 다른 모듈에서 읽으면 항상 현재 값이다.
 */
export let ZOOM = DPR;
export let FIT = 1;

/** 부모 요소 크기(CSS px)로 FIT/ZOOM 을 다시 계산한다. 캔버스 크기(px)를 돌려준다. */
export function computeZoom(parentW, parentH) {
  FIT = Math.max(0.2, Math.min(parentW / W, parentH / H));
  ZOOM = FIT * DPR;
  return { width: Math.round(W * ZOOM), height: Math.round(H * ZOOM) };
}

/** 에셋 해상도 세트. ZOOM 이상인 가장 작은 세트를 쓴다 (tools/build_assets.py 의 SETS 와 같아야 한다). */
export const ASSET_SETS = [
  { name: 's1', scale: 1 },
  { name: 's15', scale: 1.5 },
  { name: 's2', scale: 2 },
  { name: 's3', scale: 3 },
];
export function assetSet(zoom = ZOOM) {
  return (ASSET_SETS.find((s) => s.scale >= zoom * 0.95) || ASSET_SETS[ASSET_SETS.length - 1]).name;
}
