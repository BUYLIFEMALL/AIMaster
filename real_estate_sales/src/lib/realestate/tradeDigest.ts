// 2026-11-21 [역할: realty] 새 거래 발견 알림을 회차·지역당 한 메시지로 묶는다(IMPROVEMENTS 2026-11-10 후보: 종로 9건이 따로 와서 알림 피로).
// 순수 함수만 둔다(시험 대상, 다른 파일을 불러오지 않음). 1건이면 예전 문구 그대로.

export interface TradeDigestItem {
  /** 거래 한 건만 보낼 때 쓰는 기존 전체 문구 */
  full: string;
  /** 묶음 목록의 한 줄(지역 이름 없이: 동·단지·면적·금액·AI 점수) */
  summary: string;
}

export const DIGEST_MAX_LINES = 10;
/** 카카오 알림톡 본문 1,000자 한도 — 텔레그램(4,096자)도 이 안에 들어간다 */
export const DIGEST_MAX_CHARS = 1000;

/**
 * 묶음 알림 문구. items가 1건이면 items[0].full, 2건 이상이면
 * 「🏠 새 거래 N건 · 지역」 + 목록(최대 10줄) + 「…외 N건」 + 지역 거래량 줄 + 화면 안내.
 * 전체가 DIGEST_MAX_CHARS를 넘으면 뒤 줄부터 빼고 「외 N건」에 더한다.
 */
export function buildTradeDigest(sggNm: string, items: TradeDigestItem[], volume = ""): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0].full;
  const head = `🏠 새 거래 ${items.length}건 · ${sggNm}\n`;
  const tail = `${volume}\n\n자세한 내용과 AI 분석은 프로그램 화면에서 확인하세요.`;
  const compose = (shown: number) => {
    const lines = items.slice(0, shown).map((it) => `\n• ${it.summary}`).join("");
    const more = items.length > shown ? `\n…외 ${items.length - shown}건` : "";
    return `${head}${lines}${more}${tail}`;
  };
  let shown = Math.min(items.length, DIGEST_MAX_LINES);
  let text = compose(shown);
  while (text.length > DIGEST_MAX_CHARS && shown > 1) text = compose(--shown);
  return text.length > DIGEST_MAX_CHARS ? text.slice(0, DIGEST_MAX_CHARS - 1) + "…" : text;
}
