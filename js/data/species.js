// 테마별 종(species) 정의와 아틀라스 프레임 매핑.
// 프레임 이름은 build_assets 가 만든 atlas 의 키 (base_N / ext_N) 이다.

export const THEMES = {
  room: {
    id: 'room',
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
  },
  field: {
    id: 'field',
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
  },
};

/**
 * 각 종의 애니메이션 프레임. `idle` 은 필수, 나머지는 없으면 idle 로 대체된다.
 * height 는 논리 픽셀 기준 표시 높이. scaleRef 프레임의 높이가 height 가 되도록 스케일을 맞춘다.
 */
export const SPECIES = {
  // 테마 1 (여우 스타일). 점프·먹기는 초안 프레임(docs/assets/growth-drafts), 없으면 GameScene 이 움직임으로 대신한다.
  // pose: 친밀도가 BOND_POSE_LEVEL 이상이면 가끔 보여 주는 특별 동작
  room_egg: { name: '말랑 알', height: 96, scaleRef: 'base_0', anims: { idle: ['base_0'] } },
  room_baby: {
    name: '말랑이',
    height: 96,
    scaleRef: 'ext_3',
    anims: { idle: ['ext_3', 'ext_7'], jump: ['jump_0', 'jump_1'], eat: ['eat_0', 'eat_1'], sleep: ['ext_0', 'ext_4'], sick: ['ext_1', 'ext_5'] },
  },
  room_child: {
    name: '꼬마 말랑이',
    height: 116,
    scaleRef: 'child_0',
    anims: {
      idle: ['child_0', 'child_1'],
      pose: ['ext_2', 'ext_6'], // 책 읽기
      jump: ['jump_0', 'jump_1'],
      eat: ['eat_0', 'eat_1'],
      sleep: ['ext_0', 'ext_4'],
      sick: ['ext_1', 'ext_5'],
    },
  },
  room_teen: {
    name: '포근 말랑이',
    height: 128,
    scaleRef: 'ext_8',
    anims: { idle: ['ext_8', 'ext_12'], pose: ['ext_2', 'ext_6'], sleep: ['ext_0', 'ext_4'], sick: ['ext_1', 'ext_5'] },
  },
  room_adult_care: { name: '왕관 보송이', height: 150, scaleRef: 'ext_10', anims: { idle: ['ext_10', 'ext_14'], sleep: ['ext_10'], sick: ['ext_14'] } },
  room_adult_wild: { name: '박쥐 장난꾸러기', height: 150, scaleRef: 'ext_9', anims: { idle: ['ext_9', 'ext_13'], sleep: ['ext_9'], sick: ['ext_13'] } },
  room_adult_rare: { name: '여우꼬리', height: 130, scaleRef: 'ext_11', anims: { idle: ['ext_11', 'ext_15'], sleep: ['ext_11'], sick: ['ext_15'] } },

  // 테마 2 (불꽃). 어린이는 새싹 잎사귀 초안, 희귀 성체는 색 변이 초안(B안)
  field_egg: { name: '불꽃 알', height: 96, scaleRef: 'base_0', anims: { idle: ['base_0'], hatch: ['base_1', 'base_2', 'base_3'] } },
  field_baby: {
    name: '불꽃 꼬마',
    height: 100,
    scaleRef: 'base_4',
    anims: {
      idle: ['base_4', 'base_5', 'base_6', 'base_7', 'base_4', 'ext_0'],
      jump: ['base_8', 'base_9'],
      eat: ['base_10', 'base_11'],
      sleep: ['ext_1'],
      sick: ['ext_2', 'ext_3'],
    },
  },
  field_child: {
    name: '새싹 불꽃이',
    height: 130,
    scaleRef: 'child_0',
    anims: {
      idle: ['child_0', 'child_1'],
      pose: ['base_9', 'base_8'], // 신나는 춤
      jump: ['base_8', 'base_9'],
      eat: ['base_10', 'base_11'],
      sleep: ['ext_1'],
      sick: ['ext_2', 'ext_3'],
    },
  },
  field_teen: { name: '뿔불꽃', height: 150, scaleRef: 'ext_4', anims: { idle: ['ext_4', 'ext_5'], sleep: ['ext_1'], sick: ['ext_2', 'ext_3'] } },
  field_adult_care: { name: '화염 드래곤', height: 175, scaleRef: 'ext_6', anims: { idle: ['ext_6', 'ext_7'], sleep: ['ext_6'], sick: ['ext_7'] } },
  field_adult_wild: { name: '불뿜는 용', height: 165, scaleRef: 'ext_8', anims: { idle: ['ext_8'], sleep: ['ext_8'], sick: ['ext_8'] } },
  field_adult_rare: { name: '푸른 불꽃룡', height: 175, scaleRef: 'rare_0', anims: { idle: ['rare_0', 'rare_1'], sleep: ['rare_0'], sick: ['rare_1'] } },
};

/** 도감 순서: 테마마다 자라는 모습 4종 + 성체 3종 */
export const DEX_ORDER = {
  room: ['room_egg', 'room_baby', 'room_child', 'room_teen', 'room_adult_care', 'room_adult_wild', 'room_adult_rare'],
  field: ['field_egg', 'field_baby', 'field_child', 'field_teen', 'field_adult_care', 'field_adult_wild', 'field_adult_rare'],
};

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
