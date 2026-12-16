// 한국어 조사: 앞 낱말의 마지막 글자에 받침이 있으면 앞의 것, 없으면 뒤의 것.
// 예) josa('미끄럼틀', '을', '를') → '미끄럼틀을', josa('행잉베드', '이', '가') → '행잉베드가'
export function hasBatchim(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return false;
  return code % 28 !== 0;
}

export function josa(word, withBatchim, without) {
  return word + (hasBatchim(word) ? withBatchim : without);
}

/** '으로/로': 받침이 없거나 ㄹ 받침이면 '로' */
export function josaRo(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const jong = code >= 0 && code <= 11171 ? code % 28 : 0;
  return word + (jong === 0 || jong === 8 ? '로' : '으로');
}
