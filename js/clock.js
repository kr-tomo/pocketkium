// 게임 시계. 평소에는 Date.now() 그대로이고, 개발용으로 `?timescale=N` 을 주면
// 실제 시간보다 N 배 빠르게 흐른다 (부화·진화 확인용). 가속분은 세션 동안 유지된다.
const KEY = 'poketkium.clock.offset';
let scale = 1;
let offset = 0;
let lastReal = Date.now();

export function initClock() {
  try {
    const q = new URLSearchParams(globalThis.location?.search || '');
    const s = parseFloat(q.get('timescale'));
    if (Number.isFinite(s) && s > 0) scale = s;
    offset = parseFloat(globalThis.sessionStorage?.getItem(KEY) || '0') || 0;
  } catch {
    /* ignore */
  }
  lastReal = Date.now();
}

export function now() {
  const real = Date.now();
  if (scale !== 1) {
    offset += (real - lastReal) * (scale - 1);
    try {
      globalThis.sessionStorage?.setItem(KEY, String(offset));
    } catch {
      /* ignore */
    }
  }
  lastReal = real;
  return real + offset;
}

export function timeScale() {
  return scale;
}
