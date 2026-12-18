// 테마별 종(species) 정의와 아틀라스 프레임 매핑.
// 프레임 이름은 build_assets 가 만든 atlas 의 키 (base_N / ext_N) 이다.

export const THEMES = {
  room: {
    id: 'room',
    plate: { box: [0.1074, 0.437, 0.87, 0.6646], color: '#5c2c40' }, // 이름 팻말: 이름 영역(비율) · 글자색 (tools/nameplates.py)
    name: '파스텔 룸',
    desc: '아늑한 방에서 말랑한 친구를',
    bg: 'room_bg',
    atlas: 'pet_room',
    petPos: { x: 226, y: 392 }, // 펫 발 위치 (논리 좌표)
    floorY: [415, 505], // 배설물이 놓이는 바닥 y 범위 (러그 아래 마루)
    floorX: [40, 350],
    // 꾸미기 아이템 자리: 아이템 바닥 중앙 좌표와 최대 크기 (펫과 가구를 피한다)
    decorSlots: [
      { x: 70, y: 517, size: 84 },
      { x: 322, y: 517, size: 84 },
      { x: 112, y: 426, size: 76 },
    ],
    visitorPos: { x: 322, y: 432 }, // 손님이 서는 자리
    giftPos: { x: 170, y: 505 }, // 선물 상자 자리
  },
  field: {
    id: 'field',
    plate: { box: [0.1637, 0.5233, 0.8448, 0.809], color: '#4a2428' }, // 이름 팻말: 이름 영역(비율) · 글자색 (tools/nameplates.py)
    name: '칸토 들판',
    desc: '초원에서 불꽃 친구를',
    bg: 'field_bg',
    atlas: 'pet_field',
    petPos: { x: 180, y: 430 },
    floorY: [372, 505],
    floorX: [40, 350],
    decorSlots: [
      { x: 68, y: 517, size: 88 },
      { x: 318, y: 517, size: 88 },
      { x: 80, y: 404, size: 76 },
    ],
    visitorPos: { x: 300, y: 424 },
    giftPos: { x: 160, y: 505 },
  },
  // 새 테마 3종 (proposal/theme345_pet_sheet.png, 배경은 tools/theme_backgrounds.py 로 바닥을 정리)
  dino: {
    id: 'dino',
    plate: { box: [0.1623, 0.3772, 0.8268, 0.5818], color: '#ffaa3c', stroke: '#3c1c18' }, // 이름 팻말: 이름 영역(비율) · 글자색 (tools/nameplates.py)
    name: '화산 정글',
    desc: '용암이 흐르는 숲에서 아기 공룡을',
    bg: 'dino_bg',
    atlas: 'pet_dino',
    petPos: { x: 195, y: 448 },
    floorY: [405, 505],
    floorX: [110, 290],
    decorSlots: [
      { x: 112, y: 517, size: 82 },
      { x: 284, y: 517, size: 82 },
      { x: 300, y: 394, size: 66 },
    ],
    visitorPos: { x: 316, y: 448 },
    giftPos: { x: 150, y: 505 },
  },
  robot: {
    id: 'robot',
    plate: { box: [0.1062, 0.5109, 0.8916, 0.8091], color: '#a6f6fa', stroke: '#1d4f6b', glow: '#78e6f5' }, // 이름 팻말: 이름 영역(비율) · 글자색 (tools/nameplates.py)
    name: '달 기지',
    desc: '고요한 달에서 꼬마 로봇을',
    bg: 'robot_bg',
    atlas: 'pet_robot',
    petPos: { x: 190, y: 445 },
    floorY: [395, 505],
    floorX: [70, 320],
    decorSlots: [
      { x: 80, y: 517, size: 84 },
      { x: 306, y: 517, size: 84 },
      { x: 98, y: 398, size: 70 },
    ],
    visitorPos: { x: 318, y: 442 },
    giftPos: { x: 160, y: 505 },
    // 밤하늘 별자리: 가운데 위에는 지구가 떠 있어 피한다
    heartAt: [{ x: 300, y: 96, s: 1 }, { x: 84, y: 160, s: 0.8 }],
  },
  bird: {
    id: 'bird',
    plate: { box: [0.1765, 0.3906, 0.8, 0.707], color: '#342c40' }, // 이름 팻말: 이름 영역(비율) · 글자색 (tools/nameplates.py)
    name: '바람 절벽',
    desc: '바람 부는 절벽 둥지에서 아기 새를',
    bg: 'bird_bg',
    atlas: 'pet_bird',
    petPos: { x: 238, y: 394 },
    floorY: [345, 400],
    floorX: [150, 320],
    decorSlots: [
      { x: 205, y: 514, size: 74 },
      { x: 302, y: 516, size: 80 },
      { x: 340, y: 338, size: 60 },
    ],
    visitorPos: { x: 118, y: 368 },
    giftPos: { x: 268, y: 462 },
  },
};

