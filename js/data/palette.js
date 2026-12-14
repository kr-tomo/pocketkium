// 기획서 3.2 공식 컬러 팔레트
export const PALETTE = {
  plum: 0x3a2e3f, // 외곽선 / 본문
  cream: 0xfdf6e9, // 룸 벽지, 밝은 UI 카드
  peach: 0xf3d5b5, // 바닥 / UI 베이스
  coral: 0xff9aa2, // 메인 포인트
  mint: 0xb5ead7, // 보조 1
  lemon: 0xfff3b0, // 보조 2
  indigo: 0x222842, // 야간 오버레이
  // 파생 색
  peachDark: 0xe2b98f,
  creamDark: 0xf1e3cc,
  coralDark: 0xe0717c,
  sky: 0xbfe3f7,
  white: 0xffffff,
};

export const CSS = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, '#' + v.toString(16).padStart(6, '0')]));

export const FONT = "'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif";
