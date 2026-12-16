import { CONFIG } from './config.js';

/**
 * 하루 일과. 기기의 로컬 시각(시간대·서머타임 포함)으로 지금이 어느 구간인지 판단한다.
 *   day     : 낮. 기본 규칙
 *   evening : 취침 전 EVENING_MIN 분. 졸려 함
 *   night   : 취침 ~ 기상. 펫이 저절로 잠들고 대부분의 감소와 판정이 멈춘다
 *   morning : 기상 후 MORNING_MIN 분. 케어 미스 판정 유예
 */
export const PHASES = ['day', 'evening', 'night', 'morning'];
export const PHASE_NAME = { day: '낮', evening: '저녁', night: '밤', morning: '아침' };

export function defaultSchedule() {
  return { bed: CONFIG.DEFAULT_BED_MIN, wake: CONFIG.DEFAULT_WAKE_MIN };
}

/** ms 시각의 로컬 "자정부터 지난 분" */
export function minuteOfDay(ms) {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
}

const DAY = 24 * 60;
const norm = (m) => ((m % DAY) + DAY) % DAY;
/** from 부터 시계 방향으로 to 까지 몇 분인지 (0..1439) */
const span = (from, to) => norm(to - from);
/** m 이 [start, start+len) 안에 있는지 (자정을 넘어가도 된다) */
const within = (m, start, len) => span(start, m) < len;

export function sleepMinutes(schedule) {
  return span(schedule.bed, schedule.wake);
}

export function phaseAt(ms, schedule = defaultSchedule()) {
  const m = minuteOfDay(ms);
  const sleep = sleepMinutes(schedule);
  if (within(m, schedule.bed, sleep)) return 'night';
  if (within(m, schedule.wake, CONFIG.MORNING_MIN)) return 'morning';
  if (within(m, norm(schedule.bed - CONFIG.EVENING_MIN), CONFIG.EVENING_MIN)) return 'evening';
  return 'day';
}

/** 'HH:MM' */
export function formatMinute(m) {
  m = norm(m);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** 일정이 규칙에 맞는지. 맞으면 null, 아니면 이유 */
export function scheduleProblem(schedule) {
  const step = CONFIG.SCHEDULE_STEP_MIN;
  if (schedule.bed % step || schedule.wake % step) return `${step}분 단위로 정해 주세요`;
  const hours = sleepMinutes(schedule) / 60;
  if (hours < CONFIG.SLEEP_MIN_HOURS) return `잠은 ${CONFIG.SLEEP_MIN_HOURS}시간 이상 자야 해요`;
  if (hours > CONFIG.SLEEP_MAX_HOURS) return `잠은 ${CONFIG.SLEEP_MAX_HOURS}시간까지만 잘 수 있어요`;
  return null;
}

/** 기기의 시간대 이름 (예: Asia/Seoul). 알 수 없으면 null */
export function currentTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}