/** 테마 1 · 2 의 단계별 점프 · 먹기 · 잠 · 아픔 (tools/motion_drafts.py) */
function derived(stage) {
  const pair = (a) => [`${stage}_${a}_0`, `${stage}_${a}_1`];
  return { jump: pair('jump'), eat: pair('eat'), sleep: pair('sleep'), sick: pair('sick') };
}

/** 새 테마 3종의 단계 · 동작 프레임 (tools/theme_pets.py 이름 규칙: <단계>_<동작>[_b]) */
function sheetSpecies(theme, names) {
  const st = (stage, height, anims) => ({ name: names[stage], height, scaleRef: `${stage}_idle`, anims });
  const two = (stage, a) => [`${stage}_${a}`, `${stage}_${a}_b`];
  const adult = (b) =>
    st(b, 165, { idle: two(b, 'idle'), jump: [`${b}_jump`, `${b}_idle`], eat: [`${b}_eat`, `${b}_idle`], sleep: two(b, 'sleep'), sick: two(b, 'sick') });
  return {
    [`${theme}_egg`]: st('egg', 96, { idle: ['egg_idle'], hatch: ['egg_h0', 'egg_h1', 'egg_h2'] }),
    [`${theme}_baby`]: st('baby', 96, {
      idle: ['baby_idle', 'baby_idle_b', 'baby_idle', 'baby_idle_b', 'baby_look', 'baby_look_b'],
      jump: ['baby_jump', 'baby_idle'],
      eat: ['baby_eat', 'baby_idle'],
      sleep: two('baby', 'sleep'),
      sick: two('baby', 'sick'),
    }),
    [`${theme}_child`]: st('child', 120, {
      idle: two('child', 'idle'),
      pose: two('child', 'pose'),
      jump: ['child_jump', 'child_idle'],
      eat: ['child_eat', 'child_idle'],
      sleep: two('child', 'sleep'),
      sick: two('child', 'sick'),
    }),
    [`${theme}_teen`]: st('teen', 142, {
      idle: two('teen', 'idle'),
      pose: two('teen', 'pose'),
      jump: ['teen_jump', 'teen_idle'],
      eat: ['teen_eat', 'teen_idle'],
      sleep: two('teen', 'sleep'),
      sick: two('teen', 'sick'),
    }),
    [`${theme}_adult_care`]: adult('care'),
    [`${theme}_adult_wild`]: adult('wild'),
    [`${theme}_adult_rare`]: adult('rare'),
  };
}

// 이름표 객체의 키는 프레임 단계 이름 (care · wild · rare 는 성체 갈래)
const SHEET_NAMES = {
  dino: { egg: '용암 알', baby: '아기 공룡', child: '꼬마 공룡', teen: '돌기 공룡', care: '고사리 렉스', wild: '흑요 렉스', rare: '빙하 렉스' },
  robot: { egg: '로봇 캡슐', baby: '바퀴 봇', child: '새싹 봇', teen: '보랏빛 봇', care: '달빛 가디언', wild: '홍염 가디언', rare: '황금 가디언' },
  bird: { egg: '구름 알', baby: '솜털 아기새', child: '하얀 깃새', teen: '초록 볏새', care: '라벤더 앵무', wild: '분홍 앵무', rare: '노을 봉황' },
};

/**
 * 각 종의 애니메이션 프레임. `idle` 은 필수, 나머지는 없으면 idle 로 대체된다.
 * height 는 논리 픽셀 기준 표시 높이. scaleRef 프레임의 높이가 height 가 되도록 스케일을 맞춘다.
 */
