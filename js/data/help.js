// 도움말 사전 내용. 수치는 모두 CONFIG 에서 읽어 와서, 밸런스를 바꿔도 설명이 어긋나지 않는다.
// Phaser 에 의존하지 않으므로 node 테스트에서도 불러올 수 있다.
import { CONFIG as C } from '../rules/config.js';
import { SPECIES, THEMES, DEX_ORDER, ICONS, BRANCH_HINT } from './species.js';
import { MINIGAMES, unlockText } from '../rules/minigames.js';
import { DECOR_ITEMS, effectLines } from '../rules/decor.js';
import { defaultSchedule, formatMinute, PHASE_NAME } from '../rules/daycycle.js';
import { STAGES, STAGE_NAME, PERSONALITY_NAME, BRANCH_NAME } from '../rules/evolution.js';
import { MISSIONS } from '../rules/daily.js';
import { GRADES, wealthTiers } from '../rules/legacy.js';
import { WEATHER_NAME } from '../rules/events.js';
import { josa } from '../rules/josa.js';
import { DIFFICULTY_IDS } from '../rules/difficulty.js';

/** 분당 변화량 → 시간당 정수 */
const perHour = (v) => Math.round(v * 60 * 10) / 10;
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
const icon = (frame) => ({ atlas: 'items_ui', frame });
const sprite = (theme, frame) => ({ atlas: THEMES[theme].atlas, frame });
const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const DIFFICULTY = { 1: '쉬움', 2: '보통', 3: '어려움' };
const minutes = (m) => (m >= 60 && m % 60 === 0 ? `${m / 60}시간` : m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`);

const GM = C.GAMES;
const COIN_PCT = Math.round(C.COIN_RATE * 100);
/** 놀이별 점수·보상 설명 */
const MG_DETAIL = {
  star: [
    `별 ${signed(GM.star.points.star)}점 · 열매 ${signed(GM.star.points.berry)}점 · 응가 ${signed(GM.star.points.poop)}점. 점수는 0 아래로 내려가지 않아요.`,
    `보상: 코인 = 점수의 ${COIN_PCT}%, 행복 = 점수 × ${GM.star.happinessPerPoint} (최대 ${GM.star.happinessMax}).`,
  ],
  food: [
    `주먹밥 ${signed(GM.food.points.meal)}점 · 컵케이크 ${signed(GM.food.points.snack)}점 · 응가 ${signed(GM.food.points.poop)}점.`,
    `보상: 배고픔 = 받은 주먹밥 × ${GM.food.hungerPerMeal} (최대 ${GM.food.hungerMax}), 행복 = 점수 (최대 ${GM.food.happinessMax}), 코인 = 점수 ÷ ${GM.food.coinDivisor} 의 ${COIN_PCT}%.`,
  ],
  memory: [
    '두 장씩 뒤집어 같은 그림을 찾아요. 다 맞히면 남은 시간이 보너스가 돼요.',
    `보상: 코인 = (맞힌 짝 × ${GM.memory.coinsPerPair} + 남은 초 ÷ ${GM.memory.timeBonusDivisor}) 의 ${COIN_PCT}%, 행복 +${GM.memory.happiness} (한 짝 이상).`,
  ],
  bounce: [
    '떨어지는 중인 공만 튕길 수 있어요. 튕길 때마다 조금씩 빨라져요.',
    `보상: 행복 = 튕긴 횟수 × ${GM.bounce.happinessPerBounce} (최대 ${GM.bounce.happinessMax}), 코인 = 튕긴 횟수의 ${COIN_PCT}%, ${GM.bounce.healthBonusAt}회 이상이면 건강 +${GM.bounce.healthBonus}.`,
  ],
};

/**
 * @param {{ discovered?: Iterable<string>, schedule?: {bed:number, wake:number} }} opts
 *   discovered: 발견한 종 id. 미발견 종의 이름은 ??? 로 가린다.
 *   schedule  : 지금 세이브의 취침·기상 시각. 없으면 기본값으로 설명한다.
 * @returns {{ categories: Array<{id, name, entries: Array<{id, term, summary, body: string[], icon}>}> }}
 */
export function buildHelp({ discovered = [], schedule = defaultSchedule() } = {}) {
  const known = new Set(discovered);
  const bed = formatMinute(schedule.bed);
  const wake = formatMinute(schedule.wake);
  const eveningFrom = formatMinute(schedule.bed - C.EVENING_MIN);
  const morningTo = formatMinute(schedule.wake + C.MORNING_MIN);
  const name = (id) => (known.has(id) ? SPECIES[id].name : '???');
  const adultCount = Object.keys(BRANCH_HINT).length;
  const totalDays = Math.round(Object.values(C.STAGE_MIN).reduce((a, m) => a + m, 0) / 1440);
  const tiers = wealthTiers(schedule);
  const speciesTotal = Object.values(DEX_ORDER).reduce((a, l) => a + l.length, 0);
  const themeCount = Object.keys(THEMES).length;

  const categories = [
    {
      id: 'basics',
      name: '기본',
      entries: [
        {
          id: 'goal',
          term: '게임 목표',
          summary: '알에서 태어난 친구를 일주일 동안 키워 엔딩을 봐요',
          icon: icon(ICONS.heart),
          body: [
            `알 → 아기 → 어린이 → 청소년 → 성체로 자라고, 약 ${totalDays}일째 아침에 엔딩을 봐요.`,
            `어떻게 돌봤는지에 따라 성격과 성체 모습(${adultCount}갈래)이 달라져요.`,
            '엔딩 뒤에는 계속 함께 지내거나, 코인을 물려준 다음 세대를 키울 수 있어요.',
            `${themeCount}개 테마의 ${speciesTotal}종을 모두 모아 도감을 채워 보세요.`,
          ],
        },
        {
          id: 'theme',
          term: '테마',
          summary: '처음 시작할 때 함께 지낼 장소와 친구를 골라요',
          icon: sprite('room', 'ext_3'),
          body: Object.values(THEMES).map((t) => `${t.name}: ${t.desc} 키워요.`).concat(`빈 자리에서 새 친구를 맞이할 때 골라요. 자리가 ${C.SLOTS}칸이라 여러 테마를 함께 키울 수 있어요.`),
        },
        {
          id: 'screen',
          term: '화면 구성',
          summary: '위는 친구가 사는 장면, 아래는 상태와 돌보기 버튼',
          icon: icon(ICONS.light),
          body: [
            '왼쪽 위에 친구 이름, 단계, 함께한 시간, 케어 미스 횟수가 보여요.',
            '가운데 패널에서 네 가지 스탯과 코인, 응가 개수를 확인해요.',
            '아래 여섯 버튼으로 식사, 놀기, 조명, 청소, 치료, 도감을 열어요.',
            '위쪽의 상점 · 설정 · 홈 버튼으로 꾸미기 아이템을 사거나 하루 일과를 정해요.',
            '친구를 직접 톡 건드리면 반응해요.',
            '세로 화면 전용이에요. 휴대폰을 가로로 돌리면 세로로 돌려 달라는 안내가 나와요.',
          ],
        },
        {
          id: 'save',
          term: '저장과 이어하기',
          summary: '따로 저장할 필요 없이 자동으로 저장돼요',
          icon: icon(ICONS.heart),
          body: [
            '돌볼 때마다, 그리고 몇 초마다 이 기기의 브라우저에 자동 저장돼요.',
            '다시 열면 "우리 집" 에서 친구 카드를 눌러 이어서 할 수 있어요.',
            '브라우저 데이터를 지우거나 다른 기기에서 열면 기록이 없어요.',
          ],
        },
        {
          id: 'friends',
          term: '여러 친구 (우리 집)',
          summary: `한 번에 ${C.SLOTS}마리까지 함께 키워요`,
          icon: sprite('field', SPECIES.field_baby.scaleRef),
          body: [
            `첫 화면 "우리 집" 에 자리가 ${C.SLOTS}칸 있어요. 카드를 누르면 그 친구를 이어서 키워요.`,
            '빈 자리를 누르면 테마 → 난이도 → 이름 순서로 골라 새 친구를 맞이해요.',
            `이름은 한글 · 영문 · 숫자 ${C.NAME_MAX}글자까지 지을 수 있고, 나중에 바꿀 수 없어요. 육성 화면 왼쪽 위 팻말에 걸려요.`,
            '코인 · 꾸미기 아이템 · 하루 과제 · 깜짝 이벤트는 친구마다 따로예요.',
            '하루 일과(취침 · 기상 시각) · 도감 · 가족 앨범은 모두 함께 써요.',
            '카드에는 이름, 단계, 만난 지 며칠째인지와 배고픔 · 행복 · 에너지 · 건강 막대가 보여요. 숫자 대신 색으로 알려 줘요 (초록 좋음 · 노랑 보통 · 빨강 부족).',
            '가장 급한 것 하나는 말풍선으로 띄워요 (아파요 · 배고파요 · 치워 주세요 · 놀고 싶어요 · 졸려요).',
            '다른 친구가 아프거나 엔딩이 열리면 육성 화면 위쪽에 "다른 친구가 기다려요" 가 떠요.',
            '함께 키우는 친구가 가끔 손님으로 놀러 와요.',
          ],
        },
        {
          id: 'difficulty',
          term: '난이도',
          summary: '새 친구를 시작할 때 고르고, 바꿀 수 없어요',
          icon: icon(ICONS.bolt),
          body: [
            ...DIFFICULTY_IDS.map((id) => {
              const d = C.DIFFICULTY[id];
              return `${d.name}: 스탯 감소 ×${d.decay} · 응가 ${d.poopMin}분 · 병 ${d.sickMin}분 · 케어 미스 ${d.mistakeMin}분 · 희귀 성체 케어 미스 ${d.rareMax}회 이하, 친밀도 Lv${d.rareBond}.`;
            }),
            '다른 도움말의 수치는 "보통" 기준이에요.',
            '놀이 코인은 난이도와 관계없이 같아요. 어려움으로 엔딩을 보면 칭호 · 가족 앨범 · 도감에 ★ 이 붙어요.',
            '다음 세대도 같은 난이도를 이어받아요. 다른 난이도는 빈 자리에서 새로 시작해요.',
          ],
        },
        {
          id: 'reset',
          term: '놓아주기 · 자리 옮기기',
          summary: '카드 메뉴(···)에서 친구와 헤어지거나 자리를 바꿔요',
          icon: icon(ICONS.clean),
          body: [
            '놓아주기: 확인한 뒤 버튼을 2초 꾹 누르면 자리가 비어요. 그 가문의 코인 · 꾸미기 아이템은 사라져요.',
            '놓아준 친구는 가족 앨범에 "놓아준 친구" 로 남고, 도감 기록도 남아요.',
            '자리 옮기기: 다른 자리를 누르면 두 자리가 바뀌어요. 키우던 내용은 그대로예요.',
          ],
        },
      ],
    },
    {
      id: 'stats',
      name: '스탯',
      entries: [
        {
          id: 'hunger',
          term: '배고픔',
          summary: '배가 얼마나 부른지. 낮을수록 배고파요',
          icon: icon(ICONS.meal),
          body: [
            `0~100. 처음 값은 ${C.DEFAULTS.hunger}이에요.`,
            `1시간에 ${perHour(C.HUNGER_DECAY)}씩 줄어요. 밤에는 ${C.NIGHT_HUNGER_RATE * 100}% 속도로만 줄어요.`,
            `기상 때 아침 배고픔으로 ${C.MORNING_HUNGER} 줄어요.`,
            `0이 되면 건강이 1시간에 ${perHour(C.HEALTH_DECAY_STARVING)}씩 줄어요.`,
            `${C.LOW_STAT} 미만으로 ${C.MISTAKE_AFTER_MIN}분 이어지면 케어 미스예요.`,
          ],
        },
        {
          id: 'happiness',
          term: '행복',
          summary: '기분. 간식과 놀이로 올라가요',
          icon: icon(ICONS.heart),
          body: [
            `0~100. 처음 값은 ${C.DEFAULTS.happiness}이에요.`,
            `1시간에 ${perHour(C.HAPPINESS_DECAY)}씩 줄어요. 밤에는 줄지 않아요.`,
            `응가가 3개 이상이면 1시간에 ${perHour(C.HAPPINESS_DECAY_DIRTY)}, 아프면 ${perHour(C.HAPPINESS_DECAY_SICK)}만큼 더 빨리 줄어요.`,
            `${C.LOW_STAT} 미만으로 ${C.MISTAKE_AFTER_MIN}분 이어지면 케어 미스예요.`,
          ],
        },
        {
          id: 'energy',
          term: '에너지',
          summary: '활력. 불을 끄고 재우면 회복돼요',
          icon: icon(ICONS.bolt),
          body: [
            `0~100. 처음 값은 ${C.DEFAULTS.energy}이에요.`,
            `불이 켜져 있으면 1시간에 ${perHour(C.ENERGY_DECAY_LIGHT_ON)}씩 줄어요. 저녁에는 ${C.EVENING_ENERGY_RATE}배 빨리 줄어요.`,
            `자는 동안(밤, 낮잠) 1시간에 ${perHour(C.ENERGY_RECOVER_LIGHT_OFF)}씩 회복돼요.`,
            `${C.PLAY_MIN_ENERGY} 미만이면 놀 수 없어요. 놀이마다 에너지가 따로 들어요.`,
            `불이 켜진 채 ${C.SLEEPY_ENERGY} 미만으로 ${C.MISTAKE_AFTER_MIN}분 이어지면 케어 미스예요.`,
          ],
        },
        {
          id: 'health',
          term: '건강',
          summary: '컨디션. 낮아지면 병에 걸려요',
          icon: icon(ICONS.medicine),
          body: [
            `0~100. 처음 값은 ${C.DEFAULTS.health}이에요.`,
            `굶으면 1시간에 ${perHour(C.HEALTH_DECAY_STARVING)}씩 줄어요.`,
            `응가가 3개 이상이면 3개째부터 하나당 1시간에 ${perHour(C.HEALTH_DECAY_PER_POOP)}씩 줄어요. 밤에는 멈춰요.`,
            `아프면 1시간에 ${perHour(C.HEALTH_DECAY_SICK)}씩 줄어요. 밤에는 멈춰요.`,
            `배고픔이 40 넘고 응가가 1개 이하면 1시간에 ${perHour(C.HEALTH_RECOVER_WELL)}씩 저절로 회복돼요.`,
          ],
        },
        {
          id: 'coins',
          term: '코인',
          summary: '간식과 약을 살 때 쓰는 돈',
          icon: { atlas: 'coin', frame: null },
          body: [
            `처음에 ${C.DEFAULTS.coins}코인을 가지고 시작해요.`,
            `놀이(미니게임)에서 벌어요. 점수로 계산한 코인의 ${COIN_PCT}%를 받아요. 짝꿍 카드가 가장 많이 줘요.`,
            `간식은 ${C.SNACK_COST}코인, 약은 ${C.MEDICINE_COST}코인이에요.`,
            '상점에서 꾸미기 아이템을 사는 데 써요. "꾸미기" 탭을 보세요.',
          ],
        },
        {
          id: 'poop',
          term: '응가',
          summary: '시간이 지나면 바닥에 쌓여요',
          icon: icon(ICONS.poop),
          body: [
            `배고픔이 10보다 높으면 ${C.POOP_INTERVAL_MIN}분마다 하나씩 생겨요. 최대 ${C.POOP_MAX}개예요.`,
            `밤에는 생기지 않고, 기상 때 아침 응가 ${C.MORNING_POOP}개가 생겨요.`,
            '3개 이상 쌓이면 행복과 건강이 더 빨리 줄고, 30분 이어지면 케어 미스예요.',
            `${C.POOP_MAX}개가 ${C.SICK_AFTER_MIN}분 동안 쌓여 있으면 병에 걸려요.`,
            '응가를 톡 누르거나 청소 버튼으로 치워요.',
          ],
        },
      ],
    },
    {
      id: 'care',
      name: '돌보기',
      entries: [
        {
          id: 'meal',
          term: '식사 · 주먹밥',
          summary: '기본 식사. 무료예요',
          icon: icon(ICONS.meal),
          body: [`배고픔 +${C.MEAL_HUNGER}, 에너지 +${C.MEAL_ENERGY}.`, '배고픔이 100이면 먹지 않아요.', '알일 때는 줄 수 없어요.', '밤에 주면 자던 친구가 깨요.'],
        },
        {
          id: 'snack',
          term: '식사 · 컵케이크',
          summary: `간식. ${C.SNACK_COST}코인이 들어요`,
          icon: icon(ICONS.snack),
          body: [
            `행복 +${C.SNACK_HAPPINESS}, 배고픔 +${C.SNACK_HUNGER}.`,
            `배고픔이 90 이상일 때 주면 과식해서 건강 -${C.SNACK_OVERFEED_HEALTH}.`,
            `간식이 식사보다 많으면(비율 ${C.CARE_MAX_SNACK_RATIO * 100}% 초과) 성체가 장난꾸러기 쪽으로 자라요.`,
          ],
        },
        {
          id: 'play',
          term: '놀기',
          summary: `미니게임 ${MINIGAMES.length}종 중 하나를 골라 놀아요`,
          icon: icon(ICONS.play),
          body: [
            `아기 이상이고, 불이 켜져 있고, 에너지가 ${C.PLAY_MIN_ENERGY} 이상일 때 할 수 있어요.`,
            '밤에는 놀 수 없어요.',
            '놀이마다 난이도와 보상이 달라요. 자세한 규칙은 "놀이" 탭을 보세요.',
          ],
        },
        {
          id: 'light',
          term: '조명',
          summary: '낮에 불을 끄면 낮잠, 밤에는 저절로 꺼져요',
          icon: icon(ICONS.light),
          body: [
            `낮에 불을 끄면 낮잠을 자요. 에너지가 1시간에 ${perHour(C.ENERGY_RECOVER_LIGHT_OFF)}씩 회복돼요.`,
            '낮잠 중에는 놀 수 없어요. 다 쉬었으면 다시 켜 주세요.',
            `피곤한데(에너지 ${C.SLEEPY_ENERGY} 미만) 낮에 불이 켜져 있으면 케어 미스가 쌓여요.`,
            `취침 시각(${bed})에는 저절로 꺼지고, 기상 시각(${wake})에 저절로 켜져요.`,
            `밤에 켜면 자던 친구가 깨요. 밤에 다시 끄면 그냥 다시 재워요.`,
          ],
        },
        {
          id: 'clean',
          term: '청소',
          summary: '쌓인 응가를 한꺼번에 치워요',
          icon: icon(ICONS.clean),
          body: [`치운 응가 하나마다 건강 +${C.CLEAN_HEALTH}.`, '바닥의 응가를 하나씩 톡 눌러 치울 수도 있어요.', '응가가 없으면 버튼이 흐려져요.'],
        },
        {
          id: 'medicine',
          term: '치료',
          summary: `약으로 병을 고쳐요. ${C.MEDICINE_COST}코인이 들어요`,
          icon: icon(ICONS.medicine),
          body: [`병이 낫고 건강 +${C.MEDICINE_HEALTH}.`, '아프거나 건강이 70 미만일 때만 쓸 수 있어요.', '밤에도 친구를 깨우지 않고 쓸 수 있어요. 청소도 마찬가지예요.'],
        },
        {
          id: 'poke',
          term: '쓰다듬기',
          summary: '친구를 직접 톡 눌러요',
          icon: sprite('room', 'ext_7'),
          body: ['아기와 성체는 기뻐서 폴짝 뛰어요.', '알은 톡 누르면 흔들려요.', '스탯에는 영향이 없어요.'],
        },
      ],
    },
    {
      id: 'time',
      name: '시간',
      entries: [
        {
          id: 'realtime',
          term: '실제 시간',
          summary: '게임 시간은 현실 시간과 같이 흘러요',
          icon: icon(ICONS.bolt),
          body: ['스탯은 1분 단위로 변해요.', '이 기기의 시계와 시간대를 따라요. 서머타임도 자동으로 반영돼요.', '하루에 몇 번씩 들러 돌봐 주는 게임이에요.'],
        },
        {
          id: 'daycycle',
          term: '하루 일과',
          summary: '친구도 주인과 같은 시간대에 살아요',
          icon: icon(ICONS.light),
          body: [
            `${PHASE_NAME.day} (${morningTo}~${eveningFrom}): 평소 규칙대로 지내요.`,
            `${PHASE_NAME.evening} (${eveningFrom}~${bed}): 졸려서 불이 켜져 있으면 에너지가 ${C.EVENING_ENERGY_RATE}배 빨리 줄어요.`,
            `${PHASE_NAME.night} (${bed}~${wake}): 저절로 잠들어요. 대부분의 변화가 멈춰요.`,
            `${PHASE_NAME.morning} (${wake}~${morningTo}): 일어나서 돌봄을 기다려요. 케어 미스를 세지 않아요.`,
            '시각은 설정에서 바꿀 수 있어요.',
          ],
        },
        {
          id: 'night',
          term: '밤',
          summary: '주인이 자는 동안 친구도 자요',
          icon: sprite('room', 'ext_0'),
          body: [
            `취침 시각(${bed})이 되면 불이 저절로 꺼지고 잠들어요.`,
            `그 전에 직접 불을 꺼서 재워 주면 행복 +${C.TUCK_IN_HAPPINESS}.`,
            `배고픔은 ${C.NIGHT_HUNGER_RATE * 100}% 속도로만 줄고, 행복·응가·병·케어 미스는 멈춰요.`,
            '부화와 진화도 밤에는 기다렸다가 아침에 일어나요.',
            '밤에는 놀 수 없어요.',
          ],
        },
        {
          id: 'nightwake',
          term: '밤에 깨우기',
          summary: '밤에 불을 켜거나 밥을 주면 깨요',
          icon: sprite('room', 'ext_5'),
          body: [
            `깨우면 행복 -${C.NIGHT_WAKE_HAPPINESS}. 깨어 있는 동안에는 에너지가 회복되지 않아요.`,
            `${C.NIGHT_REDOZE_MIN}분 동안 아무것도 안 하면 다시 잠들어요.`,
            '청소와 치료는 깨우지 않고 할 수 있어요.',
          ],
        },
        {
          id: 'morning',
          term: '아침',
          summary: '기상 시각에 일어나 아침을 맞아요',
          icon: icon(ICONS.meal),
          body: [
            `기상 시각(${wake})에 불이 켜지고, 밤사이 있었던 일을 알려 줘요.`,
            `아침 배고픔으로 배고픔 -${C.MORNING_HUNGER}, 아침 응가 ${C.MORNING_POOP}개가 생겨요.`,
            `기상 후 ${C.MORNING_MIN}분 동안은 케어 미스를 세지 않아요. 그동안 밥 주고 치워 주세요.`,
          ],
        },
        {
          id: 'schedule',
          term: '취침·기상 시각 설정',
          summary: '내 생활에 맞게 밤 시간을 바꿔요',
          icon: icon(ICONS.bolt),
          body: [
            `기본은 취침 ${formatMinute(C.DEFAULT_BED_MIN)}, 기상 ${formatMinute(C.DEFAULT_WAKE_MIN)}. 지금은 ${bed} ~ ${wake}예요.`,
            `육성 화면의 설정에서 ${C.SCHEDULE_STEP_MIN}분 단위로 바꿔요. 자정을 넘겨 자도 돼요.`,
            '모든 친구가 같은 일과를 써요. 한 친구에서 바꾸면 다른 친구도 같이 바뀌어요.',
            `잠은 ${C.SLEEP_MIN_HOURS}~${C.SLEEP_MAX_HOURS}시간 사이로 정해요.`,
            '낮에만, 하루 한 번만 바꿀 수 있어요. 바꾼 뒤에도 지금이 낮이어야 해요.',
          ],
        },
        {
          id: 'away',
          term: '자리 비움',
          summary: '앱을 닫아 둔 동안에도 시간이 흘러요',
          icon: icon(ICONS.light),
          body: [
            '다시 열면 비운 시간만큼 1분씩 계산해요. 그사이의 밤과 아침도 그대로 반영돼요.',
            '그동안 생긴 응가, 케어 미스, 병, 잠과 기상 소식을 알려 줘요.',
            `${C.MAX_OFFLINE_MIN / 1440}일이 넘는 공백은 ${C.MAX_OFFLINE_MIN / 1440}일까지만 계산해요.`,
            '기기 시계를 과거로 돌리면 그 사이는 계산하지 않아요.',
          ],
        },
        {
          id: 'sick',
          term: '병',
          summary: '건강이 나쁘거나 너무 더러우면 아파요',
          icon: sprite('room', 'ext_1'),
          body: [
            `건강이 ${C.SICK_HEALTH_THRESHOLD} 미만이거나 응가가 ${C.POOP_MAX}개인 상태가 ${C.SICK_AFTER_MIN}분 이어지면 병에 걸려요.`,
            `아프면 건강이 1시간에 ${perHour(C.HEALTH_DECAY_SICK)}씩 줄고 행복도 빨리 줄어요.`,
            '저절로 낫지 않으니 치료해 주세요.',
            '밤에는 병이 생기지도, 더 나빠지지도 않아요.',
          ],
        },
        {
          id: 'mistake',
          term: '케어 미스',
          summary: '돌봄이 부족했던 횟수. 성체 모습을 정해요',
          icon: icon(ICONS.poop),
          body: [
            `낮과 저녁에 아래 상태가 ${C.MISTAKE_AFTER_MIN}분 이어질 때마다 1회씩 늘어요.`,
            `배고픔 ${C.LOW_STAT} 미만 · 행복 ${C.LOW_STAT} 미만 · 응가 3개 이상 · 아픔 · 피곤한데 불이 켜져 있음.`,
            '밤과 아침에는 세지 않아요. 멈춘 시간은 낮이 되면 이어서 세요.',
            '한 번 늘어난 케어 미스는 줄지 않아요.',
          ],
        },
      ],
    },
    {
      id: 'growth',
      name: '성장',
      entries: [
        {
          id: 'stages',
          term: '성장 단계',
          summary: `알 → 아기 → 어린이 → 청소년 → 성체, 약 ${totalDays}일`,
          icon: sprite('room', 'base_0'),
          body: [
            ...STAGES.map((st) =>
              st === 'adult'
                ? `${STAGE_NAME[st]}: ${minutes(C.STAGE_MIN[st])} 지나고 맞는 첫 아침에 엔딩을 봐요.`
                : `${STAGE_NAME[st]}: ${minutes(C.STAGE_MIN[st])} 지나면 ${josa(STAGE_NAME[STAGES[STAGES.indexOf(st) + 1]], '이', '가')} 돼요.`,
            ),
            '자랄 때가 밤이면 기상 시각까지 기다렸다가 아침에 자라요.',
            '알일 때는 스탯이 변하지 않아요.',
          ],
        },
        {
          id: 'unlocks',
          term: '자라면 열리는 것',
          summary: '단계마다 놀이와 꾸미기 자리가 늘어나요',
          icon: icon(ICONS.play),
          body: STAGES.filter((st) => st !== 'egg').map(
            (st) =>
              `${STAGE_NAME[st]}: 놀이 ${C.STAGE_GAMES[st].map((g) => MINIGAMES.find((m) => m.id === g).name).join(' · ')}, 꾸미기 자리 ${C.STAGE_SLOTS[st]}곳`,
          ),
        },
        {
          id: 'personality',
          term: '성격',
          summary: '청소년이 될 때 성격이 정해져요',
          icon: sprite('room', 'ext_8'),
          body: [
            `${PERSONALITY_NAME.gentle}: 어린이 동안 케어 미스 ${C.GENTLE_MAX_MISTAKES}회 이하, 간식은 식사의 절반 이하.`,
            `${PERSONALITY_NAME.playful}: 그렇지 않을 때.`,
            '성격은 이름 앞에 붙고 모습은 그대로예요. 성체 갈래를 미리 짐작하는 힌트가 돼요.',
          ],
        },
        {
          id: 'branch',
          term: '진화 갈래',
          summary: '어린이~청소년 동안 어떻게 돌봤는지로 성체가 정해져요',
          icon: icon(ICONS.heart),
          body: [
            `${BRANCH_NAME.rare}: ${BRANCH_HINT.rare}.`,
            `${BRANCH_NAME.care}: ${BRANCH_HINT.care}.`,
            `${BRANCH_NAME.wild}: 위 두 조건을 못 채우면 (${BRANCH_HINT.wild}).`,
            '위에서부터 차례로 따져서 처음 맞는 갈래가 돼요. 아기 때 실수는 세지 않아요.',
          ],
        },
        {
          id: 'ending',
          term: '엔딩',
          summary: `성체로 ${minutes(C.STAGE_MIN.adult)}을 보낸 뒤 첫 아침`,
          icon: { atlas: 'growth_ui', frame: 'badge' },
          body: [
            '성장 앨범, 함께한 기록, 칭호를 보여 줘요.',
            `칭호 등급: ${GRADES.gold.name} (친밀도 ${GRADES.gold.minBond} · 도장 ${GRADES.gold.minStamps} 이상), ${GRADES.silver.name} (친밀도 ${GRADES.silver.minBond} · 도장 ${GRADES.silver.minStamps} 이상), 그 밖은 ${GRADES.bronze.name}.`,
            '엔딩 뒤 "계속 함께" 를 고르면 그 친구와 계속 지내요. 이름 옆에 배지가 붙어요.',
          ],
        },
        {
          id: 'nextgen',
          term: '다음 세대',
          summary: '엔딩 뒤에 새 알을 맞이해요',
          icon: sprite('room', 'base_0'),
          body: [
            '엔딩 화면이나 우리 집 카드 메뉴에서 "다음 세대" 를 고르면 지금 친구는 가족 앨범으로 가고, 같은 자리에서 새 알을 키워요.',
            '테마는 새로 고를 수 있어요. 난이도는 그대로 이어져요. 새 알의 이름도 지어 줘요.',
            '코인은 모두 물려받아요. 놓인 꾸미기 아이템은 물려받지 않아요.',
            `부모 성체 갈래에 따라 작은 성향 하나를 물려받아요: ${BRANCH_NAME.care} → 행복 감소 ${Math.round(C.INHERIT.care.happinessDecay * 100)}%, ${BRANCH_NAME.wild} → 놀이 코인 +${Math.round(C.INHERIT.wild.coinBonus * 100)}%, ${BRANCH_NAME.rare} → 친밀도 오름 +${Math.round(C.INHERIT.rare.bondBonus * 100)}%.`,
          ],
        },
        {
          id: 'savings',
          term: '저축 목표',
          summary: '물려줄 코인을 모아 다음 세대를 넉넉하게',
          icon: { atlas: 'coin', frame: null },
          body: [
            ...tiers.map((t) => `${t.name}: ${t.coins}코인 — 다음 세대 내내 꾸미기 ${t.slots}자리를 채울 수 있어요.`),
            '엔딩 화면에서 물려줄 코인과 다음 목표를 보여 줘요.',
          ],
        },
        {
          id: 'family',
          term: '가족 앨범',
          summary: '지난 세대 친구들의 기록',
          icon: { atlas: 'growth_ui', frame: 'heart_full' },
          body: ['우리 집의 "가족 앨범" 에서 가문별로 볼 수 있어요.', '지난 세대 친구는 가끔 손님으로 놀러 와요.', '놓아줘도 가족 앨범은 남아요.'],
        },
        ...Object.values(THEMES).map((t) => ({
          id: `species_${t.id}`,
          term: `${t.name} 친구들`,
          summary: `${t.name}에서 만날 수 있는 ${DEX_ORDER[t.id].length}종`,
          icon: sprite(t.id, SPECIES[`${t.id}_baby`].scaleRef),
          body: [
            ...['egg', 'baby', 'child', 'teen'].map((st) => `${STAGE_NAME[st]}: ${name(`${t.id}_${st}`)}`),
            ...['care', 'wild', 'rare'].map((b) => `성체(${BRANCH_NAME[b]}): ${name(`${t.id}_adult_${b}`)}`),
            '아직 만나지 못한 친구는 ???로 보여요.',
          ],
        })),
      ],
    },
    {
      id: 'daily',
      name: '하루',
      entries: [
        {
          id: 'missions',
          term: '하루 과제',
          summary: `매일 아침 과제 ${C.DAILY_MISSIONS}개가 나와요`,
          icon: { atlas: 'growth_ui', frame: 'stamp' },
          body: [
            '육성 화면 위쪽의 "과제" 버튼으로 봐요.',
            '다 하면 바로 코인과 친밀도를 받아요. 아직 열리지 않은 놀이 과제는 나오지 않아요.',
            `과제 예: ${MISSIONS.slice(0, 4).map((m) => m.text).join(', ')} 등 ${MISSIONS.length}가지.`,
          ],
        },
        {
          id: 'stamps',
          term: '도장 카드',
          summary: `과제를 다 하면 도장 하나, ${C.STAMP_SLOTS}칸`,
          icon: { atlas: 'growth_ui', frame: 'stamp' },
          body: ['하루 과제 3개를 다 하면 도장을 찍어요.', `세대마다 ${C.STAMP_SLOTS}칸이에요. 엔딩 칭호 등급에 쓰여요.`],
        },
        {
          id: 'bond',
          term: '친밀도',
          summary: '함께 보낸 마음. 하트 5개',
          icon: { atlas: 'growth_ui', frame: 'heart_full' },
          body: [
            `0~100점, ${C.BOND_PER_LEVEL}점마다 하트가 하나씩 차요 (Lv1~5).`,
            `오르는 일: 식사 +${C.BOND.meal}, 응가 치우기 +${C.BOND.clean}, 재워 주기 +${C.BOND.tuck}, 그날 처음 하는 놀이 +${C.BOND.playFirst}, 과제 +3~5, 쓰다듬기 조금.`,
            `내리는 일: 케어 미스 ${C.BOND.mistake}, 밤에 깨우기 ${C.BOND.nightWake}.`,
            `Lv${C.BOND_POSE_LEVEL} 부터 가끔 특별한 동작을 보여 줘요. 희귀 성체에는 Lv${C.RARE_MIN_BOND_LEVEL} 이 필요해요.`,
          ],
        },
        {
          id: 'events',
          term: '깜짝 이벤트',
          summary: '하루에 한두 번 생겨요',
          icon: { atlas: 'growth_ui', frame: 'gift' },
          body: [
            `손님 방문: 인사하면 행복 +${C.EVENT_VISIT_HAPPINESS}, 친밀도 +${C.EVENT_VISIT_BOND}.`,
            `선물 상자: 열면 코인 ${C.EVENT_GIFT_COINS[0]}~${C.EVENT_GIFT_COINS[1]}.`,
            `놀이 조르기: ${minutes(C.EVENT_REQUEST_MIN)} 안에 그 놀이를 하면 코인 ${Math.round((1 + C.EVENT_REQUEST_BONUS) * 10) / 10}배.`,
            `날씨: ${WEATHER_NAME.sunny}은 에너지 감소 ${Math.round(C.WEATHER.sunny.energyDecay * 100)}%, ${WEATHER_NAME.rain}은 행복 감소 +${Math.round(C.WEATHER.rain.happinessDecay * 100)}% (${minutes(C.EVENT_WEATHER_MIN)}).`,
            `앱을 닫아 둔 사이에 생긴 손님·선물은 ${minutes(C.EVENT_WAIT_MIN)} 기다려요. 그 뒤에는 놓쳐요.`,
            `기념일: ${C.ANNIVERSARY_DAYS.join('·')}번째 아침에 코인 ${C.ANNIVERSARY_COINS}.`,
          ],
        },
        {
          id: 'firstgift',
          term: '첫 선물',
          summary: '처음 키우는 친구가 어린이가 되는 날',
          icon: { atlas: 'decor', frame: DECOR_ITEMS.find((d) => d.id === C.FIRST_GIFT_DECOR).frame },
          body: [`1세대 친구가 어린이가 되는 날 ${josa(DECOR_ITEMS.find((d) => d.id === C.FIRST_GIFT_DECOR).name, '을', '를')} 선물로 놓아 줘요.`],
        },
      ],
    },
    {
      id: 'minigame',
      name: '놀이',
      entries: [
        {
          id: 'mg_select',
          term: '놀이 고르기',
          summary: `놀기 버튼을 누르면 ${MINIGAMES.length}가지 놀이 중에서 골라요`,
          icon: icon(ICONS.play),
          body: [
            '카드마다 난이도, 주로 오르는 스탯, 필요한 에너지, 최고 기록이 보여요.',
            '잠긴 놀이는 친구가 자라면 열려요 (어린이: 짝꿍 카드, 청소년: 공 튕기기).',
            `서로 다른 놀이를 ${C.RARE_MIN_KINDS}가지 이상 해 봐야 희귀 성체 조건을 채울 수 있어요.`,
          ],
        },
        {
          id: 'mg_repeat',
          term: '연속 놀이',
          summary: '같은 놀이만 하면 보상이 줄어요',
          icon: { atlas: 'coin', frame: null },
          body: [
            `같은 놀이를 ${minutes(C.MINIGAME_REPEAT_WINDOW_MIN)} 안에 다시 하면 코인과 행복 보상이 ${C.MINIGAME_REPEAT_FACTOR * 100}%가 돼요.`,
            '배고픔·건강 보상은 줄지 않아요.',
            '다른 놀이를 하면 그대로 받아요.',
          ],
        },
        ...MINIGAMES.map((g) => ({
          id: `mg_${g.id}`,
          term: g.name,
          summary: `${stars(g.difficulty)} ${DIFFICULTY[g.difficulty]} · ${g.focus}`,
          icon: g.icon,
          body: [
            `${g.rule}.`,
            g.seconds ? `제한 시간 ${g.seconds}초, 에너지 -${g.energy}.` : `시간 제한 없이 놓칠 때까지, 에너지 -${g.energy}.`,
            ...MG_DETAIL[g.id],
            ...(g.unlock ? [`잠금: ${unlockText(g)}에 열려요.`] : []),
          ],
        })),
      ],
    },
    {
      id: 'decor',
      name: '꾸미기',
      entries: [
        {
          id: 'shop',
          term: '상점',
          summary: '코인으로 꾸미기 아이템을 사요',
          icon: { atlas: 'coin', frame: null },
          body: [
            '육성 화면 위쪽의 "상점" 버튼이나 코인 숫자를 눌러 열어요.',
            '"사기" 탭에서 아이템을 고르면 배경에 놓을 자리가 보여요. 자리를 누르면 코인을 내고 놓아요.',
            '"내 배치" 탭에서 놓인 아이템의 남은 수명과 효과를 보고 치울 수 있어요.',
          ],
        },
        {
          id: 'decor_slot',
          term: '자리와 치우기',
          summary: `배경에 아이템을 ${C.DECOR_SLOTS}개까지 놓을 수 있어요`,
          icon: { atlas: 'decor', frame: 'deco_0' },
          body: [
            `자리는 ${C.DECOR_SLOTS}곳이에요. 같은 아이템을 여러 개 놓아도 돼요.`,
            '찬 자리에 새 아이템을 놓으면 원래 아이템은 치워져요.',
            '치운 아이템의 코인은 돌려받지 못해요.',
            '놓인 아이템을 톡 누르면 남은 수명과 효과를 보여 줘요.',
          ],
        },
        {
          id: 'decor_life',
          term: '아이템 수명',
          summary: '아이템은 쓸수록 낡아요',
          icon: { atlas: 'decor', frame: 'deco_2' },
          body: [
            '깨어 있는 시간에만 닳아요. 밤과 알일 때는 닳지 않아요.',
            `남은 수명이 ${Math.round(C.DECOR_HALF_AT * 100)}% 이하가 되면 바래 보이고 효과가 절반이 돼요.`,
            '수명이 다하면 저절로 치워져요.',
          ],
        },
        {
          id: 'decor_stack',
          term: '효과 겹치기',
          summary: '여러 아이템의 효과는 더해져요',
          icon: { atlas: 'decor', frame: 'deco_1' },
          body: [
            '효과는 스탯이 변하는 빠르기를 조금씩 바꿔요. 스탯을 바로 올리지는 않아요.',
            `같은 스탯의 효과는 모두 더해지지만, 합계는 ±${Math.round(C.DECOR_EFFECT_CAP * 100)}%에서 멈춰요.`,
            `▼ 는 좋은 효과, ▲ 는 대가예요.`,
          ],
        },
        ...DECOR_ITEMS.map((d) => ({
          id: `decor_${d.id}`,
          term: d.name,
          summary: `${d.price}코인 · 수명 ${d.lifeHours}시간`,
          icon: { atlas: 'decor', frame: d.frame },
          body: [
            `${d.desc}.`,
            ...effectLines(d).map((l) => `${l.good ? '▼' : '▲'} ${l.detail}`),
          ],
        })),
      ],
    },
    {
      id: 'dex',
      name: '도감',
      entries: [
        {
          id: 'dex_about',
          term: '도감',
          summary: '지금까지 만난 친구들을 모아 봐요',
          icon: icon(ICONS.heart),
          body: [
            `테마마다 ${DEX_ORDER.room.length}종, 모두 ${speciesTotal}종이에요.`,
            '알을 받거나 부화·진화할 때 자동으로 등록돼요.',
            '테마마다 "자라는 모습" 과 "성체" 두 쪽이에요. 아래 버튼으로 넘겨 봐요.',
            '자라는 모습 쪽의 마지막 칸은 지금 키우는 친구예요.',
          ],
        },
        {
          id: 'dex_hint',
          term: '실루엣과 힌트',
          summary: '아직 못 만난 친구는 그림자로 보여요',
          icon: { atlas: THEMES.room.atlas, frame: 'ext_10_sil' },
          body: ['성체 칸에는 그 모습으로 자라는 조건이 힌트로 적혀 있어요.'],
        },
        {
          id: 'dex_keep',
          term: '도감 기록',
          summary: '놓아주거나 다음 세대로 가도 도감은 남아요',
          icon: icon(ICONS.heart),
          body: ['여러 자리에서, 여러 세대에 걸쳐 다른 갈래와 다른 테마를 모아 보세요.', '브라우저 데이터를 지우면 도감도 함께 지워져요.'],
        },
      ],
    },
  ];

  // 찾아보기: 모든 용어를 가나다순으로
  const index = categories
    .flatMap((c) => c.entries.map((e) => ({ term: e.term, initial: choseong(e.term), entryId: e.id, categoryId: c.id, categoryName: c.name })))
    .sort((a, b) => a.term.localeCompare(b.term, 'ko'));

  return { categories, index };
}

/** 한글 첫 글자의 초성 (색인 머리글용). 쌍자음은 홑자음으로 묶는다. 한글이 아니면 첫 글자 그대로. */
const CHOSEONG = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const MERGE = { ㄲ: 'ㄱ', ㄸ: 'ㄷ', ㅃ: 'ㅂ', ㅆ: 'ㅅ', ㅉ: 'ㅈ' };
export function choseong(str) {
  const code = str.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return str[0];
  const c = CHOSEONG[Math.floor(code / 588)];
  return MERGE[c] || c;
}
