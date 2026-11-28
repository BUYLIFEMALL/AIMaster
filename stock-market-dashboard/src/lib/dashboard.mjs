// 트리맵 화면 모델 — 그리기 전 단계(좌표·색·글자·읽기 문구·요약)를 한곳에서 만든다. DOM에 의존하지 않아 시험하기 쉽다.

import { squarify } from "./treemap.mjs";
import { direction, changeLabel, changeSpeech, tileColor } from "./change.mjs";
import { resolveBaseDate, KRX_HOLIDAYS_2026_DRAFT } from "./marketDate.mjs";

const MIN_LABEL_W = 64; // 이보다 좁은 칸은 이름을 숨기고(읽기 문구·표에는 그대로) 툴팁으로만
const MIN_LABEL_H = 34;

const MARKET_NAME = { KR: "국내 업종", US: "미국 섹터" };
const SOURCE_NOTE = { synthetic: "합성 데이터 — 실제 시세가 아닙니다" };

/**
 * @param {{
 *   market: 'KR'|'US',
 *   requestedDate: string,
 *   days: Map<string, {date: string, source: string, sectors: {code: string, name: string, weight: number, changePct: number}[]}>,
 *   width: number, height: number,
 *   holidays?: string[],
 * }} p
 */
export function buildTreemapView({ market, requestedDate, days, width, height, holidays }) {
  // 미국 섹터는 한국 휴장일과 무관(주말만 휴장으로 봄 — 합성 단계)
  const hol = market === "US" ? [] : holidays ?? KRX_HOLIDAYS_2026_DRAFT;
  const base = resolveBaseDate(requestedDate, [...days.keys()], hol);
  const empty = {
    market,
    title: MARKET_NAME[market] ?? market,
    base,
    tiles: [],
    rows: [],
    summary: { up: 0, down: 0, flat: 0, total: 0 },
    sourceNote: "",
    isEmpty: true,
  };
  if (!base.baseDate) return empty;
  const day = days.get(base.baseDate);
  const sectors = (day?.sectors ?? []).filter((s) => Number.isFinite(s.weight) && s.weight > 0);
  if (!sectors.length) return { ...empty, base: { ...base, status: "no-data", message: `${base.message} (표시할 업종 자료가 없습니다.)` } };

  const byCode = new Map(sectors.map((s) => [s.code, s]));
  const placed = squarify(sectors.map((s) => ({ id: s.code, value: s.weight })), { x: 0, y: 0, w: width, h: height });
  const totalWeight = sectors.reduce((a, s) => a + s.weight, 0);

  const tiles = placed.map((p) => {
    const s = byCode.get(p.id);
    const color = tileColor(s.changePct);
    const share = (s.weight / totalWeight) * 100;
    return {
      code: s.code,
      name: s.name,
      x: p.x, y: p.y, w: p.w, h: p.h,
      fill: color.fill,
      textColor: color.text,
      direction: direction(s.changePct),
      changeText: changeLabel(s.changePct),
      showLabel: p.w >= MIN_LABEL_W && p.h >= MIN_LABEL_H,
      ariaLabel: `${s.name}, ${changeSpeech(s.changePct)}, 비중 ${share.toFixed(1)}%`,
      sharePct: Math.round(share * 10) / 10,
    };
  });

  // 표(대체 보기)는 등락률 높은 순
  const rows = [...sectors]
    .sort((a, b) => b.changePct - a.changePct || a.name.localeCompare(b.name, "ko"))
    .map((s) => ({ code: s.code, name: s.name, changeText: changeLabel(s.changePct), direction: direction(s.changePct), sharePct: Math.round((s.weight / totalWeight) * 1000) / 10 }));

  const summary = { up: 0, down: 0, flat: 0, total: sectors.length };
  for (const s of sectors) {
    const d = direction(s.changePct);
    if (d in summary) summary[d]++;
  }

  return {
    market,
    title: MARKET_NAME[market] ?? market,
    base,
    tiles,
    rows,
    summary,
    sourceNote: SOURCE_NOTE[day.source] ?? `출처: ${day.source}`,
    isEmpty: false,
  };
}
