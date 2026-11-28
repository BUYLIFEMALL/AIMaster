// S1 합성 관심종목 — **실제 종목이 아니다.** 이름은 「합성 종목 가~마」, 코드는 「SYN-」으로 시작해 실제 종목코드(6자리 숫자)와 겹치지 않는다.
// 날짜 씨앗으로 만든 가짜 일별 시세다. 일부 종목은 화면·시험 확인용 상황(거래 급증·상승 전환·신규 상장·빈값)을 일부러 넣었다.

import { isTradingDay, KRX_HOLIDAYS_2026_DRAFT } from "../lib/marketDate.mjs";

export const SYNTHETIC_WATCHLIST = Object.freeze([
  { code: "SYN-A", name: "합성 종목 가", scenario: "11-27 거래대금 급증" },
  { code: "SYN-B", name: "합성 종목 나", scenario: "하락 뒤 막판 상승 전환" },
  { code: "SYN-C", name: "합성 종목 다", scenario: "11-16 신규 상장(자료 부족)" },
  { code: "SYN-D", name: "합성 종목 라", scenario: "11-27 거래량 빈값" },
  { code: "SYN-E", name: "합성 종목 마", scenario: "평범한 흐름" },
]);

function seeded(seedText) {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

function tradingDays(from, to, holidays) {
  const out = [];
  const d = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (d <= end) {
    const s = d.toISOString().slice(0, 10);
    if (isTradingDay(s, holidays)) out.push(s);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

const tick = (p) => (p < 10000 ? Math.round(p / 10) * 10 : Math.round(p / 50) * 50);

function makeSeries(code, days) {
  const rnd = seeded(code);
  let price = 8000 + Math.floor(rnd() * 40000);
  const baseVol = 50000 + Math.floor(rnd() * 400000);
  const n = days.length;
  return days.map((date, idx) => {
    let drift = (rnd() - 0.5) * 0.03;
    let vol = baseVol * (0.6 + rnd() * 0.8);
    if (code === "SYN-A" && date === "2026-11-27") vol *= 4.5;
    if (code === "SYN-B") {
      if (idx >= n - 25 && idx < n - 6) drift = -0.012 - rnd() * 0.004; // 3주 하락
      else if (idx >= n - 6) drift = 0.035 + rnd() * 0.01; // 막판 상승
      if (idx >= n - 3) vol *= 2.2;
    }
    price = Math.max(500, price * (1 + drift));
    return { date, close: tick(price), volume: Math.round(vol) };
  });
}

/**
 * @param {{ from?: string, to?: string, holidays?: string[] }} [opts]
 * @returns {Map<string, {date: string, close: number, volume: number|null}[]>}
 */
export function syntheticWatchSeries({ from = "2026-08-03", to = "2026-11-27", holidays = KRX_HOLIDAYS_2026_DRAFT } = {}) {
  const days = tradingDays(from, to, holidays);
  const map = new Map();
  for (const { code } of SYNTHETIC_WATCHLIST) {
    let s = makeSeries(code, days);
    if (code === "SYN-C") s = s.filter((r) => r.date >= "2026-11-16");
    if (code === "SYN-D") s = s.map((r) => (r.date === "2026-11-27" ? { ...r, volume: null } : r));
    map.set(code, s);
  }
  return map;
}
