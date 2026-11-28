// S1 조건 — 「사실」만 판정한다(매수·매도 판단 아님). 조건마다 조건식(사람이 읽는 글)과 관측값을 함께 돌려준다.
// 시계열 한 줄: { date: 'YYYY-MM-DD', close: number, volume: number, turnover?: number(원) } — 날짜 오름차순.
// 상태: met(충족) · not-met(미충족) · insufficient(자료 부족·빈값) · not-connected(회원 키 미연결, 계산 안 함)

import { sma, maxOf, bollinger, windowOf } from "./indicators.mjs";

export const DEFAULT_PARAMS = Object.freeze({
  ma_cross: { short: 5, long: 20 },
  turnover_surge: { window: 20, multiple: 2 },
  near_high: { window: 20, withinPct: 3 },
  bollinger_break: { window: 20, k: 2 },
});

const won = (v) => `${Math.round(v).toLocaleString("ko-KR")}원`;
const eok = (v) => `${(v / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}억 원`;
const num = (v) => Math.round(v).toLocaleString("ko-KR");

/**
 * 거래대금.
 * - `turnover` 칸이 **아예 없을 때만**(미제공) 종가×거래량으로 계산한다.
 * - 칸이 있는데 NaN·null·문자열·Infinity 등 유한한 숫자가 아니면(명시 결측) 다른 값으로 대체하지 않고 NaN → 자료 부족.
 *   (맥미니 독립 검수 msg_220412935c94: 명시 NaN이 종가×거래량으로 대체돼 충족으로 나오던 결함 수정)
 */
export function turnoverOf(row) {
  if (row && Object.hasOwn(row, "turnover") && row.turnover !== undefined) {
    return typeof row.turnover === "number" && Number.isFinite(row.turnover) ? row.turnover : NaN;
  }
  if (Number.isFinite(row?.close) && Number.isFinite(row?.volume)) return row.close * row.volume;
  return NaN;
}

/** 0 이하 가격·음수 거래량은 빈값으로 본다(자료 오류를 0으로 계산하지 않음) */
function cleanCloses(series) {
  return series.map((r) => (Number.isFinite(r?.close) && r.close > 0 ? r.close : NaN));
}
function cleanTurnovers(series) {
  return series.map((r) => {
    const t = turnoverOf(r);
    return Number.isFinite(t) && t >= 0 ? t : NaN;
  });
}

function insufficient(def, need, have, extra = "") {
  return {
    ...def,
    status: "insufficient",
    observed: { need, have },
    observedText:
      have < need
        ? `자료 부족 — ${need}거래일 필요, ${have}거래일 있음`
        : extra
          ? `계산하지 않음 — ${extra.trim().replace(/^\(|\)$/g, "")}`
          : `자료 빈값 있음 — 최근 ${need}거래일 중 값이 없는 날이 있어 계산하지 않음`,
  };
}

export const CONDITIONS = Object.freeze([
  {
    id: "ma_cross",
    name: "이동평균 상향 교차",
    formula: ({ short, long }) => `${short}일 이동평균이 ${long}일 이동평균을 아래에서 위로 넘음 (전일 MA${short} ≤ MA${long}, 당일 MA${short} > MA${long})`,
    need: ({ long }) => long + 1,
    evaluate(series, i, { short, long }) {
      const c = cleanCloses(series);
      const s0 = sma(c, i, short), l0 = sma(c, i, long), s1 = sma(c, i - 1, short), l1 = sma(c, i - 1, long);
      if ([s0, l0, s1, l1].some((v) => v == null)) return null;
      return {
        met: s1 <= l1 && s0 > l0,
        observed: { maShort: s0, maLong: l0, prevMaShort: s1, prevMaLong: l1 },
        observedText: `당일 MA${short} ${num(s0)} / MA${long} ${num(l0)} · 전일 ${num(s1)} / ${num(l1)}`,
      };
    },
  },
  {
    id: "turnover_surge",
    name: "거래대금 급증",
    formula: ({ window, multiple }) => `당일 거래대금 ≥ 직전 ${window}거래일 평균(당일 제외) × ${multiple}`,
    need: ({ window }) => window + 1,
    evaluate(series, i, { window, multiple }) {
      const t = cleanTurnovers(series);
      const today = windowOf(t, i, 1)?.[0];
      const avg = sma(t, i - 1, window);
      if (today == null || avg == null) return null;
      if (avg <= 0) return { insufficientNote: " (평균 거래대금 0)" };
      const ratio = today / avg;
      return {
        met: today >= avg * multiple,
        observed: { turnover: today, average: avg, ratio },
        observedText: `당일 ${eok(today)} / ${window}일 평균 ${eok(avg)} → ${ratio.toFixed(2)}배`,
      };
    },
  },
  {
    id: "near_high",
    name: "최근 최고 종가 근접",
    formula: ({ window, withinPct }) => `당일 종가 ≥ 최근 ${window}거래일(당일 포함) 최고 종가 × (1 − ${withinPct}%)`,
    need: ({ window }) => window,
    evaluate(series, i, { window, withinPct }) {
      const c = cleanCloses(series);
      const close = windowOf(c, i, 1)?.[0];
      const high = maxOf(c, i, window);
      if (close == null || high == null) return null;
      const gapPct = (close / high - 1) * 100;
      return {
        met: close >= high * (1 - withinPct / 100),
        observed: { close, high, gapPct, isHigh: close >= high },
        observedText: `종가 ${won(close)} / ${window}일 최고 ${won(high)} (${gapPct >= 0 ? "최고 종가와 같음" : `${gapPct.toFixed(2)}%`})`,
      };
    },
  },
  {
    id: "bollinger_break",
    name: "볼린저밴드 상단 돌파",
    formula: ({ window, k }) => `당일 종가 > ${window}일 이동평균 + ${k} × ${window}일 표준편차`,
    need: ({ window }) => window,
    evaluate(series, i, { window, k }) {
      const c = cleanCloses(series);
      const close = windowOf(c, i, 1)?.[0];
      const b = bollinger(c, i, window, k);
      if (close == null || !b) return null;
      return {
        met: close > b.upper,
        observed: { close, upper: b.upper, mid: b.mid },
        observedText: `종가 ${won(close)} / 상단 ${won(b.upper)} (중심 ${won(b.mid)})`,
      };
    },
  },
]);

