// 미니게임 표. 이름·난이도·열림 조건·보상 계산을 한곳에 모은다.
// 수치는 CONFIG.GAMES 에 있고, 도움말 사전과 놀이 선택 화면이 이 표를 그대로 읽는다.
import { CONFIG } from './config.js';
import { decorModifiers, withDecor } from './decor.js';
import { josa } from './josa.js';

const G = CONFIG.GAMES;

/**
 * result 는 씬이 넘겨주는 결과:
 *   star   { score }
 *   food   { score, meals }        meals = 받은 주먹밥 수
 *   memory { score, pairs, timeLeft }
 *   bounce { score }               score = 튕긴 횟수
 * reward(result) 는 반복 감소 전 보상 { coins, happiness, hunger, health } 를 돌려준다.
 */
export const MINIGAMES = [
  {
    id: 'star',
    scene: 'MG_star',
    name: '별 따기',
    icon: { atlas: 'star', frame: null },
    difficulty: 2,
    focus: '코인 · 행복',
    rule: '떨어지는 별과 열매를 톡! 응가는 피해요',
    seconds: G.star.seconds,
    energy: G.star.energy,
    unlock: null,
    reward: (r) => ({ coins: r.score, happiness: Math.min(G.star.happinessMax, r.score * G.star.happinessPerPoint) }),
  },
  {
    id: 'food',
    scene: 'MG_food',
    name: '냠냠 받아먹기',
    icon: { atlas: 'items_ui', frame: 'icon_0' },
    difficulty: 1,
    focus: '배고픔',
    rule: '친구를 좌우로 끌어 떨어지는 음식을 받아먹어요',
    seconds: G.food.seconds,
    energy: G.food.energy,
    unlock: null,
    reward: (r) => ({
      hunger: Math.min(G.food.hungerMax, (r.meals || 0) * G.food.hungerPerMeal),
      happiness: Math.min(G.food.happinessMax, r.score),
      coins: Math.floor(r.score / G.food.coinDivisor),
    }),
  },
  {
    id: 'memory',
    scene: 'MG_memory',
    name: '짝꿍 카드',
    icon: { atlas: 'items_ui', frame: 'icon_6' },
    difficulty: 2,
    focus: '코인',
    rule: `카드 ${G.memory.pairs}쌍의 짝을 맞춰요. ${G.memory.maxMisses}번 틀리면 끝`,
    seconds: G.memory.seconds,
    energy: G.memory.energy,
    unlock: true,
    reward: (r) => ({
      coins: (r.pairs || 0) * G.memory.coinsPerPair + Math.floor((r.timeLeft || 0) / G.memory.timeBonusDivisor),
      happiness: (r.pairs || 0) > 0 ? G.memory.happiness : 0,
    }),
  },
  {
    id: 'bounce',
    scene: 'MG_bounce',
    name: '공 튕기기',
    icon: { atlas: 'items_ui', frame: 'icon_2' },
    difficulty: 3,
    focus: '행복 · 건강',
    rule: '떨어지는 공을 바닥에 닿기 전에 톡! 갈수록 빨라져요',
    seconds: null,
    energy: G.bounce.energy,
    unlock: true,
    reward: (r) => ({
      happiness: Math.min(G.bounce.happinessMax, r.score * G.bounce.happinessPerBounce),
      coins: r.score,
      health: r.score >= G.bounce.healthBonusAt ? G.bounce.healthBonus : 0,
    }),
  },
];

export const GAME_BY_ID = Object.fromEntries(MINIGAMES.map((g) => [g.id, g]));

const STAGE_ORDER = ['egg', 'baby', 'child', 'teen', 'adult'];
const STAGE_LABEL = { baby: '아기', child: '어린이', teen: '청소년', adult: '성체' };

/** 그 놀이가 처음 열리는 단계 */
export function unlockStage(gameId) {
  return STAGE_ORDER.find((st) => (CONFIG.STAGE_GAMES[st] || []).includes(gameId)) || 'adult';
}

/** 열림 조건 설명 (아기 때부터 열려 있으면 null) */
export function unlockText(game) {
  const st = unlockStage(game.id);
  return st === 'baby' ? null : `${josa(STAGE_LABEL[st], '이', '가')} 되면`;
}

export function isUnlocked(state, game) {
  return (CONFIG.STAGE_GAMES[state.stage] || []).includes(game.id);
}

/** 같은 게임을 최근에 했으면 반복 감소 배율 */
export function repeatFactor(state, gameId, nowMs) {
  const rec = state.stats.minigames && state.stats.minigames[gameId];
  if (!rec || rec.lastPlayedAt == null) return 1;
  return nowMs - rec.lastPlayedAt < CONFIG.MINIGAME_REPEAT_WINDOW_MIN * 60000 ? CONFIG.MINIGAME_REPEAT_FACTOR : 1;
}

/** 꾸미기 아이템(놀이 매트)을 반영한 실제 에너지 소모. 최소 1 */
export function energyCost(state, gameId) {
  const game = GAME_BY_ID[gameId];
  return Math.max(1, Math.round(withDecor(decorModifiers(state), 'playEnergy', game.energy)));
}

/**
 * 실제로 받을 보상. 코인은 COIN_RATE 를 곱하고,
 * 같은 놀이를 최근에 했으면 코인·행복에 반복 감소를 곱한다.
 */
export function finalReward(state, gameId, result, nowMs) {
  const game = GAME_BY_ID[gameId];
  const base = { coins: 0, happiness: 0, hunger: 0, health: 0, ...game.reward(result) };
  const f = repeatFactor(state, gameId, nowMs);
  const inheritBonus = (state.inherit && state.inherit.coinBonus) || 0; // 부모가 장난꾸러기였으면
  return {
    coins: Math.max(0, Math.floor(base.coins * CONFIG.COIN_RATE * (1 + inheritBonus) * f)),
    happiness: Math.max(0, Math.floor(base.happiness * f)),
    hunger: base.hunger,
    health: base.health,
    energy: energyCost(state, gameId),
    repeated: f < 1,
  };
}

/** 보상을 사람이 읽는 글로 */
export function rewardText(rw) {
  const parts = [];
  if (rw.coins) parts.push(`코인 +${rw.coins}`);
  if (rw.happiness) parts.push(`행복 +${rw.happiness}`);
  if (rw.hunger) parts.push(`배고픔 +${rw.hunger}`);
  if (rw.health) parts.push(`건강 +${rw.health}`);
  if (!parts.length) parts.push('보상 없음');
  return parts.join(' · ');
}
