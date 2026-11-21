// 리포트 기간 빠른 선택(2026-11-20, A2 맥미니 검수 반영). 날짜는 주문 줄과 같은 「YYYY-MM-DD」 글자.
// 기준일은 오늘이 아니라 「올린 주문의 마지막 날짜」 — 예전 파일을 올리면 오늘 기준으로는 빈 리포트가 되기 때문.
// 순수 함수라 브라우저·시험에서 같은 값. 날짜 API 예외를 내지 않는다(잘못된 날짜는 기준에서 뺌).

export type QuickRangeId = "7d" | "30d" | "thisMonth" | "lastMonth" | "all";

export const QUICK_RANGES: { id: QuickRangeId; label: string }[] = [
  { id: "7d", label: "최근 7일" },
  { id: "30d", label: "최근 30일" },
  { id: "thisMonth", label: "이번 달" },
  { id: "lastMonth", label: "지난달" },
  { id: "all", label: "전체" },
];

/** 실제로 있는 날짜인지(모양만 맞는 2026-13-03·2026-02-30 같은 옛 값은 거짓). 예외 없음. */
export function isRealDay(day: unknown): day is string {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const t = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === day;
}

/** 주문 줄에서 기준으로 쓸 첫·마지막 날짜(실제 날짜만). 하나도 없으면 빈 글자. */
export function validSpan(days: readonly string[]): { first: string; last: string } {
  let first = "", last = "";
  for (const d of days) {
    if (!isRealDay(d)) continue;
    if (!first || d < first) first = d;
    if (!last || d > last) last = d;
  }
  return { first, last };
}

// A4(맥미니 msg_ad65ee1230e2): 날짜 글자는 항상 4자리 연도 「YYYY-MM-DD」. isRealDay 가 받는 가장 이른 날은 0000-01-01 이라
// 과거 쪽 경계가 그보다 앞으로 가면(음수 연도 -000001-…) 이 날로 자른다.
const MIN_DAY = "0000-01-01";