/**
 * 지금 계산하지 않는 조건 — 상태만 보인다(id·순서·분모 유지).
 * - krx_flow: 종목별·일별 투자자 순매수를 합법적으로 쓸 수 있는 공식 출처를 아직 확보하지 못했다
 *   (KRX OPEN API 목록에 없음, 공공데이터는 시장 전체 월간, 증권사 Open API는 약관상 우리 서비스에 쓰기 어려움 —
 *   `.ai/results/STOCK-D7-INVESTOR-FLOW-OFFICIAL-SOURCES-CC-STOCK-01/RESULT.md`, 커밋 40febbcda). 키를 연결해도 계산된다고 약속하지 않는다.
 * - dart_recent: 회원 본인 OpenDART 키 연결 뒤 계산 예정(합성 단계에서는 계산하지 않음).
 */
export const UNCONNECTED_CONDITIONS = Object.freeze([
  {
    id: "krx_flow",
    name: "외국인·기관 순매수 연속",
    source: "공식 출처 미확보",
    formula: "외국인 또는 기관 순매수가 N거래일 연속",
    pendingText: "미연결 — 쓸 수 있는 공식 출처를 아직 확보하지 못해 계산하지 않습니다",
  },
  {
    id: "dart_recent",
    name: "최근 공시 있음",
    source: "OpenDART(회원 본인 키)",
    formula: "최근 N일 안에 정기·주요사항 공시 등록",
    pendingText: "미연결 — 회원 본인 키 연결 후 계산(합성 단계에서는 계산하지 않음)",
  },
]);

/** 한 종목·한 날짜(i번째 줄)의 조건 판정 */
export function evaluateAt(series, i, params = DEFAULT_PARAMS) {
  const out = [];
  for (const cond of CONDITIONS) {
    const p = { ...DEFAULT_PARAMS[cond.id], ...(params?.[cond.id] ?? {}) };
    const def = { id: cond.id, name: cond.name, formula: cond.formula(p), date: series[i]?.date ?? null };
    const need = cond.need(p);
    const have = i + 1;
    if (have < need) { out.push(insufficient(def, need, have)); continue; }
    const r = cond.evaluate(series, i, p);
    if (!r || r.insufficientNote !== undefined) { out.push(insufficient(def, need, have, r?.insufficientNote ?? "")); continue; }
    out.push({ ...def, status: r.met ? "met" : "not-met", observed: r.observed, observedText: r.observedText });
  }
  for (const u of UNCONNECTED_CONDITIONS) {
    out.push({ id: u.id, name: u.name, formula: `${u.formula} — ${u.source}`, date: series[i]?.date ?? null, status: "not-connected", observed: null, observedText: u.pendingText });
  }
  return out;
}

/** 기준일까지 최근 lookback거래일 동안 조건별 충족 날짜(발생일) */
export function occurrences(series, i, lookback = 7, params = DEFAULT_PARAMS) {
  const hits = Object.fromEntries(CONDITIONS.map((c) => [c.id, []]));
  for (let j = Math.max(0, i - lookback + 1); j <= i; j++) {
    for (const r of evaluateAt(series, j, params)) if (r.status === "met") hits[r.id].push(series[j].date);
  }
  return hits;
}
