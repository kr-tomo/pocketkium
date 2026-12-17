// 게임 밸런스 상수. 모든 비율은 "실제 1분당" 값이다.
export const CONFIG = {
  // 경과 시간 시뮬레이션
  MAX_OFFLINE_MIN: 7 * 24 * 60, // 7일 이상 방치분은 잘라낸다
  TICK_MIN: 1,

  // 스탯 감소/회복 (분당)
  HUNGER_DECAY: 0.5,
  HAPPINESS_DECAY: 0.35,
  HAPPINESS_DECAY_DIRTY: 0.3, // poop >= 3 일 때 추가
  HAPPINESS_DECAY_SICK: 0.3,
  ENERGY_DECAY_LIGHT_ON: 0.25,
  ENERGY_RECOVER_LIGHT_OFF: 1.2,
  HEALTH_DECAY_STARVING: 0.3, // hunger == 0
  HEALTH_DECAY_PER_POOP: 0.2, // poop >= 3 이면 (poop - 2) 배
  HEALTH_DECAY_SICK: 0.4,
  HEALTH_RECOVER_WELL: 0.1,

  // 배설물
  POOP_INTERVAL_MIN: 50,
  POOP_MAX: 5,

  // 질병: 조건이 연속 N분 유지되면 발병
  SICK_HEALTH_THRESHOLD: 30,
  SICK_AFTER_MIN: 20,

  // 케어 미스: 조건이 누적 N분 유지될 때마다 1회
  MISTAKE_AFTER_MIN: 30,
  LOW_STAT: 20,
  SLEEPY_ENERGY: 25, // 조명 ON 인데 energy 가 이 값 미만이면 "자고 싶은데 못 잠"

  // 성장 (단계 표는 rules/growth.js). 기간은 분. 밤이면 기상 시각까지 미룬다
  STAGE_MIN: { egg: 30, baby: 24 * 60, child: 48 * 60, teen: 48 * 60, adult: 48 * 60 },
  // 단계별로 열리는 놀이와 꾸미기 자리
  STAGE_GAMES: { egg: [], baby: ['star', 'food'], child: ['star', 'food', 'memory'], teen: ['star', 'food', 'memory', 'bounce'], adult: ['star', 'food', 'memory', 'bounce'] },
  STAGE_SLOTS: { egg: 1, baby: 1, child: 2, teen: 3, adult: 3 },
  // 성격 (어린이 → 청소년): 어린이 기간의 기록으로 정한다
  GENTLE_MAX_MISTAKES: 3,
  GENTLE_MAX_SNACK_RATIO: 0.5,
  // 성체 갈래 (청소년 → 성체): 어린이 + 청소년 기간(4일)의 기록으로 정한다
  RARE_MAX_MISTAKES: 2,
  RARE_MIN_PLAYS: 15,
  RARE_MIN_KINDS: 3, // 서로 다른 놀이를 이 수 이상
  RARE_MIN_BOND_LEVEL: 4,
  CARE_MAX_MISTAKES: 6,
  CARE_MAX_SNACK_RATIO: 0.5,

  // 친밀도 (0~100, 레벨 1~5)
  BOND_START: 10,
  BOND_PER_LEVEL: 20,
  BOND: { meal: 1, clean: 1, tuck: 3, playFirst: 2, poke: 0.2, mistake: -3, nightWake: -2 },
  BOND_POSE_LEVEL: 2, // 이 레벨부터 특별 동작이 나온다

  // 하루 과제 (rules/daily.js)
  DAILY_MISSIONS: 3,
  STAMP_SLOTS: 7,

  // 깜짝 이벤트 (rules/events.js)
  EVENTS_FIXED: 1,
  EVENTS_EXTRA_CHANCE: 0.5,
  EVENT_WAIT_MIN: 180, // 앱을 닫아 둔 사이에 생긴 이벤트는 3시간 기다린다
  EVENT_REQUEST_MIN: 120, // 놀이 조르기 유효 시간
  EVENT_REQUEST_BONUS: 0.5, // 조른 놀이 코인 +50%
  EVENT_WEATHER_MIN: 180,
  EVENT_GIFT_COINS: [10, 20],
  EVENT_VISIT_HAPPINESS: 10,
  EVENT_VISIT_BOND: 2,
  ANNIVERSARY_DAYS: [3, 5], // 세대 시작부터 3·5번째 아침
  ANNIVERSARY_COINS: 20,
  WEATHER: { sunny: { energyDecay: -0.05 }, rain: { happinessDecay: 0.05 } },

  // 엔딩과 다음 세대 (rules/legacy.js)
  FIRST_GIFT_DECOR: 'garden', // 1세대가 어린이가 되는 날 선물하는 아이템
  INHERIT: { care: { happinessDecay: -0.03 }, wild: { coinBonus: 0.05 }, rare: { bondBonus: 0.1 } },

  // 케어 액션
  MEAL_HUNGER: 25,
  MEAL_ENERGY: 5,
  SNACK_HAPPINESS: 20,
  SNACK_HUNGER: 8,
  SNACK_COST: 10,
  SNACK_OVERFEED_HEALTH: 5, // 배고픔이 90 이상인데 간식을 주면 건강 감소
  MEDICINE_COST: 20,
  MEDICINE_HEALTH: 40,
  CLEAN_HEALTH: 2,

  // 하루 일과: 기기의 로컬 시각 기준 (분 단위, 0 = 자정)
  DEFAULT_BED_MIN: 22 * 60,
  DEFAULT_WAKE_MIN: 7 * 60,
  EVENING_MIN: 60, // 취침 전 '저녁' 구간 길이
  MORNING_MIN: 60, // 기상 후 '아침' 구간 길이 (케어 미스 유예)
  SLEEP_MIN_HOURS: 6,
  SLEEP_MAX_HOURS: 10,
  SCHEDULE_STEP_MIN: 30,
  SCHEDULE_CHANGE_COOLDOWN_MIN: 24 * 60, // 일정은 하루 한 번만 바꿀 수 있다
  NIGHT_HUNGER_RATE: 0.25, // 밤에는 배고픔이 이 배율로만 준다
  EVENING_ENERGY_RATE: 1.5, // 저녁에는 불이 켜져 있으면 에너지가 이 배율로 준다
  TUCK_IN_HAPPINESS: 5, // 취침 전에 직접 재워 주면 보너스
  NIGHT_WAKE_HAPPINESS: 5, // 밤에 깨우면 감소
  NIGHT_REDOZE_MIN: 10, // 밤에 깨운 뒤 아무것도 안 하면 다시 잠드는 시간
  MORNING_HUNGER: 10, // 기상 때 배고픔 감소 (아침 배고픔)
  MORNING_POOP: 1, // 기상 때 생기는 응가

  // 코인: 놀이 코인 보상에 곱하는 배율 (시작 코인은 그대로)
  COIN_RATE: 0.75,

  // 꾸미기 아이템 (규칙은 rules/decor.js)
  DECOR_SLOTS: 3, // 테마마다 놓을 수 있는 자리 수
  DECOR_EFFECT_CAP: 0.2, // 스탯마다 효과 합계는 ±20% 까지
  DECOR_HALF_AT: 0.5, // 남은 수명이 이 비율 이하면 효과가 절반
  DECOR_HALF_FACTOR: 0.5,
  // effects: 기본 속도에 곱하는 비율의 증감. 예) happinessDecay: -0.1 → 행복이 10% 느리게 준다
  //   hungerDecay · happinessDecay · energyDecay : 감소 속도 (음수가 좋다)
  //   poopInterval · sickDelay · healthRecover   : 간격·유예·회복 (양수가 좋다)
  //   playEnergy                                 : 놀이 에너지 소모 (음수가 좋다)
  DECOR: {
    // 가격은 처음 설계의 4배 (docs/REPORT-2026-12-16-코인-경제-물가-세대상속.md)
    slide: { price: 240, lifeHours: 30, effects: { happinessDecay: -0.1, energyDecay: 0.08 } },
    garden: { price: 200, lifeHours: 36, effects: { happinessDecay: -0.06, poopInterval: -0.1 } },
    hammock: { price: 320, lifeHours: 24, effects: { energyDecay: -0.1 } },
    feeder: { price: 240, lifeHours: 30, effects: { hungerDecay: -0.08, poopInterval: -0.05 } },
    herb: { price: 280, lifeHours: 30, effects: { sickDelay: 0.2, healthRecover: 0.2, hungerDecay: 0.05 } },
    playmat: { price: 200, lifeHours: 36, effects: { playEnergy: -0.2, hungerDecay: 0.05 } },
  },

  // 미니게임 공통
  PLAY_MIN_ENERGY: 15,
  MINIGAME_REPEAT_WINDOW_MIN: 60, // 같은 게임을 이 시간 안에 다시 하면
  MINIGAME_REPEAT_FACTOR: 0.5, //   코인·행복 보상에 이 배율을 곱한다

  // 미니게임별 수치 (규칙과 보상 계산은 rules/minigames.js)
  GAMES: {
    star: { seconds: 15, energy: 5, points: { star: 3, berry: 1, poop: -2 }, happinessPerPoint: 2, happinessMax: 30 },
    food: { seconds: 20, energy: 3, points: { meal: 1, snack: 2, poop: -2 }, hungerPerMeal: 3, hungerMax: 30, happinessMax: 10, coinDivisor: 2 },
    memory: { seconds: 45, energy: 4, pairs: 6, maxMisses: 6, coinsPerPair: 3, timeBonusDivisor: 3, happiness: 10 },
    bounce: { energy: 8, happinessPerBounce: 3, happinessMax: 45, healthBonusAt: 10, healthBonus: 5 },
  },

  // 난이도 (rules/difficulty.js). 새 친구를 시작할 때 고르고 바꿀 수 없다. 다음 세대로 이어진다.
  //   decay      : 배고픔 · 행복 · 에너지 감소 속도 배율 (꾸미기 ±20% 상한과 따로 곱한다)
  //   poopMin · sickMin · mistakeMin : 응가 간격 · 병 걸리기까지 · 케어 미스 판정 (분)
  //   gentleMax · careMax · rareMax  : 성격 "다정한" · 성체 보살핌 · 성체 희귀의 케어 미스 상한
  //   rareBond   : 성체 희귀에 필요한 친밀도 레벨
  DIFFICULTY: {
    easy: { name: '쉬움', decay: 0.75, poopMin: 60, sickMin: 30, mistakeMin: 45, gentleMax: 5, careMax: 9, rareMax: 3, rareBond: 3 },
    normal: { name: '보통', decay: 1, poopMin: 50, sickMin: 20, mistakeMin: 30, gentleMax: 3, careMax: 6, rareMax: 2, rareBond: 4 },
    hard: { name: '어려움', decay: 1.25, poopMin: 40, sickMin: 15, mistakeMin: 20, gentleMax: 2, careMax: 4, rareMax: 1, rareBond: 5 },
  },
  SLOTS: 5, // 한 번에 키울 수 있는 친구 수
  NAME_MAX: 6, // 펫 이름 글자 수 (공백 포함)

  // 기본값
  DEFAULTS: { hunger: 80, happiness: 75, energy: 85, health: 90, coins: 50 },
};
