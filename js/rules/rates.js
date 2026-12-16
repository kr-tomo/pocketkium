// 스탯 변화 속도에 곱하는 효과를 한곳에서 합친다: 꾸미기 아이템 + 날씨 이벤트 + 부모에게 물려받은 성향.
// 스탯마다 합계는 ±DECOR_EFFECT_CAP 으로 자른다.
import { CONFIG } from './config.js';
import { decorModifiers } from './decor.js';
import { eventModifiers } from './events.js';

export function rateModifiers(state) {
  const sum = { ...decorModifiers(state) };
  const add = (mods) => {
    for (const [k, v] of Object.entries(mods || {})) if (typeof v === 'number') sum[k] = (sum[k] || 0) + v;
  };
  add(eventModifiers(state));
  if (state.inherit && state.inherit.happinessDecay) add({ happinessDecay: state.inherit.happinessDecay });
  const cap = CONFIG.DECOR_EFFECT_CAP;
  for (const k of Object.keys(sum)) sum[k] = Math.max(-cap, Math.min(cap, Math.round(sum[k] * 1e6) / 1e6));
  return sum;
}