/** UTC 날짜 → 「YYYY-MM-DD」(연도 4자리 채움). 0년보다 앞이면 MIN_DAY. */
function fmt(d: Date): string {
  const y = d.getUTCFullYear();
  if (y < 0) return MIN_DAY;
  return `${String(y).padStart(4, "0")}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** 연·월·일로 UTC 날짜를 만든다. Date.UTC 는 0~99년을 1900~1999년으로 바꾸므로 setUTCFullYear 로 연도를 다시 넣는다. */
function utc(year: number, month0: number, day: number): Date {
  const d = new Date(Date.UTC(2000, 0, 1));
  d.setUTCFullYear(year, month0, day);
  return d;
}

/** 「YYYY-MM-DD」에 일수를 더한 날짜(UTC 기준 계산이라 서머타임 영향 없음). 입력은 isRealDay 를 통과한 값만. */
function addDays(day: string, n: number): string {
  const d = utc(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));
  d.setUTCDate(d.getUTCDate() + n);
  return fmt(d);
}

/** 그 달의 마지막 날짜 */
function monthEnd(year: number, month0: number): string {
  return fmt(utc(year, month0 + 1, 0));
}

/** 지난달이 4자리 연도 안에 있는지 — 0000년 1월의 지난달은 없다. */
function hasLastMonth(last: string): boolean {
  return !last.startsWith("0000-01");
}

/**
 * 빠른 선택 버튼의 시작·끝 날짜. 「전체」나 기준일이 실제 날짜가 아니면 빈 글자(= 기간 제한 없음).
 * 시작이 첫 주문보다 앞이면 첫 주문일로 자르되, 그 기간 안에 첫 주문이 없으면(예: 주문 없는 지난달) 자르지 않고
 * 원래 달의 날짜를 그대로 돌려준다 — 시작이 끝보다 늦은 뒤집힌 범위를 만들지 않고, 화면은 0건을 보여 준다.
 */
export function quickRange(id: QuickRangeId, first: string, last: string): { from: string; to: string } {
  if (id === "all" || !isRealDay(last)) return { from: "", to: "" };
  if (id === "lastMonth" && !hasLastMonth(last)) return { from: "", to: "" }; // 버튼은 quickEnabled 에서 꺼짐
  const y = +last.slice(0, 4), m0 = +last.slice(5, 7) - 1;
  let from: string, to: string;
  if (id === "7d") { from = addDays(last, -6); to = last; }
  else if (id === "30d") { from = addDays(last, -29); to = last; }
  else if (id === "thisMonth") { from = `${last.slice(0, 7)}-01`; to = last; }
  else { const py = m0 === 0 ? y - 1 : y, pm0 = m0 === 0 ? 11 : m0 - 1; from = fmt(utc(py, pm0, 1)); to = monthEnd(py, pm0); }
  if (isRealDay(first) && from < first && first <= to) from = first;
  return { from, to };
}

/** 지금 기간이 어느 빠른 선택과 같은지(첫 번째로 같은 것). 화면 강조에는 쓰지 않는다 — 같은 범위가 둘일 수 있어 quickSelect 의 실제 선택을 쓴다. */
export function activeQuickRange(from: string, to: string, first: string, last: string): QuickRangeId | null {
  for (const r of QUICK_RANGES) {
    const q = quickRange(r.id, first, last);
    if (q.from === from && q.to === to) return r.id;
  }
  return null;
}

/** 리포트 기간 상태: 시작일·끝일(기존 날짜 칸 그대로) + 마지막으로 누른 빠른 선택(직접 고치면 null). */
export type RangeState = { from: string; to: string; quick: QuickRangeId | null };
export type RangeAction =
  | { type: "quick"; id: QuickRangeId; first: string; last: string }
  | { type: "from"; value: string }
  | { type: "to"; value: string };

/** 버튼은 실제로 누른 ID 를 기억하고(범위가 같은 다른 버튼과 섞이지 않게), 날짜를 직접 고치면 선택을 푼다. */
export function quickSelect(s: RangeState, a: RangeAction): RangeState {
  if (a.type === "quick") return { ...quickRange(a.id, a.first, a.last), quick: a.id };
  if (a.type === "from") return { ...s, from: a.value, quick: null };
  return { ...s, to: a.value, quick: null };
}

/** 버튼을 쓸 수 있는지 — 실제 날짜가 하나도 없으면 「전체」만(A3). 표시·키보드(disabled)·눌림을 같은 값으로 맞춘다. */
export function quickEnabled(id: QuickRangeId, span: { last: string }): boolean {
  if (id === "all") return true;
  if (!isRealDay(span.last)) return false;
  return id !== "lastMonth" || hasLastMonth(span.last); // A4: 0000년 1월엔 지난달 없음
}

/**
 * 빠른 선택 버튼으로 고른 기간이면 실제 날짜 줄만 남긴다(A4 — 모양만 비슷한 「2026-10-1」 같은 옛 값이 글자 비교로
 * 빈 지난달 안에 끼어 0건이 아니게 되던 것). 「전체」·직접 고친 날짜(quick 없음)는 기존 그대로 모든 줄.
 */
export function quickScope<T extends { orderedAt: string }>(lines: T[], quick: QuickRangeId | null): T[] {
  if (!quick || quick === "all") return lines;
  return lines.filter((l) => isRealDay(l.orderedAt));
}

/**
 * 날짜 칸의 min/max(A3). 기본은 올린 주문의 실제 첫·마지막 날짜이고, 지금 고른 시작·끝일이 그 밖이면(예: 주문 없는 지난달)
 * 그 날짜까지 넓혀 칸이 「범위 밖」으로 막히지 않게 한다. 필터 의미(inRange)는 그대로. 실제 날짜가 없으면 undefined(제한 없음).
 */
export function dateBounds(span: { first: string; last: string }, from: string, to: string): { min?: string; max?: string } {
  const days = [span.first, span.last, from, to].filter(isRealDay);
  if (!days.length) return {};
  return { min: days.reduce((a, b) => (b < a ? b : a)), max: days.reduce((a, b) => (b > a ? b : a)) };
}
