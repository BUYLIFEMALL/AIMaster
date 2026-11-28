// S1 관심종목 조건 레이더 화면 모델 — 종목 카드(조건별 상태·조건식·관측값·최근 발생일)를 만든다. DOM 없음.

import { evaluateAt, occurrences, CONDITIONS } from "./conditions.mjs";
import { resolveBaseDate, KRX_HOLIDAYS_2026_DRAFT } from "./marketDate.mjs";
import { changeLabel, direction } from "./change.mjs";

const STATUS_TEXT = { met: "충족", "not-met": "미충족", insufficient: "자료 부족", "not-connected": "미연결" };
export const statusText = (s) => STATUS_TEXT[s] ?? s;

/**
 * @param {{
 *   watchlist: {code: string, name: string}[],
 *   seriesByCode: Map<string, {date: string, close: number, volume: number|null}[]>,
 *   requestedDate: string,
 *   lookback?: number,
 *   holidays?: string[],
 *   params?: object,
 *   source?: string,
 * }} p
 */
export function buildRadarView({ watchlist, seriesByCode, requestedDate, lookback = 7, holidays = KRX_HOLIDAYS_2026_DRAFT, params, source = "synthetic" }) {
  const allDates = new Set();
  for (const s of seriesByCode.values()) for (const r of s) allDates.add(r.date);
  const base = resolveBaseDate(requestedDate, [...allDates], holidays);
  const sourceNote = source === "synthetic" ? "합성 데이터 — 실제 종목·시세가 아닙니다" : `출처: ${source}`;

  if (!watchlist?.length) {
    return { base, cards: [], summary: { stocks: 0, withHits: 0 }, sourceNote, isEmpty: true, emptyReason: "관심종목이 없습니다. 종목을 추가하면 조건을 매일 계산합니다." };
  }
  if (!base.baseDate) {
    return { base, cards: [], summary: { stocks: watchlist.length, withHits: 0 }, sourceNote, isEmpty: true, emptyReason: base.message };
  }

  const cards = watchlist.map(({ code, name }) => {
    const series = seriesByCode.get(code) ?? [];
    const i = series.findIndex((r) => r.date === base.baseDate);
    if (i < 0) {
      return { code, name, status: "no-data", statusText: `${base.baseDate} 자료 없음(상장 전·거래 정지·수집 전)`, conditions: [], metCount: 0, evaluableCount: 0, totalCount: CONDITIONS.length, hits: {}, closeText: "—", changeText: "자료 없음", direction: "none" };
    }
    const conditions = evaluateAt(series, i, params).map((c) => ({ ...c, statusText: statusText(c.status) }));
    const computable = conditions.filter((c) => c.status === "met" || c.status === "not-met");
    const metCount = conditions.filter((c) => c.status === "met").length;
    const prev = series[i - 1];
    const changePct = prev && Number.isFinite(prev.close) && prev.close > 0 && Number.isFinite(series[i].close) ? (series[i].close / prev.close - 1) * 100 : NaN;
    return {
      code,
      name,
      status: "ok",
      statusText: `${metCount}/${CONDITIONS.length} 충족 (계산 가능 ${computable.length}개)`,
      conditions,
      metCount,
      evaluableCount: computable.length,
      totalCount: CONDITIONS.length,
      hits: occurrences(series, i, lookback, params),
      closeText: Number.isFinite(series[i].close) ? `${series[i].close.toLocaleString("ko-KR")}원` : "—",
      changeText: changeLabel(changePct),
      direction: direction(changePct),
    };
  });

  // 충족 많은 순 → 계산 가능 많은 순 → 이름 순(자료 없음 카드는 맨 뒤)
  const okFirst = (c) => (c.status === "ok" ? 0 : 1);
  cards.sort((a, b) => okFirst(a) - okFirst(b) || b.metCount - a.metCount || b.evaluableCount - a.evaluableCount || a.name.localeCompare(b.name, "ko"));

  return {
    base,
    cards,
    lookback,
    summary: { stocks: cards.length, withHits: cards.filter((c) => c.metCount > 0).length },
    sourceNote,
    isEmpty: false,
    emptyReason: "",
  };
}
