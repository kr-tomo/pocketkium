// 도움말 사전 내용. 수치는 모두 CONFIG 에서 읽어 와서, 밸런스를 바꿔도 설명이 어긋나지 않는다.
// Phaser 에 의존하지 않으므로 node 테스트에서도 불러올 수 있다.
import { CONFIG as C } from '../rules/config.js';
import { SPECIES, THEMES, DEX_ORDER, ICONS, BRANCH_HINT } from './species.js';

/** 분당 변화량 → 시간당 정수 */
const perHour = (v) => Math.round(v * 60 * 10) / 10;
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
const icon = (frame) => ({ atlas: 'items_ui', frame });
const sprite = (theme, frame) => ({ atlas: THEMES[theme].atlas, frame });
const minutes = (m) => (m >= 60 && m % 60 === 0 ? `${m / 60}시간` : m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`);

/**
 * @param {{ discovered?: Iterable<string> }} opts  발견한 종 id. 미발견 종의 이름은 ??? 로 가린다.
 * @returns {{ categories: Array<{id, name, entries: Array<{id, term, summary, body: string[], icon}>}> }}
 */
export function buildHelp({ discovered = [] } = {}) {
  const known = new Set(discovered);
  const name = (id) => (known.has(id) ? SPECIES[id].name : '???');
  const adultCount = Object.keys(BRANCH_HINT).length;
  const speciesTotal = DEX_ORDER.room.length + DEX_ORDER.field.length;

  const categories = [
    {
      id: 'basics',
      name: '기본',
      entries: [
        {
          id: 'goal',
          term: '게임 목표',
          summary: '알에서 태어난 친구를 돌봐 성체로 키워요',
          icon: icon(ICONS.heart),
          body: [
            '알이 부화하면 아기가 되고, 시간이 지나면 성체로 진화해요.',
            `어떻게 돌봤는지에 따라 성체 모습이 ${adultCount}갈래로 달라져요.`,
            `두 테마의 ${speciesTotal}종을 모두 모아 도감을 채워 보세요.`,
          ],
        },
        {
          id: 'theme',
          term: '테마',
          summary: '처음 시작할 때 함께 지낼 장소와 친구를 골라요',
          icon: sprite('room', 'base_4'),
          body: Object.values(THEMES).map((t) => `${t.name}: ${t.desc} 키워요.`).concat('한 번에 한 친구만 키울 수 있어요. 다른 테마는 새로 시작해서 고르면 돼요.'),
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
            '친구를 직접 톡 건드리면 반응해요.',
          ],
        },
        {
          id: 'save',
          term: '저장과 이어하기',
          summary: '따로 저장할 필요 없이 자동으로 저장돼요',
          icon: icon(ICONS.heart),
          body: [
            '돌볼 때마다, 그리고 몇 초마다 이 기기의 브라우저에 자동 저장돼요.',
            '다시 열면 첫 화면의 "계속 키우기"로 이어서 할 수 있어요.',
            '브라우저 데이터를 지우거나 다른 기기에서 열면 기록이 없어요.',
          ],
        },
        {
          id: 'reset',
          term: '새로 시작',
          summary: '지금 친구와 헤어지고 처음부터 다시 키워요',
          icon: icon(ICONS.clean),
          body: ['첫 화면의 "새로 시작"을 누르면 확인 후 지금 친구의 기록이 지워져요.', '그동안 발견한 도감 기록은 지워지지 않아요.'],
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
            `1시간에 ${perHour(C.HUNGER_DECAY)}씩 줄어요.`,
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
            `1시간에 ${perHour(C.HAPPINESS_DECAY)}씩 줄어요.`,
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
            `불이 켜져 있으면 1시간에 ${perHour(C.ENERGY_DECAY_LIGHT_ON)}씩 줄어요.`,
            `불을 끄면 1시간에 ${perHour(C.ENERGY_RECOVER_LIGHT_OFF)}씩 회복돼요.`,
            `${C.PLAY_MIN_ENERGY} 미만이면 놀 수 없어요.`,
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
            `응가가 3개 이상이면 3개째부터 하나당 1시간에 ${perHour(C.HEALTH_DECAY_PER_POOP)}씩 줄어요.`,
            `아프면 1시간에 ${perHour(C.HEALTH_DECAY_SICK)}씩 줄어요.`,
            `배고픔이 40 넘고 응가가 1개 이하면 1시간에 ${perHour(C.HEALTH_RECOVER_WELL)}씩 저절로 회복돼요.`,
          ],
        },
        {
          id: 'coins',
          term: '코인',
          summary: '간식과 약을 살 때 쓰는 돈',
          icon: { atlas: 'coin', frame: null },
          body: [`처음에 ${C.DEFAULTS.coins}코인을 가지고 시작해요.`, '놀이(미니게임)에서 얻은 점수만큼 코인을 받아요.', `간식은 ${C.SNACK_COST}코인, 약은 ${C.MEDICINE_COST}코인이에요.`],
        },
        {
          id: 'poop',
          term: '응가',
          summary: '시간이 지나면 바닥에 쌓여요',
          icon: icon(ICONS.poop),
          body: [
            `배고픔이 10보다 높으면 ${C.POOP_INTERVAL_MIN}분마다 하나씩 생겨요. 최대 ${C.POOP_MAX}개예요.`,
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
          body: [`배고픔 +${C.MEAL_HUNGER}, 에너지 +${C.MEAL_ENERGY}.`, '배고픔이 100이면 먹지 않아요.', '알일 때는 줄 수 없어요.'],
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
          summary: '미니게임으로 코인과 행복을 얻어요',
          icon: icon(ICONS.play),
          body: [`아기 이상이고, 불이 켜져 있고, 에너지가 ${C.PLAY_MIN_ENERGY} 이상일 때 할 수 있어요.`, '자세한 규칙은 "놀이" 탭을 보세요.'],
        },
        {
          id: 'light',
          term: '조명',
          summary: '불을 끄면 밤이 되고 친구가 잠들어요',
          icon: icon(ICONS.light),
          body: [
            `불을 끄면 에너지가 1시간에 ${perHour(C.ENERGY_RECOVER_LIGHT_OFF)}씩 회복돼요.`,
            '자는 동안에는 놀 수 없어요. 다 쉬었으면 다시 켜 주세요.',
            `피곤한데(에너지 ${C.SLEEPY_ENERGY} 미만) 불이 켜져 있으면 케어 미스가 쌓여요.`,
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
          body: [`병이 낫고 건강 +${C.MEDICINE_HEALTH}.`, '아프거나 건강이 70 미만일 때만 쓸 수 있어요.'],
        },
        {
          id: 'poke',
          term: '쓰다듬기',
          summary: '친구를 직접 톡 눌러요',
          icon: sprite('room', 'base_8'),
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
          body: ['스탯은 1분 단위로 변해요.', '하루에 몇 번씩 들러 돌봐 주는 게임이에요.'],
        },
        {
          id: 'away',
          term: '자리 비움',
          summary: '앱을 닫아 둔 동안에도 시간이 흘러요',
          icon: icon(ICONS.light),
          body: [
            '다시 열면 비운 시간만큼 한꺼번에 계산해요.',
            '그동안 생긴 응가, 케어 미스, 병 소식을 알려 줘요.',
            `${C.MAX_OFFLINE_MIN / 1440}일이 넘는 공백은 ${C.MAX_OFFLINE_MIN / 1440}일까지만 계산해요.`,
          ],
        },
        {
          id: 'night',
          term: '밤과 잠',
          summary: '불이 꺼져 있으면 밤이에요',
          icon: sprite('room', 'ext_0'),
          body: ['화면이 어두워지고 친구가 잠든 모습으로 바뀌어요.', '자는 동안에도 배고픔과 행복은 줄어요.'],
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
          ],
        },
        {
          id: 'mistake',
          term: '케어 미스',
          summary: '돌봄이 부족했던 횟수. 성체 모습을 정해요',
          icon: icon(ICONS.poop),
          body: [
            `아래 상태가 ${C.MISTAKE_AFTER_MIN}분 이어질 때마다 1회씩 늘어요.`,
            `배고픔 ${C.LOW_STAT} 미만 · 행복 ${C.LOW_STAT} 미만 · 응가 3개 이상 · 아픔 · 피곤한데 불이 켜져 있음.`,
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
          summary: '알 → 아기 → 성체',
          icon: sprite('room', 'base_0'),
          body: [
            `알: ${minutes(C.EGG_HATCH_MIN)}이 지나면 부화해요. 알일 때는 스탯이 변하지 않아요.`,
            `아기: 부화하고 ${minutes(C.BABY_TO_ADULT_MIN)}이 지나면 성체로 진화해요.`,
            '성체: 더 이상 진화하지 않아요. 계속 돌봐 줄 수 있어요.',
          ],
        },
        {
          id: 'branch',
          term: '진화 갈래',
          summary: '아기 때 어떻게 돌봤는지로 성체가 정해져요',
          icon: icon(ICONS.heart),
          body: [
            `희귀: ${BRANCH_HINT.rare}.`,
            `보살핌: ${BRANCH_HINT.care}.`,
            `장난꾸러기: 위 두 조건을 못 채우면 (${BRANCH_HINT.wild}).`,
            '위에서부터 차례로 따져서 처음 맞는 갈래가 돼요.',
          ],
        },
        ...Object.values(THEMES).map((t) => ({
          id: `species_${t.id}`,
          term: `${t.name} 친구들`,
          summary: `${t.name}에서 만날 수 있는 ${DEX_ORDER[t.id].length}종`,
          icon: sprite(t.id, 'base_4'),
          body: [
            `알: ${name(`${t.id}_egg`)}`,
            `아기: ${name(`${t.id}_baby`)}`,
            `성체(보살핌): ${name(`${t.id}_adult_care`)}`,
            `성체(장난꾸러기): ${name(`${t.id}_adult_wild`)}`,
            `성체(희귀): ${name(`${t.id}_adult_rare`)}`,
            '아직 만나지 못한 친구는 ???로 보여요.',
          ],
        })),
      ],
    },
    {
      id: 'minigame',
      name: '놀이',
      entries: [
        {
          id: 'mg_rule',
          term: '별 따기 놀이',
          summary: `${C.MINIGAME_SECONDS}초 동안 떨어지는 것을 터치해요`,
          icon: icon(ICONS.play),
          body: ['위에서 별, 열매, 응가가 떨어져요.', '시간이 지날수록 조금씩 빨라져요.', '끝나면 결과를 보고 돌아가기를 눌러요.'],
        },
        {
          id: 'mg_score',
          term: '점수',
          summary: '무엇을 눌렀는지에 따라 점수가 달라요',
          icon: { atlas: 'star', frame: null },
          body: [
            `별 ${signed(C.MINIGAME_POINTS.star)}점 · 열매 ${signed(C.MINIGAME_POINTS.berry)}점 · 응가 ${signed(C.MINIGAME_POINTS.poop)}점.`,
            '점수는 0 아래로 내려가지 않아요.',
          ],
        },
        {
          id: 'mg_reward',
          term: '놀이 보상',
          summary: '점수만큼 코인, 점수에 비례해 행복',
          icon: { atlas: 'coin', frame: null },
          body: [
            '코인 = 점수.',
            `행복 = 점수 × ${C.MINIGAME_HAPPINESS_PER_POINT} (최대 ${C.MINIGAME_HAPPINESS_MAX}).`,
            `한 번 놀 때마다 에너지 -${C.MINIGAME_ENERGY_COST}.`,
            `${C.RARE_MIN_PLAYS}번 이상 놀면 희귀 성체 조건 하나를 채워요.`,
          ],
        },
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
            '"다른 테마 보기"로 테마를 넘겨 봐요.',
            '여섯 번째 칸은 지금 키우는 친구예요.',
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
          summary: '새로 시작해도 도감은 남아요',
          icon: icon(ICONS.heart),
          body: ['여러 번 새로 시작해서 다른 갈래와 다른 테마를 모아 보세요.', '브라우저 데이터를 지우면 도감도 함께 지워져요.'],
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
