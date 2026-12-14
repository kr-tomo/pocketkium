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
  },
  field: {
    id: 'field',
    name: '칸토 들판',
    desc: '초원에서 불꽃 친구를',
    bg: 'field_bg',
    atlas: 'pet_field',
    petPos: { x: 180, y: 430 },
    floorY: [330, 500],
    floorX: [40, 350],
  },
};

/**
 * 각 종의 애니메이션 프레임. `idle` 은 필수, 나머지는 없으면 idle 로 대체된다.
 * height 는 논리 픽셀 기준 표시 높이. scaleRef 프레임의 높이가 height 가 되도록 스케일을 맞춘다.
 */
export const SPECIES = {
  room_egg: { name: '말랑 알', height: 96, scaleRef: 'base_0', anims: { idle: ['base_0'], hatch: ['base_1', 'base_2', 'base_3'] } },
  room_baby: {
    name: '말랑이',
    height: 130,
    scaleRef: 'base_4',
    anims: {
      idle: ['base_4', 'base_5', 'base_6', 'base_7', 'base_4', 'ext_3', 'ext_7', 'ext_2', 'ext_6'],
      jump: ['base_8', 'base_9'],
      eat: ['base_10', 'base_11'],
      sleep: ['ext_0', 'ext_4'],
      sick: ['ext_1', 'ext_5'],
    },
  },
  room_adult_care: { name: '왕관 보송이', height: 150, scaleRef: 'ext_10', anims: { idle: ['ext_10', 'ext_14'], sleep: ['ext_10'], sick: ['ext_14'] } },
  room_adult_wild: { name: '박쥐 장난꾸러기', height: 150, scaleRef: 'ext_9', anims: { idle: ['ext_9', 'ext_13'], sleep: ['ext_9'], sick: ['ext_13'] } },
  room_adult_rare: { name: '여우꼬리', height: 140, scaleRef: 'ext_11', anims: { idle: ['ext_11', 'ext_15'], sleep: ['ext_11'], sick: ['ext_15'] } },

  field_egg: { name: '불꽃 알', height: 96, scaleRef: 'base_0', anims: { idle: ['base_0'], hatch: ['base_1', 'base_2', 'base_3'] } },
  field_baby: {
    name: '불꽃 꼬마',
    height: 130,
    scaleRef: 'base_4',
    anims: {
      idle: ['base_4', 'base_5', 'base_6', 'base_7', 'base_4', 'ext_0'],
      jump: ['base_8', 'base_9'],
      eat: ['base_10', 'base_11'],
      sleep: ['ext_1'],
      sick: ['ext_2', 'ext_3'],
    },
  },
  field_adult_care: { name: '뿔불꽃', height: 155, scaleRef: 'ext_4', anims: { idle: ['ext_4', 'ext_5'], sleep: ['ext_4'], sick: ['ext_5'] } },
  field_adult_wild: { name: '화염 드래곤', height: 175, scaleRef: 'ext_6', anims: { idle: ['ext_6', 'ext_7'], sleep: ['ext_6'], sick: ['ext_7'] } },
  field_adult_rare: { name: '불뿜는 용', height: 165, scaleRef: 'ext_8', anims: { idle: ['ext_8'], sleep: ['ext_8'], sick: ['ext_8'] } },
};

/** 도감 슬롯 순서 (테마별 5종 + 현재 상태 슬롯) */
export const DEX_ORDER = {
  room: ['room_egg', 'room_baby', 'room_adult_care', 'room_adult_wild', 'room_adult_rare'],
  field: ['field_egg', 'field_baby', 'field_adult_care', 'field_adult_wild', 'field_adult_rare'],
};

export const BRANCH_HINT = {
  care: '케어 미스 3회 이하, 간식은 적당히',
  wild: '케어 미스가 많거나 간식 편중',
  rare: '케어 미스 1회 이하 + 미니게임 5회 이상',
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
