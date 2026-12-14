// 논리 해상도 (세로). 모든 씬 좌표는 이 기준이다.
export const W = 390;
export const H = 844;
// 배경 장면 영역 높이 (배경 이미지 3:4 를 폭 390 에 맞춘 값)
export const SCENE_H = 522;
// 고해상도 화면에서 선명하게 그리기 위해 캔버스는 DPR 배로 만들고 카메라를 그만큼 확대한다.
export const DPR = Math.min(Math.max(1, globalThis.devicePixelRatio || 1), 3);
