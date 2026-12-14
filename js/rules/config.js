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

  // 성장
  EGG_HATCH_MIN: 5,
  BABY_TO_ADULT_MIN: 24 * 60,
  RARE_MAX_MISTAKES: 1,
  RARE_MIN_PLAYS: 5,
  CARE_MAX_MISTAKES: 3,
  CARE_MAX_SNACK_RATIO: 0.5,

  // 케어 액션
  MEAL_HUNGER: 25,
  MEAL_ENERGY: 5,
  SNACK_HAPPINESS: 20,
  SNACK_HUNGER: 8,
  SNACK_COST: 5,
  SNACK_OVERFEED_HEALTH: 5, // 배고픔이 90 이상인데 간식을 주면 건강 감소
  MEDICINE_COST: 10,
  MEDICINE_HEALTH: 40,
  CLEAN_HEALTH: 2,

  // 미니게임
  MINIGAME_SECONDS: 15,
  MINIGAME_HAPPINESS_PER_POINT: 2,
  MINIGAME_HAPPINESS_MAX: 30,
  MINIGAME_ENERGY_COST: 5,
  MINIGAME_POINTS: { star: 3, berry: 1, poop: -2 },
  PLAY_MIN_ENERGY: 15,

  // 기본값
  DEFAULTS: { hunger: 80, happiness: 75, energy: 85, health: 90, coins: 50 },
};
