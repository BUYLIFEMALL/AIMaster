// 2026-11-21 [역할: realty] 새 거래 발견 알림을 회차·지역당 한 메시지로 묶는다(IMPROVEMENTS 2026-11-10 후보: 종로 9건이 따로 와서 알림 피로).
// 순수 함수만 둔다(시험 대상, 다른 파일을 불러오지 않음). 1건이면 예전 문구 그대로(1,000자 이하일 때).
// 계약(CX-QA P3 보완): 어떤 입력이든 결과 길이(String.length) ≤ DIGEST_MAX_CHARS, 2건 이상·대체 문구는 화면 안내로 끝나며 끝에서 자르지 않는다.

export interface TradeDigestItem {
  /** 거래 한 건만 보낼 때 쓰는 기존 전체 문구 */
  full: string;
  /** 묶음 목록의 한 줄(지역 이름 없이: 동·단지·면적·금액·AI 점수) */
  summary: string;
}

export const DIGEST_MAX_LINES = 10;
/** 카카오 알림톡 본문 1,000자 한도 — 텔레그램(4,096자)도 이 안에 들어간다 */
export const DIGEST_MAX_CHARS = 1000;
export const DIGEST_GUIDE = "\n\n자세한 내용과 AI 분석은 프로그램 화면에서 확인하세요.";

/** 글자 경계(서로게이트 쌍·이모지)를 깨지 않고 max 길이 안으로 줄인다. 줄이면 끝에 「…」 */
export function clipText(s: string, max: number): string {
  if (s.length <= max) return s;
  if (max <= 0) return "";
  let out = "";
  for (const ch of Array.from(s)) {
    if (out.length + ch.length + 1 > max) break;
    out += ch;
  }
  return out + "…";
}

/**
 * 묶음 알림 문구.
 * - 0건: 빈 문자열
 * - 1건: full이 한도 안이면 그대로, 넘으면 summary 기반 짧은 문구 + 화면 안내
 * - 2건 이상: 머리 줄 + 목록(최대 10줄) + 「…외 N건」 + 지역 거래량 줄 + 화면 안내.
 *   생략 건수·화면 안내 자리를 먼저 잡고 목록 줄을 줄이며, 한 줄만 남아도 넘치면 그 줄을 줄인다.
 */
export function buildTradeDigest(sggNm: string, items: TradeDigestItem[], volume = ""): string {
  if (items.length === 0) return "";
  if (items.length === 1 && items[0].full.length <= DIGEST_MAX_CHARS) return items[0].full;

  const n = items.length;
  // 고정 부분이 너무 길면 거래량 줄 → 지역 이름 순으로 줄인다(정상 입력에서는 일어나지 않음)
  const minLine = 2 + 1 + 20; // 「\n• 」 + 최소 내용
  const moreLen = (shown: number) => (n > shown ? `\n…외 ${n - shown}건`.length : 0);
  const fixed = (name: string, vol: string) => `🏠 새 거래 ${n}건 · ${name}\n`.length + vol.length + DIGEST_GUIDE.length + moreLen(1);
  let vol = volume;
  if (fixed(sggNm, vol) + minLine > DIGEST_MAX_CHARS) vol = "";
  let name = sggNm;
  const over = fixed(name, vol) + minLine - DIGEST_MAX_CHARS;
  if (over > 0) name = clipText(name, Math.max(1, name.length - over));
  const head = `🏠 새 거래 ${n}건 · ${name}\n`;

  const compose = (shown: number, lastMax?: number) => {
    const lines = items.slice(0, shown).map((it, i) => {
      const s = i === shown - 1 && lastMax !== undefined ? clipText(it.summary, lastMax) : it.summary;
      return `\n• ${s}`;
    });
    const more = n > shown ? `\n…외 ${n - shown}건` : "";
    return `${head}${lines.join("")}${more}${vol}${DIGEST_GUIDE}`;
  };

  let shown = Math.min(n, DIGEST_MAX_LINES);
  let text = compose(shown);
  while (text.length > DIGEST_MAX_CHARS && shown > 1) text = compose(--shown);
  if (text.length > DIGEST_MAX_CHARS) {
    const lastMax = items[0].summary.length - (text.length - DIGEST_MAX_CHARS);
    text = compose(1, Math.max(1, lastMax));
  }
  return text;
}
