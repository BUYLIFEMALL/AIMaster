// 합성 데이터 — **실제 시세가 아니다.** 화면·시험 개발용으로 날짜를 씨앗(seed)으로 만든 가짜 숫자다.
// 업종 이름은 일반 분류 이름만 쓰고, 개별 종목 이름·코드·실제 값은 넣지 않는다(Master msg_647afd4b9c8c 범위).
// 실제 데이터로 바꿀 때는 같은 모양 { market, date, source, sectors[] }을 돌려주는 수집 모듈로 갈아 끼운다.

import { isTradingDay, KRX_HOLIDAYS_2026_DRAFT } from "../lib/marketDate.mjs";

export const SOURCE_SYNTHETIC = "synthetic";

const KR_SECTORS = [
  ["kr-elec", "전기·전자", 42],
  ["kr-fin", "금융", 14],
  ["kr-auto", "운송장비·부품", 11],
  ["kr-chem", "화학", 8],
  ["kr-pharm", "제약", 7],
  ["kr-svc", "서비스업", 6],
  ["kr-mach", "기계·장비", 5],
  ["kr-steel", "금속", 4],
  ["kr-dist", "유통", 3],
  ["kr-con", "건설", 2],
  ["kr-food", "음식료·담배", 2],
  ["kr-tel", "통신", 1.5],
  ["kr-util", "전기·가스", 1.5],
  ["kr-media", "오락·문화", 1],
];

const US_SECTORS = [
  ["us-it", "정보기술", 31],
  ["us-fin", "금융", 13],
  ["us-hc", "헬스케어", 11],
  ["us-cd", "임의소비재", 10],
  ["us-comm", "커뮤니케이션", 9],
  ["us-ind", "산업재", 8],
  ["us-cs", "필수소비재", 6],
  ["us-en", "에너지", 4],
  ["us-util", "유틸리티", 2.5],
  ["us-re", "부동산", 2.5],
  ["us-mat", "소재", 2],
];

/** 문자열 씨앗 → 0~1 난수 함수(같은 씨앗이면 늘 같은 순서) */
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

function makeDay(market, date, defs) {
  const rnd = seeded(`${market}:${date}`);
  const mood = (rnd() - 0.5) * 2.4; // 그날 시장 전체 분위기
  return {
    market,
    date,
    source: SOURCE_SYNTHETIC,
    sectors: defs.map(([code, name, weight]) => ({
      code,
      name,
      weight: Math.round(weight * (0.9 + rnd() * 0.2) * 10) / 10, // 시가총액 비중(%)
      changePct: Math.round((mood + (rnd() - 0.5) * 4) * 100) / 100,
    })),
  };
}

/**
 * 날짜 범위의 합성 자료. 휴장일·주말은 만들지 않고, `missing`에 넣은 날은 「수집 실패」처럼 비워 둔다.
 * @param {{ from: string, to: string, missing?: string[], holidays?: string[] }} opts
 * @returns {{ KR: Map<string, object>, US: Map<string, object> }}
 */
export function syntheticMarket({ from, to, missing = [], holidays = KRX_HOLIDAYS_2026_DRAFT }) {
  const skip = new Set(missing);
  const KR = new Map();
  const US = new Map();
  const d = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (d <= end) {
    const date = d.toISOString().slice(0, 10);
    if (!skip.has(date)) {
      if (isTradingDay(date, holidays)) KR.set(date, makeDay("KR", date, KR_SECTORS));
      // 미국 시장은 한국 휴장일과 무관하게 평일 자료(합성). 미국 휴장일 반영은 실제 데이터 단계에서.
      if (isTradingDay(date, [])) US.set(date, makeDay("US", date, US_SECTORS));
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return { KR, US };
}
