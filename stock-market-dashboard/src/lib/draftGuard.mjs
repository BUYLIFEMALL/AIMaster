// 초안 표현 검사 — 투자 권유·판단·과장 표현이 있으면 걸러낸다. 자동으로 고쳐 쓰지 않고 「어디에 무엇이」만 알린다.
// 사실 용어는 허용한다: 「순매수」「매수세」 같은 수급 용어는 사실 기록이라 막지 않는다(아래 목록은 권유형 문구만).

export const BANNED_PHRASES = Object.freeze([
  "매수 추천", "매도 추천", "매수 신호", "매도 신호", "강력 매수", "분할매수", "분할 매수",
  "매수하세요", "매도하세요", "사세요", "파세요", "담으세요", "팔아라", "사라",
  "목표가", "목표 주가", "손절", "익절", "진입가", "진입 시점",
  "추천 종목", "종목 추천", "급등 예정", "오를 종목", "떡상", "대박", "수익 보장", "원금 보장",
  "무조건", "지금이 기회", "놓치면 후회", "확실한 수익",
]);

// 「사라」는 「사라지다」「사라진」 같은 말과 겹치므로 뒤에 한글이 이어지면 제외한다.
function phraseRegex(p) {
  const esc = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s*");
  return p === "사라" ? new RegExp(`${esc}(?![가-힣])`, "g") : new RegExp(esc, "g");
}
const RULES = BANNED_PHRASES.map((p) => ({ phrase: p, re: phraseRegex(p) }));

/** 객체·배열 안의 모든 문자열을 경로와 함께 훑는다 */
function* strings(value, path = "$") {
  if (typeof value === "string") yield [path, value];
  else if (Array.isArray(value)) for (let i = 0; i < value.length; i++) yield* strings(value[i], `${path}[${i}]`);
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) yield* strings(v, `${path}.${k}`);
}

/**
 * @param {unknown} draft 문자열 또는 초안 객체
 * @returns {{ ok: boolean, hits: { phrase: string, path: string, excerpt: string }[] }}
 */
export function checkDraft(draft) {
  const hits = [];
  for (const [path, text] of strings(draft)) {
    for (const { phrase, re } of RULES) {
      re.lastIndex = 0;
      const m = re.exec(text);
      if (m) hits.push({ phrase, path, excerpt: text.slice(Math.max(0, m.index - 12), m.index + phrase.length + 12) });
    }
  }
  return { ok: hits.length === 0, hits };
}