export const SPECIES = {
  // 테마 1 · 2: 모든 단계가 대기 · 점프 · 먹기 · 잠 · 아픔을 갖는다 (v4).
  // <단계>_<동작>_<번호> 프레임은 tools/motion_drafts.py 가 그 단계 대기 그림에서 만든 초안 (먹기는 음식 없이, 잠은 감은 눈).
  // 음식은 GameScene 이 입 앞에 그리고 한 입씩 베어 문다. pose: 친밀도가 BOND_POSE_LEVEL 이상이면 가끔 보여 주는 특별 동작
  room_egg: { name: '말랑 알', height: 96, scaleRef: 'base_0', anims: { idle: ['base_0'], hatch: ['hatch_0', 'hatch_1', 'hatch_2'] } },
  room_baby: {
    name: '말랑이',
    height: 96,
    scaleRef: 'ext_3',
    // 대기: 숨쉬기 + 두리번 (look_* 은 좌우 반전 초안)
    anims: {
      idle: ['ext_3', 'ext_7', 'ext_3', 'ext_7', 'look_0', 'look_1'],
      jump: ['jump_0', 'jump_1'],
      eat: ['baby_eat_0', 'baby_eat_1'],
      sleep: ['ext_0', 'ext_4'],
      sick: ['ext_1', 'ext_5'],
    },
  },
  room_child: { name: '꼬마 말랑이', height: 116, scaleRef: 'child_0', anims: { idle: ['child_0', 'child_1'], pose: ['ext_2', 'ext_6'], ...derived('child') } }, // pose: 책 읽기
  room_teen: { name: '포근 말랑이', height: 128, scaleRef: 'ext_8', anims: { idle: ['ext_8', 'ext_12'], pose: ['ext_2', 'ext_6'], ...derived('teen') } },
  room_adult_care: { name: '왕관 보송이', height: 150, scaleRef: 'ext_10', anims: { idle: ['ext_10', 'ext_14'], ...derived('care') } },
  room_adult_wild: { name: '박쥐 장난꾸러기', height: 150, scaleRef: 'ext_9', anims: { idle: ['ext_9', 'ext_13'], ...derived('wild') } },
  room_adult_rare: { name: '여우꼬리', height: 130, scaleRef: 'ext_11', anims: { idle: ['ext_11', 'ext_15'], ...derived('rare') } },

  // 테마 2 (불꽃). 어린이는 새싹 잎사귀 초안, 희귀 성체는 색 변이 초안(B안)
  field_egg: { name: '불꽃 알', height: 96, scaleRef: 'base_0', anims: { idle: ['base_0'], hatch: ['base_1', 'base_2', 'base_3'] } },
  field_baby: {
    name: '불꽃 꼬마',
    height: 100,
    scaleRef: 'base_4',
    anims: {
      idle: ['base_4', 'base_5', 'base_6', 'base_7', 'base_4', 'ext_0'],
      jump: ['base_8', 'base_9'],
      eat: ['baby_eat_0', 'baby_eat_1'],
      sleep: ['ext_1', 'sleep_1'],
      sick: ['ext_2', 'ext_3'],
    },
  },
  field_child: { name: '새싹 불꽃이', height: 130, scaleRef: 'child_0', anims: { idle: ['child_0', 'child_1'], pose: ['base_9', 'base_8'], ...derived('child') } }, // pose: 신나는 춤
  field_teen: { name: '뿔불꽃', height: 150, scaleRef: 'ext_4', anims: { idle: ['ext_4', 'ext_5'], pose: ['pose_0', 'pose_1'], ...derived('teen') } }, // pose: 불꽃 자랑 (초안)
  field_adult_care: { name: '화염 드래곤', height: 175, scaleRef: 'ext_6', anims: { idle: ['ext_6', 'ext_7'], ...derived('care') } },
  field_adult_wild: { name: '불뿜는 용', height: 165, scaleRef: 'ext_8', anims: { idle: ['ext_8', 'wild_1'], ...derived('wild') } },
  field_adult_rare: { name: '푸른 불꽃룡', height: 175, scaleRef: 'rare_0', anims: { idle: ['rare_0', 'rare_1'], ...derived('rare') } },

  // 테마 3~5: 컨셉 시트 (어린이 · 청소년 · 성체 갈래 일부는 색 변이 초안)
  ...sheetSpecies('dino', SHEET_NAMES.dino),
  ...sheetSpecies('robot', SHEET_NAMES.robot),
  ...sheetSpecies('bird', SHEET_NAMES.bird),
};

/** 도감 순서: 테마마다 자라는 모습 4종 + 성체 3종 */
export const DEX_ORDER = {
  room: ['room_egg', 'room_baby', 'room_child', 'room_teen', 'room_adult_care', 'room_adult_wild', 'room_adult_rare'],
  field: ['field_egg', 'field_baby', 'field_child', 'field_teen', 'field_adult_care', 'field_adult_wild', 'field_adult_rare'],
  ...Object.fromEntries(['dino', 'robot', 'bird'].map((t) => [t, ['egg', 'baby', 'child', 'teen', 'adult_care', 'adult_wild', 'adult_rare'].map((s) => `${t}_${s}`)])),
};

/** 도감 전체 종 수 */
export const DEX_TOTAL = Object.values(DEX_ORDER).reduce((a, l) => a + l.length, 0);

export const BRANCH_HINT = {
  care: '어린이~청소년 동안 케어 미스 6회 이하, 간식은 적당히',
  wild: '케어 미스가 많거나 간식 편중',
  rare: '케어 미스 2회 이하 + 놀이 15회 (3종 이상) + 친밀도 Lv4',
};

export const ICONS = {
  meal: 'icon_0',
  snack: 'icon_1',
  play: 'icon_2',
  light: 'icon_3',
  clean: 'icon_4',
  medicine: 'icon_5',
  heart: 'icon_6',
  bolt: 'icon_7',
  poop: 'icon_8',
};
